export type Candle = { time: number; open: number; high: number; low: number; close: number; volume: number };
export type Quote = { symbol: string; price: number; change: number; percentChange: number; high: number; low: number; timestamp: number; providerSymbol?: string };

const chartBase = 'https://query1.finance.yahoo.com/v8/finance/chart/';
const symbolAliases: Record<string, string> = {
  'BTC/USD':'BTC-USD','ETH/USD':'ETH-USD',
  'EUR/USD':'EURUSD=X','GBP/USD':'GBPUSD=X','USD/JPY':'JPY=X','AUD/USD':'AUDUSD=X','USD/CAD':'CAD=X','USD/CHF':'CHF=X','NZD/USD':'NZDUSD=X','EUR/JPY':'EURJPY=X','GBP/JPY':'GBPJPY=X','EUR/GBP':'EURGBP=X','USD/NGN':'NGN=X',
  'XAU/USD':'GC=F','XAG/USD':'SI=F','WTI/USD':'CL=F','BCO/USD':'BZ=F','NATGAS/USD':'NG=F',HG1:'HG=F','XPT/USD':'PL=F',
  NDX:'^NDX',SPX:'^GSPC'
};
const yahooSymbol = (symbol: string) => symbolAliases[symbol] || symbol;
const unix = (date: string) => Math.floor(new Date(`${date}T00:00:00Z`).getTime()/1000);

async function chart(symbol: string, params: Record<string,string>) {
  const url = new URL(encodeURIComponent(yahooSymbol(symbol)), chartBase);
  Object.entries(params).forEach(([k,v])=>url.searchParams.set(k,v));
  let response: Response;
  try { response = await fetch(url,{headers:{'User-Agent':'Mozilla/5.0 DaveTradingAI/1.0','Accept':'application/json'},next:{revalidate:60}}); }
  catch { throw new Error('Could not reach Yahoo Finance from the server. Try again later.'); }
  if (!response.ok) throw new Error(`Yahoo Finance request failed (${response.status}).`);
  const data = await response.json();
  const result = data?.chart?.result?.[0];
  const providerError = data?.chart?.error;
  if(providerError) throw new Error(providerError.description||`${symbol}: Yahoo Finance has no data for this instrument.`);
  if(!result) throw new Error(`${symbol}: Yahoo Finance returned no data for this symbol.`);
  return result;
}
function quoteFrom(result:any, symbol:string):Quote {
  const timestamps:number[]=result.timestamp||[];
  const prices:number[]|undefined=result.indicators?.quote?.[0]?.close;
  const highs:number[]|undefined=result.indicators?.quote?.[0]?.high;
  const lows:number[]|undefined=result.indicators?.quote?.[0]?.low;
  const numeric=(value:any)=>value===null||value===undefined?NaN:Number(value);
  const valid=timestamps.map((time,i)=>({time,price:numeric(prices?.[i]),high:numeric(highs?.[i]),low:numeric(lows?.[i])})).filter(x=>Number.isFinite(x.price));
  if(!valid.length) throw new Error(`${symbol}: Yahoo Finance returned no current quote.`);
  const last=valid.at(-1)!;const prev=valid.at(-2)?.price??Number(result.meta?.chartPreviousClose??result.meta?.previousClose??last.price);
  const change=last.price-prev;
  const dayHigh=Number(result.meta?.regularMarketDayHigh),dayLow=Number(result.meta?.regularMarketDayLow);
  return {symbol,price:last.price,change,percentChange:prev?change/prev*100:0,high:Number.isFinite(dayHigh)?dayHigh:Number.isFinite(last.high)?last.high:last.price,low:Number.isFinite(dayLow)?dayLow:Number.isFinite(last.low)?last.low:last.price,timestamp:last.time};
}
export async function quote(symbol:string):Promise<Quote>{
 try{return quoteFrom(await chart(symbol,{range:'1d',interval:'1m'}),symbol)}
 catch{return quoteFrom(await chart(symbol,{range:'5d',interval:'1d',events:'div,splits'}),symbol)}
}
export async function quotes(symbols:string[]):Promise<Record<string,Quote|{error:string}>>{
 const out:Record<string,Quote|{error:string}>={};
 for(const symbol of symbols){
  const proxy=symbol==='NDX'?'QQQ':symbol==='SPX'?'SPY':null;
  try{if(proxy){const q=await quote(proxy);out[symbol]={...q,symbol,providerSymbol:proxy}}else out[symbol]=await quote(symbol)}
  catch(e){out[symbol]={error:e instanceof Error?e.message:`${symbol}: Yahoo Finance quote unavailable.`}}
 }
 return out;
}
export async function quoteWithProxy(symbol:string):Promise<Quote>{
 if(symbol==='NDX'||symbol==='SPX'){const proxy=symbol==='NDX'?'QQQ':'SPY';return {...await quote(proxy),symbol,providerSymbol:proxy};}
 return quote(symbol);
}
function rangeFor(interval:string,outputsize:string){
 if(interval==='1min')return '7d';
 if(['5min','15min','30min','1h','4h'].includes(interval))return outputsize==='500'?'730d':'60d';
 if(interval==='1week')return '10y';
 return outputsize==='500'?'2y':'1y';
}
export async function candles(symbol:string,interval:string,outputsize='500'):Promise<Candle[]>{
 const yahooInterval:Record<string,string>={'1min':'1m','5min':'5m','15min':'15m','30min':'30m','1h':'60m','4h':'60m','1day':'1d','1week':'1wk'};
 const result=await chart(symbol,{range:rangeFor(interval,outputsize),interval:yahooInterval[interval]||'1d'});
 const timestamps:number[]=result.timestamp||[];const q=result.indicators?.quote?.[0];
 let data:Candle[]=timestamps.map((time:number,i:number)=>({time,open:Number(q?.open?.[i]),high:Number(q?.high?.[i]),low:Number(q?.low?.[i]),close:Number(q?.close?.[i]),volume:Number(q?.volume?.[i])||0})).filter((c:Candle)=>[c.time,c.open,c.high,c.low,c.close].every(Number.isFinite));
 if(interval==='4h'){
  const groups=new Map<number,Candle>();
  for(const candle of data){const start=Math.floor(candle.time/(4*3600))*(4*3600),group=groups.get(start);if(!group)groups.set(start,{...candle,time:start});else{group.high=Math.max(group.high,candle.high);group.low=Math.min(group.low,candle.low);group.close=candle.close;group.volume+=candle.volume}}
  data=[...groups.values()];
 }
 return data;
}
export async function searchSymbols(query:string){
 const url=new URL('https://query1.finance.yahoo.com/v1/finance/search');url.searchParams.set('q',query);url.searchParams.set('quotesCount','12');url.searchParams.set('newsCount','0');
 let response:Response;try{response=await fetch(url,{headers:{'User-Agent':'Mozilla/5.0 DaveTradingAI/1.0','Accept':'application/json'},next:{revalidate:300}})}catch{throw new Error('Could not reach Yahoo Finance search. Try again later.')}
 if(!response.ok)throw new Error(`Yahoo Finance search failed (${response.status}).`);
 const data=await response.json();if(!Array.isArray(data.quotes))throw new Error('No matching symbols returned by Yahoo Finance.');
 return data.quotes.map((item:any)=>({symbol:String(item.symbol||''),name:String(item.shortname||item.longname||item.symbol||''),exchange:String(item.exchange||''),country:String(item.market||''),type:String(item.quoteType||''),access:''})).filter((x:any)=>x.symbol);
}
export function sma(values:number[],period:number){return values.map((_,i)=>i<period-1?null:values.slice(i-period+1,i+1).reduce((a,b)=>a+b,0)/period)}
export function ema(values:number[],period:number):(number|null)[]{const out:(number|null)[]=[];const alpha=2/(period+1);let prev:number|undefined;values.forEach((v,i)=>{if(i===period-1)prev=values.slice(0,period).reduce((a,b)=>a+b,0)/period;else if(i>=period&&prev!==undefined)prev=v*alpha+prev*(1-alpha);out.push(prev??null)});return out;}
