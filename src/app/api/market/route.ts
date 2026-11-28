import { NextRequest, NextResponse } from 'next/server';
import { candles, quote } from '@/lib/market-data';
export const dynamic = 'force-dynamic';
const valid = /^[A-Za-z0-9/._:-]{1,30}$/;
export async function GET(req: NextRequest) {
 const { searchParams } = new URL(req.url); const symbol = (searchParams.get('symbol') || 'BTC/USD').toUpperCase();
 const mode = searchParams.get('mode') || 'quote';
 if (mode === 'status') return NextResponse.json({ configured: Boolean(process.env.TWELVE_DATA_API_KEY) });
 if (!valid.test(symbol)) return NextResponse.json({ error: 'Invalid symbol.' }, { status: 400 });
 try {
  if (mode === 'candles') {
   const interval = searchParams.get('interval') || '1day';
   if (!['1min','5min','15min','30min','1h','4h','1day','1week'].includes(interval)) return NextResponse.json({error:'Unsupported timeframe.'},{status:400});
   return NextResponse.json({ symbol, interval, candles: await candles(symbol, interval, searchParams.get('outputsize') || '500') });
  }
  if (mode === 'quote') return NextResponse.json(await quote(symbol));
  return NextResponse.json({ error: 'Unsupported market-data request.' }, { status: 400 });
 } catch (e) { return NextResponse.json({ error: e instanceof Error ? e.message : 'Unable to retrieve market data.' }, { status: 503 }); }
}
