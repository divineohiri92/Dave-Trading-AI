import { NextRequest,NextResponse } from 'next/server';
import { appUrl,googleCallback,signSession } from '@/lib/auth';
export const dynamic='force-dynamic';
function fail(code:string,reason?:string){const target=new URL('/auth',appUrl());target.searchParams.set('auth_error',code);if(reason)target.searchParams.set('reason',reason);const response=NextResponse.redirect(target);response.cookies.delete('google_oauth_state');return response;}
function tokenFailureReason(error:unknown):string|undefined{
 const value=String(error||'').toLowerCase();
 if(value.includes('invalid_client'))return 'invalid_client';
 if(value.includes('invalid_grant'))return 'invalid_grant';
 if(value.includes('redirect_uri_mismatch'))return 'redirect_uri_mismatch';
 if(value.includes('unauthorized_client'))return 'unauthorized_client';
 return undefined;
}
export async function GET(req:NextRequest){
 const clientId=process.env.GOOGLE_CLIENT_ID,clientSecret=process.env.GOOGLE_CLIENT_SECRET;
 if(!clientId||!clientSecret)return fail('not_configured');
 const {searchParams}=new URL(req.url),code=searchParams.get('code'),state=searchParams.get('state'),saved=req.cookies.get('google_oauth_state')?.value;
 if(searchParams.get('error'))return fail('cancelled');
 if(!code||!state||!saved||state!==saved)return fail('state_mismatch');
 try{
  const tokenRes=await fetch('https://oauth2.googleapis.com/token',{method:'POST',headers:{'content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams({code,client_id:clientId,client_secret:clientSecret,redirect_uri:googleCallback(),grant_type:'authorization_code'})});
  const tokens=await tokenRes.json();
  if(!tokenRes.ok||!tokens.access_token)return fail('token_exchange',tokenFailureReason(tokens.error));
  const profileRes=await fetch('https://openidconnect.googleapis.com/v1/userinfo',{headers:{authorization:`Bearer ${tokens.access_token}`}});
  const profile=await profileRes.json();
  if(!profileRes.ok||!profile.sub||!profile.email||profile.email_verified!==true)return fail('profile_verification');
  const token=signSession({sub:String(profile.sub),name:String(profile.name||profile.email),email:String(profile.email),...(profile.picture?{picture:String(profile.picture)}:{})});
  const response=NextResponse.redirect(new URL('/',appUrl()));
  response.cookies.set('dave_session',token,{httpOnly:true,secure:appUrl().startsWith('https://'),sameSite:'lax',path:'/',maxAge:60*60*24*7});response.cookies.delete('google_oauth_state');return response;
 }catch{return fail('oauth_failed');}
}
