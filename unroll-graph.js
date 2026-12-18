const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function createUnrollGraph({canvas,stage,tip}){
 const ctx=canvas.getContext("2d");const token=(name,fallback)=>getComputedStyle(document.documentElement).getPropertyValue(name).trim()||fallback;let nodes=[],scale=1,pan=0,drag=null,hover=null,dpr=1,w=0,h=0,userView=false;
 const resize=()=>{const r=stage.getBoundingClientRect();w=r.width;h=r.height;dpr=devicePixelRatio||1;canvas.width=w*dpr;canvas.height=h*dpr;draw()};
 new ResizeObserver(resize).observe(stage);
 function positions(){const span=Math.max(1,nodes.length-1)*104;return nodes.map((n,i)=>({x:(i-(nodes.length-1)/2)*104,y:0,...n}))}
 function update(cache,yNorm,closes){nodes=cache.map((s,i)=>({step:i+1,x:(i-(cache.length-1)/2)*104,y:0,input:s.x,f:s.f,g:s.i,candidate:s.cTilde,o:s.o,cell:s.c,hidden:s.h,close:closes[i]}));nodes.push({step:"ŷ",x:(cache.length-(cache.length-1)/2)*104,y:0,output:yNorm});if(!userView&&w){const min=nodes[0].x,max=nodes.at(-1).x;scale=clamp((w-70)/(max-min+70),.25,1);pan=0}draw()}
 function screen(n){return{x:w/2+pan+n.x*scale,y:h/2+n.y*scale}}
 function draw(){
  if(!w||!h)return;ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
  ctx.strokeStyle=token("--line","#263852");ctx.lineWidth=1;ctx.setLineDash([3,5]);ctx.beginPath();ctx.moveTo(0,h/2);ctx.lineTo(w,h/2);ctx.stroke();ctx.setLineDash([]);
  nodes.forEach((n,i)=>{if(i<nodes.length-1){const a=screen(n),b=screen(nodes[i+1]);ctx.beginPath();ctx.moveTo(a.x+24*scale,a.y);ctx.lineTo(b.x-24*scale,b.y);ctx.strokeStyle=token("--muted","#9aacc3");ctx.lineWidth=1.5;ctx.stroke();ctx.beginPath();ctx.moveTo(b.x-24*scale,b.y);ctx.lineTo(b.x-31*scale,b.y-4);ctx.lineTo(b.x-31*scale,b.y+4);ctx.closePath();ctx.fillStyle=token("--muted","#9aacc3");ctx.fill()}});
  nodes.forEach(n=>{const p=screen(n),isOut=n.step==="ŷ";ctx.beginPath();ctx.arc(p.x,p.y,isOut?21:17,0,Math.PI*2);ctx.fillStyle=isOut?token("--accent-soft","#123345"):token("--surface","#101a2b");ctx.fill();ctx.strokeStyle=n===hover?token("--accent","#55d9f5"):isOut?token("--accent","#55d9f5"):token("--blue","#a99bff");ctx.lineWidth=n===hover?3:1.5;ctx.stroke();ctx.fillStyle=token("--text","#edf5ff");ctx.textAlign="center";ctx.font="10px DM Mono,monospace";ctx.fillText(isOut?"ŷ":"t"+n.step,p.x,p.y+3);ctx.fillStyle=token("--muted","#9aacc3");ctx.font="9px DM Mono,monospace";ctx.fillText(isOut?Number(n.output).toFixed(2):"h "+n.hidden.toFixed(2),p.x,p.y+31)});
 }
 function nearest(x,y){let best=null,dist=1e9;for(const n of nodes){const p=screen(n),d=Math.hypot(x-p.x,y-p.y);if(d<dist&&d<27){best=n;dist=d}}return best}
 function show(n,e){if(!n){tip.hidden=true;return}const lines=n.step==="ŷ"?["Forecast node","normalized output: "+n.output.toFixed(4)]:["Time step "+n.step,"input z: "+n.input.toFixed(4),"forget gate f: "+n.f.toFixed(4),"input gate i: "+n.g.toFixed(4),"candidate: "+n.candidate.toFixed(4),"output gate o: "+n.o.toFixed(4),"cell state c: "+n.cell.toFixed(4),"hidden state h: "+n.hidden.toFixed(4),"close: "+n.close.toFixed(2)+" USDT"];tip.textContent=lines.join("\n");tip.style.whiteSpace="pre-line";tip.hidden=false;const r=stage.getBoundingClientRect();tip.style.left=clamp(e.clientX-r.left+12,5,w-225)+"px";tip.style.top=clamp(e.clientY-r.top+12,5,h-170)+"px"}
 canvas.addEventListener("pointermove",e=>{const r=canvas.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;if(drag){pan=drag.pan+(x-drag.x);draw();return}const n=nearest(x,y);if(n!==hover){hover=n;draw()}show(n,e)});
 canvas.addEventListener("pointerdown",e=>{canvas.setPointerCapture(e.pointerId);drag={x:e.clientX,pan}});
 canvas.addEventListener("pointerup",e=>{drag=null;if(canvas.hasPointerCapture(e.pointerId))canvas.releasePointerCapture(e.pointerId)});
 canvas.addEventListener("pointercancel",()=>drag=null);
 canvas.addEventListener("pointerleave",()=>{if(!drag){hover=null;tip.hidden=true;draw()}});
 canvas.addEventListener("wheel",e=>{e.preventDefault();scale=clamp(scale*Math.exp(-e.deltaY*.001),.25,2.5);userView=true;draw()},{passive:false});
 return{clear(){nodes=[];hover=null;tip.hidden=true;draw()},update,zoomBy(f){scale=clamp(scale*f,.25,2.5);userView=true;draw()},reset(){userView=false;pan=0;if(nodes.length&&w){scale=clamp((w-70)/(nodes.at(-1).x-nodes[0].x+70),.25,1)}else scale=1;draw()}};
}