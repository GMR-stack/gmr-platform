import fs from "node:fs";
import path from "node:path";
import type { Express, Request, Response } from "express";
import { registerWorldCreator, worldTabs, WORLD_CSS, BUILD_VER } from "./world-creator";

// 세계 지도로 보는 한국. 나라 모양은 Natural Earth(공개 자료), 값은 world-data/*.json(예약 작업이 갱신).
// 서버는 자료 파일을 그대로 내려 주고, 색칠·클릭·비교는 모두 방문자 브라우저에서 계산한다. 방문자 정보는 저장하지 않는다.
// 독도·울릉도는 대한민국 영역에 포함해 그린다. Registered from blog.ts. Never touches /cardlogue.
export interface WorldHelpers {
  layout: (o: { title: string; description: string; canonical: string; body: string; noindex?: boolean; jsonLd?: object; wide?: boolean }) => string;
  send: (res: Response, status: number, html: string) => void;
  skip: (req: Request) => boolean;
  site: string;
}

const CSS = `<style>
.hd div{max-width:1680px}
.wd{max-width:1680px;margin:0 auto;padding:22px 28px 64px}
.wd h1{margin:4px 0 6px}
.wd-bar{display:flex;flex-wrap:wrap;gap:10px 12px;align-items:center;margin:16px 0 14px}
.wd-bar select{padding:9px 12px;border:1px solid #cfd6de;border-radius:10px;font-size:15px;background:#fff;font-weight:700;max-width:100%}
.wd-seg{display:inline-flex;border:1.5px solid #cfd6de;border-radius:10px;overflow:hidden}
.wd-seg button{padding:9px 14px;border:0;background:#fff;font:inherit;font-size:14.5px;font-weight:700;color:#667;cursor:pointer}
.wd-seg button.on{background:#17324a;color:#fff}
.wd-app{display:grid;grid-template-columns:minmax(0,1fr) 400px;gap:24px;align-items:start}
@media(max-width:1020px){.wd-app{grid-template-columns:1fr}}
.wd-map{position:relative;border:1px solid var(--line);border-radius:16px;background:#f3f7fb;overflow:hidden}
.wd-map svg{display:block;width:100%;height:auto;touch-action:none;cursor:grab;user-select:none}
.wd-map svg.drag{cursor:grabbing}
.wd-map path{stroke:#fff;stroke-width:.5;vector-effect:non-scaling-stroke;cursor:pointer;transition:fill .15s}
.wd-map path:hover{stroke:#17324a;stroke-width:1.4}
.wd-map path.sel{stroke:#111;stroke-width:1.3}
.wd-map path.base{stroke:#111;stroke-width:1.3}
.wd-zoom{position:absolute;right:10px;top:10px;display:flex;flex-direction:column;gap:6px}
.wd-zoom button{width:34px;height:34px;border-radius:9px;border:1px solid #cfd6de;background:#fff;font-size:18px;font-weight:700;cursor:pointer}
.wd-tip{position:absolute;pointer-events:none;background:#17324a;color:#fff;padding:7px 10px;border-radius:8px;font-size:13px;line-height:1.5;white-space:nowrap;display:none;z-index:3}
.wd-cs{display:inline-flex;align-items:center;gap:6px}.wd-cs input{width:170px;padding:9px 12px;border:1px solid #cfd6de;border-radius:10px;font-size:15px;background:#fff;font-weight:700}.wd-cs select{padding:9px 12px;border:1px solid #cfd6de;border-radius:10px;font-size:15px;background:#fff;font-weight:700}.wd-cs button{display:none;width:34px;height:34px;border-radius:50%;border:1.5px solid #cfd6de;background:#fff;font-size:15px;font-weight:700;color:#556;cursor:pointer}.wd-cs button:hover{background:#17324a;color:#fff}
.wd-how{margin:0 0 12px;font-size:15px;line-height:1.7;color:#334}.wd-lab{pointer-events:none;font-weight:800;fill:#111;stroke:#fff;paint-order:stroke;stroke-linejoin:round}
.wd-leg{display:flex;flex-wrap:wrap;gap:6px 14px;margin:12px 2px 0;font-size:13px;color:var(--sub);align-items:center}
.wd-leg i{display:inline-block;width:22px;height:12px;border-radius:3px;margin-right:6px;vertical-align:-1px}
.wd-sum{margin:12px 2px 0;font-size:15px;line-height:1.7}
.wd-side{border:1px solid var(--line);border-radius:16px;background:#fff;padding:18px 20px 16px;position:sticky;top:78px}
@media(max-width:1020px){.wd-side{position:static}}
.wd-side h2{margin:0 0 2px;font-size:22px}.wd-side .sub{color:var(--sub);font-size:13.5px;margin:0 0 10px}
.wd-big{font-size:34px;font-weight:800;letter-spacing:-.5px;line-height:1.2}.wd-big small{font-size:15px;font-weight:700;color:var(--sub);margin-left:4px}
.wd-rk{font-size:15px;margin:4px 0 12px}
.wd-diff{padding:10px 12px;border-radius:10px;font-size:14.5px;line-height:1.6;margin:10px 0}
.wd-diff.hi{background:#fdece7;color:#8f2a1a}.wd-diff.lo{background:#e8f0fb;color:#1c3f7a}.wd-diff.eq{background:#f1f1ec;color:#555}
.wd-btn{display:inline-block;margin-top:8px;padding:9px 14px;border-radius:9px;border:1.5px solid var(--ac);background:#fff;color:var(--ac);font:inherit;font-size:14px;font-weight:700;cursor:pointer}
.wd-list{list-style:none;margin:6px 0 0;padding:0;font-size:14.5px}
.wd-list li{display:flex;gap:8px;align-items:baseline;padding:6px 8px;border-radius:8px;cursor:pointer}
.wd-list li:hover{background:#f3f6fa}.wd-list .r{width:24px;color:var(--sub);font-weight:700;text-align:right}.wd-list .n{flex:1;font-weight:600}.wd-list .v{font-weight:700;font-variant-numeric:tabular-nums}
.wd-list li.me{background:#fff6d6}
.wd-chart{margin:8px 0 0}.wd-chart text{font-size:10.5px;fill:#778}
.wd-all{max-height:min(64vh,660px);overflow:auto;margin-top:6px;border-top:1px solid #eef1f4;position:relative}
.wd-find{position:relative;max-width:560px;margin:14px 0 10px}.wd-find input{width:100%;padding:12px 16px;border:1.5px solid #cfd6de;border-radius:12px;font-size:16px;font-weight:600;background:#fff}.wd-find input:focus{outline:none;border-color:#17324a}
.wd-sr{position:absolute;left:0;right:0;top:100%;margin-top:6px;background:#fff;border:1px solid #cfd6de;border-radius:12px;box-shadow:0 10px 30px rgba(20,40,60,.15);max-height:420px;overflow:auto;z-index:20;display:none}
.wd-sr div{padding:10px 14px;cursor:pointer;border-bottom:1px solid #f0f2f5;font-size:15px;font-weight:700}.wd-sr div:last-child{border:0}.wd-sr div:hover,.wd-sr div.hl{background:#f1f5fa}.wd-sr small{display:block;font-weight:500;color:#778;font-size:12.5px;margin-top:2px}
.wd-picks{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 6px}.wd-picks button{padding:7px 13px;border-radius:99px;border:1.5px solid #d6dde5;background:#fff;font:inherit;font-size:14px;font-weight:700;color:#445;cursor:pointer}.wd-picks button:hover{border-color:#17324a}.wd-picks button.on{background:#17324a;border-color:#17324a;color:#fff}
@media(max-width:700px){.wd-picks{flex-wrap:nowrap;overflow-x:auto;padding-bottom:8px;margin-right:-20px;-webkit-overflow-scrolling:touch}.wd-picks button{flex:0 0 auto}.wd{padding:16px 16px 56px}.wd-find{margin:10px 0 8px}}
.rk-wrap{max-width:1000px;margin:0 auto;padding:22px 20px 64px}.rk-wrap h1{margin:4px 0 6px}
.rk-sum{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin:16px 0}.rk-sum div{border:1px solid var(--line);border-radius:12px;padding:12px 14px;background:#fff}.rk-sum b{display:block;font-size:26px;letter-spacing:-.5px}.rk-sum span{font-size:13px;color:var(--sub)}
.rk-bar{display:flex;flex-wrap:wrap;gap:8px 10px;align-items:center;margin:14px 0}.rk-bar select,.rk-bar input{padding:9px 12px;border:1px solid #cfd6de;border-radius:10px;font-size:15px;background:#fff;font-weight:700;max-width:100%}.rk-bar input{min-width:190px}
.rk-row{display:grid;grid-template-columns:minmax(0,1fr) 150px 130px;gap:8px 14px;align-items:center;padding:12px 4px;border-bottom:1px solid #eef1f4;text-decoration:none;color:inherit}.rk-row:hover{background:#f6f9fc}
.rk-n{font-weight:700;font-size:15px;line-height:1.4}.rk-n small{display:block;font-weight:500;color:var(--sub);font-size:12.5px;margin-top:1px}
.rk-v{font-variant-numeric:tabular-nums;font-weight:700;text-align:right;font-size:15px}.rk-v small{font-weight:500;color:var(--sub)}
.rk-r{font-weight:800;font-size:16px}.rk-r small{display:block;font-weight:500;color:var(--sub);font-size:12px}
.rk-t{grid-column:1/-1;height:6px;border-radius:3px;background:#e9eef4;position:relative}.rk-t i{position:absolute;top:-3px;width:12px;height:12px;border-radius:50%;background:#e0a800;border:2px solid #fff;box-shadow:0 0 0 1px #8a6a00;transform:translateX(-6px)}
@media(max-width:700px){.rk-row{grid-template-columns:1fr 100px}.rk-v{grid-column:1;text-align:left}.rk-r{grid-row:1;grid-column:2;text-align:right}}
.wd-tools{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 14px}.wd-tools button{padding:9px 14px;border-radius:10px;border:1.5px solid #cfd6de;background:#fff;font:inherit;font-size:14px;font-weight:700;color:#17324a;cursor:pointer}.wd-tools button:hover{border-color:#17324a}
.wd-vbar,.wd-vt,.wd-vsrc{display:none}.wd.vm .wd-vsrc{display:block;font-size:11px;color:#8a94a0;margin-top:6px;text-align:center}
body.wd-vm .hd,body.wd-vm footer{display:none}body.wd-vm{background:#e9edf2}
.wd.vm{width:min(100%,calc((100vh - 20px)*9/16));max-width:none;height:calc(100vh - 20px);margin:10px auto;padding:14px 14px 10px;background:#fff;border-radius:14px;overflow:hidden;box-sizing:border-box;display:flex;flex-direction:column}
.wd.vm>h1,.wd.vm>p.meta,.wd.vm>.cr-tabs,.wd.vm>.wd-find,.wd.vm>.wd-picks,.wd.vm>.wd-bar,.wd.vm>.wd-how,.wd.vm>.wd-tools,.wd.vm>.wd-note,.wd.vm .wd-zoom,.wd.vm #more{display:none}
.wd.vm .wd-vbar{display:block}.wd.vm .wd-vbar button{padding:5px 10px;border:1px solid #cfd6de;border-radius:8px;background:#fff;font:inherit;font-size:12px;font-weight:700;color:#667;cursor:pointer}
.wd.vm .wd-vt{display:block;margin:6px 0 8px;font-size:21px;line-height:1.35;color:#17324a}.wd.vm .wd-vt span{display:block;font-size:13px;color:#667;font-weight:600;margin-top:2px}
.wd.vm .wd-app{display:block;flex:1;min-height:0;overflow:hidden}.wd.vm .wd-side{position:static;border:0;padding:6px 2px 0;border-radius:0}.wd.vm .wd-side h2{display:none}.wd.vm .wd-list li:nth-child(n+6):not(.me){display:none}.wd.vm .wd-side .sub{display:none}.wd.vm .wd-list{font-size:13.5px}.wd.vm .wd-list li{padding:3px 6px}.wd.vm .wd-leg{font-size:11.5px;gap:3px 10px;margin:6px 0 0}.wd.vm .wd-sum{font-size:12.5px;line-height:1.5;margin:6px 0 0}
.wd-note{max-width:760px;margin:30px auto 0}.wd-src{font-size:12px;line-height:1.6;color:#8a94a0;margin:10px 0 0}
</style>`;

const PAGE_JS = `
(function(){
var NS="http://www.w3.org/2000/svg";
function g(id){return document.getElementById(id);}
var GEO,DATA,st={ind:"hdi",year:null,mode:"compare",base:"410",sel:null,all:false};
var NEUTRAL="#e5e8ec";
var VCOL=["#3b6fd4","#8db3ec","#e6e2d3","#f0a487","#d2412c"];
var HICOL=["#f6c9b8","#ec8e6f","#c9392a"],LOCOL=["#c5d9f4","#7fa8e6","#2f63c4"],EQCOL="#e9e5d8";
function fmt(v,d){if(v==null)return"-";var ind=IND();var dec=d==null?ind.dec:d;return Number(v).toLocaleString("ko-KR",{minimumFractionDigits:dec,maximumFractionDigits:dec});}
var IMAP={};
function IND(){return IMAP[st.ind];}
function uTxt(i){var u=i.unit||"";if(!u)return"";return /^[0-9]/.test(u)?" ("+u+" 단위)":" "+u;}
function lbl(i){return i.name===i.tname?i.name:i.tname+" · "+i.name;}
function val(iso,y){var o=DATA.data[st.ind][iso];return o&&o[y]!=null?o[y]:null;}
function yearsOf(){var s={};var d=DATA.data[st.ind];for(var k in d)for(var y in d[k])s[y]=1;return Object.keys(s).sort();}
function name(iso){var c=DATA.countries[iso];return c?c.ko:"";}
// 순위는 인구 100만 명 이상 나라끼리(기준 나라는 항상 포함). 작은 나라는 색칠·값만 보이고 순위에서 뺀다.
function table(){var y=st.year,rows=[];SMALLS=[];for(var iso in DATA.countries){var v=val(iso,y);if(v==null)continue;var r={iso:iso,v:v};if(POP&&iso!==st.base&&POP[iso]!=null&&POP[iso]<1e6){r.small=true;SMALLS.push(r);}else rows.push(r);}rows.sort(function(a,b){return b.v-a.v;});rows.forEach(function(r,i){r.rank=i+1;});return rows;}
var T=[],RK={},BV=null,SCALE=null,NIDX={},POP=null,SMALLS=[];
function findIso(v){return NIDX[String(v||"").replace(/\s/g,"")]||null;}
function setBase(iso){st.base=iso||"";st.mode=iso?"compare":"value";g("bs").value=iso?name(iso):"";var mb=document.querySelectorAll("[data-mode]");for(var j=0;j<mb.length;j++)mb[j].classList.toggle("on",mb[j].getAttribute("data-mode")===st.mode);paint();}
function build(){
  T=table();RK={};T.concat(SMALLS).forEach(function(r){RK[r.iso]=r;});
  var bv=RK[st.base];BV=bv?bv.v:null;
  SCALE=null;
  if(st.mode==="value"){var n=T.length,vs=T.map(function(r){return r.v;}).sort(function(a,b){return a-b;});SCALE=[1,2,3,4].map(function(k){return vs[Math.min(n-1,Math.floor(n*k/5))];});}
  else if(BV!=null){
    var eq=Math.abs(BV)*0.02,hi=[],lo=[];
    T.forEach(function(r){if(r.iso===st.base)return;var d=r.v-BV;if(Math.abs(d)<=eq)return;(d>0?hi:lo).push(Math.abs(d));});
    function cuts(a){a.sort(function(x,y){return x-y;});var n=a.length;return[a[Math.floor(n/3)]||0,a[Math.floor(2*n/3)]||0];}
    SCALE={eq:eq,hi:cuts(hi),lo:cuts(lo),nh:hi.length,nl:lo.length};
  }
}
function colorOf(iso){
  var r=RK[iso];if(!r)return NEUTRAL;
  if(st.mode==="value"){var i=0;while(i<4&&r.v>=SCALE[i])i++;return VCOL[i];}
  if(BV==null)return NEUTRAL;
  if(iso===st.base)return"#ffd54a";
  var d=r.v-BV;if(Math.abs(d)<=SCALE.eq)return EQCOL;
  var a=Math.abs(d),c=d>0?SCALE.hi:SCALE.lo,t=a<c[0]?0:a<c[1]?1:2;
  return d>0?HICOL[t]:LOCOL[t];
}
function paint(){
  build();
  var ps=g("mapg").querySelectorAll("path[data-id]");
  for(var i=0;i<ps.length;i++){var p=ps[i];p.setAttribute("fill",colorOf(p.getAttribute("data-id")));p.classList.toggle("sel",p.getAttribute("data-id")===st.sel);p.classList.toggle("base",st.mode==="compare"&&p.getAttribute("data-id")===st.base);}
  legend();summary();side();labelSel();g("cx").style.display=st.sel?"inline-block":"none";if(!st.sel&&g("cs"))g("cs").value="";g("bx").style.display=st.base?"inline-block":"none";
}
function legend(){
  var h="",ind=IND();
  g("how").innerHTML=st.mode==="value"?"색은 <b>"+st.year+"년 "+lbl(ind)+"</b> 값을 "+T.length+"개 나라 순위로 5등분해 칠했습니다. <b style='color:#c9392a'>빨강일수록 값이 높고</b>, <b style='color:#2f63c4'>파랑일수록 낮습니다</b>.":"<b>"+name(st.base)+"</b>의 "+st.year+"년 "+lbl(ind)+" 값을 기준으로, 이보다 <b style='color:#c9392a'>높은 나라는 빨강</b>, <b style='color:#2f63c4'>낮은 나라는 파랑</b>입니다. 차이가 클수록 진하게 칠했습니다. 비교 기준 나라는 위 입력칸에 이름을 쓰거나 ✕로 해제할 수 있습니다.";
  if(st.mode==="value"){
    var vs=T.map(function(r){return r.v;});var mn=Math.min.apply(0,vs),mx=Math.max.apply(0,vs);
    var b=[mn].concat(SCALE).concat([mx]);
    for(var i=0;i<5;i++)h+='<span><i style="background:'+VCOL[i]+'"></i>'+fmt(b[i])+' ~ '+fmt(b[i+1])+'</span>';
    h+='<span><i style="background:'+NEUTRAL+'"></i>자료 없음</span>';
  }else{
    if(BV==null){h='<span>기준 나라의 값이 이 해에는 없습니다.</span>';}
    else{
      h+='<span><i style="background:#ffd54a"></i>기준: '+name(st.base)+' '+fmt(BV)+'</span>';
      for(var j=2;j>=0;j--)h+='<span><i style="background:'+HICOL[j]+'"></i>'+(j===2?'훨씬 높음':j===1?'높음':'조금 높음')+'</span>';
      h+='<span><i style="background:'+EQCOL+'"></i>비슷함(±2%)</span>';
      for(var k=0;k<3;k++)h+='<span><i style="background:'+LOCOL[k]+'"></i>'+(k===0?'조금 낮음':k===1?'낮음':'훨씬 낮음')+'</span>';
      h+='<span><i style="background:'+NEUTRAL+'"></i>자료 없음</span>';
    }
  }
  g("leg").innerHTML=h;g("vt").innerHTML="<b>"+st.year+"년 "+lbl(ind)+"</b>"+(st.mode==="compare"&&st.base?"<span>"+name(st.base)+" 기준 비교</span>":"<span>값 순위 5등분</span>");
}
function summary(){
  var ind=IND(),k=RK[st.base],h="";
  if(st.mode==="compare"&&BV!=null&&SCALE){
    var eqn=T.length-1-SCALE.nh-SCALE.nl;
    h='<b>'+name(st.base)+'</b>('+fmt(BV)+uTxt(ind)+')보다 높은 나라 <b style="color:#c9392a">'+SCALE.nh+'개</b>, 낮은 나라 <b style="color:#2f63c4">'+SCALE.nl+'개</b>, 비슷한 나라(±2% 이내) '+eqn+'개 · 인구 100만 명 이상 '+T.length+'개국 중 <b>'+(k?k.rank+'위':'-')+'</b> · '+st.year+'년 '+lbl(ind);
  }else if(k){
    h='<b>'+name(st.base)+'</b>은(는) '+st.year+'년 '+lbl(ind)+' <b>인구 100만 명 이상 '+T.length+'개국 중 '+k.rank+'위</b> ('+fmt(k.v)+uTxt(ind)+')';
  }
  g("sum").innerHTML=h;
}
function spark(iso){
  var ys=yearsOf(),W=330,H=120,L=34,R=8,Tp=8,B=20;
  var series=[[iso,"#d2412c"]];if(st.base&&iso!==st.base)series.push([st.base,"#7b8794"]);
  var all=[];series.forEach(function(s){ys.forEach(function(y){var v=val(s[0],y);if(v!=null)all.push(v);});});
  if(all.length<2)return"";
  var mn=Math.min.apply(0,all),mx=Math.max.apply(0,all);if(mn===mx){mn-=1;mx+=1;}
  var pad=(mx-mn)*0.08;mn-=pad;mx+=pad;
  function X(i){return L+(W-L-R)*i/(ys.length-1);}function Y(v){return Tp+(H-Tp-B)*(1-(v-mn)/(mx-mn));}
  var s='<svg viewBox="0 0 '+W+' '+H+'" width="100%" class="wd-chart" role="img" aria-label="연도별 변화">';
  for(var t=0;t<3;t++){var gv=mn+(mx-mn)*t/2,yy=Y(gv);s+='<line x1="'+L+'" x2="'+(W-R)+'" y1="'+yy+'" y2="'+yy+'" stroke="#e6eaee"/><text x="'+(L-4)+'" y="'+(yy+3)+'" text-anchor="end">'+fmt(gv,(mx-mn)<1?2:(mx-mn)<20?1:0)+'</text>';}
  [0,Math.floor(ys.length/2),ys.length-1].forEach(function(i){s+='<text x="'+X(i)+'" y="'+(H-5)+'" text-anchor="middle">'+ys[i]+'</text>';});
  var yi=ys.indexOf(st.year);if(yi>=0)s+='<line x1="'+X(yi)+'" x2="'+X(yi)+'" y1="'+Tp+'" y2="'+(H-B)+'" stroke="#c9d1da" stroke-dasharray="3 3"/>';
  series.forEach(function(se){var d="",on=false;ys.forEach(function(y,i){var v=val(se[0],y);if(v==null){on=false;return;}d+=(on?"L":"M")+X(i).toFixed(1)+" "+Y(v).toFixed(1);on=true;});s+='<path d="'+d+'" fill="none" stroke="'+se[1]+'" stroke-width="2.2" style="stroke-linejoin:round" />';});
  s+='</svg>';
  var lg='<div style="font-size:12.5px;color:#556;margin-top:2px"><span style="color:#d2412c;font-weight:700">━ '+name(iso)+'</span>'+(st.base&&iso!==st.base?' &nbsp; <span style="color:#7b8794;font-weight:700">━ '+name(st.base)+'</span>':'')+'</div>';
  return s+lg;
}
function side(){
  var ind=IND(),el=g("side"),h="";
  if(st.sel&&DATA.countries[st.sel]){
    var iso=st.sel,r=RK[iso];
    h+='<h2>'+name(iso)+'</h2><p class="sub">'+DATA.countries[iso].en+' · '+st.year+'년 '+lbl(ind)+'</p>';
    if(r){
      h+='<div class="wd-big">'+fmt(r.v)+'<small>'+uTxt(ind)+'</small></div>'+(r.small?'<div class="wd-rk">인구 100만 명 미만이라 순위에서 뺐습니다</div>':'<div class="wd-rk">세계 <b>'+T.length+'개국 중 '+r.rank+'위</b></div>');
      if(iso!==st.base&&BV!=null){
        var d=r.v-BV,pc=BV?Math.abs(d)/Math.abs(BV)*100:0,cls=Math.abs(d)<=Math.abs(BV)*0.02?"eq":d>0?"hi":"lo";
        var b=RK[st.base];
        h+='<div class="wd-diff '+cls+'"><b>'+name(st.base)+'</b> 대비 '+(cls==="eq"?'비슷합니다':'<b>'+(d>0?'+':'-')+fmt(Math.abs(d))+uTxt(ind)+'</b> ('+pc.toFixed(pc<10?1:0)+'% '+(d>0?'높음':'낮음')+')')+(r.small||!b?'':'<br>순위로는 '+Math.abs(r.rank-b.rank)+'계단 '+(r.rank<b.rank?'위':r.rank>b.rank?'아래':'같음'))+'</div>';
      }
    }else h+='<p>이 해에는 값이 없습니다.</p>';
    h+=spark(iso);
    if(iso!==st.base)h+='<button type="button" class="wd-btn" id="mkbase">'+name(iso)+' 기준으로 비교하기</button>';
    h+=' <button type="button" class="wd-btn" id="clr" style="border-color:#cfd6de;color:#667">선택 해제</button>';
  }else{
    h+='<h2>'+lbl(ind)+' 순위</h2><p class="sub">'+st.year+'년 · 인구 100만 명 이상 '+T.length+'개국 · 나라를 누르면 자세히 볼 수 있습니다</p>';
    function row(x){return'<li data-iso="'+x.iso+'" class="'+(x.iso===st.base?'me':'')+'"><span class="r">'+x.rank+'</span><span class="n">'+name(x.iso)+'</span><span class="v">'+fmt(x.v)+'</span></li>';}
    if(st.all){
      h+='<div class="wd-all" id="allbox"><ul class="wd-list">'+T.map(row).join("")+'</ul></div><button type="button" class="wd-btn" id="less">접기</button>';
    }else{
      h+='<ul class="wd-list">';
      var kr=RK[st.base],top=T.slice(0,10);
      top.forEach(function(x){h+=row(x);});
      if(kr&&kr.rank>10){h+='<li style="cursor:default;color:#99a;padding:0 8px">⋮</li>'+row(kr);}
      h+='<li style="cursor:default;color:#99a;padding:0 8px">⋮</li>';
      T.slice(-3).forEach(function(x){h+=row(x);});
      h+='</ul><button type="button" class="wd-btn" id="more">전체 순위 보기</button>';
    }
  }
  el.innerHTML=h;
  if(st.all&&!st.sel){var bx=g("allbox"),me=bx&&bx.querySelector("li.me");if(me)bx.scrollTop=Math.max(0,me.offsetTop-bx.offsetTop-110);}
}
// ── 지도 그리기·확대·이동 ──
var view={k:1,x:0,y:0},W0,H0;
function applyView(){g("mapg").setAttribute("transform","translate("+view.x+" "+view.y+") scale("+view.k+")");fixLabel();}
function fixLabel(){var l=g("sellab");if(!l)return;var sc=g("svg").getBoundingClientRect().width/W0||1;l.setAttribute("font-size",(14/(view.k*sc)).toFixed(2));l.setAttribute("stroke-width",(3.5/(view.k*sc)).toFixed(2));}
function labelSel(){
  var o=g("sellab");if(o)o.parentNode.removeChild(o);
  if(!st.sel)return;
  var ps=g("mapg").querySelectorAll('path[data-id="'+st.sel+'"]');if(!ps.length)return;
  var best=null,ba=-1;
  var d=ps[0].getAttribute("d").split(/(?=M)/);
  for(var i=0;i<d.length;i++){var t=document.createElementNS(NS,"path");t.setAttribute("d",d[i]);t.setAttribute("fill","none");g("mapg").appendChild(t);var b=t.getBBox();g("mapg").removeChild(t);var a=b.width*b.height;if(a>ba){ba=a;best=b;}}
  if(!best)return;
  var tx=document.createElementNS(NS,"text");tx.setAttribute("id","sellab");tx.setAttribute("class","wd-lab");tx.setAttribute("text-anchor","middle");tx.setAttribute("x",(best.x+best.width/2).toFixed(1));tx.setAttribute("y",(best.y+best.height/2).toFixed(1));tx.textContent=name(st.sel);
  g("mapg").appendChild(tx);fixLabel();
}
function clampView(){var k=view.k;view.x=Math.min(0,Math.max(W0-W0*k,view.x));view.y=Math.min(0,Math.max(H0-H0*k,view.y));}
function zoomAt(f,cx,cy){var nk=Math.min(24,Math.max(1,view.k*f));var r=nk/view.k;view.x=cx-(cx-view.x)*r;view.y=cy-(cy-view.y)*r;view.k=nk;clampView();applyView();}
function svgPt(ev){var svg=g("svg"),b=svg.getBoundingClientRect();return{x:(ev.clientX-b.left)*W0/b.width,y:(ev.clientY-b.top)*H0/b.height};}
function focusOn(iso){
  var p=g("mapg").querySelector('path[data-id="'+iso+'"]');if(!p)return;
  var b=p.getBBox();var k=Math.min(10,Math.max(2,Math.min(W0/(b.width*3.2),H0/(b.height*3.2))));
  view.k=k;view.x=W0/2-(b.x+b.width/2)*k;view.y=H0/2-(b.y+b.height/2)*k;clampView();applyView();
}
function clearSel(){st.sel=null;view={k:1,x:0,y:0};applyView();paint();}
function select(iso,zoom){st.sel=iso;if(iso&&g("cs"))g("cs").value=name(iso);paint();if(zoom&&iso)focusOn(iso);}
function init(){
  W0=GEO.w;H0=GEO.h;
  var svg=g("svg");svg.setAttribute("viewBox","0 0 "+W0+" "+H0);
  var mg=g("mapg"),h="";
  GEO.countries.forEach(function(c){h+='<path data-id="'+c.id+'" data-n="'+c.n.replace(/"/g,"")+'" d="'+c.d+'"/>';});
  mg.innerHTML=h;
  var tip=g("tip"),moved=false,drag=null;
  svg.addEventListener("mousemove",function(ev){
    var t=ev.target,box=svg.parentNode.getBoundingClientRect();
    if(drag){return;}
    if(t.tagName==="path"&&t.getAttribute("data-id")){
      var iso=t.getAttribute("data-id"),r=RK[iso],ind=IND();
      var nm=DATA.countries[iso]?DATA.countries[iso].ko:t.getAttribute("data-n");
      var tx='<b>'+nm+'</b><br>'+(r?fmt(r.v)+uTxt(ind)+(r.small?' · 순위 제외(인구 100만 미만)':' · '+r.rank+'위'):'자료 없음');
      if(st.mode==="compare"&&r&&BV!=null&&iso!==st.base){var d=r.v-BV;tx+='<br>'+name(st.base)+' 대비 '+(d>0?'+':'')+fmt(d);}
      tip.innerHTML=tx;tip.style.display="block";
      var x=ev.clientX-box.left+14,y=ev.clientY-box.top+14;if(x>box.width-170)x-=190;tip.style.left=x+"px";tip.style.top=y+"px";
    }else tip.style.display="none";
  });
  svg.addEventListener("mouseleave",function(){tip.style.display="none";});
  svg.addEventListener("mousedown",function(ev){if(ev.button!==0)return;drag={x:ev.clientX,y:ev.clientY,vx:view.x,vy:view.y};moved=false;});
  window.addEventListener("mousemove",function(ev){if(!drag)return;var b=svg.getBoundingClientRect(),dx=(ev.clientX-drag.x)*W0/b.width,dy=(ev.clientY-drag.y)*H0/b.height;if(Math.abs(ev.clientX-drag.x)+Math.abs(ev.clientY-drag.y)>4){moved=true;svg.classList.add("drag");tip.style.display="none";}if(moved){view.x=drag.vx+dx;view.y=drag.vy+dy;clampView();applyView();}});
  window.addEventListener("mouseup",function(){drag=null;svg.classList.remove("drag");});
  svg.addEventListener("click",function(ev){if(moved){moved=false;return;}var t=ev.target;if(t.tagName==="path"&&t.getAttribute("data-id")){var iso=t.getAttribute("data-id");if(DATA.countries[iso])select(iso===st.sel?null:iso,false);else{tip.innerHTML="<b>"+t.getAttribute("data-n")+"</b><br>자료 없음";}}});
  svg.addEventListener("wheel",function(ev){ev.preventDefault();var p=svgPt(ev);zoomAt(ev.deltaY<0?1.25:0.8,p.x,p.y);},{passive:false});
  // 터치: 한 손가락 이동, 두 손가락 확대
  var tp=null;
  svg.addEventListener("touchstart",function(ev){if(ev.touches.length===1){tp={x:ev.touches[0].clientX,y:ev.touches[0].clientY,vx:view.x,vy:view.y,mv:false};}else if(ev.touches.length===2){tp={d:Math.hypot(ev.touches[0].clientX-ev.touches[1].clientX,ev.touches[0].clientY-ev.touches[1].clientY),k:view.k};}},{passive:true});
  svg.addEventListener("touchmove",function(ev){if(!tp)return;var b=svg.getBoundingClientRect();if(ev.touches.length===1&&tp.vx!==undefined){var dx=(ev.touches[0].clientX-tp.x)*W0/b.width,dy=(ev.touches[0].clientY-tp.y)*H0/b.height;if(Math.abs(dx)+Math.abs(dy)>3)tp.mv=true;view.x=tp.vx+dx;view.y=tp.vy+dy;clampView();applyView();}else if(ev.touches.length===2&&tp.d){var d=Math.hypot(ev.touches[0].clientX-ev.touches[1].clientX,ev.touches[0].clientY-ev.touches[1].clientY);var f=d/tp.d*tp.k/view.k;zoomAt(f,W0/2,H0/2);}ev.preventDefault();},{passive:false});
  svg.addEventListener("touchend",function(ev){if(tp&&tp.mv)moved=true;tp=null;});
  g("cx").onclick=clearSel;
  g("zi").onclick=function(){zoomAt(1.5,W0/2,H0/2);};
  g("zo").onclick=function(){zoomAt(1/1.5,W0/2,H0/2);};
  g("zr").onclick=function(){view={k:1,x:0,y:0};applyView();};
}
function fillInds(cat){
  var list=DATA.indicators.filter(function(x){return x.cat===cat;}),h="",cur="";
  list.forEach(function(x){
    var grp=x.tname;
    if(grp!==cur){if(cur&&list.filter(function(y){return y.tname===cur;}).length>1)h+="</optgroup>";cur=grp;if(list.filter(function(y){return y.tname===grp;}).length>1)h+='<optgroup label="'+grp+'">';}
    h+='<option value="'+x.id+'">'+x.name+(x.unit?" ("+x.unit+")":"")+'</option>';
  });
  if(cur&&list.filter(function(y){return y.tname===cur;}).length>1)h+="</optgroup>";
  g("ind").innerHTML=h;
}
var PICKS=[["hdi","인간개발지수"],["gni","1인당 소득(구매력 기준)"],["ny_gdp_pcap_cd","1인당 GDP"],["ny_gdp_mktp_kd_zg","경제성장률"],["fp_cpi_totl_zg","물가 상승률"],["sl_uem_totl_zs","실업률"],["sp_dyn_tfrt_in","합계출산율"],["life","기대수명"],["sp_pop_65up_to_zs","65세 이상 인구 비중"],["sp_dyn_imrt_in","영아사망률"],["sh_sta_suic_p5","자살률"],["si_pov_gini","지니계수"],["sh_xpd_chex_pc_cd","1인당 보건지출"],["it_net_user_zs","인터넷 이용자 비율"],["it_net_bbnd_p2","초고속 인터넷(100명당)"],["en_ghg_co2_pc_ce_ar5","1인당 CO2 배출"],["eg_fec_rnew_zs","재생에너지 비중"],["ms_mil_xpnd_gd_zs","군사비(GDP 대비)"],["sg_gen_parl_zs","여성 국회의원 비율"],["en_pop_dnst","인구밀도"],["sp_urb_totl_in_zs","도시 인구 비율"],["st_int_arvl","외래 관광객"]];
function drawPicks(){
  var h="";PICKS.forEach(function(p){if(IMAP[p[0]])h+='<button type="button" data-pick="'+p[0]+'" class="'+(p[0]===st.ind?"on":"")+'">'+p[1]+'</button>';});
  g("picks").innerHTML=h;
}
function chooseInd(id,yr){var x=IMAP[id];if(!x)return;st.year=yr||null;g("cat").value=x.cat;fillInds(x.cat);g("ind").value=id;useInd(id);}
function normS(t){return String(t||"").toLowerCase().replace(/[\s·()\-]/g,"");}
function searchInd(q){
  var toks=String(q||"").toLowerCase().split(/\s+/).filter(Boolean).map(normS);if(!toks.length)return[];
  var out=[];
  DATA.indicators.forEach(function(x){var hay=normS(x.tname+x.name+DATA.cats[x.cat]);var ok=toks.every(function(t){return hay.indexOf(t)>=0;});if(!ok)return;var sc=0;toks.forEach(function(t){if(normS(x.name).indexOf(t)>=0)sc+=2;if(normS(x.tname).indexOf(t)>=0)sc+=1;});sc+=Math.min(x.n,200)/1000;out.push({x:x,sc:sc});});
  out.sort(function(a,b){return b.sc-a.sc;});return out.slice(0,12).map(function(o){return o.x;});
}
function wireFind(){
  var inp=g("isch"),sr=g("sr"),hl=-1,cur=[];
  function show(){cur=searchInd(inp.value);hl=-1;if(!inp.value.trim()){sr.style.display="none";return;}sr.innerHTML=cur.length?cur.map(function(x,i){return'<div data-i="'+i+'">'+(x.name===x.tname?x.name:x.tname+" · "+x.name)+'<small>'+DATA.cats[x.cat]+(x.unit?" · "+x.unit:"")+'</small></div>';}).join(""):'<div style="cursor:default;color:#778;font-weight:500">맞는 지표가 없습니다.</div>';sr.style.display="block";}
  function pick(i){var x=cur[i];if(!x)return;sr.style.display="none";inp.value="";chooseInd(x.id);}
  inp.addEventListener("input",show);
  inp.addEventListener("keydown",function(e){if(e.key==="Enter"){e.preventDefault();pick(hl>=0?hl:0);}else if(e.key==="Escape"){sr.style.display="none";}else if(e.key==="ArrowDown"||e.key==="ArrowUp"){e.preventDefault();var n=cur.length;if(!n)return;hl=(hl+(e.key==="ArrowDown"?1:-1)+n)%n;[].forEach.call(sr.children,function(c,i){c.classList.toggle("hl",i===hl);});}});
  sr.addEventListener("mousedown",function(e){var d=e.target.closest("div[data-i]");if(d){e.preventDefault();pick(+d.getAttribute("data-i"));}});
  document.addEventListener("click",function(e){if(!e.target.closest(".wd-find"))sr.style.display="none";});
  g("picks").addEventListener("click",function(e){var b=e.target.closest("button[data-pick]");if(b)chooseInd(b.getAttribute("data-pick"));});
}
function useInd(id,after){
  var go=function(){st.ind=id;fillYears();if(after)after();paint();g("ld").style.display="none";var bs=document.querySelectorAll("#picks button");for(var q=0;q<bs.length;q++)bs[q].classList.toggle("on",bs[q].getAttribute("data-pick")===id);};
  if(DATA.data[id]){go();return;}
  g("ld").textContent="지표를 불러오는 중…";g("ld").style.display="flex";
  fetch("/world/ind/"+id+".json?v="+(window.WVER||"")).then(function(r){return r.json();}).then(function(f){DATA.data[id]=f.data;go();}).catch(function(){g("ld").textContent="지표를 불러오지 못했습니다.";});
}
function fillControls(){
  DATA.indicators.forEach(function(x){IMAP[x.id]=x;});
  var cats=[];DATA.indicators.forEach(function(x){if(cats.indexOf(x.cat)<0)cats.push(x.cat);});
  g("cat").innerHTML=cats.map(function(c){return'<option value="'+c+'">'+DATA.cats[c]+'</option>';}).join("");
  fillInds(IMAP[st.ind].cat);g("cat").value=IMAP[st.ind].cat;
  var list=Object.keys(DATA.countries).sort(function(a,b){return name(a)<name(b)?-1:1;});
  NIDX={};list.forEach(function(i){NIDX[name(i).replace(/\s/g,"")]=i;});
  g("dl").innerHTML=list.map(function(i){return'<option value="'+name(i)+'"></option>';}).join("");
  g("bs").value=name(st.base);
  fillYears();
}
function fillYears(){var ys=yearsOf(),cy=String(new Date().getFullYear());if(!st.year||ys.indexOf(st.year)<0){var cnt={},mx=0,d=DATA.data[st.ind];for(var k in d)for(var y in d[k]){cnt[y]=(cnt[y]||0)+1;if(cnt[y]>mx)mx=cnt[y];}var ok=ys.filter(function(y){return y<=cy&&cnt[y]>=mx*0.8;});var pool=ok.length?ok:ys;st.year=pool[pool.length-1];}g("yr").innerHTML=ys.slice().reverse().map(function(y){return'<option value="'+y+'"'+(y===st.year?" selected":"")+'>'+y+"년"+(y>cy?" (전망)":"")+"</option>";}).join("");}
function wire(){
  g("cat").onchange=function(){fillInds(this.value);useInd(g("ind").value);};
  g("ind").onchange=function(){useInd(this.value);};
  g("yr").onchange=function(){st.year=this.value;paint();};
  g("cs").oninput=function(){var i=findIso(this.value);if(i)select(i,true);};
  g("bs").oninput=function(){var i=findIso(this.value);if(i)setBase(i);};
  g("bx").onclick=function(){setBase("");};
  var mb=document.querySelectorAll("[data-mode]");
  for(var i=0;i<mb.length;i++)mb[i].onclick=function(){var m=this.getAttribute("data-mode");if(m==="compare"){setBase(st.base||"410");}else{st.mode="value";for(var j=0;j<mb.length;j++)mb[j].classList.toggle("on",mb[j]===this);paint();}};
  g("side").addEventListener("click",function(ev){var t=ev.target;if(t.id==="mkbase"){setBase(st.sel);return;}if(t.id==="clr"){clearSel();return;}if(t.id==="more"){st.all=true;side();return;}if(t.id==="less"){st.all=false;side();return;}var li=t.closest&&t.closest("li[data-iso]");if(li)select(li.getAttribute("data-iso"),true);});
}
function eun(n){var c=n.charCodeAt(n.length-1);return n+((c>=44032&&c<=55203&&(c-44032)%28!==0)?"은":"는");}
function srcName(i){return i.src==="bf"?"Brand Finance":i.src==="undp"?"UNDP":"세계은행";}
function plainSentence(){
  var ind=IND(),r=RK[st.base],n=T.length,u=uTxt(ind).replace(/^ /,"");
  if(st.mode==="compare"&&r){
    var s=st.year+"년 "+lbl(ind)+" 기준 "+eun(name(st.base))+" "+fmt(r.v)+(u?" "+u:"")+"로 인구 100만 명 이상 "+n+"개국 중 "+r.rank+"위(상위 "+(r.rank/n*100).toFixed(1)+"%)입니다. ";
    s+=r.rank===1?"세계에서 가장 높습니다. ":"이보다 높은 나라는 "+(r.rank-1)+"개국입니다. ";
    return s+"(자료: "+srcName(ind)+", GMR 가공)";
  }
  var t=T.slice(0,3).map(function(x){return name(x.iso)+"("+fmt(x.v)+")";}).join(", ");
  return st.year+"년 "+lbl(ind)+" 값이 가장 높은 나라는 "+t+" 순입니다. 비교 대상은 인구 100만 명 이상 "+n+"개국입니다. (자료: "+srcName(ind)+", GMR 가공)";
}
function cutSrc(t){var i=t.indexOf(" (자료:");return i>0?t.slice(0,i):t;}
function wrapT(x,t,px,py,w,lh){var ws=String(t).split(" "),l="",yy=py;ws.forEach(function(wd){var tt=l?l+" "+wd:wd;if(x.measureText(tt).width>w&&l){x.fillText(l,px,yy);l=wd;yy+=lh;}else l=tt;});x.fillText(l,px,yy);return yy+lh;}
function cutT(x,t,w){t=String(t);while(t.length>1&&x.measureText(t).width>w)t=t.slice(0,-1);return t;}
function saveCard(){
  var vert=document.querySelector(".wd").classList.contains("vm"),ind=IND();
  var W=vert?1080:1600,H=vert?1920:1000,pad=vert?60:56,F='"Malgun Gothic","Apple SD Gothic Neo","Noto Sans KR",sans-serif';
  var cv=document.createElement("canvas");cv.width=W;cv.height=H;var x=cv.getContext("2d");
  x.fillStyle="#fff";x.fillRect(0,0,W,H);x.textBaseline="alphabetic";
  x.fillStyle="#17324a";x.font="800 "+(vert?58:44)+"px "+F;
  var y=wrapT(x,st.year+"년 "+lbl(ind),pad,pad+(vert?64:34),W-2*pad,vert?70:54);
  x.font="600 "+(vert?30:24)+"px "+F;x.fillStyle="#556";
  var basis=st.mode==="compare"&&st.base?name(st.base)+" 기준 · 빨강은 더 높은 나라, 파랑은 더 낮은 나라"+(uTxt(ind)?" · 단위"+uTxt(ind):""):"값 순위 5등분 · 빨강일수록 높고 파랑일수록 낮음"+(uTxt(ind)?" · 단위"+uTxt(ind):"");
  y=wrapT(x,basis,pad,y,W-2*pad,vert?40:32);
  var mw=vert?W-2*pad:1000,mh=mw*H0/W0,mx=pad,my=y+6;
  var clone=g("mapg").cloneNode(true);var tx=clone.querySelectorAll("text");for(var i=0;i<tx.length;i++)tx[i].parentNode.removeChild(tx[i]);
  clone.setAttribute("transform","translate("+view.x+" "+view.y+") scale("+view.k+")");
  var svgs='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+W0+' '+H0+'" width="'+(mw*2)+'" height="'+(mh*2)+'"><style>path{stroke:#fff;stroke-width:.5;vector-effect:non-scaling-stroke}path.sel,path.base{stroke:#111;stroke-width:1.3}</style><rect width="'+W0+'" height="'+H0+'" fill="#f3f7fb"/>'+new XMLSerializer().serializeToString(clone)+'</svg>';
  var img=new Image();
  img.onload=function(){
    x.drawImage(img,mx,my,mw,mh);
    var ly=my+mh+36,lx=pad,maxX=vert?W-pad:pad+mw;
    x.font="500 "+(vert?25:21)+"px "+F;
    var sp=document.querySelectorAll("#leg span");
    for(var j=0;j<sp.length;j++){var tt=sp[j].textContent,col=sp[j].querySelector("i").style.backgroundColor,tw=x.measureText(tt).width+36;
      if(lx+tw>maxX&&lx>pad){lx=pad;ly+=vert?40:34;}
      x.fillStyle=col;x.fillRect(lx,ly-(vert?19:16),24,14);x.fillStyle="#445";x.fillText(tt,lx+32,ly);lx+=tw+16;}
    var ry,rx,rw;
    if(vert){ry=ly+60;rx=pad;rw=W-2*pad;}else{ry=my+34;rx=pad+mw+44;rw=W-pad-rx;}
    x.fillStyle="#17324a";x.font="800 "+(vert?34:27)+"px "+F;x.fillText("세계 순위 (값이 큰 순서)",rx,ry);
    var rows=T.slice(0,5).map(function(r){return{r:r};});
    [st.base,st.sel].forEach(function(iso){if(!iso)return;var r=RK[iso];if(r&&r.rank>5&&!rows.some(function(q){return q.r.iso===iso;}))rows.push({r:r,gap:true});});
    var rh=vert?62:50,yy=ry+(vert?18:14);
    rows.forEach(function(q,idx){
      var r=q.r,hl=r.iso===st.base||r.iso===st.sel;
      if(q.gap&&idx===5){x.fillStyle="#99a";x.font="700 "+(vert?30:24)+"px "+F;x.fillText("⋯",rx+10,yy+rh*0.55);yy+=rh*0.6;}
      if(hl){x.fillStyle="#fff1c2";x.fillRect(rx-8,yy,rw+16,rh-6);}
      var fs=vert?30:25;x.font="700 "+fs+"px "+F;x.fillStyle="#889";x.textAlign="right";x.fillText(r.rank,rx+44,yy+rh*0.6);
      x.textAlign="left";x.fillStyle="#17324a";var vs=fmt(r.v),vw=x.measureText(vs).width;x.fillText(cutT(x,name(r.iso),rw-70-vw-16),rx+62,yy+rh*0.6);
      x.textAlign="right";x.fillText(vs,rx+rw,yy+rh*0.6);x.textAlign="left";yy+=rh;
    });
    var by=vert?Math.max(yy+50,H-440):my+mh+36+(Math.ceil(sp.length/4)*34)+30;
    x.fillStyle="#223";x.font="600 "+(vert?31:25)+"px "+F;
    var ey=wrapT(x,cutSrc(plainSentence()),pad,vert?yy+60:Math.max(ly+56,by-30),vert?W-2*pad:pad+mw-pad,vert?46:36);
    x.font="500 "+(vert?24:20)+"px "+F;x.fillStyle="#778";
    x.fillText("출처: "+srcName(ind)+(ind.src==="bf"?"(글로벌 소프트파워 지수), GMR 가공 · Brand Finance의 공식 입장이 아님":(ind.src==="undp"?"(인간개발보고서)":"(세계개발지표 WDI)")+", GMR 가공 · 세계은행·UNDP의 공식 입장이 아님"),pad,H-pad-(vert?44:6));
    x.textAlign="right";x.fillStyle="#17324a";x.font="800 "+(vert?30:26)+"px "+F;x.fillText("GMR · globalmarketradar.com/world",W-pad,H-pad-(vert?0:6));x.textAlign="left";
    cv.toBlob(function(b){var a=document.createElement("a");a.href=URL.createObjectURL(b);a.download="gmr-world-"+st.ind+"-"+st.year+".png";document.body.appendChild(a);a.click();setTimeout(function(){URL.revokeObjectURL(a.href);a.remove();},500);});
  };
  img.onerror=function(){alert("이미지를 만들지 못했습니다.");};
  img.src="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(svgs);
}
function copySentence(btn){
  var t=plainSentence();
  function done(){var o=btn.textContent;btn.textContent="복사됨 ✓";setTimeout(function(){btn.textContent=o;},1600);}
  if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(t).then(done,function(){fb();});}else fb();
  function fb(){var a=document.createElement("textarea");a.value=t;document.body.appendChild(a);a.select();try{document.execCommand("copy");done();}catch(e){}a.remove();}
}
function setVert(on){
  document.querySelector(".wd").classList.toggle("vm",on);document.body.classList.toggle("wd-vm",on);st.all=false;
  if(on)window.scrollTo(0,0);side();
}
function wireTools(){
  g("tsave").onclick=saveCard;
  g("tcopy").onclick=function(){copySentence(this);};
  g("tvert").onclick=function(){setVert(true);};
  g("vx").onclick=function(){setVert(false);};
  document.addEventListener("keydown",function(e){if(e.key==="Escape")setVert(false);});
}
Promise.all([fetch("/world/geo.json?v="+(window.WVER||"")).then(function(r){return r.json();}),fetch("/world/index.json?v="+(window.WVER||"")).then(function(r){return r.json();}),fetch("/world/ind/hdi.json?v="+(window.WVER||"")).then(function(r){return r.json();}),fetch("/world/ind/sp_pop_totl.json?v="+(window.WVER||"")).then(function(r){return r.json();}).catch(function(){return{data:{}};})]).then(function(a){
  GEO=a[0];DATA=a[1];DATA.data={hdi:a[2].data};POP={};var pd=a[3].data||{};for(var pk in pd){var pys=Object.keys(pd[pk]).sort();POP[pk]=pd[pk][pys[pys.length-1]];}fillControls();drawPicks();wireFind();init();wire();wireTools();fillYears();paint();g("ld").style.display="none";var hm=/ind=([a-z0-9_]+)(?:&y=([0-9]{4}))?/.exec(location.hash||"");if(hm&&IMAP[hm[1]])chooseInd(hm[1],hm[2]);
}).catch(function(){g("ld").textContent="지도를 불러오지 못했습니다. 새로고침해 주세요.";});
})();
`;


const RANK_JS = `
(function(){
var R=__DATA__;var st={g:"all",cat:"all",q:"",asc:true};
function g(i){return document.getElementById(i);}
function f(v,d){return Number(v).toLocaleString("ko-KR",{minimumFractionDigits:d,maximumFractionDigits:d});}
function uT(u){return u?(/^[0-9]/.test(u)?" ("+u+" 단위)":" "+u):"";}
function grp(r){var p=r.k/r.n;if(r.k<=10)return"top";if(p<=0.3)return"hi";if(p>=0.7)return"lo";return"mid";}
var GL={all:"전체",top:"세계 10위 안",hi:"값이 큰 쪽 30%",mid:"중간",lo:"값이 작은 쪽 30%"};
function sumBox(){var c={top:0,hi:0,mid:0,lo:0,one:0,last:0};R.rows.forEach(function(r){c[grp(r)]++;if(r.k===1)c.one++;if(r.k===r.n)c.last++;});
g("sum").innerHTML="<div><b>"+R.rows.length+"개</b><span>비교한 지표</span></div><div><b>"+c.one+"개</b><span>세계 1위인 지표</span></div><div><b>"+c.top+"개</b><span>10위 안에 드는 지표</span></div><div><b>"+c.mid+"개</b><span>중간권 지표</span></div><div><b>"+c.last+"개</b><span>가장 작은 지표</span></div>";}
function draw(){
var q=st.q.replace(/\\s/g,"");
var L=R.rows.filter(function(r){return(st.g==="all"||grp(r)===st.g)&&(st.cat==="all"||r.c===st.cat)&&(!q||(r.t+r.m).replace(/\\s/g,"").indexOf(q)>=0);});
L.sort(function(a,b){var x=a.k/a.n-b.k/b.n;return st.asc?x:-x;});
g("cnt").textContent=L.length+"개 지표";
g("list").innerHTML=L.map(function(r){
 return"<a class='rk-row' href='/world/map#ind="+r.id+"&y="+r.y+"'><div class='rk-n'>"+r.m+"<small>"+(r.t!==r.m?r.t+" · ":"")+r.y+"년 · "+R.cats[r.c]+"</small></div><div class='rk-v'>"+f(r.v,r.d)+"<small>"+uT(r.u)+"</small></div><div class='rk-r'>"+r.n+"개국 중 "+r.k+"위<small>"+(r.k===1?"가장 큼":r.k===r.n?"가장 작음":"상위 "+Math.max(1,Math.round(r.k/r.n*100))+"%")+"</small></div><div class='rk-t'><i style='left:"+(r.n>1?(r.k-1)/(r.n-1)*100:0)+"%'></i></div></a>";}).join("")||"<p>조건에 맞는 지표가 없습니다.</p>";}
g("grp").innerHTML=Object.keys(GL).map(function(k){return"<button type='button' data-g='"+k+"'"+(k==="all"?" class='on'":"")+">"+GL[k]+"</button>";}).join("");
g("cat").innerHTML="<option value='all'>모든 분야</option>"+Object.keys(R.cats).map(function(k){return"<option value='"+k+"'>"+R.cats[k]+"</option>";}).join("");
g("grp").addEventListener("click",function(e){var b=e.target.closest("button[data-g]");if(!b)return;st.g=b.getAttribute("data-g");[].forEach.call(g("grp").children,function(x){x.classList.toggle("on",x===b);});draw();});
g("cat").onchange=function(){st.cat=this.value;draw();};
g("q").oninput=function(){st.q=this.value;draw();};
g("ord").onchange=function(){st.asc=this.value==="asc";draw();};
sumBox();draw();
})();
`;

export function registerWorld(app: Express, h: WorldHelpers) {
  // 운영에서는 자료 파일을 하루 동안 브라우저에 저장해 재방문을 빠르게 한다. 개발 서버는 바뀐 파일이 바로 보이도록 매번 새로 받는다.
  const CACHE = process.env.NODE_ENV === "production" ? "public, max-age=86400" : "no-cache";
  const dir = path.resolve(process.cwd(), "world-data");
  const read = (f: string) => { try { return fs.readFileSync(path.join(dir, f), "utf-8"); } catch { return ""; } };
  const geo = read("geo.json"), index = read("index.json");
  const indCache = new Map<string, string>();
  const serve = (body: string) => (req: Request, res: Response, next: () => void) => {
    if (h.skip(req)) return next();
    if (!body) return res.status(404).type("text/plain").send("자료 준비 중입니다.");
    res.set("Cache-Control", CACHE).type("application/json; charset=utf-8").send(body);
  };
  registerWorldCreator(app, h);
  app.get("/world/flag/:a2.svg", (req, res, next) => {
    if (h.skip(req)) return next();
    const a2 = String(req.params.a2);
    if (!/^[a-z]{2}$/.test(a2)) return res.status(404).end();
    let body = ""; try { body = fs.readFileSync(path.join(dir, "flags", `${a2}.svg`), "utf-8"); } catch { return res.status(404).end(); }
    res.set("Cache-Control", process.env.NODE_ENV === "production" ? "public, max-age=2592000" : "no-cache").type("image/svg+xml").send(body);
  });
  app.get("/world/geo.json", serve(geo));
  app.get("/world/index.json", serve(index));
  app.get("/world/ind/:id.json", (req, res, next) => {
    if (h.skip(req)) return next();
    const id = String(req.params.id);
    if (!/^[a-z0-9_]{1,40}$/.test(id)) return res.status(404).end();
    let body = indCache.get(id);
    if (body === undefined) { try { body = fs.readFileSync(path.join(dir, "ind", `${id}.json`), "utf-8"); } catch { body = ""; } if (indCache.size < 400) indCache.set(id, body); }
    if (!body) return res.status(404).type("text/plain").send("지표 자료가 없습니다.");
    res.set("Cache-Control", CACHE).type("application/json; charset=utf-8").send(body);
  });

  let rankHtml = "";
  const rankStudio = () => buildRank().replace("href='/world/map#ind=", "href='/studio/world/map#ind=");
  const buildRank = () => {
    if (rankHtml) return rankHtml;
    const idx = JSON.parse(index || "{}");
    const cy = new Date().getFullYear();
    const rows: any[] = [];
    // 순위는 인구 100만 명 이상 나라끼리(한국은 항상 포함) — /world 카드·영상과 같은 기준
    const pop: Record<string, number> = {};
    try { const pd = JSON.parse(fs.readFileSync(path.join(dir, "ind", "sp_pop_totl.json"), "utf-8")).data; for (const k in pd) { const ys = Object.keys(pd[k]).sort(); pop[k] = pd[k][ys[ys.length - 1]]; } } catch {}
    for (const i of idx.indicators || []) {
      let d: any; try { d = JSON.parse(fs.readFileSync(path.join(dir, "ind", `${i.id}.json`), "utf-8")).data; } catch { continue; }
      const cnt: Record<string, number> = {}; let mx = 0;
      for (const k in d) for (const y in d[k]) { cnt[y] = (cnt[y] || 0) + 1; if (cnt[y] > mx) mx = cnt[y]; }
      const ys = Object.keys(cnt).filter((y) => +y <= cy && cnt[y] >= mx * 0.8).sort().reverse();
      for (const y of ys) {
        const kv = d["410"]?.[y]; if (typeof kv !== "number") continue;
        let k = 1, n = 0; for (const c in d) { const v = d[c][y]; if (typeof v !== "number") continue; if (c !== "410" && pop[c] != null && pop[c] < 1e6) continue; n++; if (v > kv) k++; }
        if (n >= 60) rows.push({ id: i.id, m: i.name, t: i.tname, c: i.cat, u: i.unit || "", d: i.dec, y, v: kv, k, n });
        break;
      }
    }
    const data = JSON.stringify({ rows, cats: idx.cats || {} }).replace(/</g, "\\u003c");
    rankHtml = `${WORLD_CSS}${CSS}<div class="rk-wrap"><h1>한국의 세계 순위표</h1><p class="meta">세계은행·UNDP 지표 ${rows.length}개에서 한국이 몇 번째로 큰 값인지 모았습니다. 순위는 인구 100만 명 이상 나라끼리 센 것입니다. 순위가 높다고 늘 좋은 것은 아닙니다. 자살률·실업률·물가 상승률처럼 낮을수록 좋은 지표도 있어서, '값이 큰 순서'로만 매겼습니다. 항목을 누르면 세계 지도에서 한국과 다른 나라를 비교해 볼 수 있습니다.</p>${worldTabs("rank")}
<div class="rk-sum" id="sum"></div>
<div class="rk-bar"><span class="wd-seg" id="grp"></span></div>
<div class="rk-bar"><select id="cat" aria-label="분야"></select><input id="q" type="search" placeholder="지표 검색 (예: 출산, 소득)" aria-label="지표 검색" autocomplete="off"><select id="ord" aria-label="정렬"><option value="asc">값이 큰 순서</option><option value="desc">값이 작은 순서</option></select><span id="cnt" style="font-size:14px;color:#667"></span></div>
<div id="list"></div>
<p class="wd-src">출처: 세계은행(World Bank, 세계개발지표 WDI, CC BY 4.0), UNDP(인간개발보고서 자료, CC BY 3.0 IGO). 지표마다 자료가 충분한 가장 최근 해를 기준으로 하고, 비교 가능한 나라가 60개 미만인 지표는 뺐습니다. 순위는 GMR이 가공한 것으로, 세계은행·UNDP의 공식 입장이 아닙니다.</p></div>
<script>${RANK_JS.replace("__DATA__", () => data)}</script>`;
    return rankHtml;
  };
  if (process.env.NODE_ENV === "production") setTimeout(() => { try { buildRank(); } catch {} }, 20000);
  app.get("/world/rank", (req, res, next) => {
    if (h.skip(req)) return next();
    h.send(res, 200, h.layout({ title: "한국의 세계 순위표 | GMR", description: "세계은행·UNDP 지표 수백 개에서 한국이 세계 몇 위인지 한눈에 모아 봅니다.", canonical: `${h.site}/world/rank`, body: buildRank(), wide: true }));
  });
  app.get("/studio/world/rank", (req, res, next) => {
    if (h.skip(req)) return next();
    h.send(res, 200, h.layout({ title: "한국의 세계 순위표 (제작용) | GMR", description: "세계은행·UNDP 지표에서 한국의 세계 순위를 모아 봅니다.", canonical: `${h.site}/studio/world/rank`, body: rankStudio(), wide: true, noindex: true }));
  });
  // /world/map 은 보기 전용(이미지 저장·세로 영상 보기 숨김), /studio/world/map 은 제작용(검색 제외)
  for (const pub of [true, false]) {
  const B = pub ? "/world" : "/studio/world";
  app.get(`${B}/map`, (req, res, next) => {
    if (h.skip(req)) return next();
    const body = `${WORLD_CSS}${CSS}<div class="wd${pub ? " pub" : ""}"><h1>세계 지도로 탐색하기</h1><p class="meta">기준 나라(처음엔 한국)보다 값이 높은 나라는 빨강, 낮은 나라는 파랑으로 칠합니다. 나라를 누르면 자세히 볼 수 있고, '값 순위로 색칠'로 바꾸면 기준 나라 없이 전체 순위로 칠합니다.</p>${worldTabs("map", B)}
<div class="wd-find"><input id="isch" type="search" placeholder="지표 검색 (예: 출산, 소득, 인터넷, 온실가스)" autocomplete="off" aria-label="지표 검색"><div class="wd-sr" id="sr"></div></div>
<div class="wd-picks" id="picks" aria-label="추천 지표"></div>
<div class="wd-bar"><select id="cat" aria-label="분야"></select><select id="ind" aria-label="지표"></select><select id="yr" aria-label="연도"></select>
<span class="wd-seg"><button type="button" data-mode="compare" class="on">기준 나라와 비교</button><button type="button" data-mode="value">값 순위로 색칠</button></span>
<span id="bwrap" style="display:inline-flex;align-items:center;gap:6px;font-size:14px;font-weight:700">비교 기준 <span class="wd-cs"><input id="bs" list="dl" placeholder="나라 이름 입력" autocomplete="off" aria-label="비교 기준 나라"><button type="button" id="bx" aria-label="비교 기준 해제" title="기준 해제">✕</button></span></span>
<datalist id="dl"></datalist>
<span class="wd-cs"><input id="cs" list="dl" placeholder="나라 검색·보기" autocomplete="off" aria-label="나라 검색"> <button type="button" id="cx" aria-label="나라 선택 해제" title="선택 해제">✕</button></span></div>
<p class="wd-how" id="how"></p>
<div class="wd-tools"><button type="button" id="tsave" title="확대·이동한 지도 화면 그대로 저장됩니다">📷 이미지 저장</button><button type="button" id="tvert">📱 세로 영상용 보기</button><button type="button" id="tcopy">📋 요약 문장 복사</button></div>
<div class="wd-vbar"><button type="button" id="vx">← 일반 화면으로</button></div><div class="wd-vt" id="vt"></div>
<div class="wd-app"><div><div class="wd-map" id="mapbox"><svg id="svg" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="세계 지도"><g id="mapg"></g></svg>
<div class="wd-zoom"><button type="button" id="zi" aria-label="확대">+</button><button type="button" id="zo" aria-label="축소">−</button><button type="button" id="zr" aria-label="처음 크기" style="font-size:13px">⟲</button></div><div class="wd-tip" id="tip"></div>
<div id="ld" style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#667;font-weight:700;background:#f3f7fb">지도를 불러오는 중…</div></div>
<div class="wd-leg" id="leg"></div><div class="wd-sum" id="sum"></div></div>
<aside class="wd-side" id="side" aria-live="polite"></aside></div>
<div class="wd-vsrc">출처: 세계은행·UNDP, GMR 가공 · globalmarketradar.com/world</div>
<div class="wd-note"><p class="meta">지도에서 보이지 않는 작은 나라는 위의 '나라 찾기'에서 고를 수 있습니다. 휠이나 두 손가락으로 확대하고 끌어서 옮길 수 있습니다.</p>${pub ? "" : `<p class="wd-src">영상·블로그·카드뉴스 등에 이 화면이나 저장한 이미지를 쓸 때는 '출처: 세계은행·UNDP, GMR 가공'을 함께 적어 주세요. 저장 이미지에는 이 출처가 이미 들어 있습니다. 이미지는 지금 보이는 지도 화면(확대·이동한 상태) 그대로 저장됩니다.</p>`}<p class="wd-src">출처: 세계은행(World Bank, 세계개발지표 WDI, CC BY 4.0), UNDP(인간개발보고서 자료, CC BY 3.0 IGO). 순위는 인구 100만 명 이상 나라끼리 센 것입니다(작은 나라는 색칠만 하고 순위에서 뺌). 순위·색칠·기준 나라 비교는 GMR이 가공한 것으로, 세계은행·UNDP의 공식 입장이 아닙니다.</p></div></div>
<script>window.WVER="${BUILD_VER}";${PAGE_JS}</script>`;
    h.send(res, 200, h.layout({ title: "세계 지도로 탐색하기 | GMR", description: "인간개발지수·기대수명·교육기간·소득을 세계 지도에 색으로 칠하고, 한국을 기준으로 높은 나라와 낮은 나라를 비교해 봅니다.", canonical: `${h.site}${B}/map`, body, wide: true, noindex: !pub }));
  });
  }
}
