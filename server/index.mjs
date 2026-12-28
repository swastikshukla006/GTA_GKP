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
 await Promise.all([d.collection('users').createIndex({handle:1},{unique:true}),d.collection('sessions').createIndex({expiresAt:1},{expireAfterSeconds:0}),d.collection('posts').createIndex({channel:1,createdAt:-1}),d.collection('orders').createIndex({status:1,createdAt:1}),d.collection('orders').createIndex({customer:1}),d.collection('orders').createIndex({rider:1}),d.collection('orders').createIndex({activeRider:1},{unique:true,partialFilterExpression:{activeRider:{$exists:true}}})]);db=d;return d})().catch(async()=>{await client?.close().catch(()=>{});client=null;initPromise=null;throw Object.assign(new Error('Database unavailable'),{status:503})});
 return initPromise;
}
const deny=(status,message)=>{throw Object.assign(new Error(message),{status})};
const json=(res,status,data)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(data))};
const publicOrder=o=>({id:String(o._id),item:o.item,market:o.market,pickup:o.pickup,destination:o.destination,price:o.price,reward:o.reward,status:o.status,customer:o.customerName,rider:o.riderName||null,createdAt:o.createdAt});
const who=u=>({handle:u.handle,balance:u.balance,deliveries:u.deliveries||0});
const authLimit=rateLimiter(12,10*60*1000),apiLimit=rateLimiter(150,60*1000);
async function input(req){if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']||''))deny(415,'JSON required');let bytes=0,chunks=[];for await(const ch of req){bytes+=ch.length;if(bytes>16384)deny(413,'Request too large');chunks.push(ch)}let b;try{b=JSON.parse(Buffer.concat(chunks))}catch{deny(400,'Invalid JSON')}if(!b||typeof b!=='object'||Array.isArray(b))deny(400,'Object required');return b}
function sessionCookie(res,value,age){res.setHeader('Set-Cookie','gkp_session='+value+'; Path=/api; HttpOnly; SameSite=Strict; Max-Age='+age+(prod?'; Secure':''))}
async function actor(req,d){const m=(req.headers.cookie||'').match(/(?:^|;\s*)gkp_session=([A-Za-z0-9_-]{43})(?:;|$)/);if(!m)deny(401,'Sign in first');const s=await d.collection('sessions').findOne({_id:digest(m[1]),expiresAt:{$gt:new Date()}});if(!s)deny(401,'Session expired');const u=await d.collection('users').findOne({_id:s.uid});if(!u)deny(401,'Session invalid');return {u,s}}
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
 const isAuth=route==='/api/register'||route==='/api/login';if(isAuth&&!authLimit(req.socket.remoteAddress||'unknown'))deny(429,'Too many sign-in attempts');
 const d=await database(), users=d.collection('users'),sessions=d.collection('sessions'),orders=d.collection('orders'),posts=d.collection('posts');
 if(isAuth&&method==='POST'){
  const b=await input(req);if(!handleOK(b.handle)||!passOK(b.password))deny(400,'Use a 3–24 character game handle and a password of 10–128 characters.');
  const handle=b.handle.toLowerCase();
  if(route==='/api/register'){
   if(prod&&!invite)deny(503,'Registration disabled');if(invite&&!equal(b.invite||'',invite))deny(403,'Invalid invitation code');
   const u={handle,password:await hashPassword(b.password),balance:600,deliveries:0,createdAt:new Date()};
   try{const r=await users.insertOne(u);u._id=r.insertedId}catch(e){if(e.code===11000)deny(409,'Handle unavailable');throw e}
   return json(res,201,{user:await issue(d,res,u)});
  }
  const u=await users.findOne({handle});if(!await verifyPassword(b.password,u?.password||'0'.repeat(32)+':'+'0'.repeat(128))||!u)deny(401,'Invalid sign-in');
  return json(res,200,{user:await issue(d,res,u)});
 }
 const {u,s}=await actor(req,d),uid=u._id;
 if(route==='/api/logout'&&method==='POST'){await sessions.deleteOne({_id:s._id});sessionCookie(res,'',0);return json(res,200,{ok:true})}
 if(route==='/api/state'&&method==='GET'){
  const [mine,jobs,feed]=await Promise.all([
   orders.find({$or:[{customer:uid},{rider:uid}]}).sort({createdAt:-1}).limit(50).toArray(),
   orders.find({status:'placed',customer:{$ne:uid}}).sort({createdAt:1}).limit(35).toArray(),
   posts.find({}).sort({createdAt:-1}).limit(60).toArray()
  ]);
  return json(res,200,{user:who(u),catalog:products,orders:mine.map(publicOrder),jobs:jobs.map(publicOrder),posts:feed.map(p=>({id:String(p._id),author:p.author,channel:p.channel,text:p.text,createdAt:p.createdAt,likes:(p.likes||[]).length,liked:(p.likes||[]).some(i=>i.equals(uid)),mine:p.uid.equals(uid)})),save:u.save||null});
 }
 if(route==='/api/posts'&&method==='POST'){
  const b=await input(req),text=bodyText(b.text,280);if(!text||!['social','photos'].includes(b.channel))deny(400,'Invalid post');
  if(await posts.countDocuments({uid,createdAt:{$gt:new Date(Date.now()-60000)}})>=6)deny(429,'Posting too quickly');
  await posts.insertOne({uid,author:u.handle,channel:b.channel,text,likes:[],createdAt:new Date()});return json(res,201,{ok:true});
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
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.anim':'application/octet-stream','.glb':'model/gltf-binary','.png':'image/png'};
const server=http.createServer(async(req,res)=>{try{
 res.setHeader('X-Frame-Options','DENY');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('Permissions-Policy','camera=(), microphone=(), geolocation=()');
 const url=new URL(req.url,'http://localhost');
 if(url.pathname.startsWith('/api/'))return await api(req,res,url);
 if(prod)return json(res,404,{error:'API server'});
 if(req.method!=='GET'&&req.method!=='HEAD')deny(405,'Method not allowed');
 const p=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':decodeURIComponent(url.pathname)));if(!p.startsWith(root+path.sep))deny(404,'Not found');
 if(!(await stat(p).catch(()=>null))?.isFile())deny(404,'Not found');
 const data=await readFile(p);res.writeHead(200,{'Content-Type':mime[path.extname(p)]||'application/octet-stream','X-Content-Type-Options':'nosniff'});res.end(req.method==='HEAD'?null:data);
 }catch(e){if(res.headersSent)return res.end();const status=e.status||500;if(status===500)console.error('Request failed:',e.name);json(res,status,{error:status===500?'Server error':e.message})}});
server.listen(port,'0.0.0.0',()=>console.log('Gorakhpur API listening on '+port));
process.on('SIGTERM',()=>server.close(async()=>{await client?.close();process.exit(0)}));
