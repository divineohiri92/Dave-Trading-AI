import { createHmac, timingSafeEqual } from 'node:crypto';
export type User={sub:string;name:string;email:string;picture?:string;exp:number};
export const appUrl=()=> (process.env.APP_URL||'http://localhost:3000').replace(/\/$/,'');
export const googleCallback=()=>`${appUrl()}/api/auth/google/callback`;
const encode=(value:string)=>Buffer.from(value).toString('base64url');
function signature(value:string){const secret=process.env.AUTH_SECRET;if(!secret)throw new Error('AUTH_SECRET is not configured.');return createHmac('sha256',secret).update(value).digest('base64url');}
export function signSession(user:Omit<User,'exp'>){const payload=encode(JSON.stringify({...user,exp:Math.floor(Date.now()/1000)+60*60*24*7}));return `${payload}.${signature(payload)}`;}
export function verifySession(token?:string|null):User|null{if(!token)return null;try{const [payload,sig]=token.split('.');if(!payload||!sig)return null;const expected=Buffer.from(signature(payload));const actual=Buffer.from(sig);if(expected.length!==actual.length||!timingSafeEqual(expected,actual))return null;const user=JSON.parse(Buffer.from(payload,'base64url').toString()) as User;if(!user.exp||user.exp<Math.floor(Date.now()/1000)||!user.sub||!user.email)return null;return user;}catch{return null;}}
