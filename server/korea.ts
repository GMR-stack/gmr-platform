import fs from "node:fs";
import path from "node:path";
import type { Express, Request, Response } from "express";
import { registerKoreaVideo } from "./korea-video";

// 국내 시군구 지도(/korea). 값은 korea-data/ind/*.json(국가데이터처 KOSIS 국내통계), 경계는 korea-data/geo.json(통계청 SGIS 행정동 경계를 합쳐 단순화).
// 자료는 blog/google/korea-src/collect_korea.py 로 만든다. 색칠·클릭·순위 계산은 모두 방문자 브라우저에서 한다. 방문자 정보는 저장하지 않는다.
// Registered from blog.ts. Never touches /cardlogue.
export interface KoreaHelpers {
  layout: (o: { title: string; description: string; canonical: string; body: string; noindex?: boolean; jsonLd?: object; wide?: boolean }) => string;
  send: (res: Response, status: number, html: string) => void;
  skip: (req: Request) => boolean;
  site: string;
}

const CSS = `<style>
.hd div{max-width:1680px}
.kr{max-width:1560px;margin:0 auto;padding:22px 28px 64px}
.kr h1{margin:4px 0 6px}
.kr-bar{display:flex;flex-wrap:wrap;gap:10px 12px;align-items:center;margin:16px 0 8px}
.kr-bar select{padding:9px 12px;border:1px solid #cfd6de;border-radius:10px;font-size:15px;background:#fff;font-weight:700;max-width:100%}
.kr-seg{display:inline-flex;border:1.5px solid #cfd6de;border-radius:10px;overflow:hidden}
.kr-seg button{padding:9px 14px;border:0;background:#fff;font:inherit;font-size:14.5px;font-weight:700;color:#667;cursor:pointer}
.kr-seg button.on{background:#17324a;color:#fff}
.kr-seg.sm button{padding:5px 10px;font-size:13px}
.kr-play{padding:9px 14px;border-radius:10px;border:1.5px solid #17324a;background:#fff;color:#17324a;font:inherit;font-size:14.5px;font-weight:700;cursor:pointer;text-decoration:none}
.kr-play.on{background:#17324a;color:#fff}
.kr-how{margin:0 0 14px;font-size:14.5px;line-height:1.7;color:#334}
.kr-app{display:grid;grid-template-columns:auto minmax(340px,1fr);gap:24px;align-items:start}
@media(max-width:1020px){.kr-app{grid-template-columns:1fr}}
.kr-map{position:relative;border:1px solid var(--line);border-radius:16px;background:#f3f7fb;overflow:hidden;width:fit-content;max-width:100%}
.kr-map svg{display:block;height:calc(100vh - 150px);min-height:420px;max-height:900px;width:auto;max-width:100%}
@media(max-width:1020px){.kr-map{width:auto}.kr-map svg{width:100%;height:auto;min-height:0;max-height:none}}
.kr-map path{stroke:#fff;stroke-width:.5;vector-effect:non-scaling-stroke;cursor:pointer;transition:fill .2s}
.kr-map path:hover{stroke:#17324a;stroke-width:1.4}
.kr-map path.sel{stroke:#111;stroke-width:1.8}
.kr-map path.sd{fill:none;stroke:#34495e;stroke-width:.9;pointer-events:none}
.kr-yr{position:absolute;right:16px;bottom:10px;font-size:46px;font-weight:800;color:#17324a;opacity:.85;pointer-events:none;letter-spacing:-1px}
.kr-tip{position:absolute;pointer-events:none;background:#17324a;color:#fff;padding:7px 10px;border-radius:8px;font-size:13px;line-height:1.5;white-space:nowrap;display:none;z-index:3}
.kr-leg{display:flex;flex-wrap:wrap;gap:6px 14px;margin:12px 2px 0;font-size:13px;color:var(--sub);align-items:center}
.kr-leg i{display:inline-block;width:22px;height:12px;border-radius:3px;margin-right:6px;vertical-align:-1px}
.kr-sum{margin:10px 2px 0;font-size:15px;line-height:1.7}
.kr-side{border:1px solid var(--line);border-radius:16px;background:#fff;padding:18px 20px 16px;position:sticky;top:78px}
@media(max-width:1020px){.kr-side{position:static}}
.kr-side h2{margin:0 0 2px;font-size:22px}.kr-side .sub{color:var(--sub);font-size:13.5px;margin:0 0 10px}
.kr-big{font-size:34px;font-weight:800;letter-spacing:-.5px;line-height:1.2}.kr-big small{font-size:15px;font-weight:700;color:var(--sub);margin-left:4px}
.kr-rk{font-size:15px;margin:4px 0 12px}
.kr-list{list-style:none;margin:6px 0 0;padding:0;font-size:14.5px}
.kr-list li{display:flex;gap:8px;align-items:baseline;padding:6px 8px;border-radius:8px;cursor:pointer}
.kr-list li:hover{background:#f3f6fa}.kr-list .r{width:30px;color:var(--sub);font-weight:700;text-align:right}.kr-list .n{flex:1;font-weight:600}.kr-list .v{font-weight:700;font-variant-numeric:tabular-nums}
.kr-list li.me{background:#fff6d6}
.kr-all{max-height:min(58vh,600px);overflow:auto;margin-top:6px;border-top:1px solid #eef1f4}
.kr-lh{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:4px;font-weight:800}
.kr-chart{margin:8px 0 0}.kr-chart text{font-size:10.5px;fill:#778}
.kr-find{margin:8px 0 6px}.kr-find input{width:100%;padding:9px 12px;border:1.5px solid #cfd6de;border-radius:10px;font-size:14.5px;font-weight:600}
.kr-src{font-size:12.5px;color:var(--sub);line-height:1.7;margin:18px 0 0}
</style>`;

const JS = String.raw`(function(){
var $=function(i){return document.getElementById(i)};
var st={ind:"tfr",lv:"sgg",yr:"",sel:null,play:null,asc:false};
var GEO,IX,I,DATA,CACHE={},YS=[];
var VCOL=["#3b6fd4","#8db3ec","#e6e2d3","#f0a487","#d2412c"],NEU="#d9dde2",SC=null;
function esc(s){return String(s).replace(/[&<>"']/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
function us(){var u=I.unit||"";return /^(명|%|세|개)$/.test(u)?u:(/^건/.test(u)?"건":"")}
function fmt(v,d){if(v==null)return"자료 없음";d=d==null?I.dec:d;return Number(v).toLocaleString("ko-KR",{minimumFractionDigits:d,maximumFractionDigits:d})}
function fu(v){return v==null?"자료 없음":fmt(v)+(us()==="%"?"%":us()?" "+us():"")}
function val(id,y){var s=DATA[id];return s&&typeof s[y]==="number"?s[y]:null}
function units(){return st.lv==="sgg"?GEO.sgg:GEO.sido}
function scale(){var vs=[];units().forEach(function(u){var v=val(u.id,st.yr);if(v!=null)vs.push(v)});vs.sort(function(a,b){return a-b});var n=vs.length;SC=n?[1,2,3,4].map(function(k){return vs[Math.min(n-1,Math.floor(n*k/5))]}):[0,0,0,0];SC.mn=n?vs[0]:0;SC.mx=n?vs[n-1]:0}
function col(v){if(v==null)return NEU;var i=0;while(i<4&&v>=SC[i])i++;return VCOL[i]}
function ranks(){var a=[];units().forEach(function(u){var v=val(u.id,st.yr);if(v!=null)a.push({id:u.id,n:u.n,v:v})});a.sort(function(x,y){return y.v-x.v});a.forEach(function(r,i){r.k=i+1});return a}
function build(){
 var ns="http://www.w3.org/2000/svg",g=$("mapg");g.innerHTML="";
 units().forEach(function(u){var p=document.createElementNS(ns,"path");p.setAttribute("d",u.d);p.dataset.id=u.id;
  p.addEventListener("click",function(){pick(u.id)});
  p.addEventListener("mousemove",function(e){tip(e,u)});p.addEventListener("mouseleave",function(){$("tip").style.display="none"});g.appendChild(p)});
 if(st.lv==="sgg"){GEO.sido.forEach(function(u){var p=document.createElementNS(ns,"path");p.setAttribute("d",u.d);p.setAttribute("class","sd");g.appendChild(p)})}
}
function tip(e,u){var t=$("tip"),b=$("mapbox").getBoundingClientRect();
 t.innerHTML="<b>"+esc(u.n)+"</b><br>"+st.yr+"년 "+esc(I.name)+" "+fu(val(u.id,st.yr));t.style.display="block";
 var x=e.clientX-b.left+14,y=e.clientY-b.top+14;if(x>b.width-220)x=e.clientX-b.left-220;t.style.left=x+"px";t.style.top=y+"px"}
function legend(){var b=[SC.mn].concat(SC).concat([SC.mx]),h="";for(var i=0;i<5;i++)h+="<span><i style='background:"+VCOL[i]+"'></i>"+fmt(b[i])+" ~ "+fmt(b[i+1])+"</span>";
 h+="<span><i style='background:"+NEU+"'></i>자료 없음</span>";$("leg").innerHTML=h}
function paint(){
 scale();legend();
 var ps=$("mapg").querySelectorAll("path[data-id]");
 for(var i=0;i<ps.length;i++){var p=ps[i];p.style.fill=col(val(p.dataset.id,st.yr));p.setAttribute("class",p.dataset.id===st.sel?"sel":"")}
 $("yrbig").textContent=st.yr;
 var r=ranks(),nat=val("00",st.yr),hi=r[0],lo=r[r.length-1];
 $("sum").innerHTML=r.length?(st.yr+"년 "+esc(I.name)+(I.nonat?"":" · 전국 <b>"+fu(nat)+"</b>")+" · 가장 높은 곳 <b>"+esc(hi.n)+" "+fu(hi.v)+"</b> · 가장 낮은 곳 <b>"+esc(lo.n)+" "+fu(lo.v)+"</b>"):"이 해에는 자료가 없습니다.";
 side();hash();
}
function ticks(mn,mx){var r=mx-mn||Math.abs(mx)||1,p=Math.pow(10,Math.floor(Math.log10(r/4))),s=[1,2,2.5,5,10].map(function(k){return k*p}).filter(function(x){return r/x<=5})[0]||p*10;var a=[];for(var v=Math.floor(mn/s)*s;v<=mx+s*1e-6;v+=s)a.push(+v.toFixed(10));return a}
function short(v){var a=Math.abs(v);if(a>=1e8)return(v/1e8).toFixed(a>=1e9?0:1)+"억";if(a>=1e4)return(v/1e4).toFixed(a>=1e5?0:1)+"만";return String(+v.toFixed(3))}
function chart(id){
 var W=340,H=140,L=40,B=18,T=8,ys=YS.map(Number);if(ys.length<2)return"";
 var s=DATA[id]||{},n=I.cnt||I.nonat?{}:(DATA["00"]||{}),vals=[];[s,n].forEach(function(o){ys.forEach(function(y){var v=o[y];if(typeof v==="number")vals.push(v)})});
 if(!vals.length)return"";var mn=Math.min.apply(0,vals),mx=Math.max.apply(0,vals);if(I.cnt)mn=Math.min(0,mn);var tk=ticks(mn,mx);mn=Math.min(mn,tk[0]);mx=Math.max(mx,tk[tk.length-1]);if(mx===mn)mx=mn+1;
 function X(y){return L+(y-ys[0])/(ys.length-1)*(W-L-8)}function Y(v){return T+(mx-v)/(mx-mn)*(H-T-B)}
 function line(o,c,w,dash){var d="",pen=false;ys.forEach(function(y){var v=o[y];if(typeof v!=="number"){pen=false;return}d+=(pen?"L":"M")+X(y).toFixed(1)+","+Y(v).toFixed(1);pen=true});return d?"<path d='"+d+"' fill='none' stroke='"+c+"' stroke-width='"+w+"'"+(dash?" stroke-dasharray='4 3'":"")+" style='stroke-linejoin:round'/>":""}
 var g="";tk.forEach(function(v){g+="<line x1='"+L+"' x2='"+(W-8)+"' y1='"+Y(v).toFixed(1)+"' y2='"+Y(v).toFixed(1)+"' stroke='#eef1f4'/><text x='"+(L-4)+"' y='"+(Y(v)+3).toFixed(1)+"' text-anchor='end'>"+short(v)+"</text>"});
 var lab=[ys[0],ys[ys.length-1]];if(ys.length>8){ys.forEach(function(y){if(y%10===0&&y-ys[0]>3&&ys[ys.length-1]-y>3)lab.push(y)})}
 lab.forEach(function(y){g+="<text x='"+X(y).toFixed(1)+"' y='"+(H-4)+"' text-anchor='"+(y===ys[ys.length-1]?"end":y===ys[0]?"start":"middle")+"'>"+y+"</text>"});
 var cv=s[st.yr];
 return "<svg class='kr-chart' viewBox='0 0 "+W+" "+H+"' width='100%'>"+g+line(n,"#9aa5b1",1.6,true)+line(s,"#c0392b",2.4)+(typeof cv==="number"?"<circle cx='"+X(+st.yr).toFixed(1)+"' cy='"+Y(cv).toFixed(1)+"' r='4' fill='#c0392b'/>":"")+"</svg><div style='font-size:12.5px;color:#667'><span style='color:#c0392b;font-weight:700'>━</span> 선택 지역"+(I.cnt||I.nonat?"":" &nbsp; <span style='color:#9aa5b1;font-weight:700'>┅</span> 전국")+"</div>"
}
function side(){
 var r=ranks(),qe=$("q"),q=(qe&&qe.value||"").trim(),me=st.sel,h="";
 if(me){var u=null;units().forEach(function(x){if(x.id===me)u=x});
  if(u){var v=val(me,st.yr),rr=null;r.forEach(function(x){if(x.id===me)rr=x});var nat=val("00",st.yr);
   h+="<h2>"+esc(u.n)+"</h2><p class='sub'>"+(st.lv==="sgg"?esc(IX.regions[u.s]||"")+" · ":"")+st.yr+"년 "+esc(I.name)+"</p><div class='kr-big'>"+(v==null?"자료 없음":fmt(v)+"<small>"+esc(us()==="%"?"%":us())+"</small>")+"</div>";
   var cmp="";if(v!=null&&nat!=null&&!I.nonat){if(I.cnt){cmp="<br>전국의 <b>"+(v/nat*100).toFixed(2)+"%</b>"}else{var df=v-nat;cmp="<br>전국 "+fu(nat)+"보다 "+(Math.abs(df)<Math.pow(10,-I.dec)/2?"<b>같음</b>":"<b>"+fmt(Math.abs(df))+(us()==="%"?"%p":"")+" "+(df>0?"높음":"낮음")+"</b>")}}
   h+="<p class='kr-rk'>"+(rr?("전국 "+r.length+"곳 중 <b>높은 쪽 "+rr.k+"위</b> (낮은 쪽 "+(r.length-rr.k+1)+"위)"):"이 해에는 자료가 없습니다.")+cmp+"</p>"+chart(me)+"<button type='button' class='kr-play' id='clr' style='margin-top:8px'>선택 해제</button><hr style='border:0;border-top:1px solid #eef1f4;margin:14px 0 4px'>"}}
 h+="<div class='kr-lh'><span>"+st.yr+"년 "+(st.lv==="sgg"?"시군구":"시도")+" 순위</span><span class='kr-seg sm' id='ord'><button type='button' data-o='desc' class='"+(st.asc?"":"on")+"'>높은 순</button><button type='button' data-o='asc' class='"+(st.asc?"on":"")+"'>낮은 순</button></span></div><div class='kr-find'><input id='q' type='search' placeholder='지역 이름 찾기' autocomplete='off' aria-label='지역 검색' value='"+esc(q)+"'></div><ul class='kr-list kr-all' id='all'>";
 (st.asc?r.slice().reverse():r).forEach(function(x){if(q&&x.n.replace(/\s/g,"").indexOf(q.replace(/\s/g,""))<0)return;h+="<li data-id='"+x.id+"' class='"+(x.id===me?"me":"")+"'><span class='r'>"+(st.asc?r.length-x.k+1:x.k)+"</span><span class='n'>"+esc(x.n)+"</span><span class='v'>"+fmt(x.v)+"</span></li>"});
 h+="</ul>";
 var keepQ=document.activeElement&&document.activeElement.id==="q";
 $("side").innerHTML=h;
 var qi=$("q");qi.oninput=function(){var t=qi.value.replace(/\s/g,"");var li=$("all").querySelectorAll("li");for(var i=0;i<li.length;i++){var n=li[i].querySelector(".n").textContent.replace(/\s/g,"");li[i].style.display=(!t||n.indexOf(t)>=0)?"":"none"}};
 if(keepQ){qi.focus();qi.setSelectionRange(qi.value.length,qi.value.length)}
 var li=$("all").querySelectorAll("li");for(var i=0;i<li.length;i++)li[i].onclick=function(){pick(this.dataset.id)};
 var ob=document.querySelectorAll("#ord button");for(var j=0;j<ob.length;j++)ob[j].onclick=function(){st.asc=this.dataset.o==="asc";side()};
 var c=$("clr");if(c)c.onclick=function(){st.sel=null;paint()};
 var m=$("all").querySelector("li.me");if(m)$("all").scrollTop=Math.max(0,m.offsetTop-120);
}
function pick(id){st.sel=id;paint()}
function setYear(y){st.yr=String(y);$("yr").value=st.yr;paint()}
function stop(){if(st.play){clearInterval(st.play);st.play=null}$("play").classList.remove("on");$("play").textContent="▶ 연도별로 보기"}
function play(){if(st.play){stop();return}var i=0;setYear(YS[0]);$("play").classList.add("on");$("play").textContent="■ 멈춤";
 st.play=setInterval(function(){i++;if(i>=YS.length){stop();return}setYear(YS[i])},650)}
function hash(){var h="ind="+st.ind+(st.lv!=="sgg"?"&lv="+st.lv:"")+(st.yr!==I.y1?"&yr="+st.yr:"");try{history.replaceState(null,"","#"+h)}catch(e){}
 $("vid").href="/studio/korea/video#ind="+st.ind+"&lv="+st.lv}
function readHash(){var o={};(location.hash||"").replace(/^#/,"").split("&").forEach(function(p){var i=p.indexOf("=");if(i>0)o[p.slice(0,i)]=decodeURIComponent(p.slice(i+1))});return o}
function info(){$("how").innerHTML="<b>"+esc(I.name)+"</b>: "+esc(I.note)+" (단위: "+esc(I.unit)+", "+I.y0+"~"+I.y1+"년). 색은 그해 지역 순위를 5등분해 <b style='color:#d2412c'>빨강일수록 높고</b>, <b style='color:#3b6fd4'>파랑일수록 낮게</b> 칠했습니다.";
 $("srcl").textContent="이 지표 출처: 국가데이터처(통계청) 국가통계포털(KOSIS) 「"+(I.tname||I.name)+"」(통계표 "+I.tbl+", "+I.survey+"), https://kosis.kr, 참조일 "+IX.checked+"."}
function setInd(id,yr){var x=null;IX.indicators.forEach(function(i){if(i.id===id)x=i});if(!x)x=IX.indicators[0];stop();
function go(d){I=x;var nv=d["00"]?Object.keys(d["00"]).map(function(k){return d["00"][k]}):[];x.nonat=!nv.length||nv.every(function(v){return v===0});st.ind=x.id;DATA=d;YS=[];for(var y=+x.y0;y<=+x.y1;y++)YS.push(String(y));
  var ys=$("yr");ys.innerHTML="";YS.slice().reverse().forEach(function(y){var o=document.createElement("option");o.value=y;o.textContent=y+"년";ys.appendChild(o)});
  st.yr=yr&&YS.indexOf(String(yr))>=0?String(yr):x.y1;ys.value=st.yr;$("ind").value=x.id;info();paint()}
 if(CACHE[x.id])return go(CACHE[x.id]);
 fetch("/korea/ind/"+x.id+".json").then(function(r){return r.json()}).then(function(j){CACHE[x.id]=j.data;go(j.data)}).catch(function(){alert("자료를 불러오지 못했습니다. 잠시 뒤 다시 시도해 주세요.")})}
Promise.all([fetch("/korea/geo.json").then(function(r){return r.json()}),fetch("/korea/index.json").then(function(r){return r.json()})]).then(function(a){
 GEO=a[0];IX=a[1];
 $("svg").setAttribute("viewBox","0 0 "+GEO.w+" "+GEO.h);
 var sel=$("ind"),cats={};IX.indicators.forEach(function(i){(cats[i.cat]=cats[i.cat]||[]).push(i)});
 Object.keys(cats).forEach(function(c){var g=document.createElement("optgroup");g.label=c;cats[c].forEach(function(i){var o=document.createElement("option");o.value=i.id;o.textContent=i.name;g.appendChild(o)});sel.appendChild(g)});
 sel.onchange=function(){setInd(this.value)};
 $("yr").onchange=function(){stop();setYear(this.value)};
 var h=readHash();if(h.lv==="sido")st.lv="sido";
 var b=document.querySelectorAll("[data-lv]");for(var i=0;i<b.length;i++){b[i].classList.toggle("on",b[i].dataset.lv===st.lv);b[i].onclick=function(){stop();st.lv=this.dataset.lv;st.sel=null;if($("q"))$("q").value="";for(var j=0;j<b.length;j++)b[j].classList.toggle("on",b[j]===this);build();paint()}}
 $("play").onclick=play;
 $("ld").style.display="none";build();setInd(h.ind||"tfr",h.yr);
}).catch(function(){var l=$("ld");l.style.display="flex";l.textContent="자료를 불러오지 못했습니다. 잠시 뒤 다시 시도해 주세요."});
})();`;

export function registerKorea(app: Express, h: KoreaHelpers) {
  const CACHE = process.env.NODE_ENV === "production" ? "public, max-age=86400" : "no-cache";
  const dir = path.resolve(process.cwd(), "korea-data");
  const cache = new Map<string, string>();
  const read = (f: string) => {
    let b = cache.get(f);
    if (b === undefined) {
      try { b = fs.readFileSync(path.join(dir, f), "utf-8"); } catch { b = ""; }
      if (cache.size < 60 && process.env.NODE_ENV === "production") cache.set(f, b);
    }
    return b;
  };
  const serve = (name: (req: Request) => string | null) => (req: Request, res: Response, next: () => void) => {
    if (h.skip(req)) return next();
    const f = name(req);
    const body = f ? read(f) : "";
    if (!body) return res.status(404).type("text/plain").send("자료 준비 중입니다.");
    res.set("Cache-Control", CACHE).type("application/json; charset=utf-8").send(body);
  };
  registerKoreaVideo(app, h);
  app.get("/korea/geo.json", serve(() => "geo.json"));
  app.get("/korea/index.json", serve(() => "index.json"));
  app.get("/korea/ind/:id.json", serve((req) => (/^[a-z0-9_]{1,40}$/.test(String(req.params.id)) ? `ind/${req.params.id}.json` : null)));
  // /korea 는 보기 전용(영상 만들기 버튼 숨김), /studio/korea 는 제작용(검색 제외)
  for (const pub of [true, false]) {
  app.get(pub ? "/korea" : "/studio/korea", (req, res, next) => {
    if (h.skip(req)) return next();
    const body = `${CSS}${pub ? "<style>.kr.pub #vid{display:none}</style>" : ""}<div class="kr${pub ? " pub" : ""}"><h1>우리 동네 통계 지도</h1><p class="meta">출산율·고령인구 비율·1인 가구·재정자립도 같은 국가 통계를 전국 시군구 지도에 색으로 칠했습니다. 지역을 누르면 순위와 연도별 변화를 볼 수 있고, '연도별로 보기'를 누르면 해마다 어떻게 바뀌었는지 움직여서 보여 줍니다.</p>
<div class="kr-bar"><select id="ind" aria-label="지표"></select><span class="kr-seg"><button type="button" data-lv="sgg" class="on">시군구</button><button type="button" data-lv="sido">시도</button></span><select id="yr" aria-label="연도"></select><button type="button" class="kr-play" id="play">▶ 연도별로 보기</button><a class="kr-play" id="vid" href="/studio/korea/video">🎬 영상 만들기</a></div>
<p class="kr-how" id="how"></p>
<div class="kr-app"><div><div class="kr-map" id="mapbox"><svg id="svg" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="대한민국 시군구 통계 지도" viewBox="0 0 1000 937"><g id="mapg"></g></svg><div class="kr-yr" id="yrbig"></div><div class="kr-tip" id="tip"></div>
<div id="ld" style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#667;font-weight:700;background:#f3f7fb">지도를 불러오는 중…</div></div>
<div class="kr-leg" id="leg"></div><div class="kr-sum" id="sum"></div></div>
<aside class="kr-side" id="side" aria-live="polite"></aside></div>
<p class="kr-src">시군구는 시·군·자치구 229곳 기준입니다. 구가 있는 시(수원·포항 등)는 시 하나로 보여 주고, 제주시·서귀포시처럼 따로 집계하지 않는 지표나 자료가 없는 해는 회색입니다. 최근 해 값은 잠정치일 수 있습니다.</p>
<p class="kr-src" id="srcl"></p>
<p class="kr-src">자료: 국가데이터처(통계청) 국가통계포털(KOSIS, https://kosis.kr) 국내통계. 지도 경계: 통계청 SGIS 행정동 경계(공공누리 제1유형)를 vuski/admdongkor(CC BY 4.0)가 가공한 것을 GMR이 다시 합치고 단순화함. 색칠·순위는 GMR이 가공한 것으로 통계청의 공식 입장이 아닙니다.</p>${pub ? `<p class="kr-src"><a href="/world" style="font-weight:800">한국이 세계 몇 위인지는 세계 속 한국, 숫자로 보기에서 →</a></p>` : ""}</div>
<script>${JS}</script>`;
    h.send(res, 200, h.layout({ title: "우리 동네 통계 지도 | GMR", description: "출산율·고령인구 비율·1인 가구·재정자립도 등 국가 통계를 전국 시군구 지도에 칠하고, 우리 동네가 전국 몇 위인지 확인해 봅니다.", canonical: `${h.site}${pub ? "/korea" : "/studio/korea"}`, body, wide: true, noindex: !pub }));
  });
  }
}
