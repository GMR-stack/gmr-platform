import fs from "node:fs";
import path from "node:path";
import type { Express, Request, Response } from "express";
import type { WorldHelpers } from "./world";
import { TOPICS, type Tool } from "./world-topics";
import { EN_B, META_EN, EN_CLIENT, enBody, enTabs, enChrome, addHreflang, buildHubEn } from "./world-en";

// 세계 지도 도구 모음: 첫 화면(/world, 주제 카드), 비교 카드, 순위 경주, 순위 변화 선, 움직이는 지도.
// 자료는 /world/index.json, /world/ind/*.json 을 브라우저에서 읽어 캔버스에 그린다. 서버는 저장하지 않는다.
const COMMON = String.raw`var IDX=null,CACHE={},NMAP={},POP={},FL={};
function g(i){return document.getElementById(i);}
function fmtN(v,d){return Number(v).toLocaleString("ko-KR",{minimumFractionDigits:d,maximumFractionDigits:d});}
function uT(u){u=u||"";return u?(/^[0-9]/.test(u)?" ("+u+" 단위)":" "+u):"";}
function lblI(i){return i.name===i.tname?i.name:i.tname+" · "+i.name;}
function srcN(i){return i.src==="bf"?"Brand Finance":i.src==="undp"?"UNDP":LL("세계은행","World Bank");}
function srcLong(i){return i.src==="bf"?LL("브랜드 파이낸스 글로벌 소프트파워 지수","Brand Finance Global Soft Power Index"):i.src==="undp"?LL("UNDP(인간개발보고서)","UNDP (Human Development Report)"):LL("세계은행(세계개발지표 WDI)","World Bank (World Development Indicators)");}
function nm(iso){var c=IDX.countries[iso];if(!c)return"";if(st.lang==="en"){if(c.a2&&window.Intl&&Intl.DisplayNames){try{var q=new Intl.DisplayNames(["en"],{type:"region"}).of(c.a2.toUpperCase());if(q&&q!==c.a2.toUpperCase())return q;}catch(e){}}return c.en||c.ko;}return c.ko;}
function FOC(){var f=st.focus;if(f==="none")return"";if(f&&f!=="auto")return f;return st.lang==="en"?"":"410";}
function initFocus(h){var sl=g("foc");if(!sl)return;var ks=Object.keys(IDX.countries).sort(function(a,b){return IDX.countries[a].ko<IDX.countries[b].ko?-1:1;});
  sl.innerHTML='<option value="auto">자동 (한국어=한국, 영어=없음)</option><option value="none">강조 없음</option>'+ks.map(function(k){return'<option value="'+k+'">'+IDX.countries[k].ko+'</option>';}).join("");
  if(h.focus)st.focus=h.focus;sl.value=st.focus||"auto";if(sl.value!==(st.focus||"auto")){st.focus="auto";sl.value="auto";}
  sl.onchange=function(){st.focus=this.value;if(typeof resetState==="function")resetState();if(typeof frame==="function")frame();else draw();};}
function LL(k,e){return st.lang==="en"?e:k;}
var UNITS={"":"","%":"%","100만 달러":"US$ million","100만 톤·km":"million ton-km","kWh":"kWh","kg":"kg","kg/헥타르":"kg/hectare","mm":"mm","㎍/㎥":"µg/m³","㎢":"km²","㎥":"m³","개":"","개월":"months","건":"","년":"years","달러":"US$","대":"","리터":"liters","명":"people","백만 톤":"million tonnes","비":"ratio","세":"years","자국 통화":"local currency","점":"points","종":"","지수":"index","지표값":"","톤":"tonnes","편":"","헥타르":"hectares"};
function unL(i){var u=i.unit||"";if(st.lang!=="en")return u;if(/\(/.test(i.en||"")&&!/^(100만|백만)/.test(u))return"";return UNITS[u]!=null?UNITS[u]:u;}
function lblC(i){return st.lang==="en"?(i.en||lblI(i)):lblI(i);}
function setLang(){FONT=st.lang==="en"?FONT_EN:FONT_KO;}
function eun(n){var c=n.charCodeAt(n.length-1);return n+((c>=44032&&c<=55203&&(c-44032)%28!==0)?"은":"는");}
function findC(t){return NMAP[String(t||"").replace(/\s/g,"")]||null;}
function loadInd(id,cb){if(CACHE[id])return cb(CACHE[id]);fetch("/world/ind/"+id+".json?v="+(window.WVER||"")).then(function(r){return r.json();}).then(function(j){CACHE[id]=j.data;cb(j.data);});}
function yearsOf(d){var s={};for(var k in d)for(var y in d[k])s[y]=1;return Object.keys(s).sort();}
function defYear(d,ys){var cy=String(new Date().getFullYear()),cnt={},mx=0;for(var k in d)for(var y in d[k]){cnt[y]=(cnt[y]||0)+1;if(cnt[y]>mx)mx=cnt[y];}var ok=ys.filter(function(y){return y<=cy&&cnt[y]>=mx*0.8;});var p=ok.length?ok:ys;return p[p.length-1];}
function wrapT(x,t,px,py,w,lh){var ws=String(t).split(" "),l="",yy=py;ws.forEach(function(wd){var tt=l?l+" "+wd:wd;if(x.measureText(tt).width>w&&l){x.fillText(l,px,yy);l=wd;yy+=lh;}else l=tt;});x.fillText(l,px,yy);return yy+lh;}
function cutT(x,t,w){t=String(t);while(t.length>1&&x.measureText(t).width>w)t=t.slice(0,-1);return t;}
function dlBlob(b,name){var a=document.createElement("a");a.href=URL.createObjectURL(b);a.download=name;document.body.appendChild(a);a.click();setTimeout(function(){URL.revokeObjectURL(a.href);a.remove();},800);}
var FONT_KO='"Malgun Gothic","Apple SD Gothic Neo","Noto Sans KR",sans-serif',FONT_EN='"Segoe UI","Helvetica Neue",Arial,"Malgun Gothic",sans-serif',FONT=FONT_KO;
function hashP(){var o={},h=(location.hash||"").replace(/^#/,"");if(!h)return o;h.split("&").forEach(function(p){var i=p.indexOf("=");if(i>0)o[p.slice(0,i)]=decodeURIComponent(p.slice(i+1));});return o;}
function loadPop(cb){loadInd("sp_pop_totl",function(d){for(var k in d){var ys=Object.keys(d[k]).sort();POP[k]=d[k][ys[ys.length-1]];}cb();});}
var MINP=1000000,MINA=0,AREA={},AREAOK=false;
function isSmall(iso){return(MINP>0&&POP[iso]!=null&&POP[iso]<MINP)||(MINA>0&&AREA[iso]!=null&&AREA[iso]<MINA);}
function loadArea(cb){if(AREAOK)return cb();loadInd("ag_lnd_totl_k2",function(d){for(var k in d){var ys=Object.keys(d[k]).sort();AREA[k]=d[k][ys[ys.length-1]];}AREAOK=true;cb();});}
function fl(){var a=[],P={1000000:["100만 명","1M"],5000000:["500만 명","5M"],10000000:["1,000만 명","10M"],50000000:["5,000만 명","50M"],100000000:["1억 명","100M"]},A={10000:["1만㎢","10,000"],100000:["10만㎢","100,000"],500000:["50만㎢","500,000"],1000000:["100만㎢","1,000,000"]};
  if(MINP>0&&P[MINP])a.push(LL("인구 "+P[MINP][0]+" 이상","population "+P[MINP][1]+"+"));
  if(MINA>0&&A[MINA])a.push(LL("면적 "+A[MINA][0]+" 이상","area "+A[MINA][1]+" km²+"));
  return a.join(" · ");}
function readFilt(cb){MINP=Number(g("minpop").value);MINA=Number(g("minarea").value);st.noSmall=MINP>0||MINA>0;if(MINA>0&&!AREAOK)loadArea(cb);else cb();}
function initFilt(h){
  if(h.minpop!=null&&/^\d+$/.test(h.minpop))MINP=Number(h.minpop);if(h.small==="0")MINP=0;
  if(h.minarea!=null&&/^\d+$/.test(h.minarea))MINA=Number(h.minarea);
  st.noSmall=MINP>0||MINA>0;g("minpop").value=String(MINP);g("minarea").value=String(MINA);
  if(g("minpop").value!==String(MINP)){MINP=1000000;g("minpop").value="1000000";}
  if(g("minarea").value!==String(MINA)){MINA=0;g("minarea").value="0";}
  st.noSmall=MINP>0||MINA>0;
  if(MINA>0)loadArea(function(){if(typeof frame==="function"&&window.YS&&YS.length){resetState();frame();}else if(typeof draw==="function"&&window.D){draw();}});
}
function rr(x,a,b,w,h,r){x.beginPath();x.moveTo(a+r,b);x.lineTo(a+w-r,b);x.quadraticCurveTo(a+w,b,a+w,b+r);x.lineTo(a+w,b+h-r);x.quadraticCurveTo(a+w,b+h,a+w-r,b+h);x.lineTo(a+r,b+h);x.quadraticCurveTo(a,b+h,a,b+h-r);x.lineTo(a,b+r);x.quadraticCurveTo(a,b,a+r,b);x.closePath();}
function flagO(iso,cb){var c=IDX.countries[iso];if(!c||!c.a2)return null;var o=FL[c.a2];if(!o){o=FL[c.a2]={im:new Image(),ok:false};o.im.onload=function(){o.ok=true;if(cb)cb();};o.im.src="/world/flag/"+c.a2+".svg";}return o;}
function drawFlag(x,iso,px,py,w,redraw){
  var h=w*0.75,o=flagO(iso,redraw);x.save();rr(x,px,py,w,h,Math.max(2,w*0.1));x.clip();
  if(o&&o.ok)x.drawImage(o.im,px,py,w,h);else{x.fillStyle="#cfd6de";x.fillRect(px,py,w,h);}
  x.restore();rr(x,px,py,w,h,Math.max(2,w*0.1));x.strokeStyle="rgba(0,0,0,.28)";x.lineWidth=1.5;x.stroke();
}
function preloadFlags(isos,cb){
  var list=[],seen={};isos.forEach(function(i){var c=IDX.countries[i];if(c&&c.a2&&!seen[c.a2]){seen[c.a2]=1;list.push(i);}});
  var left=list.length,fin=false;function done(){if(!fin){fin=true;cb();}}
  if(!left)return done();
  setTimeout(done,5000);
  list.forEach(function(i){var o=flagO(i,function(){if(--left<=0)done();});if(o&&o.ok){if(--left<=0)done();}else if(o){o.im.onerror=function(){if(--left<=0)done();};}else{if(--left<=0)done();}});
}
function initPicker(opts){
  var cs=g("cat"),is=g("ind");
  cs.innerHTML=Object.keys(IDX.cats).map(function(k){return'<option value="'+k+'">'+IDX.cats[k]+"</option>";}).join("");
  function fill(cat,sel){
    var list=IDX.indicators.filter(function(i){return i.cat===cat&&(!opts.filter||opts.filter(i));}),by={},ord=[];
    list.forEach(function(i){if(!by[i.tname]){by[i.tname]=[];ord.push(i.tname);}by[i.tname].push(i);});
    is.innerHTML=ord.map(function(t){var it=by[t];return(it.length>1||t!==it[0].name?'<optgroup label="'+t+'">':"")+it.map(function(i){return'<option value="'+i.id+'">'+i.name+(i.unit?" ("+i.unit+")":"")+"</option>";}).join("")+(it.length>1||t!==it[0].name?"</optgroup>":"");}).join("");
    if(sel)is.value=sel;
  }
  var MAP={};IDX.indicators.forEach(function(i){MAP[i.id]=i;});
  function choose(id){var x=MAP[id];if(!x)return false;cs.value=x.cat;fill(x.cat,id);opts.onPick(id);return true;}
  cs.onchange=function(){fill(this.value);opts.onPick(is.value);};
  is.onchange=function(){opts.onPick(this.value);};
  var q=g("isch"),sr=g("sr");
  q.oninput=function(){var t=q.value.replace(/\s/g,"");if(!t){sr.style.display="none";return;}var r=IDX.indicators.filter(function(i){return(!opts.filter||opts.filter(i))&&(i.tname+i.name).replace(/\s/g,"").indexOf(t)>=0;}).slice(0,12);sr.innerHTML=r.map(function(i){return'<div data-id="'+i.id+'">'+lblI(i)+"<small>"+IDX.cats[i.cat]+"</small></div>";}).join("")||"<div>찾는 지표가 없습니다</div>";sr.style.display="block";};
  sr.onclick=function(e){var d=e.target.closest("div[data-id]");if(d){sr.style.display="none";q.value="";choose(d.getAttribute("data-id"));}};
  document.addEventListener("click",function(e){if(!e.target.closest(".st-find"))sr.style.display="none";});
  return{choose:choose,map:MAP};
}
function boot(cb){fetch("/world/index.json?v="+(window.WVER||"")).then(function(r){return r.json();}).then(function(j){IDX=j;for(var k in j.countries){NMAP[j.countries[k].ko.replace(/\s/g,"")]=k;}loadPop(cb);});}
function setCanvasClass(){var c=g("cv");if(c)c.className="r-"+st.ratio;}
function ttlOf(def){return(st.ttl&&st.ttl.trim())?st.ttl.trim():def;}
function subOf(def){return(st.sub&&st.sub.trim())?st.sub.trim():def;}
function head(x,W,pad,title,sub,vert,dark){
  var TX=dark?"#ffffff":"#17324a",SB=dark?"#a9b6c2":"#556",y=pad+(vert?60:42);
  x.fillStyle=TX;x.font="800 "+(vert?58:46)+"px "+FONT;y=wrapT(x,title,pad,y,W-2*pad,vert?70:56);
  x.fillStyle=SB;x.font="600 "+(vert?30:25)+"px "+FONT;y=wrapT(x,sub,pad,y,W-2*pad,vert?38:32);
  return y;
}
function SF(H,vert){return vert?Math.round(H*(window.PUB?0.03:0.27)):0;}
function foot(x,W,H,pad,I,vert,dark,extra){
  var off=SF(H,vert);
  var TX=dark?"#ffffff":"#17324a",SB=dark?"#a9b6c2":"#667";
  x.fillStyle=SB;x.font="500 "+(vert?23:19)+"px "+FONT;x.textAlign="left";x.fillText(LL("출처: ","Source: ")+srcLong(I)+LL(", GMR 가공",", processed by GMR")+(extra?" · "+extra:""),pad,H-pad-off-(vert?40:24));
  x.fillStyle=TX;x.font="800 "+(vert?30:25)+"px "+FONT;x.fillText("GMR · globalmarketradar.com"+LL("/world","/en/world"),pad,H-pad-off+(vert?4:6));
}
`;
const PLAYER = String.raw`var T=0,playing=false,last=0,rec=null;
function settle(k){frame();if(k>0&&!playing)requestAnimationFrame(function(){settle(k-1);});}
function fmtT(v){v=Math.max(0,Math.round(v));return Math.floor(v/60)+":"+("0"+v%60).slice(-2);}
function tmTxt(){var d=g("dur");if(!d||!YS.length)return;var tot=(YS.length-1)*st.sec+2.7;d.textContent=fmtT(Math.min(T*st.sec,tot))+" / "+fmtT(tot)+(window.PUB?"":" (영상 길이)");}
function pTick(ts){
  if(!playing)return;
  var dt=last?(ts-last)/1000:0;last=ts;T+=dt/st.sec;tmTxt();
  if(FX.armed&&T>=fxPt()){FX.armed=false;fxFire();}
  if(T>=YS.length-1){T=YS.length-1;playing=false;settle(70);g("play").textContent="▶ 다시 재생";if(AUD){try{var gp=AUD.gn.gain,t0=AUD.ctx.currentTime+1.4;gp.cancelScheduledValues(t0);gp.setValueAtTime(Math.max(0.0001,gp.value),t0);gp.linearRampToValueAtTime(0.0001,t0+1.2);}catch(e){}}if(rec)setTimeout(finishRec,2700);return;}
  frame();requestAnimationFrame(pTick);
}
function pPlay(f0){if(f0||T>=YS.length-1){T=0;resetState();}playing=true;last=0;FX.armed=fxAny()&&T<=fxPt();g("play").textContent="⏸ 일시정지";requestAnimationFrame(pTick);}
function pPause(){playing=false;g("play").textContent="▶ 재생";}
function finishRec(){if(rec){var r=rec;rec=null;r.stop();}g("rec").disabled=false;g("rec").textContent="🎬 영상 저장";}
var AUD=null,BGM={file:null,on:false,vol:0.25};
var FX={on:{},text:"WOW!",at:60,snd:true,armed:false,live:false,t0:0,ps:[],tmp:null},FXC=null;
function fxPt(){return FX.at/100*Math.max(1,YS.length-1);}
function fxAny(){return !!(FX.on.wow||FX.on.flash||FX.on.shake||FX.on.conf);}
function fxOut(){if(AUD&&AUD.dest)return{c:AUD.ctx,o:AUD.dest};if(!FXC){try{FXC=new (window.AudioContext||window.webkitAudioContext)();}catch(e){return null;}}try{FXC.resume();}catch(e){}return{c:FXC,o:FXC.destination};}
function fxTone(c,o,f1,f2,t,d,v,type){var os=c.createOscillator(),gn=c.createGain();os.type=type||"sine";os.frequency.setValueAtTime(f1,t);if(f2)os.frequency.exponentialRampToValueAtTime(f2,t+d);gn.gain.setValueAtTime(0.0001,t);gn.gain.exponentialRampToValueAtTime(v,t+0.012);gn.gain.exponentialRampToValueAtTime(0.0001,t+d);os.connect(gn);gn.connect(o);os.start(t);os.stop(t+d+0.05);}
function fxNoise(c,o,t,d,v,f1,f2){var n=Math.floor(c.sampleRate*d),b=c.createBuffer(1,n,c.sampleRate),a=b.getChannelData(0);for(var i=0;i<n;i++)a[i]=Math.random()*2-1;var s=c.createBufferSource(),fl=c.createBiquadFilter(),gn=c.createGain();s.buffer=b;fl.type="bandpass";fl.frequency.setValueAtTime(f1,t);fl.frequency.exponentialRampToValueAtTime(f2,t+d);gn.gain.setValueAtTime(0.0001,t);gn.gain.exponentialRampToValueAtTime(v,t+d*0.3);gn.gain.exponentialRampToValueAtTime(0.0001,t+d);s.connect(fl);fl.connect(gn);gn.connect(o);s.start(t);}
function fxSound(){if(!FX.snd)return;var q=fxOut();if(!q)return;var c=q.c,o=q.o,t=c.currentTime+0.02;
  if(FX.on.wow){fxTone(c,o,660,0,t,0.18,0.35,"triangle");fxTone(c,o,990,0,t+0.12,0.4,0.35,"triangle");}
  if(FX.on.flash)fxNoise(c,o,t,0.5,0.5,400,5000);
  if(FX.on.shake){fxTone(c,o,140,38,t,0.5,0.9,"sine");fxNoise(c,o,t,0.25,0.4,200,600);}
  if(FX.on.conf){[523,659,784,1047].forEach(function(f,i){fxTone(c,o,f,0,t+i*0.09,0.35,0.28,"square");});fxNoise(c,o,t,0.3,0.4,1500,3000);}
}
function fxFire(){if(!fxAny())return;FX.t0=performance.now();FX.live=true;FX.ps=[];var cs=["#ff3b5c","#ffd400","#27c4f4","#7bd957","#b57bff","#ff8a00"];for(var i=0;i<110;i++){var a=-Math.PI/2+(Math.random()-0.5)*2.2,sp=500+Math.random()*900;FX.ps.push({vx:Math.cos(a)*sp,vy:Math.sin(a)*sp,r:Math.random()*6,w:8+Math.random()*10,c:cs[i%6],s:(Math.random()-0.5)*14});}fxSound();fxLoop();}
function fxLoop(){if(!FX.live)return;if(!playing)frame();requestAnimationFrame(fxLoop);}
function fxOver(){if(!FX.live)return;var cv=g("cv"),x=cv.getContext("2d"),W=cv.width,H=cv.height,a=(performance.now()-FX.t0)/1000,k=W/1080;if(a>2.2){FX.live=false;return;}
  if(FX.on.shake&&a<0.7){var m=22*k*(1-a/0.7),tc=FX.tmp||(FX.tmp=document.createElement("canvas"));tc.width=W;tc.height=H;tc.getContext("2d").drawImage(cv,0,0);x.drawImage(tc,Math.sin(a*70)*m,Math.cos(a*83)*m);}
  if(FX.on.flash&&a<0.5){x.fillStyle="rgba(255,255,255,"+(0.85*(1-a/0.5)).toFixed(3)+")";x.fillRect(0,0,W,H);}
  if(FX.on.conf&&a<2.1){x.save();for(var i=0;i<FX.ps.length;i++){var p=FX.ps[i];x.globalAlpha=a>1.7?Math.max(0,1-(a-1.7)/0.4):1;x.save();x.translate(W/2+p.vx*a*k,H*0.8+(p.vy*a+450*a*a)*k);x.rotate(p.r+p.s*a);x.fillStyle=p.c;x.fillRect(-p.w*k/2,-p.w*k/4,p.w*k,p.w*k/2);x.restore();}x.restore();}
  if(FX.on.wow&&a<1.9){var u=Math.min(1,a/0.3),c1=1.70158,s=a<0.3?1+(c1+1)*Math.pow(u-1,3)+c1*Math.pow(u-1,2):1,tx=FX.text||"WOW!",fs=Math.round(W*0.22),ff=(typeof FONT!=="undefined"?FONT:"sans-serif");x.save();x.globalAlpha=a>1.5?Math.max(0,1-(a-1.5)/0.4):1;x.translate(W/2,H*0.42);x.rotate(-0.07);x.scale(Math.max(0.01,s),Math.max(0.01,s));x.font="900 "+fs+"px "+ff;x.textAlign="center";x.textBaseline="middle";var mw=x.measureText(tx).width;if(mw>W*0.9){fs=Math.floor(fs*W*0.9/mw);x.font="900 "+fs+"px "+ff;}x.lineJoin="round";x.lineWidth=fs*0.16;x.strokeStyle="#17324a";x.strokeText(tx,0,0);x.fillStyle="#ffd400";x.fillText(tx,0,0);x.restore();}
}
var _fr0=frame;frame=function(){_fr0();fxOver();};
function wireFx(){if(!g("fxw"))return;
  function rd(){FX.on={wow:g("fxw").checked,flash:g("fxf").checked,shake:g("fxs").checked,conf:g("fxc").checked};FX.text=(g("fxt").value||"").trim()||"WOW!";FX.at=Number(g("fxa").value);FX.snd=g("fxn").checked;g("fxav").textContent=FX.at+"%";}
  ["fxw","fxf","fxs","fxc","fxn","fxt","fxa"].forEach(function(i){g(i).oninput=rd;g(i).onchange=rd;});
  g("fxp").onclick=function(){rd();fxFire();};rd();
}
function idb(cb){try{var r=indexedDB.open("gmr-world",1);r.onupgradeneeded=function(){r.result.createObjectStore("kv");};r.onsuccess=function(){cb(r.result);};r.onerror=function(){cb(null);};}catch(e){cb(null);}}
function idbGet(k,cb){idb(function(db){if(!db)return cb(null);var q=db.transaction("kv").objectStore("kv").get(k);q.onsuccess=function(){cb(q.result||null);};q.onerror=function(){cb(null);};});}
function idbSet(k,v,cb){idb(function(db){if(!db){if(cb)cb();return;}var t=db.transaction("kv","readwrite");if(v===null)t.objectStore("kv").delete(k);else t.objectStore("kv").put(v,k);t.oncomplete=function(){if(cb)cb();};});}
function musUI(){g("musn").textContent=BGM.file?("저장된 음악: "+(BGM.file.name||"음악 파일")):"저장된 음악이 없습니다.";g("muson").checked=BGM.on&&!!BGM.file;g("muson").disabled=!BGM.file;g("musv").value=String(Math.round(BGM.vol*100));}
function wireMusic(){
  if(!g("musf"))return;
  try{BGM.vol=Number(localStorage.getItem("gmr-bgm-vol")||"0.25");BGM.on=localStorage.getItem("gmr-bgm-on")==="1";}catch(e){}
  idbGet("bgm",function(f){BGM.file=f;musUI();});musUI();
  g("musf").onchange=function(){var f=this.files&&this.files[0];if(!f)return;BGM.file=f;BGM.on=true;try{localStorage.setItem("gmr-bgm-on","1");}catch(e){}idbSet("bgm",f,musUI);musUI();};
  g("muson").onchange=function(){BGM.on=this.checked;try{localStorage.setItem("gmr-bgm-on",BGM.on?"1":"0");}catch(e){}};
  g("musv").oninput=function(){BGM.vol=Number(this.value)/100;try{localStorage.setItem("gmr-bgm-vol",String(BGM.vol));}catch(e){}};
  g("musx").onclick=function(){BGM.file=null;BGM.on=false;idbSet("bgm",null,musUI);g("musf").value="";musUI();};
}
function startRec(){
  if(!window.MediaRecorder||!g("cv").captureStream){alert("이 브라우저는 영상 저장을 지원하지 않습니다. 크롬이나 엣지에서 열어 주세요.");return;}
  g("rec").disabled=true;g("rec").textContent="준비 중…";
  if(!(BGM.on&&BGM.file)&&FX.snd&&fxAny()){var c2;try{c2=new (window.AudioContext||window.webkitAudioContext)();}catch(e){c2=null;}if(c2){go(c2,null);return;}}
  if(BGM.on&&BGM.file){
    var ctx;try{ctx=new (window.AudioContext||window.webkitAudioContext)();}catch(e){ctx=null;}
    if(ctx){BGM.file.arrayBuffer().then(function(ab){return ctx.decodeAudioData(ab);}).then(function(buf){go(ctx,buf);}).catch(function(){alert("음악 파일을 읽지 못해 음악 없이 저장합니다. 다른 음악 파일(MP3)을 골라 주세요.");go(null,null);});return;}
  }
  go(null,null);
  function go(ctx,buf){
    var withA=!!ctx;
    var types=withA?["video/mp4;codecs=avc1.640028,mp4a.40.2","video/mp4;codecs=avc1,mp4a.40.2","video/mp4","video/webm;codecs=vp9,opus","video/webm;codecs=vp8,opus","video/webm"]:["video/mp4;codecs=avc1.640028","video/mp4;codecs=avc1","video/mp4","video/webm;codecs=vp9","video/webm;codecs=vp8","video/webm"],mt="";
    for(var i=0;i<types.length;i++){if(MediaRecorder.isTypeSupported(types[i])){mt=types[i];break;}}
    var stream=g("cv").captureStream(30),chunks=[];
    if(withA){
      var dest=ctx.createMediaStreamDestination(),src=null,gn=ctx.createGain();
      if(buf){src=ctx.createBufferSource();src.buffer=buf;src.loop=true;gn.gain.setValueAtTime(0.0001,ctx.currentTime);gn.gain.linearRampToValueAtTime(Math.max(0.01,BGM.vol),ctx.currentTime+1);
      src.connect(gn);gn.connect(dest);}
      stream.addTrack(dest.stream.getAudioTracks()[0]);if(src)src.start();AUD={ctx:ctx,src:src,gn:gn,dest:dest};
    }
    rec=new MediaRecorder(stream,mt?{mimeType:mt,videoBitsPerSecond:8000000}:{});
    rec.ondataavailable=function(e){if(e.data&&e.data.size)chunks.push(e.data);};
    var isMp4=/mp4/.test(mt);
    rec.onstop=function(){if(AUD){try{if(AUD.src)AUD.src.stop();AUD.ctx.close();}catch(e){}AUD=null;}dlBlob(new Blob(chunks,{type:isMp4?"video/mp4":"video/webm"}),"gmr-"+PAGE+"-"+st.id+(isMp4?".mp4":".webm"));};
    g("rec").textContent="녹화 중… 끝날 때까지 기다려 주세요";rec.start();pPlay(true);
  }
}
function wirePlayer(){
  g("play").onclick=function(){if(playing)pPause();else pPlay(false);};
  g("rst").onclick=function(){pPause();T=0;resetState();frame();tmTxt();};
  g("sl").oninput=function(){pPause();T=this.value/100;resetState();frame();tmTxt();};
  g("ratio").onchange=function(){st.ratio=this.value;setCanvasClass();frame();};
  g("theme").onchange=function(){st.theme=this.value;frame();};
  g("spd").onchange=function(){st.sec=Number(this.value);tmTxt();};
  g("ttl").oninput=function(){st.ttl=this.value;frame();};
  g("sub").oninput=function(){st.sub=this.value;frame();};
  function applyFilt(){readFilt(function(){resetState();if(window.onOpt)onOpt();frame();});}g("minpop").onchange=applyFilt;g("minarea").onchange=applyFilt;
  g("rec").onclick=startRec;wireMusic();wireFx();
  g("save").onclick=function(){g("cv").toBlob(function(b){dlBlob(b,"gmr-"+PAGE+"-"+st.id+"-"+YS[Math.min(YS.length-1,Math.round(T))]+".png");});};
}
function applyCommon(h){
  if(window.PUB&&!h.ratio)st.ratio=window.innerWidth>=900?"wide":"tall";
  if(h.ratio&&{wide:1,sq:1,tall:1}[h.ratio]){st.ratio=h.ratio;g("ratio").value=h.ratio;}
  if(h.theme&&{light:1,dark:1}[h.theme]){st.theme=h.theme;g("theme").value=h.theme;}
  if(h.title){st.ttl=h.title;g("ttl").value=h.title;}
  if(h.sub){st.sub=h.sub;g("sub").value=h.sub;}
  if(h.lang==="en"){st.lang="en";g("lang").value="en";}
  setLang();g("lang").onchange=function(){st.lang=this.value;setLang();if(typeof frame==="function")frame();else draw();};
  initFilt(h);initFocus(h);g("ratio").value=st.ratio;g("theme").value=st.theme;setCanvasClass();
}
function prepSeries(d,minC){
  var cy=String(new Date().getFullYear()),cnt={};
  for(var k in d)for(var y in d[k])cnt[y]=(cnt[y]||0)+1;
  var mx=0;for(var y0 in cnt)if(cnt[y0]>mx)mx=cnt[y0];var mc=minC<1?minC*mx:minC;
  var ys=Object.keys(cnt).filter(function(y){return cnt[y]>=mc&&y<=cy;}).sort();
  YS=ys;SER={};RAW={};
  if(ys.length<6)return false;
  for(var k in d){
    var arr=ys.map(function(y){return typeof d[k][y]==="number"?d[k][y]:null;});
    RAW[k]=arr.slice();
    var f=arr.findIndex(function(v){return v!=null;}),l=-1;for(var i=arr.length-1;i>=0;i--){if(arr[i]!=null){l=i;break;}}
    if(f<0)continue;
    var i2=f;while(i2<l){var j=i2+1;while(arr[j]==null)j++;if(j>i2+1){for(var q=i2+1;q<j;q++)arr[q]=arr[i2]+(arr[j]-arr[i2])*(q-i2)/(j-i2);}i2=j;}
    SER[k]=arr;
  }
  setTimeout(tmTxt,0);return true;
}
function valAt(s,t){var i=Math.floor(t),f=t-i,a=s[i],b=i+1<s.length?s[i+1]:null;if(a==null&&b==null)return null;if(a==null)return f>0.5?b:null;if(b==null)return f<0.5||i+1>=s.length?a:null;return a+(b-a)*f;}
`;
const COMPARE = String.raw`var PAGE="compare",st={id:"",year:"",isos:["410","392","156","840"],ratio:"wide",theme:"light",noSmall:true,ttl:"",sub:""},D=null,PK=null;
var SZ={wide:[1600,900],sq:[1080,1080],tall:[1080,1920]};
function ranks(){var rows=[];for(var k in D){var v=D[k][st.year];if(typeof v!=="number")continue;if(st.noSmall&&isSmall(k)&&st.isos.indexOf(k)<0)continue;rows.push({iso:k,v:v});}rows.sort(function(a,b){return b.v-a.v;});var m={};rows.forEach(function(r,i){r.rank=i+1;m[r.iso]=r;});return{rows:rows,m:m,n:rows.length};}
function sentence(){
  var I=PK.map[st.id],R=ranks(),u=st.lang==="en"?unL(I):uT(I.unit).replace(/^ /,"");
  var L=st.isos.map(function(i){return R.m[i];}).filter(Boolean).sort(function(a,b){return b.v-a.v;});
  if(!L.length)return"";
  var t=L.map(function(r){return nm(r.iso)+" "+fmtN(r.v,I.dec)+(u?" "+u:"")+LL("(세계 "+r.rank+"위)"," (#"+r.rank+" of "+R.n+")");}).join(", ");
  if(st.lang==="en")return st.year+" "+lblC(I)+": "+t+". Compared across "+R.n+" countries. (Source: "+srcN(I)+", processed by GMR)";
  return st.year+"년 "+lblC(I)+" 값은 "+t+" 순입니다. 비교 대상은 "+R.n+"개국입니다. (자료: "+srcN(I)+", GMR 가공)";
}
function draw(){
  var I=PK.map[st.id],cv=g("cv"),W=SZ[st.ratio][0],H=SZ[st.ratio][1],dark=st.theme==="dark",vert=st.ratio==="tall",sq=st.ratio==="sq";
  cv.width=W;cv.height=H;var x=cv.getContext("2d");
  var BG=dark?"#0f1c28":"#ffffff",TX=dark?"#ffffff":"#17324a",SB=dark?"#a9b6c2":"#556",BAR=dark?"#5b9bff":"#3c6fd1",KR="#f2b705",TRK=dark?"#1b2d3d":"#eef2f6";
  x.fillStyle=BG;x.fillRect(0,0,W,H);x.textBaseline="alphabetic";
  var pad=vert?64:60;
  var yy=head(x,W,pad,ttlOf(lblC(I)),subOf(st.year+LL("년","")+(unL(I)?LL(" · 단위 "," · Unit: ")+unL(I):"")),vert,dark);
  var R=ranks(),L=st.isos.map(function(i){return{iso:i,r:R.m[i]};});
  L.sort(function(a,b){return(b.r?b.r.v:-Infinity)-(a.r?a.r.v:-Infinity);});
  var top=yy+(vert?24:10),bot=H-pad-(vert?110:90),n=Math.max(1,L.length),rh=Math.min((bot-top)/n,vert?190:sq?160:150);
  var flagW=vert?64:54,nameX=pad+flagW+16,nameW=vert?260:300,bx=nameX+nameW,valW=vert?230:210,bw=W-pad-valW-bx;
  var mx=Math.max.apply(0,L.map(function(a){return a.r?a.r.v:0;}).concat([0.0001])),mn=Math.min.apply(0,L.map(function(a){return a.r?a.r.v:0;}).concat([0]));
  var span=Math.max(Math.abs(mx),Math.abs(mn))||1;
  L.forEach(function(a,i){
    var ry=top+i*rh,bh=rh*0.5,by=ry+(rh-bh)/2,kor=!!FOC()&&a.iso===FOC();
    drawFlag(x,a.iso,pad,by+bh/2-flagW*0.375,flagW,draw);
    x.fillStyle=kor?KR:TX;var cfs=vert?40:sq?36:34;x.font="800 "+cfs+"px "+FONT;while(cfs>22&&x.measureText(nm(a.iso)).width>nameW-10){cfs-=2;x.font="800 "+cfs+"px "+FONT;}x.textAlign="left";x.fillText(cutT(x,nm(a.iso),nameW-10),nameX,by+bh*0.55);
    if(a.r){x.fillStyle=SB;x.font="600 "+(vert?25:22)+"px "+FONT;x.fillText(LL("세계 "+a.r.rank+"위 / "+R.n+"개국","World #"+a.r.rank+" of "+R.n),nameX,by+bh*0.55+(vert?38:32));}
    x.fillStyle=TRK;rr(x,bx,by,bw,bh,8);x.fill();
    if(a.r){var w=Math.max(8,Math.abs(a.r.v)/span*bw);x.fillStyle=kor?KR:BAR;rr(x,bx,by,w,bh,8);x.fill();
      x.fillStyle=TX;x.font="800 "+(vert?42:sq?38:36)+"px "+FONT;x.textAlign="right";x.fillText(fmtN(a.r.v,I.dec),W-pad,by+bh*0.68);x.textAlign="left";}
    else{x.fillStyle=SB;x.font="600 "+(vert?30:26)+"px "+FONT;x.textAlign="right";x.fillText(LL("자료 없음","No data"),W-pad,by+bh*0.68);x.textAlign="left";}
  });
  foot(x,W,H,pad,I,vert,dark,R.n+LL("개국"," countries")+(st.noSmall?" ("+fl()+")":""));
  g("tx").textContent=sentence();
}
function renderChips(){g("chips").innerHTML=st.isos.map(function(i){return'<span class="cr-chip">'+IDX.countries[i].ko+' <button type="button" data-x="'+i+'" aria-label="빼기">✕</button></span>';}).join("")||'<span style="color:#778;font-size:13px">나라를 추가해 주세요</span>';}
function redraw(){preloadFlags(st.isos,draw);}
function setInd(id,yr){
  st.id=id;loadInd(id,function(d){D=d;var ys=yearsOf(d).filter(function(y){return y<=String(new Date().getFullYear());});st.year=(yr&&ys.indexOf(yr)>=0)?yr:defYear(d,ys);
    g("yr").innerHTML=ys.slice().reverse().map(function(y){return'<option value="'+y+'"'+(y===st.year?" selected":"")+">"+y+LL("년","")+"</option>";}).join("");redraw();});
}
function addC(iso){if(!iso||st.isos.indexOf(iso)>=0)return;if(st.isos.length>=8){alert("나라는 8개까지 고를 수 있습니다.");return;}st.isos.push(iso);renderChips();redraw();}
boot(function(){
  g("dl").innerHTML=Object.keys(IDX.countries).map(function(k){return'<option value="'+IDX.countries[k].ko+'"></option>';}).join("");
  var P=initPicker({onPick:function(id){setInd(id);}});PK=P;
  var h=hashP();
  if(h.isos){var l=h.isos.split(",").filter(function(i){return IDX.countries[i];}).slice(0,8);if(l.length)st.isos=l;}
  if(h.ratio&&{wide:1,sq:1,tall:1}[h.ratio])st.ratio=h.ratio;
  if(window.PUB&&window.innerWidth<900&&st.ratio==="wide")st.ratio="sq";if(h.theme==="dark")st.theme="dark";if(h.title)st.ttl=h.title;if(h.sub)st.sub=h.sub;if(h.lang==="en")st.lang="en";setLang();g("lang").value=st.lang||"ko";g("lang").onchange=function(){st.lang=this.value;setLang();draw();};
  g("ratio").value=st.ratio;g("theme").value=st.theme;g("ttl").value=st.ttl;g("sub").value=st.sub;initFilt(h);initFocus(h);setCanvasClass();
  renderChips();
  g("cin").oninput=function(){var i=findC(this.value);if(i){addC(i);this.value="";}};
  g("chips").onclick=function(e){var b=e.target.closest("button[data-x]");if(!b)return;st.isos=st.isos.filter(function(i){return i!==b.getAttribute("data-x");});renderChips();redraw();};
  g("yr").onchange=function(){st.year=this.value;draw();};
  g("ratio").onchange=function(){st.ratio=this.value;setCanvasClass();draw();};
  g("theme").onchange=function(){st.theme=this.value;draw();};
  g("ttl").oninput=function(){st.ttl=this.value;draw();};g("sub").oninput=function(){st.sub=this.value;draw();};
  g("minpop").onchange=function(){readFilt(draw);};g("minarea").onchange=function(){readFilt(draw);};
  g("presets").onclick=function(e){var b=e.target.closest("button[data-p]");if(!b)return;st.isos=b.getAttribute("data-p").split(",");renderChips();redraw();};
  g("save").onclick=function(){g("cv").toBlob(function(b){dlBlob(b,"gmr-compare-"+st.id+"-"+st.year+".png");});};
  g("copy").onclick=function(){var t=sentence(),btn=this;function done(){var o=btn.textContent;btn.textContent="복사됨 ✓";setTimeout(function(){btn.textContent=o;},1600);}
    if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(t).then(done);}else{var a=document.createElement("textarea");a.value=t;document.body.appendChild(a);a.select();try{document.execCommand("copy");done();}catch(e){}a.remove();}};
  if(!P.choose(h.ind||"hdi"))P.choose("hdi");
});
`;
const RACE = String.raw`var PAGE="race",st={id:"",N:10,asc:false,mode:"top",isos:[],ratio:"tall",theme:"dark",sec:0.8,noSmall:true,ttl:"",sub:""},YS=[],SER={},RAW={},POS={},SMAX=0,PK=null;
var SZ={wide:[1600,900],sq:[1080,1080],tall:[1080,1920]};
var PAL=["#4e79a7","#59a14f","#e15759","#76b7b2","#b07aa1","#ff9da7","#9c755f","#86bc5c","#5b8def","#d37295"];
function colOf(iso){return FOC()&&iso===FOC()?"#f2b705":PAL[Number(iso)%PAL.length];}
function resetState(){POS={};SMAX=0;}
function skip(iso){return st.noSmall&&isSmall(iso);}
function pickM(){return st.mode==="pick";}
function effN(){return pickM()?Math.max(2,st.isos.length):st.N;}
function warm(cb){
  if(pickM()){preloadFlags(st.isos.slice(),cb);return;}
  var set={};for(var yi=0;yi<YS.length;yi++){var rows=[];for(var k in SER){if(skip(k))continue;var v=SER[k][yi];if(v!=null)rows.push({k:k,v:v});}rows.sort(function(a,b){return st.asc?a.v-b.v:b.v-a.v;});rows.slice(0,st.N).forEach(function(r){set[r.k]=1;});}
  preloadFlags(Object.keys(set),cb);
}
function frame(){
  if(!YS.length)return;
  var I=PK.map[st.id],cv=g("cv"),W=SZ[st.ratio][0],H=SZ[st.ratio][1];
  if(cv.width!==W||cv.height!==H){cv.width=W;cv.height=H;}
  var x=cv.getContext("2d"),dark=st.theme==="dark",vert=st.ratio==="tall",N=effN(),pm=pickM();
  var BG=dark?"#0f1c28":"#ffffff",TX=dark?"#ffffff":"#17324a",SB=dark?"#a9b6c2":"#556",WM=dark?"#1a2c3c":"#eef2f6";
  x.fillStyle=BG;x.fillRect(0,0,W,H);x.textBaseline="alphabetic";
  var rows=[],allv=[];for(var k in SER){var v=valAt(SER[k],T);if(v==null)continue;if(!skip(k))allv.push(v);if(pm?st.isos.indexOf(k)>=0:!skip(k))rows.push({iso:k,v:v});}
  rows.sort(function(a,b){return st.asc?a.v-b.v:b.v-a.v;});var top=rows.slice(0,N),inTop={};
  function wrk(v){var c=1;for(var z=0;z<allv.length;z++)if(st.asc?allv[z]<v:allv[z]>v)c++;return c;}
  var fresh=Object.keys(POS).length===0;
  top.forEach(function(r,i){inTop[r.iso]=1;if(!POS[r.iso])POS[r.iso]={y:fresh?i:N+1.2,v:r.v};POS[r.iso].ty=i;POS[r.iso].v=r.v;});
  for(var p in POS){if(!inTop[p]){POS[p].ty=N+1.2;}POS[p].y+=(POS[p].ty-POS[p].y)*0.16;if(!inTop[p]&&POS[p].y>N+0.6)delete POS[p];}
  var mx=top.length?(st.asc?top[top.length-1].v:top[0].v):1;if(!mx)mx=1;if(!SMAX)SMAX=mx;SMAX+=(mx-SMAX)*0.12;
  var pad=vert?56:64,yr=YS[Math.min(YS.length-1,Math.round(T))];
  if(!vert){x.fillStyle=WM;x.font="800 260px "+FONT;x.textAlign="right";x.fillText(yr,W-pad,H-pad-80);x.textAlign="left";}
  var title=ttlOf(st.asc&&!pm?lblC(I)+LL(" 가장 낮은 나라"," lowest countries")+" TOP "+N:lblC(I)+LL(" 순위"," ranking")+(pm?"":" TOP "+N)),sub=subOf((pm?LL("고른 "+st.isos.length+"개국 비교 · 막대 옆은 세계 순위",st.isos.length+" countries compared · world rank beside each bar"):(st.asc?LL("값이 작은 "+N+"개국","Lowest "+N+" countries"):LL("값이 큰 상위 "+N+"개국","Top "+N+" countries")))+(unL(I)?LL(" · 단위 "," · Unit: ")+unL(I):"")+(st.noSmall&&!pm?" · "+fl():""));
  var yy=head(x,W,pad,title,sub,vert,dark);
  var area0=yy+(vert?24:12),area1=vert?H-pad-SF(H,true)-225:H-pad-80,rh=Math.min((area1-area0)/N,vert?190:120);
  var sz=vert&&!window.PUB,RL=sz?W-170:W-pad;
  var flagW=vert?60:56,nameX=pad+flagW+16,nameW=vert?250:300,bx=nameX+nameW,valW=vert?210:190,bw=sz?RL-bx:W-pad-valW-bx;
  var list=[];for(var q in POS)list.push(q);list.sort(function(a,b){return POS[a].y-POS[b].y;});
  x.save();x.beginPath();x.rect(0,area0-8,W,area1-area0+12);x.clip();
  list.forEach(function(iso){
    var o=POS[iso],bh=rh*0.74,by=area0+o.y*rh+(rh-bh)/2,w=Math.max(3,Math.max(0,o.v)/SMAX*bw),kor=!!FOC()&&iso===FOC();
    x.fillStyle=colOf(iso);rr(x,bx,by,w,bh,6);x.fill();
    var fw=Math.min(flagW,bh*1.2);drawFlag(x,iso,pad,by+(bh-fw*0.75)/2,fw,frame);
    x.fillStyle=kor?"#f2b705":TX;var nfs=Math.min(vert?38:32,Math.floor(bh*0.5));x.font="800 "+nfs+"px "+FONT;while(nfs>24&&x.measureText(nm(iso)).width>nameW-8){nfs-=2;x.font="800 "+nfs+"px "+FONT;}x.textAlign="left";x.fillText(cutT(x,nm(iso),nameW-8),nameX,by+bh*0.66);
    var vt=fmtN(o.v,I.dec),vtw=x.measureText(vt).width,inb=sz&&bx+w+14+vtw>RL,vx=inb?bx+w-14:bx+w+14;
    if(inb){x.textAlign="right";x.lineWidth=6;x.strokeStyle="rgba(0,0,0,0.55)";x.strokeText(vt,vx,by+bh*0.66);x.fillStyle="#ffffff";}else x.fillStyle=TX;
    x.fillText(vt,vx,by+bh*0.66);
    if(pm){x.fillStyle=inb?"#ffffff":SB;x.font="700 "+Math.floor(bh*0.28)+"px "+FONT;x.fillText(LL("세계 "+wrk(o.v)+"위"+(st.asc?"(낮은 순)":""),"World #"+wrk(o.v)+(st.asc?" (lowest)":"")),vx,by+bh*0.66+Math.floor(bh*0.3));}
    x.textAlign="left";
  });
  x.restore();
  if(vert){
    var ry0=area1+16;
    x.fillStyle=TX;x.font="800 "+(sz?112:130)+"px "+FONT;x.textAlign="right";x.fillText(yr,sz?RL:W-pad,ry0+(sz?108:120));x.textAlign="left";
    var fo=FOC(),kv=fo&&SER[fo]?valAt(SER[fo],T):null;
    if(kv!=null){
      var bw2=sz?RL-pad-290:W-2*pad-330,bh2=112,krk=wrk(kv);
      x.fillStyle=dark?"#1a2c3c":"#eef2f6";rr(x,pad,ry0,bw2,bh2,14);x.fill();x.strokeStyle="#f2b705";x.lineWidth=3;rr(x,pad,ry0,bw2,bh2,14);x.stroke();
      drawFlag(x,fo,pad+18,ry0+(bh2-54)/2,72,frame);
      x.fillStyle="#f2b705";var ft=LL(nm(fo)+" "+krk+"위"+(st.asc?"(낮은 순)":""),nm(fo)+" #"+krk+(st.asc?" (lowest)":"")),fz=36;x.font="800 36px "+FONT;while(fz>24&&x.measureText(ft).width>bw2-130){fz-=2;x.font="800 "+fz+"px "+FONT;}x.fillText(cutT(x,ft,bw2-130),pad+108,ry0+48);
      x.fillStyle=TX;x.font="700 30px "+FONT;x.fillText(fmtN(kv,I.dec),pad+108,ry0+90);
    }
  }
  foot(x,W,H,pad,I,vert,dark);
  g("sl").value=Math.round(T*100);g("yl").textContent=yr+LL("년","");
}
function setInd(id){
  st.id=id;pPause();
  loadInd(id,function(d){
    var ok=prepSeries(d,0.6);g("warn").style.display=ok?"none":"block";g("stage").style.display=ok?"block":"none";
    if(!ok)return;T=0;resetState();g("sl").max=(YS.length-1)*100;warm(frame);
  });
}
function onOpt(){warm(frame);}
boot(function(){
  var P=initPicker({onPick:setInd,filter:function(i){return i.y1-i.y0>=8||i.src==="bf";}});PK=P;
  var h=hashP();applyCommon(h);
  if(h.top&&{8:1,10:1,12:1,15:1}[h.top]){st.N=Number(h.top);}g("top").value=String(st.N);
  g("top").onchange=function(){st.N=Number(this.value);resetState();warm(frame);};
  if(h.order==="asc")st.asc=true;g("ord").value=st.asc?"asc":"desc";
  g("ord").onchange=function(){st.asc=this.value==="asc";resetState();warm(frame);};
  g("dl").innerHTML=Object.keys(IDX.countries).map(function(k){return'<option value="'+IDX.countries[k].ko+'"></option>';}).join("");
  function renderChips(){g("chips").innerHTML=st.isos.map(function(i){return'<span class="cr-chip">'+IDX.countries[i].ko+' <button type="button" data-x="'+i+'" aria-label="빼기">✕</button></span>';}).join("")||'<span style="color:#778;font-size:13px">나라를 추가해 주세요</span>';}
  function refresh(){resetState();warm(frame);}
  function showMode(){g("topbox").style.display=pickM()?"none":"block";g("pickbox").style.display=pickM()?"block":"none";g("mode").value=st.mode;}
  if(h.isos){st.isos=h.isos.split(",").filter(function(i){return IDX.countries[i];}).slice(0,10);if(st.isos.length>=2)st.mode="pick";}
  if(!st.isos.length)st.isos=["410","392","156","840","276"];
  g("mode").onchange=function(){st.mode=this.value;showMode();refresh();};
  g("cin").oninput=function(){var i=findC(this.value);if(i&&st.isos.indexOf(i)<0){if(st.isos.length>=10){alert("나라는 10개까지 고를 수 있습니다.");this.value="";return;}st.isos.push(i);this.value="";renderChips();refresh();}};
  g("chips").onclick=function(e){var b=e.target.closest("button[data-x]");if(!b)return;st.isos=st.isos.filter(function(i){return i!==b.getAttribute("data-x");});renderChips();refresh();};
  g("presets").onclick=function(e){var b=e.target.closest("button[data-p]");if(!b)return;st.isos=b.getAttribute("data-p").split(",");renderChips();refresh();};
  renderChips();showMode();
  wirePlayer();
  if(!P.choose(h.ind||"ny_gdp_pcap_cd"))P.choose("ny_gdp_pcap_cd");
  if(h.play==="1"){var sb=document.querySelector(".st-bar");if(sb)sb.scrollIntoView();setTimeout(function(){pPlay(true);},800);}
});
`;
const BUMP = String.raw`var PAGE="bump",st={id:"",ratio:"tall",theme:"light",sec:0.8,noSmall:true,ttl:"",sub:"",isos:["410","392","156","840","276"]},YS=[],SER={},RAW={},PK=null,RK={};
var SZ={wide:[1600,900],sq:[1080,1080],tall:[1080,1920]};
var PAL=["#257de0","#6a4ce2","#ec4647","#00b894","#f47230","#ee7fac","#008a17"];
var DASH=[[],[18,10],[4,8],[28,8,4,8],[],[12,6],[2,6]];
function resetState(){}
function others(){var f=FOC();return st.isos.filter(function(i){return !f||i!==f;});}
function colOf(iso){if(FOC()&&iso===FOC())return"#f2b705";return PAL[others().indexOf(iso)%PAL.length];}
function dashOf(iso){if(FOC()&&iso===FOC())return[];return DASH[others().indexOf(iso)%DASH.length];}
function buildRanks(){
  RK={};st.isos.forEach(function(i){RK[i]=YS.map(function(){return null;});});
  YS.forEach(function(y,yi){
    var vs=[];for(var k in RAW){if(RAW[k][yi]==null)continue;if(st.noSmall&&isSmall(k)&&st.isos.indexOf(k)<0)continue;vs.push(RAW[k][yi]);}
    st.isos.forEach(function(i){var v=RAW[i]?RAW[i][yi]:null;if(v==null)return;var r=1;for(var q=0;q<vs.length;q++)if(vs[q]>v)r++;RK[i][yi]={r:r,n:vs.length,v:v};});
  });
}
function rkAt(iso,t){var s=RK[iso],i=Math.floor(t),f=t-i;var a=s[i],b=i+1<s.length?s[i+1]:null;if(!a)return null;if(!b||f===0)return{r:a.r,o:a};return{r:a.r+(b.r-a.r)*f,o:f<0.5?a:b};}
function frame(){
  if(!YS.length||!RK[st.isos[0]]&&st.isos.length)return;
  var I=PK.map[st.id],cv=g("cv"),W=SZ[st.ratio][0],H=SZ[st.ratio][1];
  if(cv.width!==W||cv.height!==H){cv.width=W;cv.height=H;}
  var x=cv.getContext("2d"),dark=st.theme==="dark",vert=st.ratio==="tall";
  var BG=dark?"#0f1c28":"#ffffff",TX=dark?"#ffffff":"#17324a",SB=dark?"#a9b6c2":"#556",GR=dark?"#22364a":"#e7e7e7";
  x.fillStyle=BG;x.fillRect(0,0,W,H);x.textBaseline="alphabetic";
  var pad=vert?56:64,yi0=Math.min(YS.length-1,Math.round(T));
  var nn=0;st.isos.forEach(function(i){var o=RK[i]&&RK[i][yi0];if(o)nn=o.n;});
  var yy=head(x,W,pad,ttlOf(lblC(I)+LL(" 순위 변화"," rank over time")),subOf((nn?LL(nn+"개국 중 순위 · ","Rank among "+nn+" countries · "):"")+LL("위쪽이 높은 순위","Higher = better rank")+(unL(I)?LL(" · 지표 단위 "," · Unit: ")+unL(I):"")),vert,dark);
  var ids=st.isos.filter(function(i){return RK[i]&&RK[i].some(Boolean);});
  var mn=999,mx=1;ids.forEach(function(i){RK[i].forEach(function(o){if(o){if(o.r<mn)mn=o.r;if(o.r>mx)mx=o.r;}});});
  mn=Math.max(1,mn-1);mx=mx+1;
  var left=pad+(vert?70:80),right=W-pad-(vert?330:380),top=yy+(vert?50:34),bot=H-pad-(vert?270+SF(H,true):150);
  function X(t){return left+(right-left)*t/(YS.length-1);}function Y(r){return top+(bot-top)*(r-mn)/(mx-mn);}
  var step=mx-mn>40?10:mx-mn>16?5:mx-mn>8?2:1;
  x.font="500 "+(vert?24:20)+"px "+FONT;x.lineWidth=1;
  for(var r=Math.ceil(mn/step)*step;r<=mx;r+=step){x.strokeStyle=GR;x.beginPath();x.moveTo(left,Y(r));x.lineTo(right,Y(r));x.stroke();x.fillStyle=SB;x.textAlign="right";x.fillText(LL(r+"위","#"+r),left-12,Y(r)+7);x.textAlign="left";}
  var ty=Math.max(1,Math.floor(YS.length/6));x.fillStyle=SB;x.textAlign="center";
  for(var yi=0;yi<YS.length;yi+=ty){x.fillText(YS[yi],X(yi),bot+36);}x.textAlign="left";
  var heads=[];
  ids.forEach(function(iso){
    var s=RK[iso],c=colOf(iso),kor=!!FOC()&&iso===FOC();
    x.strokeStyle=c;x.lineWidth=kor?(vert?10:8):(vert?6:5);x.lineJoin="round";x.lineCap="round";x.setLineDash(dashOf(iso));x.beginPath();
    var started=false,lastP=null,top0=Math.floor(T);
    for(var i=0;i<=top0&&i<s.length;i++){var o=s[i];if(!o){started=false;continue;}var px=X(i),py=Y(o.r);if(!started){x.moveTo(px,py);started=true;}else x.lineTo(px,py);lastP={x:px,y:py,r:o.r};}
    var h=rkAt(iso,T);
    if(h&&started&&T>top0&&top0<s.length-1&&s[top0]&&s[top0+1]){var px2=X(T),py2=Y(h.r);x.lineTo(px2,py2);lastP={x:px2,y:py2,r:h.r};}
    x.stroke();x.setLineDash([]);
    if(lastP)heads.push({iso:iso,c:c,p:lastP,kor:kor});
  });
  heads.sort(function(a,b){return a.p.y-b.p.y;});
  var minGap=vert?52:42,prevY=-1e9;
  heads.forEach(function(h){
    x.fillStyle=h.c;x.beginPath();x.arc(h.p.x,h.p.y,h.kor?(vert?14:11):(vert?11:9),0,6.2832);x.fill();x.strokeStyle=BG;x.lineWidth=3;x.stroke();
    var ly=Math.max(h.p.y,prevY+minGap);prevY=ly;var fw=vert?42:34;
    drawFlag(x,h.iso,h.p.x+20,ly-fw*0.375,fw,frame);
    x.fillStyle=h.kor?(dark?"#f2b705":"#a67c00"):TX;x.font="800 "+(vert?31:25)+"px "+FONT;
    x.fillText(nm(h.iso)+" "+LL(Math.round(h.p.r)+"위","#"+Math.round(h.p.r)),h.p.x+20+fw+10,ly+10);
  });
  var yr=YS[yi0];
  x.fillStyle=TX;x.font="800 "+(vert?120:96)+"px "+FONT;x.textAlign="right";x.fillText(yr,W-pad,vert?H-pad-120-SF(H,true):pad+86);x.textAlign="left";
  foot(x,W,H,pad,I,vert,dark);
  g("sl").value=Math.round(T*100);g("yl").textContent=yr+LL("년","");
}
function renderChips(){g("chips").innerHTML=st.isos.map(function(i){return'<span class="cr-chip">'+IDX.countries[i].ko+' <button type="button" data-x="'+i+'" aria-label="빼기">✕</button></span>';}).join("")||'<span style="color:#778;font-size:13px">나라를 추가해 주세요</span>';}
function warm(cb){preloadFlags(st.isos,cb);}
function refresh(){if(YS.length){buildRanks();warm(frame);}}
function onOpt(){if(YS.length){buildRanks();}}
function setInd(id){
  st.id=id;pPause();
  loadInd(id,function(d){
    var ok=prepSeries(d,0.8);g("warn").style.display=ok?"none":"block";g("stage").style.display=ok?"block":"none";
    if(!ok)return;T=0;g("sl").max=(YS.length-1)*100;buildRanks();warm(frame);
  });
}
boot(function(){
  g("dl").innerHTML=Object.keys(IDX.countries).map(function(k){return'<option value="'+IDX.countries[k].ko+'"></option>';}).join("");
  var P=initPicker({onPick:setInd,filter:function(i){return i.y1-i.y0>=8||i.src==="bf";}});PK=P;
  var h=hashP();applyCommon(h);
  if(h.isos){var l=h.isos.split(",").filter(function(i){return IDX.countries[i];}).slice(0,7);if(l.length)st.isos=l;}
  wirePlayer();renderChips();
  g("cin").oninput=function(){var i=findC(this.value);if(i&&st.isos.indexOf(i)<0){if(st.isos.length>=7){alert("나라는 7개까지 고를 수 있습니다.");this.value="";return;}st.isos.push(i);this.value="";renderChips();refresh();}};
  g("chips").onclick=function(e){var b=e.target.closest("button[data-x]");if(!b)return;st.isos=st.isos.filter(function(i){return i!==b.getAttribute("data-x");});renderChips();refresh();};
  g("presets").onclick=function(e){var b=e.target.closest("button[data-p]");if(!b)return;st.isos=b.getAttribute("data-p").split(",");renderChips();refresh();};
  if(!P.choose(h.ind||"ny_gdp_pcap_cd"))P.choose("ny_gdp_pcap_cd");
  if(h.play==="1"){var sb=document.querySelector(".st-bar");if(sb)sb.scrollIntoView();setTimeout(function(){pPlay(true);},800);}
});
`;
const MOTION = String.raw`var PAGE="motion",st={id:"",ratio:"tall",theme:"light",sec:0.8,noSmall:true,ttl:"",sub:"",region:"world"},YS=[],SER={},RAW={},PK=null,GEO=null,PATHS=[],BR=[];
var SZ={wide:[1600,900],sq:[1080,1080],tall:[1080,1920]};
var VCOL=["#3b6fd4","#8db3ec","#e6e2d3","#f0a487","#d2412c"],NEU="#e5e8ec";
function resetState(){}
function skip(iso){return st.noSmall&&isSmall(iso);}
function hexRGB(h){return[parseInt(h.substr(1,2),16),parseInt(h.substr(3,2),16),parseInt(h.substr(5,2),16)];}
function lerpC(a,b,f){var p=hexRGB(a),q=hexRGB(b);return"rgb("+Math.round(p[0]+(q[0]-p[0])*f)+","+Math.round(p[1]+(q[1]-p[1])*f)+","+Math.round(p[2]+(q[2]-p[2])*f)+")";}
function colorFor(v){
  if(v==null)return NEU;
  var i=0;while(i<4&&v>=BR[i+1])i++;
  var pos=i+(BR[i+1]>BR[i]?(v-BR[i])/(BR[i+1]-BR[i]):0.5)-0.5;pos=Math.max(0,Math.min(4,pos));
  var a=Math.floor(pos),b=Math.min(4,a+1);return lerpC(VCOL[a],VCOL[b],pos-a);
}
function makeBins(){
  var all=[];for(var k in SER)SER[k].forEach(function(v){if(v!=null)all.push(v);});
  all.sort(function(a,b){return a-b;});var n=all.length;
  BR=[all[0],all[Math.floor(n*0.2)],all[Math.floor(n*0.4)],all[Math.floor(n*0.6)],all[Math.floor(n*0.8)],all[n-1]];
}
function frame(){
  if(!GEO||!YS.length)return;
  var I=PK.map[st.id],cv=g("cv"),W=SZ[st.ratio][0],H=SZ[st.ratio][1];
  if(cv.width!==W||cv.height!==H){cv.width=W;cv.height=H;}
  var x=cv.getContext("2d"),dark=st.theme==="dark",vert=st.ratio==="tall",wide=st.ratio==="wide";
  var BG=dark?"#0f1c28":"#ffffff",TX=dark?"#ffffff":"#17324a",SB=dark?"#a9b6c2":"#556",SEA=dark?"#16293a":"#eaf1f8";
  x.fillStyle=BG;x.fillRect(0,0,W,H);x.textBaseline="alphabetic";
  var pad=vert?56:60;
  var yy=head(x,W,pad,ttlOf(lblC(I)),subOf(LL("빨강일수록 값이 높고 파랑일수록 낮음","Red = higher value, blue = lower")+(unL(I)?LL(" · 단위 "," · Unit: ")+unL(I):"")),vert,dark);
  var box=(IDX.regions&&IDX.regions[st.region])||[0,0,GEO.w,GEO.h],bw0=box[2]-box[0],bh0=box[3]-box[1],ex=bw0*0.05,ey=bh0*0.05;
  var bx0=box[0]-ex,by0=box[1]-ey;bw0+=2*ex;bh0+=2*ey;
  if(st.region==="world"){bx0=0;by0=0;bw0=GEO.w;bh0=GEO.h;}
  var aw=wide?1000:(vert?W:W-2*pad),ah=wide?H-yy-pad-110:(vert?(st.region==="world"?560:660):(st.ratio==="sq"?400:300));
  var sc=Math.min(aw/bw0,ah/bh0),dw=bw0*sc,dh=bh0*sc,ax=(vert?0:pad)+(aw-dw)/2,ay=yy+12;
  x.save();rr(x,ax,ay,dw,dh,vert?0:10);x.clip();x.fillStyle=SEA;x.fillRect(ax,ay,dw,dh);
  x.translate(ax-bx0*sc,ay-by0*sc);x.scale(sc,sc);
  var rows=[];
  PATHS.forEach(function(p){
    var s=SER[p.id],v=s?valAt(s,T):null;if(v!=null&&!skip(p.id))rows.push({iso:p.id,v:v});
    x.fillStyle=colorFor(v);x.fill(p.p);x.lineWidth=0.5/sc*Math.max(1,sc*0.6);x.strokeStyle=dark?"#0f1c28":"#fff";x.stroke(p.p);
  });
  var fo0=FOC(),kp=fo0?PATHS.filter(function(p){return p.id===fo0;})[0]:null;if(kp){x.lineWidth=2.2/sc*Math.max(1,sc*0.6);x.strokeStyle="#111";x.stroke(kp.p);}
  x.restore();
  rows.sort(function(a,b){return b.v-a.v;});
  var ly=ay+dh+36,lx=pad,maxX=wide?pad+aw:W-pad;x.font="500 "+(vert?24:20)+"px "+FONT;
  for(var i=0;i<5;i++){var t=fmtN(BR[i],I.dec)+" ~ "+fmtN(BR[i+1],I.dec),tw=x.measureText(t).width+44;if(lx+tw>maxX&&lx>pad){lx=pad;ly+=vert?38:32;}
    x.fillStyle=VCOL[i];x.fillRect(lx,ly-15,24,14);x.fillStyle=SB;x.fillText(t,lx+32,ly);lx+=tw+12;}
  var yr=YS[Math.min(YS.length-1,Math.round(T))];
  var px,py,pw;if(wide){px=pad+aw+44;py=ay;pw=W-pad-px;}else{px=pad;py=ly+(vert?40:26);pw=W-2*pad;}
  x.fillStyle=TX;x.font="800 "+(vert?112:120)+"px "+FONT;x.fillText(yr,px,py+96);
  var ry=py+(vert?140:150);x.font="800 "+(vert?32:27)+"px "+FONT;x.fillStyle=TX;x.fillText(LL("세계 순위 (값이 큰 순서)","World ranking (highest first)"),px,ry);
  var rh=vert?58:50,avail=H-pad-SF(H,vert)-(vert?70:100)-(ry+16),nrow=Math.max(2,Math.min(6,Math.floor(avail/rh-1.6)));
  var list=rows.slice(0,nrow).map(function(r,i){return{r:r,k:i+1};});
  var fo1=FOC(),kk=fo1?rows.findIndex(function(r){return r.iso===fo1;}):-1;if(kk>=nrow)list.push({r:rows[kk],k:kk+1,gap:true});
  ry+=16;
  list.forEach(function(q,idx){
    if(q.gap&&idx===nrow){x.fillStyle=SB;x.font="700 24px "+FONT;x.fillText("⋯",px+10,ry+rh*0.5);ry+=rh*0.55;}
    var hl=!!FOC()&&q.r.iso===FOC();if(hl){x.fillStyle=dark?"#4a3d0a":"#fff1c2";x.fillRect(px-8,ry,pw+16,rh-6);}
    var fs=vert?32:26;x.font="700 "+fs+"px "+FONT;x.fillStyle=SB;x.textAlign="right";x.fillText(q.k,px+46,ry+rh*0.62);
    var fw=vert?46:38;drawFlag(x,q.r.iso,px+62,ry+(rh-6-fw*0.75)/2,fw,frame);
    x.textAlign="left";x.fillStyle=TX;var vs=fmtN(q.r.v,I.dec),vw=x.measureText(vs).width;x.fillText(cutT(x,nm(q.r.iso),pw-62-fw-14-vw-20),px+62+fw+12,ry+rh*0.62);
    x.textAlign="right";x.fillText(vs,px+pw,ry+rh*0.62);x.textAlign="left";ry+=rh;
  });
  foot(x,W,H,pad,I,vert,dark,rows.length+LL("개국"," countries")+(st.noSmall?" ("+fl()+")":""));
  g("sl").value=Math.round(T*100);g("yl").textContent=yr+LL("년","");
}
function warm(cb){var set={};if(FOC())set[FOC()]=1;for(var yi=0;yi<YS.length;yi++){var rows=[];for(var k in SER){if(skip(k))continue;var v=SER[k][yi];if(v!=null)rows.push({k:k,v:v});}rows.sort(function(a,b){return b.v-a.v;});rows.slice(0,7).forEach(function(r){set[r.k]=1;});}preloadFlags(Object.keys(set),cb);}
function onOpt(){warm(frame);}
function setInd(id){
  st.id=id;pPause();
  loadInd(id,function(d){
    var ok=prepSeries(d,60);g("warn").style.display=ok?"none":"block";g("stage").style.display=ok?"block":"none";
    if(!ok)return;makeBins();T=0;g("sl").max=(YS.length-1)*100;warm(frame);
  });
}
boot(function(){
  fetch("/world/geo.json?v="+(window.WVER||"")).then(function(r){return r.json();}).then(function(j){
    GEO=j;PATHS=j.countries.map(function(c){return{id:c.id,p:new Path2D(c.d)};});
    var P=initPicker({onPick:setInd,filter:function(i){return i.y1-i.y0>=8;}});PK=P;
    var h=hashP();applyCommon(h);
    if(h.region&&IDX.regions&&IDX.regions[h.region])st.region=h.region;g("reg").value=st.region;
    g("reg").onchange=function(){st.region=this.value;frame();};
    wirePlayer();
    if(!P.choose(h.ind||"hdi"))P.choose("hdi");
    if(h.play==="1"){var sb=document.querySelector(".st-bar");if(sb)sb.scrollIntoView();setTimeout(function(){pPlay(true);},800);}
  });
});
`;

export const BUILD_VER = String(Date.now());
export const WORLD_CSS = `<style>
.hd div{max-width:1680px}
.cr{max-width:1560px;margin:0 auto;padding:20px 24px 64px}.cr h1{margin:4px 0 6px}
.cr-tabs{display:flex;gap:8px;margin:12px 0 18px;flex-wrap:wrap}.cr-tabs a{padding:8px 14px;border-radius:99px;border:1.5px solid #d6dde5;font-weight:700;font-size:14px;color:#445;text-decoration:none;background:#fff}.cr-tabs a:hover{border-color:#17324a}.cr-tabs a.on{background:#17324a;border-color:#17324a;color:#fff}
.st{display:grid;grid-template-columns:300px minmax(0,1fr);gap:22px;align-items:start}
@media(max-width:980px){.st{grid-template-columns:1fr}.st>section{order:-1}}
.st-side{border:1px solid var(--line);border-radius:14px;padding:16px;background:#fff;position:sticky;top:72px;max-height:calc(100vh - 88px);overflow:auto}
@media(max-width:980px){.st-side{position:static;max-height:none}}
.st-f{margin:0 0 14px}.st-f>label{display:block;font-size:12.5px;font-weight:700;color:#667;margin:0 0 5px}
.st-f select,.st-f input[type=text],.st-f input[type=search]{width:100%;box-sizing:border-box;padding:9px 11px;border:1px solid #cfd6de;border-radius:9px;font-size:14.5px;font-weight:600;background:#fff}
.st-f .chk{display:flex;gap:8px;align-items:center;font-size:14px;font-weight:600;color:#334}.st-f .chk input{width:18px;height:18px}
.st-find{position:relative}
.st-sr{position:absolute;left:0;right:0;top:100%;margin-top:4px;background:#fff;border:1px solid #cfd6de;border-radius:10px;box-shadow:0 10px 30px rgba(20,40,60,.15);max-height:340px;overflow:auto;z-index:30;display:none}.st-sr div{padding:9px 12px;cursor:pointer;border-bottom:1px solid #f0f2f5;font-size:14px;font-weight:700}.st-sr div:hover{background:#f1f5fa}.st-sr small{display:block;font-weight:500;color:#778;font-size:12px}
.st-bar{scroll-margin-top:68px}.st-bar{display:flex;flex-wrap:wrap;gap:8px 10px;align-items:center;margin:0 0 12px}
.st-stage{background:#e9eef4;border-radius:14px;padding:16px;display:flex;justify-content:center;align-items:flex-start}
.st-stage canvas{display:block;width:auto;height:auto;max-width:100%;border-radius:8px;box-shadow:0 6px 24px rgba(20,40,60,.18);background:#fff}
.st-stage canvas.r-tall{max-height:calc(100vh - 150px)}.st-stage canvas.r-sq{max-height:calc(100vh - 150px)}.st-stage canvas.r-wide{max-height:calc(100vh - 150px)}
.cr-btn{padding:10px 16px;border-radius:10px;border:1.5px solid #17324a;background:#17324a;color:#fff;font:inherit;font-size:14.5px;font-weight:700;cursor:pointer}.cr-btn.o{background:#fff;color:#17324a}.cr-btn:disabled{opacity:.6;cursor:wait}
.cr-chip{display:inline-flex;align-items:center;gap:6px;padding:5px 5px 5px 11px;border-radius:99px;background:#eef3f9;font-weight:700;font-size:13.5px;margin:0 6px 6px 0}.cr-chip button{width:22px;height:22px;border-radius:50%;border:0;background:#cfd8e3;cursor:pointer;font-size:11px}
.pre{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}.pre button{padding:6px 10px;border-radius:99px;border:1.5px solid #d6dde5;background:#fff;font:inherit;font-size:13px;font-weight:700;color:#445;cursor:pointer}.pre button:hover{border-color:#17324a}
.cr input[type=range]{flex:1;min-width:140px}
.cr-dur{font-size:13px;color:#667;font-weight:600;white-space:nowrap}.cr-note{font-size:13px;color:#667;line-height:1.65;margin:12px 0 0}.cr-tx{font-size:15px;line-height:1.7;margin:12px 0;color:#223}
.cr-warn{display:none;padding:14px;border-radius:10px;background:#fff3e0;color:#7a4a00;font-weight:600;margin-bottom:12px}
.hub-hero{padding:6px 0 4px}.hub-hero p{max-width:760px}
.hub-search{position:relative;max-width:620px;margin:14px 0 6px}.hub-search input{width:100%;box-sizing:border-box;padding:14px 18px;border:1.5px solid #cfd6de;border-radius:14px;font-size:17px;font-weight:600}.hub-search input:focus{outline:none;border-color:#17324a}
.hub-sr{position:absolute;left:0;right:0;top:100%;margin-top:6px;background:#fff;border:1px solid #cfd6de;border-radius:14px;box-shadow:0 10px 30px rgba(20,40,60,.15);max-height:440px;overflow:auto;z-index:30;display:none}
.hub-sr .it{padding:10px 14px;border-bottom:1px solid #f0f2f5}.hub-sr .it b{display:block;font-size:15px}.hub-sr .it small{color:#778;font-size:12.5px}.hub-sr .it span{display:inline-block;margin:6px 6px 0 0}.hub-sr .it a{font-size:13px;font-weight:700;color:#17324a;padding:3px 9px;border:1.5px solid #d6dde5;border-radius:99px;text-decoration:none}.hub-sr .it a:hover{border-color:#17324a}
.hub-chips{display:flex;flex-wrap:wrap;gap:8px;margin:16px 0}.hub-chips button{padding:8px 15px;border-radius:99px;border:1.5px solid #d6dde5;background:#fff;font:inherit;font-size:14.5px;font-weight:700;color:#445;cursor:pointer}.hub-chips button.on{background:#17324a;border-color:#17324a;color:#fff}
.hub-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:14px}
.tc{display:flex;flex-direction:column;gap:8px;border:1px solid var(--line);border-radius:14px;padding:16px;background:#fff;text-decoration:none;color:inherit;transition:border-color .15s,transform .15s}.tc:hover{border-color:#17324a;transform:translateY(-2px)}
.tc-t{font-size:12.5px;font-weight:800;color:#fff;background:#17324a;align-self:flex-start;padding:3px 9px;border-radius:6px}.tc-t.race{background:#d2412c}.tc-t.bump{background:#6a4ce2}.tc-t.motion{background:#1d8a6e}.tc-t.compare{background:#2f63c4}
.tc h3{margin:0;font-size:18px;line-height:1.35}.tc p{margin:0;font-size:14px;line-height:1.6;color:#556;flex:1}
.tc-k{font-size:13.5px;font-weight:700;padding:8px 10px;border-radius:9px;background:#fff6d6;color:#6b4e00}
.hub-tools{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:12px;margin:8px 0 28px}
.hub-tools a{border:1.5px solid #d6dde5;border-radius:14px;padding:14px 16px;text-decoration:none;color:inherit;background:#fff}.hub-tools a:hover{border-color:#17324a}.hub-tools b{display:block;font-size:16px;margin-bottom:3px}.hub-tools span{font-size:13.5px;color:#667;line-height:1.55}
.hub-h{font-size:20px;margin:30px 0 4px}
.pub #save,.pub #rec,.pub #tsave,.pub #tvert,.pub .cr-vnote,.pub .st-f:has(#musf),.pub .st-f:has(#fxw),.pub .st-f:has(#ttl),.pub .st-f:has(#sub),.pub .st-f:has(#ratio),.pub .st-f:has(#lang),.pub .st-f:has(#theme){display:none!important}
</style>`;

export const worldTabs = (on: string, B = "/world") => `<div class="cr-tabs"><a href="${B}"${on === "h" ? ' class="on"' : ""}>주제로 시작</a><a href="${B}/map"${on === "map" ? ' class="on"' : ""}>지도 탐색</a><a href="${B}/rank"${on === "rank" ? ' class="on"' : ""}>한국 순위표</a><a href="${B}/compare"${on === "c" ? ' class="on"' : ""}>나라 비교 카드</a><a href="${B}/race"${on === "r" ? ' class="on"' : ""}>순위 경주</a><a href="${B}/bump"${on === "b" ? ' class="on"' : ""}>순위 변화 선</a><a href="${B}/motion"${on === "m" ? ' class="on"' : ""}>움직이는 지도</a>${B === "/world" ? `<a href="/en/world${{ h: "", c: "/compare", r: "/race", b: "/bump", m: "/motion" }[on] ?? ""}" lang="en">English</a>` : ""}</div>`;

const FIND = `<div class="st-f"><label>지표 찾기</label><div class="st-find"><input id="isch" type="search" placeholder="예: 출산, 소득, 인터넷" autocomplete="off" aria-label="지표 검색"><div class="st-sr" id="sr"></div></div></div>
<div class="st-f"><label>분야</label><select id="cat" aria-label="분야"></select></div><div class="st-f"><label>지표</label><select id="ind" aria-label="지표"></select></div>`;
const TEXTS = `<div class="st-f"><label>제목 (비우면 자동)</label><input id="ttl" type="text" placeholder="직접 쓰면 영상 제목이 됩니다" autocomplete="off"></div><div class="st-f"><label>부제 (비우면 자동)</label><input id="sub" type="text" placeholder="예: 인구 100만 명 이상 나라" autocomplete="off"></div>`;
const OPTS = `<div class="st-f"><label>화면 비율</label><select id="ratio"><option value="tall">세로 9:16 (쇼츠·릴스)</option><option value="wide">가로 16:9</option><option value="sq">정사각 1:1</option></select></div>
<div class="st-f"><label>강조 나라 (노란색·하단 배지)</label><select id="foc"><option value="auto">자동</option></select></div>
<div class="st-f"><label>영상 언어</label><select id="lang"><option value="ko">한국어</option><option value="en">English</option></select></div>
<div class="st-f"><label>배경</label><select id="theme"><option value="light">밝은 배경</option><option value="dark">어두운 배경</option></select></div>`;
const SMALL = `<div class="st-f"><label>나라 걸러내기: 인구</label><select id="minpop"><option value="0">제한 없음</option><option value="1000000">100만 명 이상</option><option value="5000000">500만 명 이상</option><option value="10000000">1,000만 명 이상</option><option value="50000000">5,000만 명 이상</option><option value="100000000">1억 명 이상</option></select></div><div class="st-f"><label>나라 걸러내기: 면적</label><select id="minarea"><option value="0">제한 없음</option><option value="10000">1만㎢ 이상</option><option value="100000">10만㎢ 이상</option><option value="500000">50만㎢ 이상</option><option value="1000000">100만㎢ 이상</option></select></div>`;
const MUSIC = `<div class="st-f"><label>배경음악 (내 컴퓨터의 음악 파일)</label><input id="musf" type="file" accept="audio/*"><div class="cr-note" id="musn"></div><label class="chk"><input id="muson" type="checkbox">영상 저장 때 음악 넣기</label><label style="margin-top:8px">음악 볼륨<input id="musv" type="range" min="5" max="100" value="25"></label><button type="button" class="cr-btn o" id="musx" style="margin-top:6px">저장된 음악 지우기</button><div class="cr-note">음악은 이 브라우저에만 저장되고 서버로 보내지지 않습니다. 저작권이 해결된 음악만 쓰세요.</div></div>`;
const FXUI = `<div class="st-f"><label>영상 효과 (원하는 것만 골라 넣기)</label><label class="chk"><input id="fxw" type="checkbox">문구 팝업 (WOW 등)</label><input id="fxt" type="text" value="WOW!" maxlength="14" placeholder="화면에 크게 뜰 문구" autocomplete="off" aria-label="팝업 문구"><label class="chk"><input id="fxf" type="checkbox">화면 번쩍임</label><label class="chk"><input id="fxs" type="checkbox">화면 흔들림</label><label class="chk"><input id="fxc" type="checkbox">색종이 터뜨리기</label><label style="margin-top:8px">효과가 터지는 시점 <b id="fxav">60%</b><input id="fxa" type="range" min="0" max="100" value="60"></label><label class="chk"><input id="fxn" type="checkbox" checked>효과음 함께 넣기</label><button type="button" class="cr-btn o" id="fxp" style="margin-top:6px">효과 미리보기</button><div class="cr-note">고른 효과가 영상 저장에도 그대로 들어갑니다. 효과음은 GMR이 직접 만든 소리라 저작권 문제가 없습니다.</div></div>`;
const SPEED = `<div class="st-f"><label>재생 속도</label><select id="spd"><option value="0.8">보통</option><option value="1.3">느리게</option><option value="0.5">빠르게</option></select></div>`;
const PLAYBAR = `<div class="st-bar"><button type="button" class="cr-btn" id="play">▶ 재생</button><button type="button" class="cr-btn o" id="rst">⏮ 처음으로</button><input type="range" id="sl" min="0" max="100" value="0" aria-label="연도"><b id="yl"></b><span id="dur" class="cr-dur"></span><button type="button" class="cr-btn o" id="save">📷 현재 화면 저장</button><button type="button" class="cr-btn" id="rec">🎬 영상 저장</button></div>`;
const WARN = `<div class="cr-warn" id="warn">이 지표는 연도별 자료가 부족해서 만들 수 없습니다. 다른 지표를 골라 주세요.</div>`;
const NOTE_VIDEO = `<p class="cr-note cr-vnote">영상 저장은 처음부터 끝까지 재생하면서 녹화합니다(크롬·엣지 권장). 최신 크롬에서는 MP4로, 그렇지 않으면 WebM으로 저장됩니다. WebM이 안 열리면 편집 프로그램이나 변환 사이트에서 MP4로 바꿔 쓰세요. 녹화 중에는 이 탭을 다른 탭으로 돌리지 마세요.</p>`;
const SRC_PUB = `<p class="cr-note">출처: 세계은행(World Bank, 세계개발지표 WDI, CC BY 4.0), UNDP(인간개발보고서 자료, CC BY 3.0 IGO), 국기 그림은 flag-icons(MIT). 소프트파워 지수는 브랜드 파이낸스(Brand Finance) 글로벌 소프트파워 지수 발표 점수입니다. 순위는 인구 100만 명 이상 나라끼리 값이 큰 순서로 센 것입니다. 순위·그래프는 GMR이 가공한 것으로 세계은행·UNDP의 공식 입장이 아닙니다.</p>`;
const SRC = `<p class="cr-note">출처: 세계은행(World Bank, 세계개발지표 WDI, CC BY 4.0), UNDP(인간개발보고서 자료, CC BY 3.0 IGO), 국기 그림은 flag-icons(MIT). 소프트파워 지수는 브랜드 파이낸스(Brand Finance) 글로벌 소프트파워 지수 발표 점수입니다. 이미지·영상에는 출처가 들어 있습니다. 영상·블로그·카드뉴스 등에 쓸 때 '출처: 세계은행·UNDP, GMR 가공'을 함께 적어 주세요. 순위·그래프는 GMR이 가공한 것으로 세계은행·UNDP의 공식 입장이 아닙니다.</p>`;

const TOOLNAME: Record<Tool, string> = { race: "순위 경주", bump: "순위 변화 선", motion: "움직이는 지도", compare: "비교 카드" };
const TAGS: Record<string, string> = { econ: "돈·경제", pop: "인구·가족", life: "건강·교육·삶", green: "디지털·환경·안보" };

interface Rk { k: number; n: number; y: string; }

export function registerWorldCreator(app: Express, h: WorldHelpers) {
  const dir = path.resolve(process.cwd(), "world-data");
  // 같은 화면을 두 곳에 올린다: /world/* 는 보기 전용(제작 버튼·옵션 숨김), /studio/world/* 는 영상 제작용(검색 제외).
  // 공개 화면(/world/*)은 영어판(/en/world/*)과 hreflang으로 짝을 짓는다.
  const TOOLKEY: Record<string, string> = { c: "compare", r: "race", b: "bump", m: "motion" };
  const page = (p: string, title: string, description: string, body: string, noindex = false) => {
    const tool = p.split("/").pop() as string;
    if (p.startsWith(EN_B)) {
      const m = META_EN[tool];
      return app.get(p, (req: Request, res: Response, next: () => void) => {
        if (h.skip(req)) return next();
        h.send(res, 200, enChrome(h.layout({ title: `${m.title} | GMR`, description: m.description, canonical: `${h.site}${p}`, body, wide: true }), `${h.site}/world/${tool}`, `${h.site}${p}`));
      });
    }
    app.get(p, (req: Request, res: Response, next: () => void) => {
      if (h.skip(req)) return next();
      const html = h.layout({ title: `${title} | GMR`, description, canonical: `${h.site}${p}`, body, wide: true, noindex });
      h.send(res, 200, noindex ? html : addHreflang(html, `${h.site}${p}`, `${h.site}${EN_B}/${tool}`));
    });
  };
  for (const [pub, en] of [[true, false], [false, false], [true, true]] as [boolean, boolean][]) {
  const B = en ? EN_B : pub ? "/world" : "/studio/world";
  const studio = (on: string, title: string, intro: string, side: string, main: string, js: string) => {
    if (en) { const m = META_EN[TOOLKEY[on]]; return `${WORLD_CSS}<div class="cr pub"><h1>${m.h1}</h1><p class="meta">${m.intro}</p>${enTabs(on)}${enBody(`<div class="st"><aside class="st-side">${side}</aside><section>${main}</section></div>${SRC_PUB}</div><script>window.WVER="${BUILD_VER}";window.PUB=true;window.EN=true;${COMMON}\n${EN_CLIENT}\n${js}</script>`)}`; }
    return `${WORLD_CSS}<div class="cr${pub ? " pub" : ""}"><h1>${title}</h1><p class="meta">${intro}</p>${worldTabs(on, B)}<div class="st"><aside class="st-side">${side}</aside><section>${main}</section></div>${pub ? SRC_PUB : SRC}</div><script>window.WVER="${BUILD_VER}";window.PUB=${pub};${COMMON}\n${js}</script>`;
  };
  const CHIPS = `<div class="st-f"><label>나라 (이름을 입력해 추가)</label><div id="chips"></div><input id="cin" type="text" list="dl" placeholder="나라 이름 입력" autocomplete="off" aria-label="나라 추가"><datalist id="dl"></datalist></div>`;

  page(`${B}/compare`, pub ? "나라 비교 카드" : "나라 비교 카드 만들기", pub ? "나라 몇 개를 골라 세계은행·UNDP 지표를 국기와 함께 막대 그래프로 비교합니다." : "나라 몇 개를 골라 세계은행·UNDP 지표를 국기와 함께 막대 그래프 이미지로 비교하고 PNG로 저장합니다.",
    studio("c", "나라 비교 카드", pub ? "나라와 지표를 고르면 국기가 붙은 비교 그래프로 보여 줍니다." : "나라와 지표를 고르면 국기가 붙은 비교 이미지가 만들어집니다. 가로·정사각·세로로 저장해 영상, 블로그, 카드뉴스에 쓰세요.",
      `${FIND}<div class="st-f"><label>연도</label><select id="yr"></select></div>${CHIPS}<div class="pre" id="presets"><button type="button" data-p="410,392,156">한·일·중</button><button type="button" data-p="410,840,392,156,276,826">한·미·일·중·독·영</button><button type="button" data-p="410,392,156,158,344,702">동아시아 6곳</button></div>${TEXTS}${OPTS.replace('<option value="tall">세로 9:16 (쇼츠·릴스)</option><option value="wide">가로 16:9</option>', '<option value="wide">가로 16:9</option><option value="tall">세로 9:16 (쇼츠·릴스)</option>')}${SMALL}`,
      `<div class="st-bar"><button type="button" class="cr-btn" id="save">📷 이미지 저장(PNG)</button><button type="button" class="cr-btn o" id="copy">📋 요약 문장 복사</button></div><div class="st-stage"><canvas id="cv" width="1600" height="900" class="r-wide"></canvas></div><p class="cr-tx" id="tx"></p>`,
      COMPARE), !pub);
  page(`${B}/race`, pub ? "순위 경주" : "순위 경주 만들기", pub ? "세계은행·UNDP 지표의 상위 나라가 해마다 어떻게 바뀌는지 국기가 붙은 막대 경주로 봅니다." : "세계은행·UNDP 지표의 상위 나라가 해마다 어떻게 바뀌는지 국기가 붙은 막대 경주로 보고 영상으로 저장합니다.",
    studio("r", "순위 경주", pub ? "지표를 고르면 상위 나라들이 해마다 순위를 바꾸는 막대 경주가 재생됩니다." : "지표를 고르면 상위 나라들이 해마다 순위를 바꾸는 막대 경주가 재생됩니다. 영상으로 바로 저장해 쇼츠·릴스에 쓰세요.",
      `${FIND}<div class="st-f"><label>보기 방식</label><select id="mode"><option value="top">상위 나라 순위 경주</option><option value="pick">나라 직접 고르기 (4~8개국 권장)</option></select></div><div id="topbox" class="st-f"><label>보여줄 나라 수</label><select id="top"><option value="10">상위 10개국</option><option value="8">상위 8개국</option><option value="12">상위 12개국</option><option value="15">상위 15개국</option></select><label style="margin-top:10px">정렬 기준</label><select id="ord"><option value="desc">값이 큰 순서</option><option value="asc">값이 작은 순서 (낮은 나라부터)</option></select></div><div id="pickbox">${CHIPS}<div class="pre" id="presets"><button type="button" data-p="410,392,156,840,276">한·일·중·미·독</button><button type="button" data-p="410,392,156,158,344,702">동아시아 6곳</button><button type="button" data-p="410,156,356,76,643,710">한국과 신흥국</button></div></div>${TEXTS}${OPTS}${SPEED}${MUSIC}${FXUI}${SMALL}`,
      `${WARN}<div id="stage">${PLAYBAR}<div class="st-stage"><canvas id="cv" width="1080" height="1920" class="r-tall"></canvas></div>${NOTE_VIDEO}</div>`,
      `${PLAYER}\n${RACE}`), !pub);
  page(`${B}/bump`, pub ? "순위 변화 선" : "순위 변화 선 만들기", pub ? "나라 몇 개의 세계 순위가 해마다 어떻게 오르내렸는지 국기가 붙은 선으로 그려 봅니다." : "나라 몇 개의 세계 순위가 해마다 어떻게 오르내렸는지 국기가 붙은 선으로 그려 영상으로 저장합니다.",
    studio("b", "순위 변화 선", "나라를 고르면 선택한 지표의 세계 순위가 해마다 오르내리는 모습이 선으로 그려집니다. 위쪽이 높은 순위입니다.",
      `${FIND}${CHIPS}<div class="pre" id="presets"><button type="button" data-p="410,392,156,840,276">한·일·중·미·독</button><button type="button" data-p="410,392,156">한·일·중</button><button type="button" data-p="410,156,356,76,643">한국과 신흥국</button></div>${TEXTS}${OPTS}${SPEED}${MUSIC}${FXUI}${SMALL}`,
      `${WARN}<div id="stage">${PLAYBAR}<div class="st-stage"><canvas id="cv" width="1080" height="1920" class="r-tall"></canvas></div>${NOTE_VIDEO}</div>`,
      `${PLAYER}\n${BUMP}`), !pub);
  page(`${B}/motion`, pub ? "움직이는 세계 지도" : "움직이는 세계 지도 만들기", pub ? "세계은행·UNDP 지표가 해마다 어떻게 변하는지 세계 지도 색이 움직이는 모습으로 봅니다." : "세계은행·UNDP 지표가 해마다 어떻게 변하는지 세계 지도 색이 움직이는 영상으로 만들어 저장합니다.",
    studio("m", "움직이는 세계 지도", "지표를 고르면 해마다 나라 색이 바뀌는 세계 지도가 재생됩니다. 대륙을 골라 크게 확대할 수 있고, 강조 나라(기본 한국)는 검은 테두리로 표시됩니다.",
      `${FIND}<div class="st-f"><label>지도 범위</label><select id="reg"><option value="world">세계 전체</option><option value="asia">아시아</option><option value="mideast">중동</option><option value="europe">유럽</option><option value="africa">아프리카</option><option value="namerica">북·중미</option><option value="samerica">남미</option><option value="eurafrica">유라시아·아프리카</option><option value="americas">아메리카 전체</option><option value="oceania">오세아니아</option></select></div>${TEXTS}${OPTS}${SPEED}${MUSIC}${FXUI}${SMALL}`,
      `${WARN}<div id="stage">${PLAYBAR}<div class="st-stage"><canvas id="cv" width="1080" height="1920" class="r-tall"></canvas></div>${NOTE_VIDEO}</div>`,
      `${PLAYER}\n${MOTION}`), !pub);
  }

  // ── 첫 화면: 주제 카드 ──
  const hubCache: Record<string, string> = {};
  const buildHub = (pub: boolean) => {
    const B = pub ? "/world" : "/studio/world";
    if (hubCache[B]) return hubCache[B];
    const idx = JSON.parse(fs.readFileSync(path.join(dir, "index.json"), "utf-8"));
    const meta: Record<string, any> = {}; for (const i of idx.indicators) meta[i.id] = i;
    const readInd = (id: string) => { try { return JSON.parse(fs.readFileSync(path.join(dir, "ind", `${id}.json`), "utf-8")).data; } catch { return null; } };
    const pop: Record<string, number> = {}; const pd = readInd("sp_pop_totl");
    if (pd) for (const k in pd) { const ys = Object.keys(pd[k]).sort(); pop[k] = pd[k][ys[ys.length - 1]]; }
    const cy = new Date().getFullYear();
    const rank = (id: string): Rk | null => {
      const d = readInd(id); if (!d) return null;
      const cnt: Record<string, number> = {}; let mx = 0;
      for (const k in d) for (const y in d[k]) { cnt[y] = (cnt[y] || 0) + 1; if (cnt[y] > mx) mx = cnt[y]; }
      const ys = Object.keys(cnt).filter((y) => +y <= cy && cnt[y] >= mx * 0.8).sort().reverse();
      for (const y of ys) {
        const kv = d["410"]?.[y]; if (typeof kv !== "number") continue;
        let k = 1, n = 0; for (const c in d) { const v = d[c][y]; if (typeof v !== "number") continue; if (c !== "410" && pop[c] != null && pop[c] < 1e6) continue; n++; if (v > kv) k++; }
        return { k, n, y };
      }
      return null;
    };
    const enc = (s: string) => encodeURIComponent(s);
    const cards = TOPICS.filter((t) => meta[t.ind]).map((t) => {
      const r = rank(t.ind);
      const q = [`ind=${t.ind}`, `title=${enc(t.title)}`];
      if (t.top) q.push(`top=${t.top}`); if (t.order) q.push(`order=${t.order}`); if (t.isos) q.push(`isos=${t.isos}`); if (t.region) q.push(`region=${t.region}`);
      if (t.tool !== "compare") q.push("play=1"); else q.push("ratio=wide");
      const href = `${B}/${t.tool}#${q.join("&")}`;
      const pos = r ? (r.k / r.n <= 0.1 ? "hi" : r.k / r.n >= 0.9 ? "lo" : "mid") : "none";
      const badge = r ? `<div class="tc-k">한국 ${r.n}개국 중 ${r.k}위 (${r.y}년, 값이 큰 순서)</div>` : "";
      return `<a class="tc" href="${href}" data-tag="${t.tag}" data-pos="${pos}"><span class="tc-t ${t.tool}">${TOOLNAME[t.tool]}</span><h3>${t.title}</h3><p>${t.desc}</p>${badge}</a>`;
    }).join("");
    const chips = `<button type="button" class="on" data-f="all">전체</button>${Object.entries(TAGS).map(([k, v]) => `<button type="button" data-f="${k}">${v}</button>`).join("")}<button type="button" data-f="hi">한국이 큰 쪽 10%</button><button type="button" data-f="lo">한국이 작은 쪽 10%</button>`;
    let hubHtml = `${WORLD_CSS}<div class="cr${pub ? " pub" : ""}"><div class="hub-hero"><h1>세계 속 한국, 숫자로 보기</h1><p class="meta">세계은행·UNDP 지표 ${idx.indicators.length}개로 한국이 세계 몇 위인지, 어떻게 변했는지 보여 줍니다. ${pub ? "주제 카드를 누르면 바로 재생됩니다." : "주제 카드를 누르면 이미지나 영상이 완성된 채로 열립니다."}</p></div>${worldTabs("h", B)}
<div class="hub-search"><input id="hq" type="search" placeholder="지표를 직접 찾기 (예: 출산, 소득, 인터넷, 온실가스)" autocomplete="off" aria-label="지표 검색"><div class="hub-sr" id="hs"></div></div>
<h2 class="hub-h">바로 볼 만한 주제 ${TOPICS.length}가지</h2><div class="hub-chips" id="hc">${chips}</div><div class="hub-grid" id="hg">${cards}</div>
<h2 class="hub-h">직접 만들기</h2><div class="hub-tools"><a href="${B}/race"><b>순위 경주</b><span>상위 나라가 해마다 자리를 바꾸는 막대 영상</span></a><a href="${B}/bump"><b>순위 변화 선</b><span>고른 나라의 순위가 오르내린 선 영상</span></a><a href="${B}/motion"><b>움직이는 지도</b><span>대륙을 골라 색이 바뀌는 지도 영상</span></a><a href="${B}/compare"><b>나라 비교 카드</b><span>국기가 붙은 비교 이미지</span></a><a href="${B}/map"><b>지도 탐색</b><span>나라를 눌러 보며 기준 나라와 비교</span></a><a href="${B}/rank"><b>한국 순위표</b><span>지표 ${idx.indicators.length}개에서 한국의 세계 순위</span></a></div>
<p class="cr-note">한국 순위는 인구 100만 명 이상 나라끼리 값이 큰 순서로 센 것이며, 지표마다 자료가 충분한 가장 최근 해 기준입니다. 순위가 높다고 늘 좋은 것은 아닙니다(예: 실업률).</p>${pub ? SRC_PUB : SRC}${pub ? `<a class="more" href="/korea" style="display:inline-block;margin-top:14px;font-weight:800">국내 시군구 통계는 우리 동네 통계 지도에서 보기 →</a>` : ""}</div>
<script>window.WVER="${BUILD_VER}";(function(){var g=function(i){return document.getElementById(i);},IDX=null;
g("hc").addEventListener("click",function(e){var b=e.target.closest("button[data-f]");if(!b)return;var f=b.getAttribute("data-f");[].forEach.call(g("hc").children,function(x){x.classList.toggle("on",x===b);});[].forEach.call(g("hg").children,function(c){var ok=f==="all"||c.getAttribute("data-tag")===f||c.getAttribute("data-pos")===f;c.style.display=ok?"":"none";});});
var q=g("hq"),s=g("hs");
function show(){var t=q.value.replace(/\\s/g,"");if(!t||!IDX){s.style.display="none";return;}var r=IDX.indicators.filter(function(i){return(i.tname+i.name).replace(/\\s/g,"").indexOf(t)>=0;}).slice(0,10);
s.innerHTML=r.map(function(i){var h="#ind="+i.id;return'<div class="it"><b>'+(i.name===i.tname?i.name:i.tname+" · "+i.name)+"</b><small>"+IDX.cats[i.cat]+(i.unit?" · "+i.unit:"")+'</small><span><a href="${B}/map'+h+'">지도</a> <a href="${B}/race'+h+'&play=1">순위 경주</a> <a href="${B}/motion'+h+'&play=1">움직이는 지도</a> <a href="${B}/compare'+h+'">비교 카드</a></span></div>';}).join("")||'<div class="it">찾는 지표가 없습니다</div>';s.style.display="block";}
q.addEventListener("input",function(){if(IDX)return show();fetch("/world/index.json?v="+(window.WVER||"")).then(function(r){return r.json();}).then(function(j){IDX=j;show();});});
document.addEventListener("click",function(e){if(!e.target.closest(".hub-search"))s.style.display="none";});})();</script>`;
    if (pub) hubHtml = hubHtml.replace('<h2 class="hub-h">직접 만들기</h2>', '<h2 class="hub-h">직접 골라 보기</h2>').replace("막대 영상", "막대 경주").replace("선 영상", "선 그래프").replace("지도 영상", "지도").replace("비교 이미지</span>", "비교 그래프</span>");
    return (hubCache[B] = hubHtml);
  };
  app.get("/world", (req: Request, res: Response, next: () => void) => {
    if (h.skip(req)) return next();
    h.send(res, 200, h.layout({ title: "세계 속 한국, 숫자로 보기 | GMR", description: "세계은행·UNDP 지표로 한국이 세계 몇 위인지, 어떻게 변했는지 지도·순위 경주·비교 그래프로 봅니다.", canonical: `${h.site}/world`, body: buildHub(true), wide: true }).replace("</head>", `<link rel="alternate" hreflang="ko" href="${h.site}/world"><link rel="alternate" hreflang="en" href="${h.site}${EN_B}"><link rel="alternate" hreflang="x-default" href="${h.site}${EN_B}"></head>`));
  });
  let hubEn = "";
  app.get(EN_B, (req: Request, res: Response, next: () => void) => {
    if (h.skip(req)) return next();
    if (!hubEn) { const idx = JSON.parse(fs.readFileSync(path.join(dir, "index.json"), "utf-8")); hubEn = buildHubEn(WORLD_CSS, enBody(SRC_PUB), idx.indicators.length, BUILD_VER); }
    h.send(res, 200, enChrome(h.layout({ title: "World Rankings by Country, Animated | GMR", description: "Animated bar chart races, rank charts and world maps for World Bank and UNDP indicators. See where every country ranks and how it changed.", canonical: `${h.site}${EN_B}`, body: hubEn, wide: true }), `${h.site}/world`, `${h.site}${EN_B}`));
  });
  app.get("/studio/world", (req: Request, res: Response, next: () => void) => {
    if (h.skip(req)) return next();
    h.send(res, 200, h.layout({ title: "세계 속 한국 영상 만들기 | GMR", description: "세계은행·UNDP 지표로 순위 경주·지도 영상과 비교 이미지를 만듭니다.", canonical: `${h.site}/studio/world`, body: buildHub(false), wide: true, noindex: true }));
  });
  if (process.env.NODE_ENV === "production") setTimeout(() => { try { buildHub(true); buildHub(false); } catch {} }, 25000);
}
