export type Candle = { time: number; open: number; high: number; low: number; close: number; volume: number };
export type Quote = { symbol: string; price: number; change: number; percentChange: number; high: number; low: number; timestamp: number };

const base = 'https://api.twelvedata.com';
function key() { return process.env.TWELVE_DATA_API_KEY; }
function providerError(data: any): string {
  if (!key()) return 'Live market data is not configured. Add TWELVE_DATA_API_KEY to your server environment.';
  return data?.message || data?.status || 'Market data provider returned an unexpected response.';
}
async function request(path: string, params: Record<string, string>) {
  if (!key()) throw new Error(providerError(null));
  const url = new URL(path, base);
  Object.entries({ ...params, apikey: key()! }).forEach(([k, v]) => url.searchParams.set(k, v));
  let res: Response;
  try { res = await fetch(url, { next: { revalidate: 30 } }); }
  catch { throw new Error('Could not reach Twelve Data from the server. Check outbound network access and try again.'); }
  if (!res.ok) throw new Error(`Twelve Data request failed (${res.status}).`);
  const data = await res.json();
  if (data.status === 'error' || data.code) throw new Error(providerError(data));
  return data;
}
export async function quote(symbol: string): Promise<Quote> {
  const data = await request('/quote', { symbol });
  return { symbol, price: Number(data.close), change: Number(data.change), percentChange: Number(data.percent_change), high: Number(data.high), low: Number(data.low), timestamp: Number(data.timestamp) || Math.floor(Date.now()/1000) };
}
export async function candles(symbol: string, interval: string, outputsize = '500'): Promise<Candle[]> {
  const data = await request('/time_series', { symbol, interval, outputsize, order: 'ASC' });
  if (!Array.isArray(data.values)) throw new Error('No historical candles were returned for this symbol and timeframe.');
  return data.values.map((v: any) => ({ time: Math.floor(new Date(v.datetime + (v.datetime.length === 10 ? 'T00:00:00Z' : 'Z')).getTime()/1000), open: Number(v.open), high: Number(v.high), low: Number(v.low), close: Number(v.close), volume: Number(v.volume) || 0 })).filter((c: Candle) => Number.isFinite(c.time) && Number.isFinite(c.close));
}
export function sma(values: number[], period: number) { return values.map((_, i) => i < period - 1 ? null : values.slice(i-period+1, i+1).reduce((a,b)=>a+b,0)/period); }
export function ema(values: number[], period: number): (number|null)[] {
 const out: (number|null)[] = []; const alpha=2/(period+1); let prev: number|undefined;
 values.forEach((v,i)=>{ if(i===period-1) prev=values.slice(0,period).reduce((a,b)=>a+b,0)/period; else if(i>=period && prev!==undefined) prev=v*alpha+prev*(1-alpha); out.push(prev ?? null); }); return out;
}
