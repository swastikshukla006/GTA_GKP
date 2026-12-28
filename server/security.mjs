import { scrypt, randomBytes, timingSafeEqual, createHash } from 'node:crypto';
import { promisify } from 'node:util';
const derive=promisify(scrypt);
export const token=()=>randomBytes(32).toString('base64url');
export const digest=v=>createHash('sha256').update(v).digest('hex');
export const equal=(a,b)=>{const x=Buffer.from(String(a)),y=Buffer.from(String(b));return x.length===y.length&&timingSafeEqual(x,y)};
export async function hashPassword(password){const salt=randomBytes(16).toString('hex');return salt+':'+(await derive(password,salt,64)).toString('hex')}
export async function verifyPassword(password,stored){if(typeof stored!=='string'||!/^([a-f0-9]{32}):([a-f0-9]{128})$/.test(stored))return false;const [salt,key]=stored.split(':');return equal((await derive(password,salt,64)).toString('hex'),key)}
export const handleOK=v=>typeof v==='string'&&/^[a-zA-Z0-9_]{3,24}$/.test(v);
export const passOK=v=>typeof v==='string'&&v.length>=10&&v.length<=128;
export const bodyText=(v,max)=>typeof v==='string'&&v.trim().length>0&&v.trim().length<=max?v.trim():null;
export const cleanId=v=>typeof v==='string'&&/^[0-9a-f]{24}$/.test(v);
export function rateLimiter(max,windowMs){const m=new Map();return key=>{const now=Date.now();if(m.size>10000)for(const [k,v] of m){if(v.end<=now)m.delete(k)}let v=m.get(key);if(!v||v.end<=now){if(m.size>=20000)return false;v={n:0,end:now+windowMs};m.set(key,v)}return ++v.n<=max}}
