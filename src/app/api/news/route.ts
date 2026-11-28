import { NextRequest, NextResponse } from 'next/server';
export const dynamic='force-dynamic';
export async function GET(req:NextRequest){
 const token=process.env.MARKETAUX_API_KEY;if(!token)return NextResponse.json({error:'News is not configured. Add MARKETAUX_API_KEY to the server environment.'},{status:503});
 const symbol=(new URL(req.url).searchParams.get('symbol')||'BTC').replace(/[^a-zA-Z0-9,.-]/g,'').slice(0,60);
 try{const url=new URL('https://api.marketaux.com/v1/news/all');url.searchParams.set('symbols',symbol);url.searchParams.set('filter_entities','true');url.searchParams.set('language','en');url.searchParams.set('limit','8');url.searchParams.set('api_token',token);const res=await fetch(url,{next:{revalidate:300}});const data=await res.json();if(!res.ok||data.error)return NextResponse.json({error:data.error?.message||data.message||'Marketaux news request failed.'},{status:res.status===429?429:503});const articles=(data.data||[]).map((x:any)=>({uuid:x.uuid,title:x.title,description:x.description,url:x.url,source:x.source,publishedAt:x.published_at,imageUrl:x.image_url,sentiment:x.entities?.[0]?.sentiment_score??null}));return NextResponse.json({symbol,articles});}catch{return NextResponse.json({error:'Could not reach Marketaux from the server.'},{status:503});}
}
