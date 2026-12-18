import { TinyLSTM } from "./tiny-lstm.js";
import { createUnrollGraph } from "./unroll-graph.js";
const $=id=>document.getElementById(id);
const C={symbol:"BTCUSDT",interval:"1s",effectiveInterval:"1s",limit:300,window:20,horizon:20,epochs:30,lr:.005,buy:.0005,sell:-.0005,initial:10000,fee:.001};
const MS={"1s":1000,"1m":60000,"5m":300000,"15m":900000,"1h":3600000};
const S={price:0,prev:0,close:0,prices:[],trades:[],usdt:10000,btc:0,connected:false,bot:false,model:new TinyLSTM(),norm:null,trained:null,forecast:[],move:0,signal:"HOLD",last:null,candles:[],predictions:new Map(),scored:[],busy:false,lastTradeCandle:null};
const money=n=>new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"}).format(Number.isFinite(n)?n:0);
const num=(n,d=2)=>Number(n).toLocaleString("en-US",{minimumFractionDigits:d,maximumFractionDigits:d});
const time=t=>new Date(t).toLocaleTimeString();
$("clock").textContent="--:--:-- UTC";setInterval(()=>$("clock").textContent=new Date().toISOString().slice(11,19)+" UTC",1000);
function equity(){return S.usdt+S.btc*(S.price||S.close||0)}
function wallet(){
 const e=equity(),p=e-10000,q=Number($("order-size").value)||.01,px=S.close;
 $("equity").textContent=money(e);$("usdt").textContent=money(S.usdt);$("btc").textContent=num(S.btc,6);
 $("pnl").textContent=(p>=0?"+":"−")+money(Math.abs(p));$("pnl").className="metric-value "+(p>0?"positive":p<0?"negative":"");
 $("equity-change").textContent=(p>=0?"+":"")+num(p/10000*100,2)+"%";
 $("equity-change").className="neutral-tag "+(p>0?"positive":p<0?"negative":"");
 $("notional").textContent=px?money(px*q):"—";$("position-state").textContent=S.btc>0?"HOLDING BTC":"HOLDING CASH";
 $("execution-price").textContent=px?money(px):"Waiting for candle close";
 $("execution-price-time").textContent=S.candles.length?"CLOSED "+time(S.candles.at(-1).time):"NO CLOSED CANDLE";
 $("buy-btn").disabled=!px||S.usdt<px*q*(1+C.fee);$("sell-btn").disabled=!px||S.btc<q;
}
function setConnection(ok){S.connected=ok;$("connection-label").textContent=ok?"Live trade stream connected":"Live trade stream reconnecting";$("live-feed-state").textContent=ok?"LIVE STREAM":"RECONNECTING";$("live-feed-state").className="feed-pill "+(ok?"ready":"error");}
function livePrice(p){
 if(!Number.isFinite(p)||p<=0)return;S.prev=S.price;S.price=p;S.prices.push(p);if(S.prices.length>180)S.prices.shift();
 $("market-price").textContent=money(p);let d=S.prev?(p/S.prev-1)*100:0;
 $("market-change").textContent=S.prev?(d>=0?"+":"")+num(d,3)+"% from previous tick":"Live price";
 $("market-change").className="price-change "+(d>0?"positive":d<0?"negative":"");$("last-update").textContent=time(Date.now());$("live-feed-state").textContent="LIVE TICK";$("live-feed-state").className="feed-pill ready";wallet();
}
function connect(){
 try{const ws=new WebSocket("wss://stream.binance.com:9443/ws/btcusdt@trade");
 ws.onopen=()=>setConnection(true);ws.onmessage=e=>{try{const x=JSON.parse(e.data);livePrice(+x.p)}catch(_){}};
 ws.onerror=()=>setConnection(false);ws.onclose=()=>{setConnection(false);setTimeout(connect,3500)};S.socket=ws;
 }catch(_){setConnection(false);setTimeout(connect,5000)}
}
async function candles(){
 // Request a historical window ending safely before the exchange's current time.
 // If the selected interval is unavailable on a public endpoint, fall back to 1m.
 const hosts=["https://data-api.binance.vision","https://api.binance.com"];
 const intervals=C.interval==="1s"?["1s","1m"]: [C.interval];
 const failures=[];
 for(const interval of intervals){
  const params=new URLSearchParams({symbol:C.symbol,interval,limit:String(C.limit),endTime:String(Date.now()-2500)});
  for(const host of hosts){
   const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),10000);
   try{
    const response=await fetch(host+"/api/v3/klines?"+params.toString(),{cache:"no-store",signal:controller.signal});
    const body=await response.text();
    if(!response.ok)throw Error("HTTP "+response.status+(body?" · "+body.slice(0,120):""));
    let rows;try{rows=JSON.parse(body)}catch(_){throw Error("Invalid JSON response")}
    if(!Array.isArray(rows))throw Error(rows?.msg||"Unexpected candle response");
    const parsed=rows.filter(x=>Array.isArray(x)&&x.length>=7&&Number(x[6])<Date.now()-250)
     .map(x=>({time:Number(x[0]),open:Number(x[1]),high:Number(x[2]),low:Number(x[3]),close:Number(x[4]),closeTime:Number(x[6])}))
     .filter(x=>Number.isFinite(x.time)&&Number.isFinite(x.close)&&x.close>0);
    if(parsed.length<C.window+3)throw Error("Only "+parsed.length+" completed "+interval+" candles returned; "+(C.window+3)+" are required");
    C.effectiveInterval=interval;
    $("timeframe-select").value=C.interval;
    $("effective-interval").textContent=interval===C.interval?interval.toUpperCase():interval.toUpperCase()+" FALLBACK";
    $("candle-feed-state").textContent="HISTORY READY";
    $("candle-feed-state").className="feed-pill ready";
    $("candle-feed-detail").textContent=parsed.length+" closed candles · "+interval+" interval · "+host.replace("https://","");
    return parsed;
   }catch(error){
    failures.push(interval+" @ "+host.replace("https://","")+": "+(error.name==="AbortError"?"timeout":error.message));
   }finally{clearTimeout(timer)}
  }
 }
 $("candle-feed-state").textContent="HISTORY UNAVAILABLE";
 $("candle-feed-state").className="feed-pill error";
 throw Error("Historical candle feed unavailable. "+failures.join(" | "));
}
function resetModel(){S.model=new TinyLSTM();S.norm=null;S.trained=null;S.forecast=[];S.last=null;S.predictions.clear();S.scored=[];S.lastTradeCandle=null;$("model-run-state").textContent="WAITING FOR DATA";$("model-run-state").className="feed-pill";$("model-empty").hidden=false;$("graph-empty").hidden=false;for(const k of ["f","i","c","o"]){$("gate-"+k).textContent="—";$("gate-"+k+"-bar").style.width="0%"}for(const k of ["x","cell","hidden","y"])$("state-"+k).textContent="—";graph.clear();}
function train(cs){
 if(cs.length<C.window+3)throw Error("Waiting for enough closed candles.");
 const last=cs.at(-1);if(last.time===S.trained)return false;
 const close=cs.map(x=>x.close),rets=close.slice(1).map((x,i)=>x/close[i]-1);
 if(!S.norm){const mean=rets.reduce((a,b)=>a+b,0)/rets.length,variance=rets.reduce((a,b)=>a+(b-mean)**2,0)/rets.length;S.norm={mean,std:Math.sqrt(variance)||1e-9}}
 const {mean,std}=S.norm,z=rets.map(x=>(x-mean)/std),samples=[];
 for(let i=0;i+C.window<z.length;i++)samples.push({x:z.slice(i,i+C.window),y:z[i+C.window]});
 for(let e=0;e<C.epochs;e++)for(const x of samples)S.model.trainStep(x.x,x.y,C.lr);
 const seq=z.slice(-C.window),first=S.model.forward(seq);let px=close.at(-1);const future=[];
 const add=r=>{px*=1+r*std+mean;future.push(px)};
 add(first.yPred);seq.push(first.yPred);seq.shift();
 for(let i=1;i<C.horizon;i++){const y=S.model.forward(seq).yPred;add(y);seq.push(y);seq.shift()}
 S.trained=last.time;S.forecast=future;S.close=last.close;S.move=(future.at(-1)/last.close-1)*100;
 S.signal=S.move>=C.buy*100?"BUY":S.move<=C.sell*100?"SELL":"HOLD";
 S.predictions.set(last.time+MS[C.effectiveInterval],future[0]);
 while(S.predictions.size>1500)S.predictions.delete(S.predictions.keys().next().value);
 const f=first.cache.at(-1);
 S.last={...f,x:seq.at(-1),yNorm:first.yPred,cache:first.cache,closes:close.slice(-C.window),windows:samples.length};
 modelUI(last,samples.length);return true;
}
function modelUI(last,samples){
 $("model-status-label").textContent="MODEL ACTIVE";$("model-status").classList.add("active");$("model-run-state").textContent="FORWARD PASS COMPLETE";$("model-run-state").className="feed-pill ready";$("model-empty").hidden=true;
 $("signal-word").textContent=S.signal;$("signal-word").className="signal-word "+S.signal.toLowerCase();
 $("signal-arrow").textContent=S.signal==="BUY"?"↗":S.signal==="SELL"?"↘":"—";
 $("signal-caption").textContent="20-step projection · "+(S.move>=0?"+":"")+num(S.move,3)+"%";
 $("forecast").textContent=(S.move>=0?"+":"")+num(S.move,3)+"%";$("confidence").textContent="Not calibrated";
 $("model-detail").textContent=samples+" training windows · 30 epochs · "+C.effectiveInterval+" candles";
 $("forecast-detail").textContent="Endpoint "+money(S.forecast.at(-1))+" · last closed "+money(last.close);
 $("signal-note-text").textContent="Experimental forecast; not a validated trading recommendation. Confidence is not calibrated.";
 gates();drawChart();wallet();
}
function gates(){
 if(!S.last)return;const n=S.last;
 for(const [k,v] of Object.entries({f:n.f,i:n.i,c:n.cTilde,o:n.o})){
  $("gate-"+k).textContent=num(v,3);$("gate-"+k+"-bar").style.width=Math.min(100,k==="c"?Math.abs(v)*50+50:v*100)+"%";
 }
 $("state-x").textContent=num(n.x,3);$("state-cell").textContent=num(n.c,3);
 $("state-hidden").textContent=num(n.h,3);$("state-y").textContent=num(n.yNorm,3);
 graph.update(n.cache,n.yNorm,n.closes);$("graph-empty").hidden=true;
}
function drawChart(){
 const c=$("price-chart"),r=c.getBoundingClientRect(),d=window.devicePixelRatio||1;
 if(!r.width||!r.height)return;
 c.width=Math.round(r.width*d);c.height=Math.round(r.height*d);
 const x=c.getContext("2d");x.setTransform(d,0,0,d,0,0);
 const css=getComputedStyle(document.documentElement),color=name=>css.getPropertyValue(name).trim();
 const hist=S.candles.slice(-90).map(v=>v.close),fut=S.forecast,all=[...hist,...fut];
 x.clearRect(0,0,r.width,r.height);
 const line=color("--line")||"#263852",accent=color("--accent")||"#55d9f5",blue=color("--blue")||"#a99bff",muted=color("--muted")||"#9aacc3";
 for(let i=0;i<4;i++){const y=8+i*(r.height-20)/3;x.beginPath();x.strokeStyle=line;x.setLineDash([3,5]);x.moveTo(0,y);x.lineTo(r.width,y);x.stroke()}
 x.setLineDash([]);
 if(all.length<2)return;
 let lo=Math.min(...all),hi=Math.max(...all),pad=(hi-lo)*.18||1;lo-=pad;hi+=pad;
 const yy=v=>r.height-10-(v-lo)/(hi-lo)*(r.height-20),xx=i=>i/Math.max(1,all.length-1)*r.width;
 if(hist.length){
  x.beginPath();hist.forEach((v,i)=>i?x.lineTo(xx(i),yy(v)):x.moveTo(xx(i),yy(v)));
  x.strokeStyle=accent;x.lineWidth=2;x.lineJoin="round";x.lineCap="round";x.stroke();
  const lastX=xx(hist.length-1),lastY=yy(hist.at(-1));
  if(fut.length){
   x.beginPath();x.moveTo(lastX,lastY);fut.forEach((v,i)=>x.lineTo(xx(hist.length+i),yy(v)));
   x.strokeStyle=blue;x.lineWidth=2;x.setLineDash([5,4]);x.stroke();x.setLineDash([]);
   x.beginPath();x.strokeStyle=blue;x.lineWidth=1;x.setLineDash([2,5]);x.moveTo(lastX,8);x.lineTo(lastX,r.height-10);x.stroke();x.setLineDash([]);
   x.beginPath();x.fillStyle=accent;x.arc(lastX,lastY,3.5,0,Math.PI*2);x.fill();
   const endX=xx(all.length-1),endY=yy(fut.at(-1));x.beginPath();x.fillStyle=blue;x.arc(endX,endY,3.5,0,Math.PI*2);x.fill();
   x.font="9px 'DM Mono',monospace";x.fillStyle=muted;x.textAlign="left";x.fillText("NOW",Math.min(lastX+6,r.width-36),14);
   x.textAlign="right";x.fillText("20-STEP",r.width-5,14);
  }else{x.beginPath();x.fillStyle=accent;x.arc(lastX,lastY,3.5,0,Math.PI*2);x.fill()}
 }
 $("axis-top").textContent=num(hi,0);$("axis-mid").textContent=num((hi+lo)/2,0);$("axis-bottom").textContent=num(lo,0);
 $("chart-empty").style.display=hist.length?"none":"grid";
}
function predictionMetrics(cs){
 for(let i=1;i<cs.length;i++){let p=S.predictions.get(cs[i].time);if(p!=null&&!S.scored.some(x=>x.time===cs[i].time))S.scored.push({time:cs[i].time,p,actual:cs[i].close,base:cs[i-1].close})}
 if(!S.scored.length){$("prediction-check").textContent="Out-of-sample check: waiting for next candle close.";return}
 const m=k=>S.scored.reduce((a,x)=>a+Math.abs(x[k]-x.actual)/x.actual,0)/S.scored.length*100;
 $("prediction-check").textContent=S.scored.length+" evaluated · LSTM MAPE "+num(m("p"),4)+"% · repeat-close baseline "+num(m("base"),4)+"%.";
}
function tradesUI(){
 const b=$("trade-rows");b.innerHTML=S.trades.length?S.trades.slice(0,40).map(t=>`<tr><td>${t.time}</td><td class="${t.side==="BUY"?"type-buy":"type-sell"}">${t.side}</td><td>${money(t.price)}</td><td>${num(t.qty,6)}</td><td>${t.move>=0?"+":""}${num(t.move,3)}%</td><td>${money(t.fee)}</td><td><span class="source-tag">${t.source==="BOT"?"AUTO":"MANUAL"}</span></td><td>${money(t.usdt)}</td><td>${num(t.btc,6)}</td></tr>`).join(""):'<tr class="empty-row"><td colspan="9">No simulated orders yet. Start the bot or place a manual paper order.</td></tr>';
 $("trade-count").textContent=S.trades.length+" RECORDS";
 $("clear-history").disabled=!S.trades.length;
}
function executionFeedback(title,detail,state="idle"){
 const box=$("execution-feedback");if(!box)return;
 box.dataset.state=state;$("execution-feedback-title").textContent=title;
 $("execution-feedback-detail").textContent=detail;
 $("execution-feedback-time").textContent=new Date().toLocaleTimeString();
}
function order(side,price,move,source="MANUAL",qty=Number($("order-size").value)){
 if(!(qty>0&&Number.isFinite(qty)&&price>0)){executionFeedback("Order not placed","Enter a valid BTC quantity and wait for a completed candle price.","warning");return false;}
 const gross=qty*price,fee=gross*C.fee;
 if(side==="BUY"&&S.usdt<gross+fee){executionFeedback("BUY not placed","Insufficient USDT for the selected quantity and simulated fee.","warning");return false;}
 if(side==="SELL"&&S.btc+1e-10<qty){executionFeedback("SELL not placed","The virtual BTC position is smaller than the requested quantity.","warning");return false;}
 if(side==="BUY"){S.usdt-=gross+fee;S.btc+=qty}else{S.btc-=qty;S.usdt+=gross-fee}
 S.trades.unshift({time:new Date().toLocaleString(),side,price,qty,move,fee,usdt:S.usdt,btc:S.btc,source});
 tradesUI();wallet();executionFeedback(side+" order simulated",source+" fill · "+num(qty,6)+" BTC at "+money(price)+" · fee "+money(fee)+".","success");return true;
}
function runBot(candle){
 if(S.lastTradeCandle===candle.time)return;S.lastTradeCandle=candle.time;
 if(!S.bot){executionFeedback(S.signal+" signal evaluated","New closed candle checked at "+money(candle.close)+". Automation is stopped; no order was placed.");return;}
 if(S.signal==="BUY"){
  if(order("BUY",candle.close,S.move,"BOT"))$("bot-description").textContent="Running · BUY filled on closed candle";
  else $("bot-description").textContent="Running · BUY skipped · check virtual balance";
 }else if(S.signal==="SELL"){
  const q=Math.min(Number($("order-size").value),S.btc);
  if(q>0&&order("SELL",candle.close,S.move,"BOT",q))$("bot-description").textContent="Running · SELL filled on closed candle";
  else{executionFeedback("SELL skipped · no BTC position","The forecast crossed the SELL threshold, but the virtual wallet has no BTC to sell.","warning");$("bot-description").textContent="Running · SELL skipped · no BTC position";}
 }else{
  executionFeedback("HOLD · no order placed","Forecast movement "+(S.move>=0?"+":"")+num(S.move,3)+"% is inside the configured BUY / SELL thresholds.","idle");
  $("bot-description").textContent="Running · HOLD · no order";
 }
}
let refreshTimer=null;
function refreshDelay(){const interval=MS[C.effectiveInterval]||1000;return interval<=1000?1200:interval<=60000?5000:interval<=300000?10000:interval<=900000?15000:30000;}
function scheduleRefresh(delay){clearTimeout(refreshTimer);refreshTimer=setTimeout(refresh,delay);}
async function refresh(){
 if(S.busy)return;S.busy=true;
 try{const cs=await candles();if(!cs.length)throw Error("No closed candles returned.");
 S.candles=cs;S.close=cs.at(-1).close;const changed=train(cs);predictionMetrics(cs);
 if(changed)runBot(cs.at(-1));$("last-update").textContent=time(cs.at(-1).time);drawChart();wallet();
 }catch(e){$("candle-feed-state").textContent="HISTORY ERROR";$("candle-feed-state").className="feed-pill error";$("candle-feed-detail").textContent=e.message;$("model-empty").hidden=false;$("model-empty").textContent=e.message;if(S.last){$("model-status-label").textContent="LAST RUN · STALE";$("model-status").classList.add("active");$("model-run-state").textContent="LAST PASS · STALE DATA";$("model-run-state").className="feed-pill error";$("signal-caption").textContent="Showing the last completed forecast; historical feed needs attention.";}else{$("model-status-label").textContent="MODEL WAITING";$("model-status").classList.remove("active");$("model-run-state").textContent="NO MODEL RUN";$("model-run-state").className="feed-pill error";$("signal-caption").textContent="Forecast unavailable · historical candles have not loaded.";$("signal-word").textContent="—";$("signal-arrow").textContent="—";$("forecast").textContent="—";$("model-detail").textContent="The model has not run because completed candle data is unavailable.";$("forecast-detail").textContent="No forecast is being presented.";}drawChart();}
 finally{S.busy=false;scheduleRefresh(S.candles.length?refreshDelay():5000)}
}
function bot(on){
 S.bot=on;$("bot-status").textContent=on?"RUNNING":"STOPPED";$("bot-status").className="bot-status "+(on?"running":"stopped");
 $("bot-start").disabled=on;$("bot-stop").disabled=!on;
 $("bot-description").textContent=on?"Running · evaluates each new closed candle":"Stopped · monitor-only signals";
 if(on&&S.candles.length)S.lastTradeCandle=S.candles.at(-1).time;
}
function resetWallet(){bot(false);S.usdt=10000;S.btc=0;S.trades=[];S.lastTradeCandle=null;tradesUI();wallet()}
$("buy-btn").addEventListener("click",()=>order("BUY",S.close,S.move));
$("sell-btn").addEventListener("click",()=>order("SELL",S.close,S.move));
$("bot-start").addEventListener("click",()=>bot(true));$("bot-stop").addEventListener("click",()=>bot(false));
$("wallet-reset").addEventListener("click",()=>{if(confirm("Reset to 10,000 USDT and 0 BTC, stop bot and clear history?"))resetWallet()});
$("order-size").addEventListener("input",wallet);
$("buy-threshold-input").addEventListener("change",e=>{const v=Number(e.target.value);if(Number.isFinite(v)&&v>=0)C.buy=v/100;else e.target.value=(C.buy*100).toFixed(2)});
$("sell-threshold-input").addEventListener("change",e=>{const v=Number(e.target.value);if(Number.isFinite(v)&&v<=0)C.sell=v/100;else e.target.value=(C.sell*100).toFixed(2)});
$("timeframe-select").addEventListener("change",e=>{if(!MS[e.target.value])return;C.interval=e.target.value;resetModel();S.candles=[];clearTimeout(refreshTimer);refresh()});
$("clear-history").addEventListener("click",()=>{S.trades=[];tradesUI();executionFeedback("Journal cleared","Session history was cleared. Wallet balances and the paper-trading session were not changed.");});
const graph=createUnrollGraph({canvas:$("unroll-canvas"),stage:$("unroll-stage"),tip:$("unroll-tip")});
// Keep the section navigation synchronized with the content currently in view.
const sectionLinks=[...document.querySelectorAll(".nav-item[href^='#']")];
const sectionObserver=new IntersectionObserver(entries=>{
 const visible=entries.filter(entry=>entry.isIntersecting).sort((a,b)=>b.intersectionRatio-a.intersectionRatio)[0];
 if(!visible)return;
 sectionLinks.forEach(link=>{
  const active=link.getAttribute("href")==="#"+visible.target.id;
  link.classList.toggle("active",active);
  if(active)link.setAttribute("aria-current","location");else link.removeAttribute("aria-current");
 });
},{rootMargin:"-22% 0px -62% 0px",threshold:[0,.15,.35,.6]});
sectionLinks.forEach(link=>{const target=$(link.getAttribute("href").slice(1));if(target)sectionObserver.observe(target)});
$("graph-zoom-in").addEventListener("click",()=>graph.zoomBy(1.25));$("graph-zoom-out").addEventListener("click",()=>graph.zoomBy(.8));$("graph-reset").addEventListener("click",()=>graph.reset());
window.addEventListener("resize",drawChart);
const themeButton=$("theme-toggle");themeButton.addEventListener("click",()=>{const next=document.documentElement.dataset.theme==="light"?"dark":"light";document.documentElement.dataset.theme=next;themeButton.setAttribute("aria-label","Switch to "+(next==="dark"?"light":"dark")+" theme");themeButton.textContent=next==="dark"?"☼":"◐";localStorage.setItem("lstm-pulse-theme",next);drawChart();});
const savedTheme=localStorage.getItem("lstm-pulse-theme");if(savedTheme==="light"){document.documentElement.dataset.theme="light";themeButton.textContent="◐";}
connect();refresh();wallet();tradesUI();bot(false);
