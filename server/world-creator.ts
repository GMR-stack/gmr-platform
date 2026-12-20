import type { Express, Request, Response } from "express";
import type { WorldHelpers } from "./world";

// 크리에이터용 도구: 나라 비교 카드(/world/compare), 연도별 순위 경주(/world/race).
// 자료는 /world/index.json, /world/ind/*.json 을 브라우저에서 읽어 캔버스에 그린다. 서버는 저장하지 않는다.
const COMMON = String.raw`var IDX=null,CACHE={},NMAP={};
function g(i){return document.getElementById(i);}
function fmtN(v,d){return Number(v).toLocaleString("ko-KR",{minimumFractionDigits:d,maximumFractionDigits:d});}
function uT(u){u=u||"";return u?(/^[0-9]/.test(u)?" ("+u+" 단위)":" "+u):"";}
function lblI(i){return i.name===i.tname?i.name:i.tname+" · "+i.name;}
function srcN(i){return i.src==="undp"?"UNDP":"세계은행";}
function srcLong(i){return i.src==="undp"?"UNDP(인간개발보고서)":"세계은행(세계개발지표 WDI)";}
function nm(iso){var c=IDX.countries[iso];return c?c.ko:"";}
function eun(n){var c=n.charCodeAt(n.length-1);return n+((c>=44032&&c<=55203&&(c-44032)%28!==0)?"은":"는");}
function findC(t){return NMAP[String(t||"").replace(/\s/g,"")]||null;}
function loadInd(id,cb){if(CACHE[id])return cb(CACHE[id]);fetch("/world/ind/"+id+".json").then(function(r){return r.json();}).then(function(j){CACHE[id]=j.data;cb(j.data);});}
function yearsOf(d){var s={};for(var k in d)for(var y in d[k])s[y]=1;return Object.keys(s).sort();}
function defYear(d,ys){var cy=String(new Date().getFullYear()),cnt={},mx=0;for(var k in d)for(var y in d[k]){cnt[y]=(cnt[y]||0)+1;if(cnt[y]>mx)mx=cnt[y];}var ok=ys.filter(function(y){return y<=cy&&cnt[y]>=mx*0.8;});var p=ok.length?ok:ys;return p[p.length-1];}
function wrapT(x,t,px,py,w,lh){var ws=String(t).split(" "),l="",yy=py;ws.forEach(function(wd){var tt=l?l+" "+wd:wd;if(x.measureText(tt).width>w&&l){x.fillText(l,px,yy);l=wd;yy+=lh;}else l=tt;});x.fillText(l,px,yy);return yy+lh;}
function cutT(x,t,w){t=String(t);while(t.length>1&&x.measureText(t).width>w)t=t.slice(0,-1);return t;}
function dlBlob(b,name){var a=document.createElement("a");a.href=URL.createObjectURL(b);a.download=name;document.body.appendChild(a);a.click();setTimeout(function(){URL.revokeObjectURL(a.href);a.remove();},800);}
var FONT='"Malgun Gothic","Apple SD Gothic Neo","Noto Sans KR",sans-serif';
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
  function choose(id){var x=MAP[id];if(!x)return;cs.value=x.cat;fill(x.cat,id);opts.onPick(id);}
  cs.onchange=function(){fill(this.value);opts.onPick(is.value);};
  is.onchange=function(){opts.onPick(this.value);};
  var q=g("isch"),sr=g("sr");
  q.oninput=function(){var t=q.value.replace(/\s/g,"");if(!t){sr.style.display="none";return;}var r=IDX.indicators.filter(function(i){return(!opts.filter||opts.filter(i))&&(i.tname+i.name).replace(/\s/g,"").indexOf(t)>=0;}).slice(0,12);sr.innerHTML=r.map(function(i){return'<div data-id="'+i.id+'">'+lblI(i)+"<small>"+IDX.cats[i.cat]+"</small></div>";}).join("")||"<div>찾는 지표가 없습니다</div>";sr.style.display="block";};
  sr.onclick=function(e){var d=e.target.closest("div[data-id]");if(d){sr.style.display="none";q.value="";choose(d.getAttribute("data-id"));}};
  document.addEventListener("click",function(e){if(!e.target.closest(".wd-find"))sr.style.display="none";});
  return{choose:choose,map:MAP};
}
function boot(cb){fetch("/world/index.json").then(function(r){return r.json();}).then(function(j){IDX=j;for(var k in j.countries){NMAP[j.countries[k].ko.replace(/\s/g,"")]=k;}cb();});}
`;
const COMPARE = String.raw`var st={id:"",year:"",isos:["410","392","156","840"],ratio:"wide",theme:"light"},D=null,PK=null;
var SZ={wide:[1600,900],sq:[1080,1080],tall:[1080,1920]};
function ranks(){var rows=[];for(var k in D){var v=D[k][st.year];if(typeof v==="number")rows.push({iso:k,v:v});}rows.sort(function(a,b){return b.v-a.v;});var m={};rows.forEach(function(r,i){r.rank=i+1;m[r.iso]=r;});return{rows:rows,m:m,n:rows.length};}
function sentence(){
  var I=PK.map[st.id],R=ranks(),u=uT(I.unit).replace(/^ /,"");
  var L=st.isos.map(function(i){return R.m[i];}).filter(Boolean).sort(function(a,b){return b.v-a.v;});
  if(!L.length)return"";
  var t=L.map(function(r){return nm(r.iso)+" "+fmtN(r.v,I.dec)+(u?" "+u:"")+"(세계 "+r.rank+"위)";}).join(", ");
  return st.year+"년 "+lblI(I)+" 값은 "+t+" 순입니다. 비교 대상은 "+R.n+"개국입니다. (자료: "+srcN(I)+", GMR 가공)";
}
function draw(){
  var I=PK.map[st.id],cv=g("cv"),W=SZ[st.ratio][0],H=SZ[st.ratio][1],dark=st.theme==="dark",vert=st.ratio==="tall",sq=st.ratio==="sq";
  cv.width=W;cv.height=H;var x=cv.getContext("2d");
  var BG=dark?"#0f1c28":"#ffffff",TX=dark?"#ffffff":"#17324a",SB=dark?"#a9b6c2":"#556",BAR=dark?"#5b9bff":"#3c6fd1",KR="#f2b705",TRK=dark?"#1b2d3d":"#eef2f6";
  x.fillStyle=BG;x.fillRect(0,0,W,H);x.textBaseline="alphabetic";
  var pad=vert?64:sq?60:64,y=pad+(vert?70:46);
  x.fillStyle=TX;x.font="800 "+(vert?60:sq?52:46)+"px "+FONT;y=wrapT(x,lblI(I),pad,y,W-2*pad,vert?72:58);
  x.fillStyle=SB;x.font="600 "+(vert?32:26)+"px "+FONT;x.fillText(st.year+"년"+(I.unit?" · 단위 "+(/^[0-9]/.test(I.unit)?I.unit:I.unit):""),pad,y);y+=vert?30:22;
  var R=ranks(),L=st.isos.map(function(i){return{iso:i,r:R.m[i]};});
  L.sort(function(a,b){return(b.r?b.r.v:-Infinity)-(a.r?a.r.v:-Infinity);});
  var top=y+(vert?20:10),bot=H-pad-(vert?110:90),n=Math.max(1,L.length),rh=Math.min((bot-top)/n,vert?170:sq?150:150);
  var nameW=vert?250:sq?230:300,valW=vert?230:210,bx=pad+nameW,bw=W-pad-valW-bx;
  var mx=Math.max.apply(0,L.map(function(a){return a.r?a.r.v:0;}).concat([0.0001])),mn=Math.min.apply(0,L.map(function(a){return a.r?a.r.v:0;}).concat([0]));
  var span=Math.max(Math.abs(mx),Math.abs(mn))||1;
  L.forEach(function(a,i){
    var ry=top+i*rh,bh=rh*0.5,by=ry+(rh-bh)/2;
    x.fillStyle=TX;x.font="800 "+(vert?40:sq?36:34)+"px "+FONT;x.textAlign="left";x.fillText(cutT(x,nm(a.iso),nameW-20),pad,by+bh*0.62);
    if(a.r){x.fillStyle=SB;x.font="600 "+(vert?25:22)+"px "+FONT;x.fillText("세계 "+a.r.rank+"위 / "+R.n+"개국",pad,by+bh*0.62+(vert?36:30));}
    x.fillStyle=TRK;x.fillRect(bx,by,bw,bh);
    if(a.r){var w=Math.max(4,Math.abs(a.r.v)/span*bw);x.fillStyle=a.iso==="410"?KR:BAR;x.fillRect(bx,by,w,bh);
      x.fillStyle=TX;x.font="800 "+(vert?42:sq?38:36)+"px "+FONT;x.textAlign="right";x.fillText(fmtN(a.r.v,I.dec),W-pad,by+bh*0.68);x.textAlign="left";}
    else{x.fillStyle=SB;x.font="600 "+(vert?30:26)+"px "+FONT;x.textAlign="right";x.fillText("자료 없음",W-pad,by+bh*0.68);x.textAlign="left";}
  });
  x.fillStyle=SB;x.font="500 "+(vert?24:20)+"px "+FONT;
  x.fillText("출처: "+srcLong(I)+", GMR 가공 · "+srcN(I)+"의 공식 입장이 아님",pad,H-pad-(vert?52:30));
  x.textAlign="right";x.fillStyle=TX;x.font="800 "+(vert?32:28)+"px "+FONT;x.fillText("GMR · globalmarketradar.com/world",W-pad,H-pad-(vert?0:0));x.textAlign="left";
  g("tx").textContent=sentence();
}
function renderChips(){g("chips").innerHTML=st.isos.map(function(i){return'<span class="cr-chip">'+nm(i)+' <button type="button" data-x="'+i+'" aria-label="빼기">✕</button></span>';}).join("")||'<span style="color:#778;font-size:14px">나라를 추가해 주세요</span>';}
function setInd(id){
  st.id=id;loadInd(id,function(d){D=d;var ys=yearsOf(d).filter(function(y){return y<=String(new Date().getFullYear());});st.year=defYear(d,ys);
    g("yr").innerHTML=ys.slice().reverse().map(function(y){return'<option value="'+y+'"'+(y===st.year?" selected":"")+">"+y+"년</option>";}).join("");draw();});
}
function addC(iso){if(!iso||st.isos.indexOf(iso)>=0)return;if(st.isos.length>=8){alert("나라는 8개까지 고를 수 있습니다.");return;}st.isos.push(iso);renderChips();draw();}
boot(function(){
  g("dl").innerHTML=Object.keys(IDX.countries).map(function(k){return'<option value="'+IDX.countries[k].ko+'"></option>';}).join("");
  var P=initPicker({onPick:setInd});PK=P;
  g("cat").value="HDI";P.choose("hdi");
  renderChips();
  g("cin").oninput=function(){var i=findC(this.value);if(i){addC(i);this.value="";}};
  g("chips").onclick=function(e){var b=e.target.closest("button[data-x]");if(!b)return;st.isos=st.isos.filter(function(i){return i!==b.getAttribute("data-x");});renderChips();draw();};
  g("yr").onchange=function(){st.year=this.value;draw();};
  g("ratio").onchange=function(){st.ratio=this.value;draw();};
  g("theme").onchange=function(){st.theme=this.value;draw();};
  g("presets").onclick=function(e){var b=e.target.closest("button[data-p]");if(!b)return;st.isos=b.getAttribute("data-p").split(",");renderChips();draw();};
  g("save").onclick=function(){g("cv").toBlob(function(b){dlBlob(b,"gmr-compare-"+st.id+"-"+st.year+".png");});};
  g("copy").onclick=function(){var t=sentence(),btn=this;function done(){var o=btn.textContent;btn.textContent="복사됨 ✓";setTimeout(function(){btn.textContent=o;},1600);}
    if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(t).then(done);}else{var a=document.createElement("textarea");a.value=t;document.body.appendChild(a);a.select();try{document.execCommand("copy");done();}catch(e){}a.remove();}};
});
`;
const RACE = String.raw`var st={id:"",N:10,ratio:"tall",sec:0.8,theme:"dark"},YS=[],SER={},T=0,playing=false,last=0,POS={},SMAX=0,rec=null,recEnd=0,PK=null;
var SZ={wide:[1600,900],sq:[1080,1080],tall:[1080,1920]};
var PAL=["#4e79a7","#59a14f","#e15759","#76b7b2","#b07aa1","#ff9da7","#9c755f","#86bc5c","#5b8def","#d37295"];
function colOf(iso){return iso==="410"?"#f2b705":PAL[Number(iso)%PAL.length];}
function prep(d){
  var cy=String(new Date().getFullYear()),cnt={};
  for(var k in d)for(var y in d[k])cnt[y]=(cnt[y]||0)+1;
  var ys=Object.keys(cnt).filter(function(y){return cnt[y]>=60&&y<=cy;}).sort();
  YS=ys;SER={};
  if(ys.length<6){return false;}
  for(var k in d){
    var arr=ys.map(function(y){return typeof d[k][y]==="number"?d[k][y]:null;});
    var f=arr.findIndex(function(v){return v!=null;}),l=-1;for(var i=arr.length-1;i>=0;i--){if(arr[i]!=null){l=i;break;}}
    if(f<0||l-f<2)continue;
    var i2=f;while(i2<l){var j=i2+1;while(arr[j]==null)j++;if(j>i2+1){for(var q=i2+1;q<j;q++)arr[q]=arr[i2]+(arr[j]-arr[i2])*(q-i2)/(j-i2);}i2=j;}
    SER[k]=arr;
  }
  return true;
}
function valAt(s,t){var i=Math.floor(t),f=t-i,a=s[i],b=i+1<s.length?s[i+1]:null;if(a==null&&b==null)return null;if(a==null)return f>0.5?b:null;if(b==null)return f<0.5||i+1>=s.length?a:null;return a+(b-a)*f;}
function frame(){
  var I=PK.map[st.id],cv=g("cv"),W=SZ[st.ratio][0],H=SZ[st.ratio][1];
  if(cv.width!==W||cv.height!==H){cv.width=W;cv.height=H;}
  var x=cv.getContext("2d"),dark=st.theme==="dark",vert=st.ratio==="tall",N=st.N;
  var BG=dark?"#0f1c28":"#ffffff",TX=dark?"#ffffff":"#17324a",SB=dark?"#a9b6c2":"#556",WM=dark?"#1a2c3c":"#eef2f6";
  x.fillStyle=BG;x.fillRect(0,0,W,H);x.textBaseline="alphabetic";
  var rows=[];for(var k in SER){var v=valAt(SER[k],T);if(v!=null)rows.push({iso:k,v:v});}
  rows.sort(function(a,b){return b.v-a.v;});var top=rows.slice(0,N),inTop={};
  var fresh=Object.keys(POS).length===0;top.forEach(function(r,i){inTop[r.iso]=1;if(!POS[r.iso])POS[r.iso]={y:fresh?i:N+1.2,v:r.v};POS[r.iso].ty=i;POS[r.iso].v=r.v;});
  for(var p in POS){if(!inTop[p]){POS[p].ty=N+1.2;}POS[p].y+=(POS[p].ty-POS[p].y)*0.16;if(!inTop[p]&&POS[p].y>N+0.6)delete POS[p];}
  var mx=top.length?top[0].v:1;if(!SMAX)SMAX=mx;SMAX+=(mx-SMAX)*0.12;
  var pad=vert?56:60,hy=pad+(vert?64:44);
  x.fillStyle=WM;x.font="800 "+(vert?300:280)+"px "+FONT;x.textAlign="right";x.fillText(YS[Math.min(YS.length-1,Math.round(T))],W-pad,H-pad-(vert?170:90));x.textAlign="left";
  x.fillStyle=TX;x.font="800 "+(vert?54:46)+"px "+FONT;var yy=wrapT(x,lblI(I),pad,hy,W-2*pad,vert?66:56);
  x.fillStyle=SB;x.font="600 "+(vert?30:26)+"px "+FONT;x.fillText("값이 큰 상위 "+N+"개국"+(I.unit?" · 단위 "+I.unit:""),pad,yy);
  var area0=yy+(vert?34:24),area1=H-pad-(vert?120:90),rh=(area1-area0)/N,nameW=vert?230:280,valW=vert?200:180,bx=pad+nameW,bw=W-pad-valW-bx;
  var list=[];for(var q in POS)list.push(q);list.sort(function(a,b){return POS[a].y-POS[b].y;});
  list.forEach(function(iso){
    var o=POS[iso],by=area0+o.y*rh+rh*0.14,bh=rh*0.72,w=Math.max(3,Math.max(0,o.v)/SMAX*bw);
    x.fillStyle=colOf(iso);x.fillRect(bx,by,w,bh);
    x.fillStyle=TX;x.font="800 "+Math.min(vert?36:32,Math.floor(bh*0.5))+"px "+FONT;x.textAlign="right";x.fillText(cutT(x,nm(iso),nameW-16),bx-16,by+bh*0.66);
    x.textAlign="left";x.fillText(fmtN(o.v,I.dec),bx+w+14,by+bh*0.66);
  });
  x.fillStyle=SB;x.font="500 "+(vert?24:20)+"px "+FONT;
  x.fillText("출처: "+srcLong(I)+", GMR 가공",pad,H-pad-(vert?44:26));
  x.fillStyle=TX;x.font="800 "+(vert?30:26)+"px "+FONT;x.fillText("GMR · globalmarketradar.com/world",pad,H-pad+(vert?4:6));
  g("sl").value=Math.round(T*100);g("yl").textContent=YS[Math.min(YS.length-1,Math.round(T))]+"년";
}
function tick(ts){
  if(!playing)return;
  var dt=last?(ts-last)/1000:0;last=ts;T+=dt/st.sec;
  if(T>=YS.length-1){T=YS.length-1;frame();playing=false;g("play").textContent="▶ 다시 재생";if(rec){recEnd=ts+1400;setTimeout(finishRec,1400);}return;}
  frame();requestAnimationFrame(tick);
}
function play(from0){if(from0||T>=YS.length-1){T=0;POS={};SMAX=0;}playing=true;last=0;g("play").textContent="⏸ 일시정지";requestAnimationFrame(tick);}
function pause(){playing=false;g("play").textContent="▶ 재생";}
function finishRec(){if(rec){var r=rec;rec=null;r.stop();}g("rec").disabled=false;g("rec").textContent="🎬 영상 저장(WebM)";}
function startRec(){
  if(!window.MediaRecorder||!g("cv").captureStream){alert("이 브라우저는 영상 저장을 지원하지 않습니다. 크롬이나 엣지에서 열어 주세요.");return;}
  var types=["video/webm;codecs=vp9","video/webm;codecs=vp8","video/webm"],mt="";for(var i=0;i<types.length;i++){if(MediaRecorder.isTypeSupported(types[i])){mt=types[i];break;}}
  var stream=g("cv").captureStream(30),chunks=[];
  rec=new MediaRecorder(stream,mt?{mimeType:mt,videoBitsPerSecond:6000000}:{});
  rec.ondataavailable=function(e){if(e.data&&e.data.size)chunks.push(e.data);};
  rec.onstop=function(){dlBlob(new Blob(chunks,{type:"video/webm"}),"gmr-race-"+st.id+".webm");};
  g("rec").disabled=true;g("rec").textContent="녹화 중… 끝날 때까지 기다려 주세요";rec.start();play(true);
}
function setInd(id){
  st.id=id;pause();
  loadInd(id,function(d){
    var ok=prep(d);g("warn").style.display=ok?"none":"block";g("stage").style.display=ok?"block":"none";
    if(!ok)return;T=0;POS={};SMAX=0;g("sl").max=(YS.length-1)*100;frame();
  });
}
boot(function(){
  var P=initPicker({onPick:setInd,filter:function(i){return i.y1-i.y0>=8;}});PK=P;
  g("cat").value="econ";P.choose("ny_gdp_pcap_cd");
  g("play").onclick=function(){if(playing)pause();else play(false);};
  g("rst").onclick=function(){pause();T=0;POS={};SMAX=0;frame();};
  g("sl").oninput=function(){pause();T=this.value/100;POS={};SMAX=0;frame();};
  g("top").onchange=function(){st.N=Number(this.value);POS={};frame();};
  g("ratio").onchange=function(){st.ratio=this.value;frame();};
  g("theme").onchange=function(){st.theme=this.value;frame();};
  g("spd").onchange=function(){st.sec=Number(this.value);};
  g("rec").onclick=startRec;
});
`;

const CSS = `<style>
.cr{max-width:1200px;margin:0 auto;padding:22px 20px 64px}.cr h1{margin:4px 0 6px}
.cr-tabs{display:flex;gap:8px;margin:0 0 14px;flex-wrap:wrap}.cr-tabs a{padding:8px 14px;border-radius:99px;border:1.5px solid #d6dde5;font-weight:700;font-size:14px;color:#445;text-decoration:none}.cr-tabs a.on{background:#17324a;border-color:#17324a;color:#fff}
.cr-bar{display:flex;flex-wrap:wrap;gap:8px 10px;align-items:center;margin:10px 0}.cr-bar select,.cr-bar input{padding:9px 12px;border:1px solid #cfd6de;border-radius:10px;font-size:15px;background:#fff;font-weight:700;max-width:100%}
.cr-chip{display:inline-flex;align-items:center;gap:6px;padding:6px 6px 6px 12px;border-radius:99px;background:#eef3f9;font-weight:700;font-size:14px}.cr-chip button{width:22px;height:22px;border-radius:50%;border:0;background:#cfd8e3;cursor:pointer;font-size:11px}
.cr-btn{padding:10px 16px;border-radius:10px;border:1.5px solid #17324a;background:#17324a;color:#fff;font:inherit;font-size:15px;font-weight:700;cursor:pointer}.cr-btn.o{background:#fff;color:#17324a}.cr-btn:disabled{opacity:.6;cursor:wait}
.cr canvas{display:block;width:100%;max-height:78vh;object-fit:contain;border:1px solid var(--line);border-radius:12px;background:#fff}
.cr-stage{max-width:760px;margin:12px auto 0}.cr-stage.w{max-width:100%}
.cr-note{font-size:13px;color:#667;line-height:1.6;margin:14px 0 0}.cr-tx{font-size:15px;line-height:1.7;margin:12px 0;color:#223}
.cr-warn{display:none;padding:14px;border-radius:10px;background:#fff3e0;color:#7a4a00;font-weight:600}
.cr input[type=range]{flex:1;min-width:160px}
.cr .wd-find{position:relative;max-width:560px;margin:10px 0}.cr .wd-find input{width:100%;padding:11px 14px;border:1.5px solid #cfd6de;border-radius:12px;font-size:16px;font-weight:600;box-sizing:border-box}
.cr .wd-sr{position:absolute;left:0;right:0;top:100%;margin-top:6px;background:#fff;border:1px solid #cfd6de;border-radius:12px;box-shadow:0 10px 30px rgba(20,40,60,.15);max-height:360px;overflow:auto;z-index:20;display:none}.cr .wd-sr div{padding:10px 14px;cursor:pointer;border-bottom:1px solid #f0f2f5;font-size:15px;font-weight:700}.cr .wd-sr div:hover{background:#f1f5fa}.cr .wd-sr small{display:block;font-weight:500;color:#778;font-size:12.5px}
</style>`;

const TABS = (on: string) => `<div class="cr-tabs"><a href="/world">세계 지도</a><a href="/world/rank">한국의 세계 순위표</a><a href="/world/compare"${on === "c" ? ' class="on"' : ""}>나라 비교 카드</a><a href="/world/race"${on === "r" ? ' class="on"' : ""}>연도별 순위 경주</a></div>`;
const FIND = `<div class="wd-find"><input id="isch" type="search" placeholder="지표 검색 (예: 출산, 소득, 인터넷)" autocomplete="off" aria-label="지표 검색"><div class="wd-sr" id="sr"></div></div>`;
const SRC = `<p class="cr-note">출처: 세계은행(World Bank, 세계개발지표 WDI, CC BY 4.0), UNDP(인간개발보고서 자료, CC BY 3.0 IGO). 이미지·영상에는 출처가 들어 있습니다. 영상·블로그·카드뉴스 등에 쓸 때 '출처: 세계은행·UNDP, GMR 가공'을 함께 적어 주세요. 순위·그래프는 GMR이 가공한 것으로 세계은행·UNDP의 공식 입장이 아닙니다.</p>`;

export function registerWorldCreator(app: Express, h: WorldHelpers) {
  const page = (path: string, title: string, description: string, body: string) =>
    app.get(path, (req: Request, res: Response, next: () => void) => {
      if (h.skip(req)) return next();
      h.send(res, 200, h.layout({ title: `${title} | GMR`, description, canonical: `${h.site}${path}`, body, wide: true }));
    });
  page("/world/compare", "나라 비교 카드 만들기", "나라 몇 개를 골라 세계은행·UNDP 지표를 막대 그래프 이미지로 비교하고 PNG로 저장합니다.",
    `${CSS}<div class="cr"><h1>나라 비교 카드 만들기</h1><p class="meta">나라와 지표를 고르면 비교 이미지가 바로 만들어집니다. 가로(16:9)·정사각·세로(9:16)로 저장해 영상, 블로그, 카드뉴스에 쓰세요.</p>${TABS("c")}${FIND}
<div class="cr-bar"><select id="cat" aria-label="분야"></select><select id="ind" aria-label="지표"></select><select id="yr" aria-label="연도"></select></div>
<div class="cr-bar"><span id="chips"></span><input id="cin" list="dl" placeholder="나라 추가 (이름 입력)" autocomplete="off" aria-label="나라 추가"><datalist id="dl"></datalist></div>
<div class="cr-bar" id="presets"><button type="button" class="cr-btn o" data-p="410,392,156">한·일·중</button><button type="button" class="cr-btn o" data-p="410,840,392,156,276,826">한·미·일·중·독·영</button><button type="button" class="cr-btn o" data-p="410,392,156,158,344,702">동아시아 6개 나라</button></div>
<div class="cr-bar"><select id="ratio" aria-label="비율"><option value="wide">가로 16:9</option><option value="sq">정사각 1:1</option><option value="tall">세로 9:16</option></select><select id="theme" aria-label="배경"><option value="light">밝은 배경</option><option value="dark">어두운 배경</option></select><button type="button" class="cr-btn" id="save">📷 이미지 저장(PNG)</button><button type="button" class="cr-btn o" id="copy">📋 요약 문장 복사</button></div>
<div class="cr-stage w"><canvas id="cv" width="1600" height="900"></canvas></div><p class="cr-tx" id="tx"></p>${SRC}</div>
<script>${COMMON}\n${COMPARE}</script>`);
  page("/world/race", "연도별 순위 경주 만들기", "세계은행·UNDP 지표의 상위 나라가 해마다 어떻게 바뀌는지 움직이는 막대 그래프로 보고 영상으로 저장합니다.",
    `${CSS}<div class="cr"><h1>연도별 순위 경주</h1><p class="meta">지표를 고르면 해마다 순위가 바뀌는 모습이 움직이는 막대 그래프로 나옵니다. 화면을 녹화하거나, '영상 저장'으로 바로 내려받아 쇼츠·릴스에 쓰세요.</p>${TABS("r")}${FIND}
<div class="cr-bar"><select id="cat" aria-label="분야"></select><select id="ind" aria-label="지표"></select><select id="top" aria-label="나라 수"><option value="10">상위 10개국</option><option value="8">상위 8개국</option><option value="12">상위 12개국</option><option value="15">상위 15개국</option></select><select id="ratio" aria-label="비율"><option value="tall">세로 9:16</option><option value="wide">가로 16:9</option><option value="sq">정사각 1:1</option></select><select id="theme" aria-label="배경"><option value="dark">어두운 배경</option><option value="light">밝은 배경</option></select><select id="spd" aria-label="속도"><option value="0.8">보통 속도</option><option value="1.3">느리게</option><option value="0.5">빠르게</option></select></div>
<div class="cr-warn" id="warn">이 지표는 연도별 자료가 부족해서 경주를 만들 수 없습니다. 다른 지표를 골라 주세요.</div>
<div id="stage"><div class="cr-bar"><button type="button" class="cr-btn" id="play">▶ 재생</button><button type="button" class="cr-btn o" id="rst">⏮ 처음으로</button><input type="range" id="sl" min="0" max="100" value="0" aria-label="연도"><b id="yl"></b><button type="button" class="cr-btn o" id="rec">🎬 영상 저장(WebM)</button></div>
<div class="cr-stage"><canvas id="cv" width="1080" height="1920"></canvas></div>
<p class="cr-note">영상 저장은 처음부터 끝까지 재생하면서 녹화합니다(크롬·엣지 권장, WebM 파일). 인스타그램 등에서 WebM이 안 열리면 편집 프로그램이나 변환 사이트에서 MP4로 바꿔 쓰세요.</p></div>${SRC}</div>
<script>${COMMON}\n${RACE}</script>`);
}
