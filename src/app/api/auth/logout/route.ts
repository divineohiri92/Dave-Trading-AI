import { NextResponse } from 'next/server';
export async function POST(){const response=NextResponse.json({ok:true});response.cookies.set('dave_session','',{httpOnly:true,secure:process.env.APP_URL?.startsWith('https://')??false,sameSite:'lax',path:'/',maxAge:0});return response;}
