import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readFile, stat } from 'node:fs/promises';
import { token,digest,equal,hashPassword,verifyPassword,handleOK,passOK,bodyText,cleanId,rateLimiter } from './security.mjs';
import { products,orderInput,places } from './catalog.mjs';
const prod=process.env.NODE_ENV==='production',port=Number(process.env.PORT||3000);
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../dist');
const uri=process.env.MONGODB_URI,dbName=process.env.MONGODB_DB||'gta_gorakhpur';
const invite=process.env.REGISTRATION_INVITE||'';
const allowed=new Set((process.env.ALLOWED_ORIGINS||'http://localhost:3000').split(',').map(a=>a.trim()).filter(Boolean));
let client,db,ObjectId,initPromise;
async function database(){
 if(!uri)throw Object.assign(new Error('Online database not configured'),{status:503});
 if(db)return db;
 if(!initPromise)initPromise=(async()=>{const mongo=await import('mongodb');ObjectId=mongo.ObjectId;client=new mongo.MongoClient(uri,{serverSelectionTimeoutMS:7000,maxPoolSize:8,minPoolSize:0});await client.connect();const d=client.db(dbName);
 await Promise.all([d.collection('users').createIndex({handle:1},{unique:true}),d.collection('users').createIndex({socialId:1},{unique:true,partialFilterExpression:{socialId:{$type:'string'}}}),d.collection('friendships').createIndex({pair:1},{unique:true}),d.collection('friendships').createIndex({members:1}),d.collection('contacts').createIndex({owner:1,target:1},{unique:true}),d.collection('bug_reports').createIndex({uid:1,createdAt:-1}),d.collection('sessions').createIndex({expiresAt:1},{expireAfterSeconds:0}),d.collection('posts').createIndex({channel:1,createdAt:-1}),d.collection('orders').createIndex({status:1,createdAt:1}),d.collection('orders').createIndex({customer:1}),d.collection('orders').createIndex({rider:1}),d.collection('orders').createIndex({activeRider:1},{unique:true,partialFilterExpression:{activeRider:{$exists:true}}})]);db=d;return d})().catch(async()=>{await client?.close().catch(()=>{});client=null;initPromise=null;throw Object.assign(new Error('Database unavailable'),{status:503})});
 return initPromise;
}
const deny=(status,message)=>{throw Object.assign(new Error(message),{status})};
const json=(res,status,data)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(data))};
const publicOrder=o=>({id:String(o._id),item:o.item,market:o.market,pickup:o.pickup,destination:o.destination,price:o.price,reward:o.reward,status:o.status,customer:o.customerName,rider:o.riderName||null,createdAt:o.createdAt});
const who=u=>({id:String(u._id),handle:u.handle,balance:u.balance,deliveries:u.deliveries||0,displayName:u.displayName||u.handle,socialId:u.socialId||null,bio:u.bio||'',isAdmin:u.role==='admin',createdAt:u.createdAt,updatedAt:u.updatedAt||u.createdAt,hasRecovery:!!u.recoveryHash});
const authLimit=rateLimiter(12,10*60*1000),apiLimit=rateLimiter(150,60*1000);
async function input(req){if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']||''))deny(415,'JSON required');let bytes=0,chunks=[];for await(const ch of req){bytes+=ch.length;if(bytes>16384)deny(413,'Request too large');chunks.push(ch)}let b;try{b=JSON.parse(Buffer.concat(chunks))}catch{deny(400,'Invalid JSON')}if(!b||typeof b!=='object'||Array.isArray(b))deny(400,'Object required');return b}
function sessionCookie(res,value,age){res.setHeader('Set-Cookie','gkp_session='+value+'; Path=/api; HttpOnly; SameSite=Strict; Max-Age='+age+(prod?'; Secure':''))}
async function actor(req,d){const m=(req.headers.cookie||'').match(/(?:^|;\s*)gkp_session=([A-Za-z0-9_-]{43})(?:;|$)/);if(!m)deny(401,'Sign in first');const s=await d.collection('sessions').findOne({_id:digest(m[1]),expiresAt:{$gt:new Date()}});if(!s)deny(401,'Session expired');const u=await d.collection('users').findOne({_id:s.uid});if(!u||u.disabled)deny(401,'Session invalid');return {u,s}}
async function issue(d,res,u){const raw=token();await d.collection('sessions').insertOne({_id:digest(raw),uid:u._id,expiresAt:new Date(Date.now()+7*86400000)});sessionCookie(res,raw,7*86400);return who(u)}
async function txn(fn){const session=client.startSession();try{return await session.withTransaction(()=>fn(session))}finally{await session.endSession()}}
async function api(req,res,url){
 const method=req.method,route=url.pathname;
 if(route==='/api/health'&&method==='GET'){try{const d=await database();await d.command({ping:1});return json(res,200,{status:'ok',database:'connected'})}catch{return json(res,503,{status:'offline',database:'unavailable'})}}
 if(!apiLimit(req.socket.remoteAddress||'unknown'))deny(429,'Too many requests');
 if(method!=='GET'){
  if(req.headers['x-gkp-client']!=='phone')deny(403,'Client header required');
  const origin=req.headers.origin;if(origin&&!allowed.has(origin)&&!( !prod && /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin)))deny(403,'Origin not allowed');
 }
 const isAuth=route==='/api/register'||route==='/api/login';if((isAuth||route==='/api/recovery/reset'||route==='/api/profile/password'||route==='/api/recovery/generate')&&!authLimit(req.socket.remoteAddress||'unknown'))deny(429,'Too many sign-in attempts');
 const d=await database(), users=d.collection('users'),sessions=d.collection('sessions'),orders=d.collection('orders'),posts=d.collection('posts');
 if(isAuth&&method==='POST'){
  const b=await input(req);if(!handleOK(b.handle)||!passOK(b.password))deny(400,'Use a 3–24 character game handle and a password of 10–128 characters.');
  const handle=b.handle.toLowerCase();
  if(route==='/api/register'){
   if(prod&&!invite)deny(503,'Registration disabled');if(invite&&!equal(b.invite||'',invite))deny(403,'Invalid invitation code');
   const u={handle,password:await hashPassword(b.password),balance:600,deliveries:0,role:'player',createdAt:new Date(),updatedAt:new Date()};
   try{const r=await users.insertOne(u);u._id=r.insertedId}catch(e){if(e.code===11000)deny(409,'Handle unavailable');throw e}
   return json(res,201,{user:await issue(d,res,u)});
  }
  const u=await users.findOne({handle});if(!await verifyPassword(b.password,u?.password||'0'.repeat(32)+':'+'0'.repeat(128))||!u||u.disabled)deny(401,'Invalid sign-in');
  return json(res,200,{user:await issue(d,res,u)});
 }
 if(route==='/api/recovery/reset'&&method==='POST'){
  const b=await input(req);if(!handleOK(b.handle)||!passOK(b.password)||typeof b.code!=='string'||!/^[-_A-Za-z0-9]{43}$/.test(b.code))deny(400,'Invalid recovery details');
  const hash=digest(b.code),u=await users.findOne({handle:b.handle.toLowerCase(),recoveryHash:hash,disabled:{$ne:true}});if(!u)deny(401,'Invalid or used recovery code');
  const password=await hashPassword(b.password);
  await txn(async session=>{const r=await users.updateOne({_id:u._id,recoveryHash:hash,disabled:{$ne:true}},{$set:{password,updatedAt:new Date()},$unset:{recoveryHash:''}},{session});if(!r.modifiedCount)deny(401,'Invalid or used recovery code');await sessions.deleteMany({uid:u._id},{session})});
  sessionCookie(res,'',0);return json(res,200,{ok:true});
 }
 const {u,s}=await actor(req,d),uid=u._id;
 if(route==='/api/me'&&method==='GET')return json(res,200,{user:who(u)});
 if(route==='/api/profile'&&method==='PATCH'){
  const b=await input(req),name=bodyText(b.displayName,40);if(!name||typeof b.bio!=='string'||b.bio.length>200)deny(400,'Name 1–40 characters; bio up to 200 characters');
  const updatedAt=new Date(),v={displayName:name,bio:b.bio.trim(),updatedAt};await users.updateOne({_id:uid},{$set:v});return json(res,200,{user:who({...u,...v})});
 }
 if(route==='/api/profile/password'&&method==='POST'){
  const b=await input(req);if(!passOK(b.current)||!passOK(b.password)||!await verifyPassword(b.current,u.password))deny(400,'Current password or new password invalid');
  const password=await hashPassword(b.password);await txn(async session=>{const r=await users.updateOne({_id:uid,password:u.password},{$set:{password,updatedAt:new Date()},$unset:{recoveryHash:''}},{session});if(!r.modifiedCount)deny(409,'Password changed, try again');await sessions.deleteMany({uid,_id:{$ne:s._id}},{session})});return json(res,200,{ok:true});
 }
 if(route==='/api/recovery/generate'&&method==='POST'){
  const b=await input(req);if(!passOK(b.password)||!await verifyPassword(b.password,u.password))deny(403,'Incorrect password');
  const code=token();await users.updateOne({_id:uid,password:u.password},{$set:{recoveryHash:digest(code),updatedAt:new Date()}});return json(res,200,{code});
 }
 if(route==='/api/profile/social'&&method==='POST'){
  const b=await input(req);if(typeof b.socialId!=='string')deny(400,'Invalid display ID');const value=b.socialId.trim().replace(/^@/,'').toLowerCase();if(value&&!/^[a-z0-9_][a-z0-9_.]{1,28}[a-z0-9_]$/.test(value))deny(400,'Use 3–30 letters, digits, underscores or periods');
  try{await users.updateOne({_id:uid},value?{$set:{socialId:value,updatedAt:new Date()}}:{$unset:{socialId:''},$set:{updatedAt:new Date()}})}catch(e){if(e.code===11000)deny(409,'Display ID already taken');throw e}return json(res,200,{ok:true});
 }
 const friends=d.collection('friendships'),contacts=d.collection('contacts'),bugs=d.collection('bug_reports');
 const summary=p=>({handle:p.handle,displayName:p.displayName||p.handle,socialId:p.socialId||null,id:String(p._id)});
 if(route==='/api/players'&&method==='GET'){
  const h=(url.searchParams.get('handle')||'').replace(/^@/,'').toLowerCase();if(!/^[a-z0-9_.]{3,30}$/.test(h))deny(400,'Enter an exact player handle');const p=await users.findOne({disabled:{$ne:true},_id:{$ne:uid},$or:[{handle:h},{socialId:h}]},{projection:{handle:1,displayName:1,socialId:1}});return json(res,200,{player:p?summary(p):null});
 }
 if(route==='/api/friends'&&method==='GET'){
  const items=await friends.find({members:uid}).sort({updatedAt:-1}).limit(100).toArray(),cs=await contacts.find({owner:uid}).sort({updatedAt:-1}).limit(100).toArray();
  const ids=[...items.flatMap(f=>f.members).filter(i=>!i.equals(uid)),...cs.map(c=>c.target)];const others=ids.length?await users.find({_id:{$in:ids},disabled:{$ne:true}},{projection:{handle:1,displayName:1,socialId:1}}).toArray():[];const by=new Map(others.map(p=>[String(p._id),summary(p)]));
  return json(res,200,{friends:items.map(f=>({id:String(f._id),player:by.get(String(f.members.find(i=>!i.equals(uid)))),status:f.status,incoming:!f.requester.equals(uid)})).filter(f=>f.player),contacts:cs.map(c=>({player:by.get(String(c.target)),label:c.label})).filter(c=>c.player)});
 }
 if(route==='/api/friends/request'&&method==='POST'){
  const b=await input(req);if(!cleanId(b.playerId))deny(400,'Invalid player');const target=new ObjectId(b.playerId);if(target.equals(uid)||!await users.findOne({_id:target,disabled:{$ne:true}},{projection:{_id:1}}))deny(404,'Player not found');
  if(await friends.countDocuments({requester:uid,status:'pending'})>=30)deny(429,'Too many pending requests');const pair=[String(uid),String(target)].sort().join(':');
  try{await friends.insertOne({pair,members:[uid,target],requester:uid,status:'pending',createdAt:new Date(),updatedAt:new Date()})}catch(e){if(e.code===11000)deny(409,'Friend request already exists');throw e}
  return json(res,201,{ok:true});
 }
 const fm=route.match(/^\/api\/friends\/([a-f0-9]{24})\/(accept|remove)$/);
 if(fm&&method==='POST'){
  const _id=new ObjectId(fm[1]);if(fm[2]==='accept'){const r=await friends.updateOne({_id,members:uid,requester:{$ne:uid},status:'pending'},{$set:{status:'accepted',updatedAt:new Date()}});if(!r.modifiedCount)deny(404,'Pending request not found')}else{const r=await friends.deleteOne({_id,members:uid});if(!r.deletedCount)deny(404,'Friendship not found')}return json(res,200,{ok:true});
 }
 if(route==='/api/contacts'&&method==='POST'){
  const b=await input(req);if(!cleanId(b.playerId))deny(400,'Invalid player');const target=new ObjectId(b.playerId);if(target.equals(uid))deny(400,'Cannot save yourself');const label=bodyText(b.label,40);if(!label)deny(400,'Contact name is required');if(!await friends.findOne({members:{$all:[uid,target]},status:'accepted'}))deny(403,'Accept a friend request before saving a contact');if(await contacts.countDocuments({owner:uid})>=100&&!await contacts.findOne({owner:uid,target}))deny(409,'Contact limit reached');await contacts.updateOne({owner:uid,target},{$set:{label,updatedAt:new Date()},$setOnInsert:{createdAt:new Date()}},{upsert:true});return json(res,200,{ok:true});
 }
 if(route==='/api/contacts/remove'&&method==='POST'){const b=await input(req);if(!cleanId(b.playerId))deny(400,'Invalid player');await contacts.deleteOne({owner:uid,target:new ObjectId(b.playerId)});return json(res,200,{ok:true})}
 if(route==='/api/bugs'&&method==='POST'){
  const b=await input(req),title=bodyText(b.title,100),description=bodyText(b.description,1500);if(!title||!description||!['graphics','map','phone','account','gameplay','other'].includes(b.category))deny(400,'Complete all report fields');if(await bugs.countDocuments({uid,createdAt:{$gt:new Date(Date.now()-3600000)}})>=5)deny(429,'Try again later');await bugs.insertOne({uid,handle:u.handle,title,description,category:b.category,status:'open',createdAt:new Date(),updatedAt:new Date()});return json(res,201,{ok:true});
 }
 if(route.startsWith('/api/admin/')){
  if(u.role!=='admin')deny(403,'Administrator access required');
  if(route==='/api/admin/bugs'&&method==='GET'){const items=await bugs.find({},{projection:{title:1,description:1,category:1,status:1,handle:1,createdAt:1}}).sort({createdAt:-1}).limit(100).toArray();return json(res,200,{reports:items.map(r=>({...r,id:String(r._id),_id:undefined}))})}
  const bm=route.match(/^\/api\/admin\/bugs\/([a-f0-9]{24})$/);
  if(bm&&method==='PATCH'){const b=await input(req);if(!['open','resolved'].includes(b.status))deny(400,'Invalid report status');const r=await bugs.updateOne({_id:new ObjectId(bm[1])},{$set:{status:b.status,updatedAt:new Date()}});if(!r.matchedCount)deny(404,'Report not found');return json(res,200,{ok:true})}

  if(route==='/api/admin/overview'&&method==='GET'){
   const [total,active,postCount,orderCount,deliveries,people,feed]=await Promise.all([users.countDocuments(),users.countDocuments({disabled:{$ne:true}}),posts.countDocuments(),orders.countDocuments(),orders.countDocuments({status:'delivered'}),users.find({},{projection:{handle:1,role:1,disabled:1,createdAt:1,deliveries:1}}).sort({createdAt:-1}).limit(100).toArray(),posts.find({},{projection:{author:1,text:1,channel:1,createdAt:1}}).sort({createdAt:-1}).limit(50).toArray()]);
   return json(res,200,{stats:{users:total,active,posts:postCount,orders:orderCount,deliveries},users:people.map(p=>({id:String(p._id),handle:p.handle,role:p.role||'player',disabled:!!p.disabled,createdAt:p.createdAt,deliveries:p.deliveries||0})),posts:feed.map(p=>({id:String(p._id),author:p.author,text:p.text,channel:p.channel,createdAt:p.createdAt}))});
  }
  const match=route.match(/^\/api\/admin\/users\/([0-9a-f]{24})$/);
  if(match&&method==='PATCH'){
   const b=await input(req);if(typeof b.disabled!=='boolean')deny(400,'Invalid account status');const target=new ObjectId(match[1]);if(target.equals(uid))deny(403,'Cannot change your own account');
   await txn(async session=>{const r=await users.updateOne({_id:target,role:{$ne:'admin'}},{$set:{disabled:b.disabled,updatedAt:new Date()}},{session});if(!r.matchedCount)deny(404,'Player not found');if(b.disabled)await sessions.deleteMany({uid:target},{session})});console.log('Admin player status updated');return json(res,200,{ok:true});
  }
  const pm=route.match(/^\/api\/admin\/posts\/([0-9a-f]{24})$/);
  if(pm&&method==='DELETE'){const r=await posts.deleteOne({_id:new ObjectId(pm[1])});if(!r.deletedCount)deny(404,'Post not found');console.log('Admin removed post');return json(res,200,{ok:true})}
  deny(404,'Not found');
 }

 if(route==='/api/logout'&&method==='POST'){await sessions.deleteOne({_id:s._id});sessionCookie(res,'',0);return json(res,200,{ok:true})}
 if(route==='/api/state'&&method==='GET'){
  const [mine,jobs,feed]=await Promise.all([
   orders.find({$or:[{customer:uid},{rider:uid}]}).sort({createdAt:-1}).limit(50).toArray(),
   orders.find({status:'placed',customer:{$ne:uid}}).sort({createdAt:1}).limit(35).toArray(),
   posts.find({}).sort({createdAt:-1}).limit(60).toArray()
  ]);
  return json(res,200,{user:who(u),catalog:products,orders:mine.map(publicOrder),jobs:jobs.map(publicOrder),posts:feed.map(p=>({id:String(p._id),author:p.author,socialId:p.socialId||null,channel:p.channel,text:p.text,createdAt:p.createdAt,likes:(p.likes||[]).length,liked:(p.likes||[]).some(i=>i.equals(uid)),mine:p.uid.equals(uid)})),save:u.save||null});
 }
 if(route==='/api/posts'&&method==='POST'){
  const b=await input(req),text=bodyText(b.text,280);if(!text||!['social','photos'].includes(b.channel))deny(400,'Invalid post');
  if(await posts.countDocuments({uid,createdAt:{$gt:new Date(Date.now()-60000)}})>=6)deny(429,'Posting too quickly');
  await posts.insertOne({uid,author:u.handle,socialId:u.socialId||null,channel:b.channel,text,likes:[],createdAt:new Date()});return json(res,201,{ok:true});
 }
 const postMatch=route.match(/^\/api\/posts\/([0-9a-f]{24})\/(like|delete)$/);
 if(postMatch&&method==='POST'){const _id=new ObjectId(postMatch[1]);if(postMatch[2]==='delete'){const r=await posts.deleteOne({_id,uid});if(!r.deletedCount)deny(404,'Post not found')}else{const b=await input(req);if(typeof b.liked!=='boolean')deny(400,'Invalid like');const r=await posts.updateOne({_id},b.liked?{$addToSet:{likes:uid}}:{$pull:{likes:uid}});if(!r.matchedCount)deny(404,'Post not found')}return json(res,200,{ok:true})}
 if(route==='/api/orders'&&method==='POST'){
  const b=await input(req);const data=orderInput(b);if(!data)deny(400,'Invalid item or destination');
  if(await orders.countDocuments({customer:uid,status:{$in:['placed','accepted','picked_up']}})>=6)deny(409,'Too many active orders');
  await txn(async session=>{const r=await users.updateOne({_id:uid,balance:{$gte:data.price}},{$inc:{balance:-data.price}},{session});if(!r.modifiedCount)deny(409,'Not enough virtual credits');await orders.insertOne({...data,customer:uid,customerName:u.handle,status:'placed',createdAt:new Date()},{session})});return json(res,201,{ok:true});
 }
 const orderMatch=route.match(/^\/api\/orders\/([0-9a-f]{24})\/(accept|pickup|deliver|cancel)$/);
 if(orderMatch&&method==='POST'){
  const _id=new ObjectId(orderMatch[1]),action=orderMatch[2],b=await input(req);
  if(action==='accept'){
   if(await orders.countDocuments({rider:uid,status:{$in:['accepted','picked_up']}})>=1)deny(409,'Finish your active job first');
   let r;try{r=await orders.updateOne({_id,status:'placed',customer:{$ne:uid}},{$set:{rider:uid,activeRider:uid,riderName:u.handle,status:'accepted',acceptedAt:new Date()}})}catch(e){if(e.code===11000)deny(409,'Finish your active job first');throw e}if(!r.modifiedCount)deny(409,'Order no longer available');
  }else if(action==='pickup'||action==='deliver'){
   const expected=action==='pickup'?'accepted':'picked_up',next=action==='pickup'?'picked_up':'delivered';
   await txn(async session=>{const o=await orders.findOne({_id,rider:uid,status:expected},{session});if(!o)deny(409,'Job is not ready');if(b.place!==(action==='pickup'?o.pickup:o.destination))deny(409,'Reach the correct in-game location');const r=await orders.updateOne({_id,status:expected,rider:uid},{$set:{status:next,updatedAt:new Date()},...(action==='deliver'?{$unset:{activeRider:''}}:{})},{session});if(!r.modifiedCount)deny(409,'Job already changed');if(action==='deliver')await users.updateOne({_id:uid},{$inc:{balance:o.reward,deliveries:1}},{session})});
  }else await txn(async session=>{const o=await orders.findOne({_id,customer:uid,status:'placed'},{session});if(!o)deny(409,'Only unclaimed orders may be cancelled');const r=await orders.updateOne({_id,customer:uid,status:'placed'},{$set:{status:'cancelled'}},{session});if(!r.modifiedCount)deny(409,'Order changed');await users.updateOne({_id:uid},{$inc:{balance:o.price}},{session})});
  return json(res,200,{ok:true});
 }
 if(route==='/api/save'&&method==='POST'){
  const b=await input(req),p=b.position;if(!p||![p.x,p.z,p.yaw].every(Number.isFinite)||Math.hypot(p.x,p.z)>1605||Math.abs(p.yaw)>1e6||!Number.isInteger(b.stage)||b.stage<0||b.stage>8||![0,1].includes(b.phase))deny(400,'Invalid save');
  const visited=Array.isArray(b.visited)?b.visited.filter(x=>typeof x==='string'&&/^[a-z0-9]+$/.test(x)).slice(0,100):[];await users.updateOne({_id:uid},{$set:{save:{stage:b.stage,phase:b.phase,position:{x:p.x,z:p.z,yaw:p.yaw},visited,at:new Date()}}});return json(res,200,{ok:true})
 }
 deny(404,'Not found');
}
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.anim':'application/octet-stream','.glb':'model/gltf-binary','.png':'image/png','.webmanifest':'application/manifest+json'};
const server=http.createServer(async(req,res)=>{try{
 res.setHeader('X-Frame-Options','DENY');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('Permissions-Policy','camera=(), microphone=(), geolocation=()');
 const url=new URL(req.url,'http://localhost');
 if(url.pathname.startsWith('/api/'))return await api(req,res,url);
 if(prod)return json(res,404,{error:'API server'});
 if(req.method!=='GET'&&req.method!=='HEAD')deny(405,'Method not allowed');
 const p=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':decodeURIComponent(url.pathname)));if(!p.startsWith(root+path.sep))deny(404,'Not found');
 if(!(await stat(p).catch(()=>null))?.isFile()){res.writeHead(404,{'Content-Type':'text/html; charset=utf-8'});return res.end(await readFile(path.join(root,'404.html')))}
 const data=await readFile(p);res.writeHead(200,{'Content-Type':mime[path.extname(p)]||'application/octet-stream','X-Content-Type-Options':'nosniff'});res.end(req.method==='HEAD'?null:data);
 }catch(e){if(res.headersSent)return res.end();const status=e.status||500;if(status===500)console.error('Request failed:',e.name);json(res,status,{error:status===500?'Server error':e.message})}});
server.listen(port,'0.0.0.0',()=>console.log('Gorakhpur API listening on '+port));
process.on('SIGTERM',()=>server.close(async()=>{await client?.close();process.exit(0)}));
