import type { Express } from "express";
import type { KoreaHelpers } from "./korea";

// /korea/video — 국내 시군구·시도 통계를 세로 쇼츠/가로 영상으로 저장한다(움직이는 지도, 순위 경주).
// 화면은 방문자 브라우저의 canvas에서 그리고 MediaRecorder로 저장한다. 서버는 자료를 저장하지 않는다. Never touches /cardlogue.
const CSS = `<style>
.kv{max-width:1480px;margin:0 auto;padding:22px 28px 64px}
.kv h1{margin:4px 0 6px}
.kv-app{display:grid;grid-template-columns:340px minmax(0,1fr);gap:24px;align-items:start;margin-top:14px}
@media(max-width:900px){.kv-app{grid-template-columns:1fr}}
.kv-set{border:1px solid var(--line);border-radius:16px;background:#fff;padding:16px 18px}
.kv-set label{display:block;font-size:13px;font-weight:700;color:#556;margin:12px 0 4px}
.kv-set label:first-child{margin-top:0}
.kv-set select,.kv-set input[type=text],.kv-set input[type=number]{width:100%;padding:8px 10px;border:1px solid #cfd6de;border-radius:9px;font-size:14.5px;font-weight:600;background:#fff}
.kv-seg{display:flex;border:1.5px solid #cfd6de;border-radius:10px;overflow:hidden}
.kv-seg button{flex:1;padding:8px 6px;border:0;background:#fff;font:inherit;font-size:14px;font-weight:700;color:#667;cursor:pointer}
.kv-seg button.on{background:#17324a;color:#fff}
.kv-stage{display:flex;flex-direction:column;align-items:center;gap:12px}
.kv-stage canvas{max-width:100%;max-height:74vh;border-radius:14px;border:1px solid var(--line);background:#0f1b2a}
.kv-act{display:flex;flex-wrap:wrap;gap:10px;justify-content:center}
.kv-act button{padding:11px 18px;border-radius:11px;border:1.5px solid #17324a;background:#fff;color:#17324a;font:inherit;font-size:15px;font-weight:800;cursor:pointer}
.kv-act button.pri{background:#17324a;color:#fff}
.kv-act button:disabled{opacity:.5;cursor:default}
.kv-set label.chk{display:flex;gap:8px;align-items:center;font-weight:600;color:#334;margin:8px 0 0}.kv-mini{margin-top:6px;padding:7px 12px;border-radius:9px;border:1.5px solid #cfd6de;background:#fff;font:inherit;font-size:13.5px;font-weight:700;color:#17324a;cursor:pointer}
.kv-dur{font-size:13.5px;color:#667}
.kv-src{font-size:12.5px;color:var(--sub);line-height:1.7;margin:18px 0 0}
</style>`;

const JS = String.raw`(function(){
var $=function(i){return document.getElementById(i)};
var SZ={tall:[1080,1920],wide:[1920,1080]};
var FONT="Pretendard,'Noto Sans KR','Malgun Gothic',sans-serif";
var VCOL=["#3b6fd4","#8db3ec","#e6e2d3","#f0a487","#d2412c"];
var st={ind:"tfr",mode:"map",lv:"sgg",asc:true,N:10,ratio:"tall",theme:"dark",sec:0.8,ttl:"",sub:"",focus:""};
var IX=null,DC={},GEO,DATA,IDX,YS=[],U=[],SER={},P2={},VMAX=2,T=0,playing=false,last=0,hold=0,rec=null,POS={},NAMES={};
function units(){return st.lv==="sgg"?GEO.sgg:GEO.sido}
function prep(){U=units();SER={};NAMES={};var mx=0;U.forEach(function(u){NAMES[u.id]=u.n;var a=YS.map(function(y){var v=DATA[u.id]&&DATA[u.id][y];if(typeof v!=="number")return null;if(v>mx)mx=v;return v});SER[u.id]=a});
 SER["00"]=YS.map(function(y){var v=DATA["00"]&&DATA["00"][y];return typeof v==="number"?v:null});
 VMAX=Math.max(0.5,Math.ceil(mx*10)/10);POS={};
 var f=$("foc");f.innerHTML="<option value=''>강조 지역 없음</option>"+U.slice().sort(function(a,b){return a.n<b.n?-1:1}).map(function(u){return"<option value='"+u.id+"'>"+u.n+"</option>"}).join("");f.value=st.focus&&NAMES[st.focus]?st.focus:"";if(!f.value)st.focus=""}
function vAt(id,t){var s=SER[id];if(!s)return null;var i=Math.floor(t+1e-9),f=t-i;if(i>=s.length-1)return s[s.length-1];var a=s[i],b=s[i+1];if(a==null||b==null)return f<1e-6?a:null;return a+(b-a)*f}
function pal(){return st.theme==="dark"?{bg:"#0f1b2a",tx:"#ffffff",sub:"#9fb0c3",neu:"#33414f",ln:"#0f1b2a",sd:"#e8eef5",bar:"#1c2c40"}:{bg:"#ffffff",tx:"#14233a",sub:"#5b6b7d",neu:"#e5e8ec",ln:"#ffffff",sd:"#34495e",bar:"#eef1f5"}}
function cuts(vals){var v=vals.filter(function(x){return x!=null}).sort(function(a,b){return a-b}),n=v.length;return n?[1,2,3,4].map(function(k){return v[Math.min(n-1,Math.floor(n*k/5))]}):[0,0,0,0]}
function colr(v,c,P){if(v==null)return P.neu;var i=0;while(i<4&&v>=c[i])i++;return VCOL[i]}
function f2(v){return v==null?"-":Number(v).toLocaleString("ko-KR",{minimumFractionDigits:IDX.dec,maximumFractionDigits:IDX.dec})}
function un(){var u=IDX.unit||"";return /^(명|%|세|개)$/.test(u)?u:(/^건/.test(u)?"건":"")}
function fs(v){if(v==null)return"-";if(IDX.cnt&&Math.abs(v)>=1e4)return Number(v/1e4).toLocaleString("ko-KR",{maximumFractionDigits:Math.abs(v)>=1e6?0:1})+"만";return f2(v)}
function fsu(v){var u=un();return fs(v)+(v==null?"":u==="%"?"%":u?(fs(v).slice(-1)==="만"?" ":"")+u:"")}
function cut(x,t,w){t=String(t);while(t.length>1&&x.measureText(t).width>w)t=t.slice(0,-1);return t}
function ttl(){if(st.ttl.trim())return st.ttl.trim();var sg=st.lv==="sgg";if(st.mode==="map")return(sg?"우리 동네 ":"시도별 ")+IDX.name+" 지도";if(!sg)return"시도별 "+IDX.name+" 순위";return IDX.name+" 가장 "+(st.asc?"낮은":"높은")+" 시군구 TOP "+st.N}
function sub(){return st.sub.trim()||(YS[0]+"~"+YS[YS.length-1]+"년 · "+IDX.name+" ("+IDX.unit+")")}
function head(x,W,H,P,tall){var px=tall?60:60,w=tall?W-120:W-120;x.textAlign="left";x.textBaseline="alphabetic";x.fillStyle=P.tx;
 var fs=tall?70:64;x.font="800 "+fs+"px "+FONT;while(x.measureText(ttl()).width>w&&fs>34){fs-=2;x.font="800 "+fs+"px "+FONT}
 x.fillText(ttl(),px,tall?150:100);x.fillStyle=P.sub;x.font="600 "+(tall?38:34)+"px "+FONT;x.fillText(sub(),px,tall?215:150)}
function foot(x,W,H,P,tall){x.fillStyle=P.sub;x.font="500 "+(tall?24:22)+"px "+FONT;x.textAlign=tall?"left":"left";
 x.fillText(cut(x,"출처: 국가데이터처(통계청) KOSIS "+IDX.survey+", "+IX.checked+" 참조 · GMR 가공 · globalmarketradar.com/korea",W-120),60,tall?Math.round(H*0.85)-16:H-26)}
function frame(dt){var cv=$("cv"),x=cv.getContext("2d"),W=cv.width,H=cv.height,P=pal(),tall=st.ratio==="tall";
 x.fillStyle=P.bg;x.fillRect(0,0,W,H);head(x,W,H,P,tall);
 var ids=U.map(function(u){return u.id}),V={};ids.forEach(function(id){V[id]=vAt(id,T)});var c=cuts(ids.map(function(id){return V[id]}));
 if(st.mode==="map")drawMap(x,W,H,P,tall,V,c,ids);else drawRace(x,W,H,P,tall,V,c,ids,dt||0);
 foot(x,W,H,P,tall);fxOver()}
function path(id){var k=st.lv+id;if(!P2[k]){var u=null;units().forEach(function(z){if(z.id===id)u=z});P2[k]=new Path2D(u.d)}return P2[k]}
function drawMap(x,W,H,P,tall,V,c,ids){
 var s,ox,oy;if(tall){s=(W-80)/GEO.w;ox=40;oy=300}else{s=(H-190)/GEO.h;ox=60;oy=170}
 x.save();x.translate(ox,oy);x.scale(s,s);x.lineJoin="round";
 units().forEach(function(u){x.fillStyle=colr(V[u.id],c,P);var p=path(u.id);x.fill(p);x.strokeStyle=P.ln;x.lineWidth=(st.lv==="sgg"?.7:1.2)/s;x.stroke(p)});
 if(st.lv==="sgg"){x.strokeStyle=P.sd;x.globalAlpha=.75;x.lineWidth=1.3/s;GEO.sido.forEach(function(u){if(!P2["o"+u.id])P2["o"+u.id]=new Path2D(u.d);x.stroke(P2["o"+u.id])});x.globalAlpha=1}
 if(st.focus){x.strokeStyle="#f2b705";x.lineWidth=5/s;x.stroke(path(st.focus))}
 x.restore();
 var yr=YS[Math.max(0,Math.min(YS.length-1,Math.round(T)))],nat=vAt("00",T);
 var lo=null,hi=null;ids.forEach(function(id){var v=V[id];if(v==null)return;if(lo==null||v<V[lo])lo=id;if(hi==null||v>V[hi])hi=id});
 var bx=tall?60:1090,by=tall?1440:430;
 x.textAlign="left";x.fillStyle=P.tx;x.font="800 "+(tall?150:190)+"px "+FONT;x.fillText(String(yr),bx,by);
 if(!IDX.nonat){x.fillStyle=P.sub;x.font="700 "+(tall?40:44)+"px "+FONT;x.fillText(cut(x,"전국 "+IDX.name,tall?460:700),bx+(tall?500:0),tall?by-86:by+80);
 x.fillStyle=P.tx;x.font="800 "+(tall?84:96)+"px "+FONT;x.fillText(fsu(nat),bx+(tall?500:0),tall?by:by+190)}
 var ly=tall?1512:by+300,lh=tall?54:60;x.font="700 "+(tall?38:42)+"px "+FONT;
 if(lo!=null){x.fillStyle=VCOL[0];x.fillText("● 가장 낮은 곳  "+cut(x,NAMES[lo],tall?330:420)+"  "+fsu(V[lo]),bx,ly)}
 if(hi!=null){x.fillStyle=VCOL[4];x.fillText("● 가장 높은 곳  "+cut(x,NAMES[hi],tall?330:420)+"  "+fsu(V[hi]),bx,ly+lh)}
 if(st.focus){var fv=V[st.focus];x.fillStyle="#f2b705";x.fillText("◎ "+cut(x,NAMES[st.focus],360)+"  "+fsu(fv),bx,ly+lh*2)}
}
function drawRace(x,W,H,P,tall,V,c,ids,dt){
 var N=Math.min(st.N,ids.length),rows=ids.filter(function(id){return V[id]!=null}).sort(function(a,b){return st.asc?V[a]-V[b]:V[b]-V[a]});
 var top=tall?300:190,bot=tall?Math.round(H*0.85)-70:H-90,rh=Math.min(tall?118:84,(bot-top)/N);
 var tgt={};rows.forEach(function(id,i){tgt[id]=i});
 ids.forEach(function(id){var t=tgt[id]==null||tgt[id]>=N?N+2:tgt[id];if(POS[id]==null)POS[id]=t;else POS[id]+=(t-POS[id])*Math.min(1,dt*9)});
 var lx=60,lw=tall?330:420,bx0=lx+lw+16,bw=W-60-bx0-(tall?150:170);
 var yr=YS[Math.max(0,Math.min(YS.length-1,Math.round(T)))];
 var mxv=0;rows.slice(0,N).forEach(function(id){if(Math.abs(V[id])>mxv)mxv=Math.abs(V[id])});mxv=Math.max(1e-6,mxv*1.12);
 if(POS.__d==null)POS.__d=mxv;else POS.__d+=(mxv-POS.__d)*Math.min(1,dt*6);var DEN=POS.__d;
 x.textAlign="right";x.fillStyle=P.tx;x.globalAlpha=.16;x.font="800 "+(tall?240:260)+"px "+FONT;x.fillText(String(yr),W-50,bot-10);x.globalAlpha=1;x.textAlign="left";
 x.save();x.beginPath();x.rect(0,top-8,W,rh*N+16);x.clip();
 var draw=ids.filter(function(id){return POS[id]<N+0.6&&V[id]!=null}).sort(function(a,b){return POS[a]-POS[b]});
 draw.forEach(function(id){var y=top+POS[id]*rh,bh=rh*0.74,by=y+(rh-bh)/2,v=V[id],len=Math.max(6,Math.min(bw,bw*Math.abs(v)/DEN)),foc=id===st.focus;
  x.fillStyle=P.bar;x.fillRect(bx0,by,bw,bh);
  x.fillStyle=foc?"#f2b705":colr(v,c,P);x.fillRect(bx0,by,len,bh);
  x.fillStyle=foc?"#f2b705":P.tx;x.font="800 "+(tall?40:34)+"px "+FONT;x.textAlign="left";x.textBaseline="middle";x.fillText(cut(x,NAMES[id],lw),lx,by+bh/2);
  x.textAlign="left";x.fillText(fs(v),bx0+len+14,by+bh/2)});
 x.restore();x.textBaseline="alphabetic";
}
function dur(){var t=(YS.length-1)*st.sec+2.5,m=Math.floor(t/60),s=Math.round(t%60);$("dur").textContent="영상 길이 약 "+m+":"+("0"+s).slice(-2)}
function setSize(){var z=SZ[st.ratio],cv=$("cv");cv.width=z[0];cv.height=z[1]}
function redraw(){frame(0)}
function pTick(ts){if(!playing)return;if(!last)last=ts;var dt=Math.min(.1,(ts-last)/1000);last=ts;
 if(FX.armed&&T>=fxPt()){FX.armed=false;fxFire()}
 if(T<YS.length-1){T=Math.min(YS.length-1,T+dt/st.sec);if(T>=YS.length-1&&AUD){try{var gp=AUD.gn.gain,t0=AUD.ctx.currentTime+1.4;gp.cancelScheduledValues(t0);gp.setValueAtTime(Math.max(0.0001,gp.value),t0);gp.linearRampToValueAtTime(0.0001,t0+1.2)}catch(e){}}}
 else{hold+=dt;if(hold>=2.7){stop(true);return}}
 frame(dt);requestAnimationFrame(pTick)}
function play(from0){if(from0||T>=YS.length-1){T=0;POS={}}hold=0;last=0;playing=true;FX.armed=fxAny()&&T<=fxPt();$("play").textContent="⏸ 일시정지";requestAnimationFrame(pTick)}
function stop(done){playing=false;$("play").textContent="▶ 재생";if(done&&rec){var r=rec;rec=null;setTimeout(function(){try{r.stop()}catch(e){}},300)}}
var AUD=null,BGM={file:null,on:false,vol:0.25};
var FX={on:{},text:"WOW!",at:60,snd:true,armed:false,live:false,t0:0,ps:[],tmp:null},FXC=null;
function fxPt(){return FX.at/100*Math.max(1,YS.length-1)}
function fxAny(){return !!(FX.on.wow||FX.on.flash||FX.on.shake||FX.on.conf)}
function fxOut(){if(AUD&&AUD.dest)return{c:AUD.ctx,o:AUD.dest};if(!FXC){try{FXC=new (window.AudioContext||window.webkitAudioContext)()}catch(e){return null}}try{FXC.resume()}catch(e){}return{c:FXC,o:FXC.destination}}
function fxTone(c,o,f1,f2,t,d,v,type){var os=c.createOscillator(),gn=c.createGain();os.type=type||"sine";os.frequency.setValueAtTime(f1,t);if(f2)os.frequency.exponentialRampToValueAtTime(f2,t+d);gn.gain.setValueAtTime(0.0001,t);gn.gain.exponentialRampToValueAtTime(v,t+0.012);gn.gain.exponentialRampToValueAtTime(0.0001,t+d);os.connect(gn);gn.connect(o);os.start(t);os.stop(t+d+0.05)}
function fxNoise(c,o,t,d,v,f1,f2){var n=Math.floor(c.sampleRate*d),b=c.createBuffer(1,n,c.sampleRate),a=b.getChannelData(0);for(var i=0;i<n;i++)a[i]=Math.random()*2-1;var s=c.createBufferSource(),fl=c.createBiquadFilter(),gn=c.createGain();s.buffer=b;fl.type="bandpass";fl.frequency.setValueAtTime(f1,t);fl.frequency.exponentialRampToValueAtTime(f2,t+d);gn.gain.setValueAtTime(0.0001,t);gn.gain.exponentialRampToValueAtTime(v,t+d*0.3);gn.gain.exponentialRampToValueAtTime(0.0001,t+d);s.connect(fl);fl.connect(gn);gn.connect(o);s.start(t)}
function fxSound(){if(!FX.snd)return;var q=fxOut();if(!q)return;var c=q.c,o=q.o,t=c.currentTime+0.02;
 if(FX.on.wow){fxTone(c,o,660,0,t,0.18,0.35,"triangle");fxTone(c,o,990,0,t+0.12,0.4,0.35,"triangle")}
 if(FX.on.flash)fxNoise(c,o,t,0.5,0.5,400,5000);
 if(FX.on.shake){fxTone(c,o,140,38,t,0.5,0.9,"sine");fxNoise(c,o,t,0.25,0.4,200,600)}
 if(FX.on.conf){[523,659,784,1047].forEach(function(f,i){fxTone(c,o,f,0,t+i*0.09,0.35,0.28,"square")});fxNoise(c,o,t,0.3,0.4,1500,3000)}}
function fxFire(){if(!fxAny())return;FX.t0=performance.now();FX.live=true;FX.ps=[];var cs=["#ff3b5c","#ffd400","#27c4f4","#7bd957","#b57bff","#ff8a00"];for(var i=0;i<110;i++){var a=-Math.PI/2+(Math.random()-0.5)*2.2,sp=500+Math.random()*900;FX.ps.push({vx:Math.cos(a)*sp,vy:Math.sin(a)*sp,r:Math.random()*6,w:8+Math.random()*10,c:cs[i%6],s:(Math.random()-0.5)*14})}fxSound();fxLoop()}
function fxLoop(){if(!FX.live)return;if(!playing)frame(0);requestAnimationFrame(fxLoop)}
function fxOver(){if(!FX.live)return;var cv=$("cv"),x=cv.getContext("2d"),W=cv.width,H=cv.height,a=(performance.now()-FX.t0)/1000,k=W/1080;if(a>2.2){FX.live=false;return}
 if(FX.on.shake&&a<0.7){var m=22*k*(1-a/0.7),tc=FX.tmp||(FX.tmp=document.createElement("canvas"));tc.width=W;tc.height=H;tc.getContext("2d").drawImage(cv,0,0);x.drawImage(tc,Math.sin(a*70)*m,Math.cos(a*83)*m)}
 if(FX.on.flash&&a<0.5){x.fillStyle="rgba(255,255,255,"+(0.85*(1-a/0.5)).toFixed(3)+")";x.fillRect(0,0,W,H)}
 if(FX.on.conf&&a<2.1){x.save();for(var i=0;i<FX.ps.length;i++){var p=FX.ps[i];x.globalAlpha=a>1.7?Math.max(0,1-(a-1.7)/0.4):1;x.save();x.translate(W/2+p.vx*a*k,H*0.8+(p.vy*a+450*a*a)*k);x.rotate(p.r+p.s*a);x.fillStyle=p.c;x.fillRect(-p.w*k/2,-p.w*k/4,p.w*k,p.w*k/2);x.restore()}x.restore()}
 if(FX.on.wow&&a<1.9){var u=Math.min(1,a/0.3),c1=1.70158,s=a<0.3?1+(c1+1)*Math.pow(u-1,3)+c1*Math.pow(u-1,2):1,tx=FX.text||"WOW!",fs=Math.round(W*0.22);x.save();x.globalAlpha=a>1.5?Math.max(0,1-(a-1.5)/0.4):1;x.translate(W/2,H*0.42);x.rotate(-0.07);x.scale(Math.max(0.01,s),Math.max(0.01,s));x.font="900 "+fs+"px "+FONT;x.textAlign="center";x.textBaseline="middle";var mw=x.measureText(tx).width;if(mw>W*0.9){fs=Math.floor(fs*W*0.9/mw);x.font="900 "+fs+"px "+FONT}x.lineJoin="round";x.lineWidth=fs*0.16;x.strokeStyle="#17324a";x.strokeText(tx,0,0);x.fillStyle="#ffd400";x.fillText(tx,0,0);x.restore()}}
function wireFx(){function rd(){FX.on={wow:$("fxw").checked,flash:$("fxf").checked,shake:$("fxs").checked,conf:$("fxc").checked};FX.text=($("fxt").value||"").trim()||"WOW!";FX.at=Number($("fxa").value);FX.snd=$("fxn").checked;$("fxav").textContent=FX.at+"%"}
 ["fxw","fxf","fxs","fxc","fxn","fxt","fxa"].forEach(function(i){$(i).oninput=rd;$(i).onchange=rd});$("fxp").onclick=function(){rd();fxFire()};rd()}
function idb(cb){try{var r=indexedDB.open("gmr-world",1);r.onupgradeneeded=function(){r.result.createObjectStore("kv")};r.onsuccess=function(){cb(r.result)};r.onerror=function(){cb(null)}}catch(e){cb(null)}}
function idbGet(k,cb){idb(function(db){if(!db)return cb(null);var q=db.transaction("kv").objectStore("kv").get(k);q.onsuccess=function(){cb(q.result||null)};q.onerror=function(){cb(null)}})}
function idbSet(k,v,cb){idb(function(db){if(!db){if(cb)cb();return}var t=db.transaction("kv","readwrite");if(v===null)t.objectStore("kv").delete(k);else t.objectStore("kv").put(v,k);t.oncomplete=function(){if(cb)cb()}})}
function musUI(){$("musn").textContent=BGM.file?("저장된 음악: "+(BGM.file.name||"음악 파일")):"저장된 음악이 없습니다.";$("muson").checked=BGM.on&&!!BGM.file;$("muson").disabled=!BGM.file;$("musv").value=String(Math.round(BGM.vol*100))}
function wireMusic(){try{BGM.vol=Number(localStorage.getItem("gmr-bgm-vol")||"0.25");BGM.on=localStorage.getItem("gmr-bgm-on")==="1"}catch(e){}
 idbGet("bgm",function(f){BGM.file=f;musUI()});musUI();
 $("musf").onchange=function(){var f=this.files&&this.files[0];if(!f)return;BGM.file=f;BGM.on=true;try{localStorage.setItem("gmr-bgm-on","1")}catch(e){}idbSet("bgm",f,musUI);musUI()};
 $("muson").onchange=function(){BGM.on=this.checked;try{localStorage.setItem("gmr-bgm-on",BGM.on?"1":"0")}catch(e){}};
 $("musv").oninput=function(){BGM.vol=Number(this.value)/100;try{localStorage.setItem("gmr-bgm-vol",String(BGM.vol))}catch(e){}};
 $("musx").onclick=function(){BGM.file=null;BGM.on=false;idbSet("bgm",null,musUI);$("musf").value="";musUI()}}
function startRec(){
 if(!window.MediaRecorder||!$("cv").captureStream){alert("이 브라우저는 영상 저장을 지원하지 않습니다. 크롬이나 엣지에서 열어 주세요.");return}
 $("rec").disabled=true;$("rec").textContent="준비 중…";$("recnote").textContent="";
 if(!(BGM.on&&BGM.file)&&FX.snd&&fxAny()){var c2;try{c2=new (window.AudioContext||window.webkitAudioContext)()}catch(e){c2=null}if(c2){go(c2,null);return}}
 if(BGM.on&&BGM.file){var ctx;try{ctx=new (window.AudioContext||window.webkitAudioContext)()}catch(e){ctx=null}
  if(ctx){BGM.file.arrayBuffer().then(function(ab){return ctx.decodeAudioData(ab)}).then(function(buf){go(ctx,buf)}).catch(function(){alert("음악 파일을 읽지 못해 음악 없이 저장합니다. 다른 음악 파일(MP3)을 골라 주세요.");go(null,null)});return}}
 go(null,null);
 function go(ctx,buf){var withA=!!ctx;
  var types=withA?["video/mp4;codecs=avc1.640028,mp4a.40.2","video/mp4;codecs=avc1,mp4a.40.2","video/mp4","video/webm;codecs=vp9,opus","video/webm;codecs=vp8,opus","video/webm"]:["video/mp4;codecs=avc1.640028","video/mp4;codecs=avc1","video/mp4","video/webm;codecs=vp9","video/webm;codecs=vp8","video/webm"],mt="";
  for(var i=0;i<types.length;i++){if(MediaRecorder.isTypeSupported(types[i])){mt=types[i];break}}
  var stream=$("cv").captureStream(30),chunks=[];
  if(withA){var dest=ctx.createMediaStreamDestination(),src=null,gn=ctx.createGain();
   if(buf){src=ctx.createBufferSource();src.buffer=buf;src.loop=true;gn.gain.setValueAtTime(0.0001,ctx.currentTime);gn.gain.linearRampToValueAtTime(Math.max(0.01,BGM.vol),ctx.currentTime+1);src.connect(gn);gn.connect(dest)}
   stream.addTrack(dest.stream.getAudioTracks()[0]);if(src)src.start();AUD={ctx:ctx,src:src,gn:gn,dest:dest}}
  var r=new MediaRecorder(stream,mt?{mimeType:mt,videoBitsPerSecond:8000000}:{});
  r.ondataavailable=function(e){if(e.data&&e.data.size)chunks.push(e.data)};
  r.onstop=function(){if(AUD){try{if(AUD.src)AUD.src.stop();AUD.ctx.close()}catch(e){}AUD=null}
   var ext=/mp4/.test(r.mimeType||mt)?"mp4":"webm",b=new Blob(chunks,{type:ext==="mp4"?"video/mp4":"video/webm"});
   var a=document.createElement("a");a.href=URL.createObjectURL(b);a.download="korea-"+st.mode+"-"+st.lv+"."+ext;document.body.appendChild(a);a.click();setTimeout(function(){URL.revokeObjectURL(a.href);a.remove()},4000);
   $("rec").disabled=false;$("rec").textContent="🎬 영상 저장";$("recnote").textContent="저장했습니다("+ext.toUpperCase()+(withA?", 소리 포함":"")+"). 유튜브에 올리기 전에 영상을 한 번 재생해 확인해 주세요."};
  rec=r;$("rec").textContent="녹화 중… 끝날 때까지 기다려 주세요";r.start(500);play(true)}}
function seg(id,key,conv){var b=document.querySelectorAll("#"+id+" button");for(var i=0;i<b.length;i++)b[i].onclick=function(){if(rec)return;for(var j=0;j<b.length;j++)b[j].classList.toggle("on",b[j]===this);st[key]=conv?conv(this.dataset.v):this.dataset.v;after(key)}}
function after(key){if(key==="lv"){prep()}if(key==="ratio")setSize();if(key==="mode"){$("raceopts").style.display=st.mode==="race"?"block":"none"}POS={};dur();redraw()}
function wire(){
 seg("sm","mode");seg("sl","lv");seg("sr","ratio");seg("st","theme");seg("sa","asc",function(v){return v==="asc"});
 $("n").onchange=function(){st.N=Math.max(3,Math.min(20,Number($("n").value)||10));$("n").value=st.N;POS={};redraw()};
 $("sec").onchange=function(){st.sec=Number($("sec").value);dur()};
 $("ttl").oninput=function(){st.ttl=this.value;redraw()};$("sub").oninput=function(){st.sub=this.value;redraw()};
 $("foc").onchange=function(){st.focus=this.value;redraw()};
 $("play").onclick=function(){if(rec)return;if(playing)stop(false);else play(false)};
 $("rec").onclick=function(){if(!rec)startRec()};
 $("rst").onclick=function(){if(rec)return;stop(false);T=0;POS={};redraw()};
 wireFx();wireMusic();var sk=$("sk");sk.oninput=function(){if(rec||playing)return;T=Number(sk.value)/100*(YS.length-1);POS={};redraw()};
}
function hash(){var h=(location.hash||"").replace(/^#/,"");h.split("&").forEach(function(p){var i=p.indexOf("=");if(i<1)return;var k=p.slice(0,i),v=decodeURIComponent(p.slice(i+1));
 if(k==="ind")st.ind=v;if(k==="mode"&&(v==="map"||v==="race"))st.mode=v;if(k==="lv"&&(v==="sgg"||v==="sido"))st.lv=v;if(k==="asc")st.asc=v!=="desc";if(k==="n")st.N=Math.max(3,Math.min(20,Number(v)||10));if(k==="ratio"&&SZ[v])st.ratio=v;if(k==="title")st.ttl=v;if(k==="sub")st.sub=v});
 function on(id,val){var b=document.querySelectorAll("#"+id+" button");for(var i=0;i<b.length;i++)b[i].classList.toggle("on",b[i].dataset.v===val)}
 on("sm",st.mode);on("sl",st.lv);on("sr",st.ratio);on("st",st.theme);on("sa",st.asc?"asc":"desc");$("n").value=st.N;$("ttl").value=st.ttl;$("sub").value=st.sub;$("raceopts").style.display=st.mode==="race"?"block":"none"}
function loadInd(id,cb){var x=null;IX.indicators.forEach(function(i){if(i.id===id)x=i});if(!x)x=IX.indicators[0];st.ind=x.id;
 function go(d){var nv=d["00"]?Object.keys(d["00"]).map(function(k){return d["00"][k]}):[];x.nonat=!nv.length||nv.every(function(v){return v===0});IDX=x;DATA=d;YS=[];for(var y=+x.y0;y<=+x.y1;y++)YS.push(String(y));$("ind").value=x.id;prep();dur();T=YS.length-1;POS={};if(cb)cb()}
 if(DC[x.id])return go(DC[x.id]);fetch("/korea/ind/"+x.id+".json").then(function(r){return r.json()}).then(function(j){DC[x.id]=j.data;go(j.data)}).catch(function(){$("recnote").textContent="자료를 불러오지 못했습니다. 잠시 뒤 다시 시도해 주세요."})}
Promise.all([fetch("/korea/geo.json").then(function(r){return r.json()}),fetch("/korea/index.json").then(function(r){return r.json()})]).then(function(a){
 GEO=a[0];IX=a[1];
 var sel=$("ind"),cats={};IX.indicators.forEach(function(i){(cats[i.cat]=cats[i.cat]||[]).push(i)});
 Object.keys(cats).forEach(function(c){var g=document.createElement("optgroup");g.label=c;cats[c].forEach(function(i){var o=document.createElement("option");o.value=i.id;o.textContent=i.name;g.appendChild(o)});sel.appendChild(g)});
 hash();setSize();
 loadInd(st.ind,function(){wire();sel.onchange=function(){if(rec)return;stop(false);loadInd(this.value,redraw)};
  var go=function(){frame(0)};if(document.fonts&&document.fonts.load){document.fonts.load("800 40px Pretendard").then(go,go)}else go();
  setTimeout(function(){T=YS.length-1;POS={};redraw()},300)});
}).catch(function(e){$("recnote").textContent="자료를 불러오지 못했습니다. 잠시 뒤 다시 시도해 주세요."});
})();`;

export function registerKoreaVideo(app: Express, h: KoreaHelpers) {
  // 옛 주소는 제작용 주소로 넘긴다(#뒤 설정은 브라우저가 그대로 붙여 감)
  app.get("/korea/video", (req, res, next) => {
    if (h.skip(req)) return next();
    res.redirect(301, "/studio/korea/video");
  });
  app.get("/studio/korea/video", (req, res, next) => {
    if (h.skip(req)) return next();
    const body = `${CSS}<div class="kv"><h1>국내 통계 영상 만들기</h1><p class="meta">출산율·고령인구 비율·1인 가구 같은 국가 통계를 시군구·시도 움직이는 지도나 순위 경주 영상으로 저장합니다. 세로(쇼츠용)와 가로 모두 지원하고, 재생하는 그대로 녹화되어 파일로 내려받습니다.</p>
<div class="kv-app"><div class="kv-set">
<label>지표</label><select id="ind" aria-label="지표"></select>
<label>영상 종류</label><div class="kv-seg" id="sm"><button type="button" data-v="map" class="on">움직이는 지도</button><button type="button" data-v="race">순위 경주</button></div>
<label>지역 단위</label><div class="kv-seg" id="sl"><button type="button" data-v="sgg" class="on">시군구</button><button type="button" data-v="sido">시도</button></div>
<div id="raceopts" style="display:none"><label>순위 기준</label><div class="kv-seg" id="sa"><button type="button" data-v="asc" class="on">낮은 순</button><button type="button" data-v="desc">높은 순</button></div>
<label>보여 줄 개수 (3~20)</label><input type="number" id="n" min="3" max="20" value="10"></div>
<label>화면 비율</label><div class="kv-seg" id="sr"><button type="button" data-v="tall" class="on">세로 9:16</button><button type="button" data-v="wide">가로 16:9</button></div>
<label>배경</label><div class="kv-seg" id="st"><button type="button" data-v="dark" class="on">어둡게</button><button type="button" data-v="light">밝게</button></div>
<label>한 해당 시간</label><select id="sec"><option value="0.5">0.5초 (빠름)</option><option value="0.8" selected>0.8초</option><option value="1.2">1.2초</option><option value="2">2초 (느림)</option></select>
<label>강조 지역</label><select id="foc"><option value="">강조 지역 없음</option></select>
<label>영상 효과 (원하는 것만)</label><label class="chk"><input id="fxw" type="checkbox">문구 팝업 (WOW 등)</label><input type="text" id="fxt" value="WOW!" maxlength="14" placeholder="화면에 크게 뜰 문구" autocomplete="off"><label class="chk"><input id="fxf" type="checkbox">화면 번쩍임</label><label class="chk"><input id="fxs" type="checkbox">화면 흔들림</label><label class="chk"><input id="fxc" type="checkbox">색종이 터뜨리기</label><label>효과가 터지는 시점 <b id="fxav">60%</b></label><input type="range" id="fxa" min="0" max="100" value="60" style="width:100%"><label class="chk"><input id="fxn" type="checkbox" checked>효과음 함께 넣기</label><button type="button" class="kv-mini" id="fxp">효과 미리보기</button>
<label>배경음악 (내 컴퓨터의 음악 파일)</label><input type="file" id="musf" accept="audio/*"><div class="kv-dur" id="musn"></div><label class="chk"><input id="muson" type="checkbox">영상 저장 때 음악 넣기</label><label>음악 볼륨</label><input type="range" id="musv" min="5" max="100" value="25" style="width:100%"><button type="button" class="kv-mini" id="musx">저장된 음악 지우기</button><div class="kv-dur">음악은 이 브라우저에만 저장되고 서버로 보내지지 않습니다. 저작권이 해결된 음악(유튜브 오디오 라이브러리 등)만 쓰세요. 효과음은 GMR이 직접 만든 소리입니다.</div>
<label>제목 (비우면 자동)</label><input type="text" id="ttl" maxlength="40" placeholder="예: 우리 동네 고령인구 비율 지도">
<label>부제 (비우면 자동)</label><input type="text" id="sub" maxlength="50" placeholder="예: 2000~2025년 · 고령인구 비율(%)">
</div>
<div class="kv-stage"><canvas id="cv" width="1080" height="1920"></canvas>
<input type="range" id="sk" min="0" max="100" value="100" style="width:min(520px,100%)" aria-label="연도 이동">
<div class="kv-act"><button type="button" id="play" class="pri">▶ 재생</button><button type="button" id="rst">처음으로</button><button type="button" id="rec">🎬 영상 저장</button></div>
<div class="kv-dur" id="dur"></div><div class="kv-dur" id="recnote"></div></div></div>
<p class="kv-src">영상 저장은 크롬·엣지에서 가장 잘 됩니다. 저장되는 길이는 재생 시간과 같고, 끝까지 기다리면 파일이 내려받아집니다. 효과와 음악을 넣으면 그대로 영상에 합쳐집니다. 유튜브에 올릴 때는 '출처: 국가데이터처(통계청) 국가통계포털(KOSIS, https://kosis.kr) 통계표 이름·참조일, GMR 가공'을 설명란에 적어 주세요(지도 화면 아래 '이 지표 출처' 문장을 그대로 복사하면 됩니다). 영상에도 출처가 들어 있습니다.</p></div>
<script>${JS}</script>`;
    h.send(res, 200, h.layout({ title: "국내 통계 영상 만들기 | GMR", description: "국가 통계를 시군구·시도 움직이는 지도와 순위 경주 영상으로 저장합니다.", canonical: `${h.site}/studio/korea/video`, body, wide: true, noindex: true }));
  });
}
