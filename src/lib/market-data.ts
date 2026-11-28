export type Candle = { time: number; open: number; high: number; low: number; close: number; volume: number };
export type Quote = { symbol: string; price: number; change: number; percentChange: number; high: number; low: number; timestamp: number; providerSymbol?: string };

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
function normalizeQuote(symbol:string,data:any):Quote{
  if(!data||data.code||data.status==='error')throw new Error(`${symbol}: ${providerError(data)}`);
  const price=Number(data.close??data.price);
  if(!Number.isFinite(price))throw new Error(`${symbol}: provider returned no current price. Check symbol support and your Twelve Data plan.`);
  return {symbol,price,change:Number(data.change),percentChange:Number(data.percent_change),high:Number(data.high),low:Number(data.low),timestamp:Number(data.timestamp)||Math.floor(Date.now()/1000)};
}
export async function quote(symbol: string): Promise<Quote> {
  return normalizeQuote(symbol,await request('/quote',{symbol}));
}
export async function quotes(symbols:string[]):Promise<Record<string,Quote|{error:string}>>{
  const out:Record<string,Quote|{error:string}>={};
  const indices=symbols.filter(s=>s==='NDX'||s==='SPX');const ordinary=symbols.filter(s=>s!=='NDX'&&s!=='SPX');let response:any=null;
  if(ordinary.length){try{response=await request('/quote',{symbol:ordinary.join(',')})}catch{}}
  await Promise.all(ordinary.map(async symbol=>{const raw=response?.[symbol]??response?.[symbol.replace('/','')]??(ordinary.length===1?response:null);try{out[symbol]=normalizeQuote(symbol,raw)}catch(e){try{if(response)throw e;out[symbol]=await quote(symbol)}catch(error){out[symbol]={error:error instanceof Error?error.message:`${symbol}: quote unavailable.`}}}}));
  await Promise.all(indices.map(async index=>{const proxy=index==='NDX'?'QQQ':'SPY';try{out[index]=await quote(index)}catch(indexError){try{const q=await quote(proxy);out[index]={...q,symbol:index,providerSymbol:proxy}}catch{out[index]={error:indexError instanceof Error?`${indexError.message} (ETF fallback ${proxy} also unavailable).`:`${index}: quote unavailable; ${proxy} fallback failed.`}}}}));
  return out;
}
export async function quoteWithProxy(symbol:string):Promise<Quote>{
 try{return await quote(symbol)}catch(error){const proxy=symbol==='NDX'?'QQQ':symbol==='SPX'?'SPY':null;if(!proxy)throw error;const q=await quote(proxy);return {...q,symbol,providerSymbol:proxy}}
}
export async function candles(symbol: string, interval: string, outputsize = '500'): Promise<Candle[]> {
  const data = await request('/time_series', { symbol, interval, outputsize, order: 'ASC' });
  if (!Array.isArray(data.values)) throw new Error('No historical candles were returned for this symbol and timeframe.');
  return data.values.map((v: any) => ({ time: Math.floor(new Date(v.datetime + (v.datetime.length === 10 ? 'T00:00:00Z' : 'Z')).getTime()/1000), open: Number(v.open), high: Number(v.high), low: Number(v.low), close: Number(v.close), volume: Number(v.volume) || 0 })).filter((c: Candle) => Number.isFinite(c.time) && Number.isFinite(c.close));
}
export async function searchSymbols(query:string){const data=await request('/symbol_search',{symbol:query,outputsize:'12'});if(!Array.isArray(data.data))throw new Error('No matching symbols returned by Twelve Data.');return data.data.map((item:any)=>({symbol:String(item.symbol||''),name:String(item.instrument_name||item.name||''),exchange:String(item.exchange||''),country:String(item.country||''),type:String(item.instrument_type||item.type||''),access:String(item.access?.global||'')})).filter((x:any)=>x.symbol);}
export function sma(values: number[], period: number) { return values.map((_, i) => i < period - 1 ? null : values.slice(i-period+1, i+1).reduce((a,b)=>a+b,0)/period); }
export function ema(values: number[], period: number): (number|null)[] {
 const out: (number|null)[] = []; const alpha=2/(period+1); let prev: number|undefined;
 values.forEach((v,i)=>{ if(i===period-1) prev=values.slice(0,period).reduce((a,b)=>a+b,0)/period; else if(i>=period && prev!==undefined) prev=v*alpha+prev*(1-alpha); out.push(prev ?? null); }); return out;
}
