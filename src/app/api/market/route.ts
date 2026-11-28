import { NextRequest, NextResponse } from 'next/server';
import { candles, quoteWithProxy, quotes, searchSymbols } from '@/lib/market-data';
export const dynamic = 'force-dynamic';
const valid = /^[A-Za-z0-9/._:-]{1,30}$/;
export async function GET(req: NextRequest) {
 const { searchParams } = new URL(req.url); const symbol = (searchParams.get('symbol') || 'BTC/USD').toUpperCase();
 const mode = searchParams.get('mode') || 'quote';
 if (mode === 'status') return NextResponse.json({ configured: Boolean(process.env.ALPHA_VANTAGE_API_KEY) });
 if (mode === 'search') {const query=(searchParams.get('query')||'').trim().slice(0,80);if(query.length<2)return NextResponse.json({error:'Search needs at least two characters.'},{status:400});try{return NextResponse.json({results:await searchSymbols(query)})}catch(e){return NextResponse.json({error:e instanceof Error?e.message:'Symbol search unavailable.'},{status:503})}}
 if (mode === 'quotes') {
  const symbols=(searchParams.get('symbols')||'').split(',').map(s=>s.trim().toUpperCase()).filter(Boolean);
  if(symbols.length!==1||symbols.some(s=>!valid.test(s)))return NextResponse.json({error:'Alpha Vantage serves one symbol per quote request. Provide exactly one symbol.'},{status:400});
  try{return NextResponse.json({quotes:await quotes(symbols),updatedAt:new Date().toISOString()})}catch(e){return NextResponse.json({error:e instanceof Error?e.message:'Unable to retrieve quotes.'},{status:503})}
 }
 if (!valid.test(symbol)) return NextResponse.json({ error: 'Invalid symbol.' }, { status: 400 });
 try {
  if (mode === 'candles') {
   const interval = searchParams.get('interval') || '1day';
   if (!['1min','5min','15min','30min','1h','4h','1day','1week'].includes(interval)) return NextResponse.json({error:'Unsupported timeframe.'},{status:400});
   const size=searchParams.get('outputsize')||'500';
   try{return NextResponse.json({symbol,interval,candles:await candles(symbol,interval,size)})}catch(error){const proxy=symbol==='NDX'?'QQQ':symbol==='SPX'?'SPY':null;if(!proxy)throw error;return NextResponse.json({symbol,interval,providerSymbol:proxy,candles:await candles(proxy,interval,size)})}
  }
  if (mode === 'quote') return NextResponse.json(await quoteWithProxy(symbol));
  return NextResponse.json({ error: 'Unsupported market-data request.' }, { status: 400 });
 } catch (e) { return NextResponse.json({ error: e instanceof Error ? e.message : 'Unable to retrieve market data.' }, { status: 503 }); }
}
