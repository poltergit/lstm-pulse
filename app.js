const $ = (id) => document.getElementById(id);
const state = { price: 0, previous: 0, prices: [], trades: [], usdt: 10000, btc: 0, startEquity: 10000, connected: false, socket: null, orderSize: 0.01 };
const money = n => new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"}).format(n);
const number = (n,d=2) => Number(n).toLocaleString("en-US",{minimumFractionDigits:d,maximumFractionDigits:d});
function updateClock(){ $("clock").textContent = new Date().toISOString().slice(11,19)+" UTC"; }
setInterval(updateClock,1000); updateClock();

function updateWallet(){
 const equity=state.usdt+state.btc*state.price, pnl=equity-state.startEquity;
 $("equity").textContent=money(equity); $("usdt").textContent=money(state.usdt);
 $("btc").textContent=number(state.btc,6); $("pnl").textContent=(pnl<0?"−":"+")+money(Math.abs(pnl));
 $("pnl").className="metric-value "+(pnl>0?"positive":pnl<0?"negative":"");
 $("equity-change").textContent=(pnl>=0?"+":"")+number(pnl/state.startEquity*100,2)+"%";
 $("equity-change").className="neutral-tag "+(pnl>0?"positive":pnl<0?"negative":"");
 $("notional").textContent=state.price?money(state.price*state.orderSize):"—";
 $("buy-btn").disabled=!state.connected||state.price<=0;
 $("sell-btn").disabled=!state.connected||state.price<=0||state.btc<state.orderSize;
}
function setConnection(ok){
 state.connected=ok;
 $("connection-label").textContent=ok?"Market feed connected":"Market feed disconnected";
 $("feed-state").textContent=ok?"CONNECTED":"RECONNECTING";
 $("chart-empty").style.display=state.prices.length?"none":"grid";
 updateWallet();
}
function drawChart(){
 const canvas=$("price-chart"), rect=canvas.getBoundingClientRect(), dpr=window.devicePixelRatio||1;
 if(!rect.width||!rect.height)return;
 canvas.width=Math.round(rect.width*dpr);canvas.height=Math.round(rect.height*dpr);
 const ctx=canvas.getContext("2d");ctx.scale(dpr,dpr);
 const w=rect.width,h=rect.height, data=state.prices.slice(-90);
 ctx.clearRect(0,0,w,h);
 for(let i=0;i<4;i++){const y=8+i*(h-20)/3;ctx.beginPath();ctx.strokeStyle="#252c34";ctx.lineWidth=1;ctx.setLineDash([3,5]);ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke();}
 if(data.length<2)return;
 let min=Math.min(...data),max=Math.max(...data),pad=(max-min)*.18||1;min-=pad;max+=pad;
 const pts=data.map((v,i)=>({x:i/(data.length-1)*w,y:h-10-(v-min)/(max-min)*(h-20)}));
 const grad=ctx.createLinearGradient(0,0,0,h);grad.addColorStop(0,"rgba(182,243,106,.16)");grad.addColorStop(1,"rgba(182,243,106,0)");
 ctx.beginPath();pts.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.lineTo(w,h);ctx.lineTo(0,h);ctx.closePath();ctx.fillStyle=grad;ctx.fill();
 ctx.beginPath();pts.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.strokeStyle="#b6f36a";ctx.lineWidth=1.7;ctx.stroke();
 const last=pts[pts.length-1];ctx.beginPath();ctx.arc(last.x,last.y,3,0,Math.PI*2);ctx.fillStyle="#b6f36a";ctx.fill();
 $("axis-top").textContent=number(max,0);$("axis-mid").textContent=number((max+min)/2,0);$("axis-bottom").textContent=number(min,0);
}
function onTrade(price){
 state.previous=state.price;state.price=price;state.prices.push(price);if(state.prices.length>180)state.prices.shift();
 $("market-price").textContent=money(price);
 const delta=state.previous?((price-state.previous)/state.previous*100):0;
 $("market-change").textContent=state.previous?(delta>=0?"+":"")+number(delta,3)+"% from previous tick":"Live price";
 $("market-change").className="price-change "+(delta>0?"positive":delta<0?"negative":"");
 $("last-update").textContent=new Date().toLocaleTimeString();
 $("chart-empty").style.display="none";drawChart();updateWallet();
}
function connectMarket(){
 try{
  const socket=new WebSocket("wss://stream.binance.com:9443/ws/btcusdt@trade");state.socket=socket;
  socket.onopen=()=>setConnection(true);
  socket.onmessage=e=>{try{const data=JSON.parse(e.data);if(data.p)onTrade(Number(data.p));}catch(_){}};
  socket.onerror=()=>setConnection(false);
  socket.onclose=()=>{setConnection(false);setTimeout(connectMarket,3500);};
 }catch(_){setConnection(false);setTimeout(connectMarket,5000);}
}
function renderTrades(){
 const body=$("trade-rows");
 if(!state.trades.length){body.innerHTML='<tr class="empty-row"><td colspan="4"><span class="empty-icon">⌁</span>No trades yet. Your simulated orders will appear here.</td></tr>';}
 else body.innerHTML=state.trades.slice(0,8).map(t=>'<tr><td class="'+(t.side==="BUY"?"type-buy":"type-sell")+'">'+t.side+'</td><td>'+money(t.price)+'</td><td>'+number(t.qty,6)+' BTC</td><td>'+t.time+'</td></tr>').join("");
 $("trade-count").textContent=state.trades.length+" RECORDS";
}
function execute(side){
 const qty=state.orderSize, notional=qty*state.price, fee=notional*.001;
 if(side==="BUY"){
  if(state.usdt<notional+fee){alert("Not enough USDT in the virtual wallet for this order.");return;}
  state.usdt-=notional+fee;state.btc+=qty;
 }else{
  if(state.btc<qty){alert("Not enough BTC in the virtual wallet for this order.");return;}
  state.btc-=qty;state.usdt+=notional-fee;
 }
 state.trades.unshift({side,price:state.price,qty,time:new Date().toLocaleTimeString()});
 renderTrades();updateWallet();
}
$("buy-btn").addEventListener("click",()=>execute("BUY"));
$("sell-btn").addEventListener("click",()=>execute("SELL"));
$("clear-history").addEventListener("click",()=>{state.trades=[];renderTrades();});
$("bot-toggle").addEventListener("click",()=>{});
window.addEventListener("resize",drawChart);
connectMarket();updateWallet();renderTrades();