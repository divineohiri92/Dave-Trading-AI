export type Candle = { time: number; open: number; high: number; low: number; close: number; volume: number };
export type Quote = { symbol: string; price: number; change: number; percentChange: number; high: number; low: number; timestamp: number; providerSymbol?: string };

const base = 'https://www.alphavantage.co/query';
const key = () => process.env.ALPHA_VANTAGE_API_KEY;
const fx = (symbol: string) => symbol.split('/');
const commodityFunctions: Record<string, string> = { 'XAU/USD':'GOLD', 'XAG/USD':'SILVER', 'WTI/USD':'WTI', 'BCO/USD':'BRENT', 'NATGAS/USD':'NATURAL_GAS', HG1:'COPPER', 'XPT/USD':'PLATINUM' };
function assertKey() { if (!key()) throw new Error('Live market data is not configured. Add ALPHA_VANTAGE_API_KEY to the server environment.'); }
async function request(params: Record<string, string>) {
  assertKey();
  const url = new URL(base);
  Object.entries({ ...params, apikey: key()! }).forEach(([k, v]) => url.searchParams.set(k, v));
  let response: Response;
  try { response = await fetch(url, { next: { revalidate: 60 } }); }
  catch { throw new Error('Could not reach Alpha Vantage from the server. Check outbound access and try again.'); }
  if (!response.ok) throw new Error(`Alpha Vantage request failed (${response.status}).`);
  const data = await response.json();
  if (data.Note || data.Information || data['Error Message']) throw new Error(data.Note || data.Information || data['Error Message']);
  return data;
}
const unix = (date: string) => Math.floor(new Date(`${date}T00:00:00Z`).getTime() / 1000);
function dailyParams(symbol: string, outputsize = 'compact'): Record<string, string> {
  if (symbol.includes('/')) {
    if (symbol === 'BTC/USD' || symbol === 'ETH/USD') { const [from, to] = fx(symbol); return { function: 'DIGITAL_CURRENCY_DAILY', symbol: from, market: to, outputsize }; }
    const [from, to] = fx(symbol); return { function: 'FX_DAILY', from_symbol: from, to_symbol: to, outputsize };
  }
  return { function: 'TIME_SERIES_DAILY', symbol, outputsize };
}
function buildQuote(symbol: string, price: number, previous: number, high: number, low: number, timestamp: number): Quote {
  const change = price - previous;
  return { symbol, price, change, percentChange: previous ? change / previous * 100 : 0, high, low, timestamp };
}
async function commodityQuote(symbol: string): Promise<Quote> {
  const data = await request({ function: commodityFunctions[symbol] || 'WTI', interval: 'daily' });
  const rows = Array.isArray(data.data) ? data.data : [];
  const valid = rows.filter((r: any) => r.value !== '.' && Number.isFinite(Number(r.value)));
  if (!valid.length) throw new Error(`${symbol}: Alpha Vantage returned no commodity values.`);
  const latest = Number(valid[0].value), prior = Number(valid[1]?.value ?? latest);
  return buildQuote(symbol, latest, prior, latest, latest, unix(valid[0].date));
}
export async function quote(symbol: string): Promise<Quote> {
  if (commodityFunctions[symbol]) return commodityQuote(symbol);
  const data = await request(symbol.includes('/') ? dailyParams(symbol) : { function: 'GLOBAL_QUOTE', symbol });
  if (symbol.includes('/')) {
    const prefix = symbol === 'BTC/USD' || symbol === 'ETH/USD' ? 'Time Series (Digital Currency Daily)' : 'Time Series FX (Daily)';
    const series = data[prefix]; const rows = series ? Object.entries(series) : [];
    if (!rows.length) throw new Error(`${symbol}: unsupported symbol or no Alpha Vantage daily data.`);
    const [date, raw]: any = rows[0]; const values = Object.values(raw as object).map(Number);
    const price = Number(symbol.includes('BTC/') || symbol.includes('ETH/') ? (raw as any)['4a. close (USD)'] : (raw as any)['4. close']);
    const prevRaw: any = rows[1]?.[1]; const previous = Number(symbol.includes('BTC/') || symbol.includes('ETH/') ? prevRaw?.['4a. close (USD)'] : prevRaw?.['4. close']) || price;
    const high = Number(symbol.includes('BTC/') || symbol.includes('ETH/') ? (raw as any)['2a. high (USD)'] : (raw as any)['2. high']) || price;
    const low = Number(symbol.includes('BTC/') || symbol.includes('ETH/') ? (raw as any)['3a. low (USD)'] : (raw as any)['3. low']) || price;
    if (!Number.isFinite(price)) throw new Error(`${symbol}: no current daily price in Alpha Vantage response.`);
    return buildQuote(symbol, price, previous, high, low, unix(date));
  }
  const global = data['Global Quote'];
  if (!global || !global['05. price']) throw new Error(`${symbol}: unsupported symbol or no Alpha Vantage quote.`);
  return { symbol, price:Number(global['05. price']), change:Number(global['09. change']), percentChange:Number.parseFloat(global['10. change percent']) || 0, high:Number(global['03. high']), low:Number(global['04. low']), timestamp:Math.floor(Date.now()/1000) };
}
export async function quotes(symbols: string[]): Promise<Record<string, Quote | {error:string}>> {
  const out: Record<string, Quote | {error:string}> = {};
  // Alpha Vantage uses one API call per symbol. Sequential requests avoid bursting into its rate limits.
  for (const symbol of symbols) {
    const proxy = symbol === 'NDX' ? 'QQQ' : symbol === 'SPX' ? 'SPY' : null;
    try { out[symbol] = await quote(symbol); }
    catch (error) {
      if (proxy) { try { out[symbol] = { ...(await quote(proxy)), symbol, providerSymbol: proxy }; continue; } catch { /* return the original index error below */ } }
      out[symbol] = { error: error instanceof Error ? error.message : `${symbol}: quote unavailable.` };
    }
  }
  return out;
}
export async function quoteWithProxy(symbol: string): Promise<Quote> {
  try { return await quote(symbol); }
  catch (error) { const proxy = symbol === 'NDX' ? 'QQQ' : symbol === 'SPX' ? 'SPY' : null; if (!proxy) throw error; return { ...(await quote(proxy)), symbol, providerSymbol: proxy }; }
}
export async function candles(symbol: string, interval: string, outputsize = 'compact'): Promise<Candle[]> {
  const mapping: Record<string,string> = { '1min':'1min', '5min':'5min', '15min':'15min', '30min':'30min', '1h':'60min', '4h':'60min', '1day':'daily', '1week':'weekly' };
  if (commodityFunctions[symbol]) {
    const data = await request({ function: commodityFunctions[symbol], interval: 'daily' });
    return (data.data || []).filter((v:any)=>v.value!=='.').map((v:any)=>({time:unix(v.date),open:Number(v.value),high:Number(v.value),low:Number(v.value),close:Number(v.value),volume:0})).filter((v:Candle)=>Number.isFinite(v.close)).reverse();
  }
  let params: Record<string,string>;
  if (symbol.includes('/')) {
    if (symbol.startsWith('BTC/') || symbol.startsWith('ETH/')) { const [from,to]=fx(symbol); params={function:'DIGITAL_CURRENCY_DAILY',symbol:from,market:to}; }
    else { const [from,to]=fx(symbol); params={function:'FX_DAILY',from_symbol:from,to_symbol:to}; }
  } else params = symbol === 'NDX' || symbol === 'SPX' ? dailyParams(symbol) : mapping[interval] === 'daily' || mapping[interval] === 'weekly' ? {function:mapping[interval]==='weekly'?'TIME_SERIES_WEEKLY':'TIME_SERIES_DAILY',symbol} : {function:'TIME_SERIES_INTRADAY',symbol,interval:mapping[interval]||'60min'};
  const data = await request({...params, outputsize});
  const title = Object.keys(data).find(k=>k.startsWith('Time Series'));
  const series = title ? data[title] : null;
  if (!series) throw new Error(`${symbol}: Alpha Vantage returned no historical candles for this interval.`);
  return Object.entries(series).map(([date, raw]:any)=>{
    const r:any=raw; const value=(prefix:string)=>Number(Object.entries(r).find(([k])=>k.startsWith(prefix))?.[1]);
    const close=value('4. close') || value('4a. close');
    return {time:date.length===10?unix(date):Math.floor(new Date(date.replace(' ','T')+'Z').getTime()/1000),open:value('1. open')||value('1a. open'),high:value('2. high')||value('2a. high'),low:value('3. low')||value('3a. low'),close,volume:value('5. volume')||0};
  }).filter((c:Candle)=>Number.isFinite(c.time)&&Number.isFinite(c.close)).reverse();
}
export async function searchSymbols(query: string) {
  const data = await request({ function: 'SYMBOL_SEARCH', keywords: query });
  if (!Array.isArray(data.bestMatches)) throw new Error('No matching symbols returned by Alpha Vantage.');
  return data.bestMatches.map((item:any)=>({symbol:String(item['1. symbol']||''),name:String(item['2. name']||''),exchange:String(item['4. region']||''),country:String(item['4. region']||''),type:String(item['3. type']||''),access:''})).filter((x:any)=>x.symbol);
}
export function sma(values: number[], period: number) { return values.map((_, i) => i < period - 1 ? null : values.slice(i-period+1, i+1).reduce((a,b)=>a+b,0)/period); }
export function ema(values: number[], period: number): (number|null)[] { const out:(number|null)[]=[];const alpha=2/(period+1);let prev:number|undefined;values.forEach((v,i)=>{if(i===period-1)prev=values.slice(0,period).reduce((a,b)=>a+b,0)/period;else if(i>=period&&prev!==undefined)prev=v*alpha+prev*(1-alpha);out.push(prev??null)});return out;}
