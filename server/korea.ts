import fs from "node:fs";
import path from "node:path";
import type { Express, Request, Response } from "express";
import { registerKoreaVideo } from "./korea-video";

// 국내 시군구 지도(/korea). 값은 korea-data/ind/*.json(통계청 KOSIS), 경계는 korea-data/geo.json(통계청 SGIS 행정동 경계를 합쳐 단순화).
// 색칠·클릭·순위 계산은 모두 방문자 브라우저에서 한다. 방문자 정보는 저장하지 않는다. Registered from blog.ts. Never touches /cardlogue.
export interface KoreaHelpers {
  layout: (o: { title: string; description: string; canonical: string; body: string; noindex?: boolean; jsonLd?: object; wide?: boolean }) => string;
  send: (res: Response, status: number, html: string) => void;
  skip: (req: Request) => boolean;
  site: string;
}

const CSS = `<style>
.hd div{max-width:1680px}
.kr{max-width:1480px;margin:0 auto;padding:22px 28px 64px}
.kr h1{margin:4px 0 6px}
.kr-bar{display:flex;flex-wrap:wrap;gap:10px 12px;align-items:center;margin:16px 0 14px}
.kr-bar select{padding:9px 12px;border:1px solid #cfd6de;border-radius:10px;font-size:15px;background:#fff;font-weight:700}
.kr-seg{display:inline-flex;border:1.5px solid #cfd6de;border-radius:10px;overflow:hidden}
.kr-seg button{padding:9px 14px;border:0;background:#fff;font:inherit;font-size:14.5px;font-weight:700;color:#667;cursor:pointer}
.kr-seg button.on{background:#17324a;color:#fff}
.kr-play{padding:9px 14px;border-radius:10px;border:1.5px solid #17324a;background:#fff;color:#17324a;font:inherit;font-size:14.5px;font-weight:700;cursor:pointer}
.kr-play.on{background:#17324a;color:#fff}
.kr-app{display:grid;grid-template-columns:minmax(0,1fr) 400px;gap:24px;align-items:start}
@media(max-width:1020px){.kr-app{grid-template-columns:1fr}}
.kr-map{position:relative;border:1px solid var(--line);border-radius:16px;background:#f3f7fb;overflow:hidden;max-width:760px;margin:0 auto}
.kr-map svg{display:block;width:100%;height:auto}
.kr-map path{stroke:#fff;stroke-width:.4;vector-effect:non-scaling-stroke;cursor:pointer;transition:fill .2s}
.kr-map path:hover{stroke:#17324a;stroke-width:1.4}
.kr-map path.sel{stroke:#111;stroke-width:1.8}
.kr-map path.sd{fill:none;stroke:#34495e;stroke-width:.9;pointer-events:none}
.kr-yr{position:absolute;left:14px;bottom:10px;font-size:46px;font-weight:800;color:#17324a;opacity:.85;pointer-events:none;letter-spacing:-1px}
.kr-tip{position:absolute;pointer-events:none;background:#17324a;color:#fff;padding:7px 10px;border-radius:8px;font-size:13px;line-height:1.5;white-space:nowrap;display:none;z-index:3}
.kr-leg{display:flex;flex-wrap:wrap;gap:6px 14px;margin:12px 2px 0;font-size:13px;color:var(--sub);align-items:center;justify-content:center}
.kr-leg i{display:inline-block;width:22px;height:12px;border-radius:3px;margin-right:6px;vertical-align:-1px}
.kr-sum{margin:12px 2px 0;font-size:15px;line-height:1.7;text-align:center}
.kr-side{border:1px solid var(--line);border-radius:16px;background:#fff;padding:18px 20px 16px;position:sticky;top:78px}
@media(max-width:1020px){.kr-side{position:static}}
.kr-side h2{margin:0 0 2px;font-size:22px}.kr-side .sub{color:var(--sub);font-size:13.5px;margin:0 0 10px}
.kr-big{font-size:34px;font-weight:800;letter-spacing:-.5px;line-height:1.2}.kr-big small{font-size:15px;font-weight:700;color:var(--sub);margin-left:4px}
.kr-rk{font-size:15px;margin:4px 0 12px}
.kr-list{list-style:none;margin:6px 0 0;padding:0;font-size:14.5px}
.kr-list li{display:flex;gap:8px;align-items:baseline;padding:6px 8px;border-radius:8px;cursor:pointer}
.kr-list li:hover{background:#f3f6fa}.kr-list .r{width:30px;color:var(--sub);font-weight:700;text-align:right}.kr-list .n{flex:1;font-weight:600}.kr-list .v{font-weight:700;font-variant-numeric:tabular-nums}
.kr-list li.me{background:#fff6d6}
.kr-all{max-height:min(54vh,560px);overflow:auto;margin-top:6px;border-top:1px solid #eef1f4}
.kr-chart{margin:8px 0 0}.kr-chart text{font-size:10.5px;fill:#778}
.kr-find{margin:8px 0 6px}.kr-find input{width:100%;padding:9px 12px;border:1.5px solid #cfd6de;border-radius:10px;font-size:14.5px;font-weight:600}
.kr-src{font-size:12.5px;color:var(--sub);line-height:1.7;margin:18px 0 0}
</style>`;

const JS = `(function(){
var $=function(i){return document.getElementById(i)};
var st={lv:"sgg",yr:"2025",sel:null,play:null};
var GEO,DATA,IDX;
var VCOL=["#3b6fd4","#8db3ec","#e6e2d3","#f0a487","#d2412c"],NEU="#d9dde2",SC=null;
function scale(){var vs=[];units().forEach(function(u){var v=val(u.id,st.yr);if(v!=null)vs.push(v)});vs.sort(function(a,b){return a-b});var n=vs.length;SC=n?[1,2,3,4].map(function(k){return vs[Math.min(n-1,Math.floor(n*k/5))]}):[0,0,0,0];SC.mn=n?vs[0]:0;SC.mx=n?vs[n-1]:0}
function col(v){if(v==null)return NEU;var i=0;while(i<4&&v>=SC[i])i++;return VCOL[i]}
function f2(v){return v==null?"자료 없음":v.toFixed(2)}
function esc(s){return String(s).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}
function val(id,y){var s=DATA[id];return s&&typeof s[y]==="number"?s[y]:null}
function units(){return st.lv==="sgg"?GEO.sgg:GEO.sido}
function ranks(){var a=[];units().forEach(function(u){var v=val(u.id,st.yr);if(v!=null)a.push({id:u.id,n:u.n,v:v})});a.sort(function(x,y){return x.v-y.v});a.forEach(function(r,i){r.k=i+1});return a}
function build(){
 var ns="http://www.w3.org/2000/svg",g=$("mapg");g.innerHTML="";
 units().forEach(function(u){var p=document.createElementNS(ns,"path");p.setAttribute("d",u.d);p.dataset.id=u.id;p.setAttribute("tabindex","-1");
  p.addEventListener("click",function(){pick(u.id)});
  p.addEventListener("mousemove",function(e){tip(e,u)});p.addEventListener("mouseleave",function(){$("tip").style.display="none"});g.appendChild(p)});
 if(st.lv==="sgg"){GEO.sido.forEach(function(u){var p=document.createElementNS(ns,"path");p.setAttribute("d",u.d);p.setAttribute("class","sd");g.appendChild(p)})}
}
function tip(e,u){var t=$("tip"),b=$("mapbox").getBoundingClientRect();var v=val(u.id,st.yr);
 t.innerHTML="<b>"+esc(u.n)+"</b><br>"+st.yr+"년 "+f2(v)+(v!=null?"명":"");t.style.display="block";
 var x=e.clientX-b.left+14,y=e.clientY-b.top+14;if(x>b.width-170)x=e.clientX-b.left-170;t.style.left=x+"px";t.style.top=y+"px"}
function paint(){
 scale();legend();
 var ps=$("mapg").querySelectorAll("path[data-id]");
 for(var i=0;i<ps.length;i++){var p=ps[i];p.style.fill=col(val(p.dataset.id,st.yr));p.setAttribute("class",p.dataset.id===st.sel?"sel":"")}
 $("yrbig").textContent=st.yr;
 var r=ranks();var nat=val("00",st.yr);
 var lo=r[0],hi=r[r.length-1];
 $("sum").innerHTML=r.length?(st.yr+"년 전국 합계출산율 <b>"+f2(nat)+"명</b> · 가장 낮은 곳 <b>"+esc(lo.n)+" "+f2(lo.v)+"</b> · 가장 높은 곳 <b>"+esc(hi.n)+" "+f2(hi.v)+"</b>"):"";
 side();
}
function legend(){var b=[SC.mn].concat(SC).concat([SC.mx]),h="";for(var i=0;i<5;i++)h+="<span><i style='background:"+VCOL[i]+"'></i>"+b[i].toFixed(2)+" ~ "+b[i+1].toFixed(2)+"</span>";
 h+="<span><i style='background:"+NEU+"'></i>자료 없음</span>";$("leg").innerHTML=h}
function chart(id){
 var W=340,H=140,L=30,B=18,T=8,ys=[];for(var y=+IDX.y0;y<=+IDX.y1;y++)ys.push(y);
 var s=DATA[id]||{},n=DATA["00"],mx=0,mn=9;[s,n].forEach(function(o){ys.forEach(function(y){var v=o[y];if(typeof v==="number"){if(v>mx)mx=v;if(v<mn)mn=v}})});
 mx=Math.ceil(mx*5)/5;mn=Math.floor(mn*5)/5;if(mx-mn<.4){mx=mn+.4}
 function X(y){return L+(y-ys[0])/(ys.length-1)*(W-L-6)}function Y(v){return T+(mx-v)/(mx-mn)*(H-T-B)}
 function line(o,c,w,dash){var d="",pen=false;ys.forEach(function(y){var v=o[y];if(typeof v!=="number"){pen=false;return}d+=(pen?"L":"M")+X(y).toFixed(1)+","+Y(v).toFixed(1);pen=true});return "<path d='"+d+"' fill='none' stroke='"+c+"' stroke-width='"+w+"'"+(dash?" stroke-dasharray='4 3'":"")+" style='stroke-linejoin:round'/>"}
 var g="";for(var v=mn;v<=mx+1e-9;v+=.2){g+="<line x1='"+L+"' x2='"+(W-6)+"' y1='"+Y(v).toFixed(1)+"' y2='"+Y(v).toFixed(1)+"' stroke='#eef1f4'/><text x='"+(L-4)+"' y='"+(Y(v)+3).toFixed(1)+"' text-anchor='end'>"+v.toFixed(1)+"</text>"}
 [2000,2010,2020,2025].forEach(function(y){g+="<text x='"+X(y).toFixed(1)+"' y='"+(H-4)+"' text-anchor='"+(y===2025?"end":y===2000?"start":"middle")+"'>"+y+"</text>"});
 var cx=X(+st.yr),cv=s[st.yr];
 return "<svg class='kr-chart' viewBox='0 0 "+W+" "+H+"' width='100%'>"+g+line(n,"#9aa5b1",1.6,true)+line(s,"#c0392b",2.4)+(typeof cv==="number"?"<circle cx='"+cx.toFixed(1)+"' cy='"+Y(cv).toFixed(1)+"' r='4' fill='#c0392b'/>":"")+"</svg><div style='font-size:12.5px;color:#667'><span style='color:#c0392b;font-weight:700'>━</span> 선택 지역 &nbsp; <span style='color:#9aa5b1;font-weight:700'>┅</span> 전국</div>"
}
function side(){
 var r=ranks(),qe=$("q"),q=(qe&&qe.value||"").trim(),me=st.sel,h="";
 if(me){var u=null;units().forEach(function(x){if(x.id===me)u=x});
  if(u){var v=val(me,st.yr),rr=null;r.forEach(function(x){if(x.id===me)rr=x});var nat=val("00",st.yr);
   h+="<h2>"+esc(u.n)+"</h2><p class='sub'>"+(st.lv==="sgg"?esc(IDX.regions[u.s]||""):"")+" · "+st.yr+"년</p><div class='kr-big'>"+f2(v)+"<small>명</small></div>";
   h+="<p class='kr-rk'>"+(rr?("전국 "+r.length+"곳 중 출산율 <b>높은 쪽 "+(r.length-rr.k+1)+"위</b> (낮은 쪽 "+rr.k+"위)"):"이 해에는 자료가 없습니다.")+(v!=null&&nat!=null?"<br>전국 평균 "+f2(nat)+"명보다 "+(v>=nat?"<b>"+(v-nat).toFixed(2)+" 높음</b>":"<b>"+(nat-v).toFixed(2)+" 낮음</b>"):"")+"</p>"+chart(me)+"<button type='button' class='kr-play' id='clr' style='margin-top:8px'>선택 해제</button><hr style='border:0;border-top:1px solid #eef1f4;margin:14px 0 4px'>"}}
 h+="<div style='font-weight:800;margin-top:4px'>"+st.yr+"년 "+(st.lv==="sgg"?"시군구":"시도")+" 순위 <small style='font-weight:500;color:#778'>(낮은 순)</small></div><div class='kr-find'><input id='q' type='search' placeholder='지역 이름 찾기' autocomplete='off' aria-label='지역 검색' value='"+esc(q)+"'></div><ul class='kr-list kr-all' id='all'>";
 r.forEach(function(x){if(q&&x.n.indexOf(q)<0)return;h+="<li data-id='"+x.id+"' class='"+(x.id===me?"me":"")+"'><span class='r'>"+x.k+"</span><span class='n'>"+esc(x.n)+"</span><span class='v'>"+x.v.toFixed(2)+"</span></li>"});
 h+="</ul>";
 var keepQ=document.activeElement&&document.activeElement.id==="q";
 $("side").innerHTML=h;
 var qi=$("q");qi.oninput=function(){var pos=qi.selectionStart;side();var n=$("q");n.focus();n.setSelectionRange(pos,pos)};
 if(keepQ){qi.focus();qi.setSelectionRange(qi.value.length,qi.value.length)}
 var li=$("all").querySelectorAll("li");for(var i=0;i<li.length;i++)li[i].onclick=function(){pick(this.dataset.id)};
 var c=$("clr");if(c)c.onclick=function(){st.sel=null;paint()};
 var m=$("all").querySelector("li.me");if(m)$("all").scrollTop=Math.max(0,m.offsetTop-120);
}
function pick(id){st.sel=id;paint()}
function setYear(y){st.yr=String(y);$("yr").value=st.yr;paint()}
function stop(){if(st.play){clearInterval(st.play);st.play=null}$("play").classList.remove("on");$("play").textContent="▶ 연도별로 보기"}
function play(){if(st.play){stop();return}var y=+IDX.y0;setYear(y);$("play").classList.add("on");$("play").textContent="■ 멈춤";
 st.play=setInterval(function(){y++;if(y>+IDX.y1){stop();return}setYear(y)},650)}
Promise.all([fetch("/korea/geo.json").then(function(r){return r.json()}),fetch("/korea/ind/tfr.json").then(function(r){return r.json()}),fetch("/korea/index.json").then(function(r){return r.json()})]).then(function(a){
 GEO=a[0];DATA=a[1].data;IDX=a[2].indicators[0];IDX.regions=a[2].regions;
 var sv=$("svg");sv.setAttribute("viewBox","0 0 "+GEO.w+" "+GEO.h);
 var ys=$("yr");for(var y=+IDX.y1;y>=+IDX.y0;y--){var o=document.createElement("option");o.value=y;o.textContent=y+"년";ys.appendChild(o)}
 ys.value=st.yr;ys.onchange=function(){stop();setYear(this.value)};
 var b=document.querySelectorAll("[data-lv]");for(var i=0;i<b.length;i++)b[i].onclick=function(){stop();st.lv=this.dataset.lv;st.sel=null;if($("q"))$("q").value="";for(var j=0;j<b.length;j++)b[j].classList.toggle("on",b[j]===this);build();paint()};
 $("play").onclick=play;
 $("ld").style.display="none";build();paint();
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
      if (cache.size < 40 && process.env.NODE_ENV === "production") cache.set(f, b);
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
  app.get("/korea", (req, res, next) => {
    if (h.skip(req)) return next();
    const body = `${CSS}<div class="kr"><h1>우리 동네 출산율 지도</h1><p class="meta">시군구별 합계출산율을 2000년부터 2025년까지 지도에 색으로 칠했습니다. <b style='color:#d2412c'>빨강일수록 출산율이 높고</b>, <b style='color:#3b6fd4'>파랑일수록 낮습니다</b>(그해 지역 순위를 5등분). 지역을 누르면 순위와 변화를 볼 수 있고, '연도별로 보기'를 누르면 해마다 어떻게 바뀌었는지 움직여서 보여 줍니다.</p>
<div class="kr-bar"><span class="kr-seg"><button type="button" data-lv="sgg" class="on">시군구</button><button type="button" data-lv="sido">시도</button></span><select id="yr" aria-label="연도"></select><button type="button" class="kr-play" id="play">▶ 연도별로 보기</button><a class="kr-play" href="/korea/video" style="text-decoration:none">🎬 영상 만들기</a></div>
<div class="kr-app"><div><div class="kr-map" id="mapbox"><svg id="svg" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="대한민국 시군구 합계출산율 지도"><g id="mapg"></g></svg><div class="kr-yr" id="yrbig"></div><div class="kr-tip" id="tip"></div>
<div id="ld" style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#667;font-weight:700;background:#f3f7fb">지도를 불러오는 중…</div></div>
<div class="kr-leg" id="leg"></div><div class="kr-sum" id="sum"></div></div>
<aside class="kr-side" id="side" aria-live="polite"></aside></div>
<p class="kr-src">합계출산율은 가임기(15~49세) 여자 1명이 평생 낳을 것으로 예상되는 평균 출생아 수입니다. 시군구는 구가 있는 시는 구 단위로 나눠 보여 주고(2026년 화성시 신설 구는 화성시로 합침), 자료가 없는 해는 회색입니다. 2025년 값은 잠정치일 수 있습니다.</p>
<p class="kr-src">출처: 국가데이터처(통계청) 출생통계, 시군구/합계출산율 모의 연령별 출산율(통계표 DT_1B81A17), 국가통계포털 https://kosis.kr, 참조일 2026.12.21. 지도 경계: 통계청 SGIS 행정동 경계(공공누리 제1유형)를 vuski/admdongkor(CC BY 4.0)가 가공한 것을 GMR이 다시 합치고 단순화함. 색칠·순위는 GMR이 가공한 것으로 통계청의 공식 입장이 아닙니다.</p></div>
<script>${JS}</script>`;
    h.send(res, 200, h.layout({ title: "우리 동네 출산율 지도 | GMR", description: "시군구별 합계출산율을 2000년부터 2025년까지 지도에 칠하고, 우리 동네가 전국 몇 번째인지 확인해 봅니다.", canonical: `${h.site}/korea`, body, wide: true }));
  });
}
