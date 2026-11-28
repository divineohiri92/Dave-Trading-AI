import { NextRequest,NextResponse } from 'next/server';
import { randomBytes } from 'node:crypto';
import { appUrl,googleCallback } from '@/lib/auth';
export const dynamic='force-dynamic';
export async function GET(_req:NextRequest){
 const clientId=process.env.GOOGLE_CLIENT_ID;
 const clientSecret=process.env.GOOGLE_CLIENT_SECRET;
 if(!clientId||!clientSecret)return NextResponse.redirect(new URL('/auth?auth_error=not_configured',appUrl()));
 const state=randomBytes(32).toString('base64url');
 const url=new URL('https://accounts.google.com/o/oauth2/v2/auth');
 url.searchParams.set('client_id',clientId);url.searchParams.set('redirect_uri',googleCallback());url.searchParams.set('response_type','code');url.searchParams.set('scope','openid email profile');url.searchParams.set('state',state);url.searchParams.set('prompt','select_account');
 const response=NextResponse.redirect(url);
 response.cookies.set('google_oauth_state',state,{httpOnly:true,secure:appUrl().startsWith('https://'),sameSite:'lax',path:'/',maxAge:600});
 return response;
}
