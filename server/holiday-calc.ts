import type { Express } from "express";
import type { CalcHelpers } from "./calc";

// 연휴·연차 붙여 쓰기 계산기. 계산은 방문자 브라우저에서만 하고 아무것도 저장·전송하지 않는다.
// 공휴일 자료: 한국천문연구원 특일 정보 API(getRestDeInfo)의 휴일(isHoliday=Y) 날짜, 2026-12-19 확인.
//   대체공휴일은 「관공서의 공휴일에 관한 규정」 제3조에 따라 API가 이미 날짜로 내려 준다.
// 해마다 고칠 것: 새 해 공휴일이 고시되면 HOLIDAYS에 줄만 추가하고 HOL_YEARS·HOL_CHECKED를 고친다.
export const HOL_CHECKED = "2026년 12월 19일";
export const HOL_YEARS = [2027, 2028];
// [날짜, 이름] — 앞뒤 연도 경계를 계산하려고 2026년 것도 넣어 둔다.
export const HOLIDAYS: [string, string][] = [["2026-01-01","신정"],
  ["2026-02-16","설날"],
  ["2026-02-17","설날"],
  ["2026-02-18","설날"],
  ["2026-03-01","삼일절"],
  ["2026-03-02","대체공휴일(삼일절)"],
  ["2026-05-01","노동절"],
  ["2026-05-05","어린이날"],
  ["2026-05-24","부처님오신날"],
  ["2026-05-25","대체공휴일(부처님오신날)"],
  ["2026-06-03","전국동시지방선거"],
  ["2026-06-06","현충일"],
  ["2026-07-17","제헌절"],
  ["2026-08-15","광복절"],
  ["2026-08-17","대체공휴일(광복절)"],
  ["2026-09-24","추석"],
  ["2026-09-25","추석"],
  ["2026-09-26","추석"],
  ["2026-10-03","개천절"],
  ["2026-10-05","대체공휴일(개천절)"],
  ["2026-10-09","한글날"],
  ["2026-12-25","성탄절"],
  ["2027-01-01","신정"],
  ["2027-02-06","설날"],
  ["2027-02-07","설날"],
  ["2027-02-08","설날"],
  ["2027-02-09","대체공휴일(설날)"],
  ["2027-03-01","삼일절"],
  ["2027-05-01","노동절"],
  ["2027-05-03","대체공휴일(노동절)"],
  ["2027-05-05","어린이날"],
  ["2027-05-13","부처님오신날"],
  ["2027-06-06","현충일"],
  ["2027-07-17","제헌절"],
  ["2027-07-19","대체공휴일(제헌절)"],
  ["2027-08-15","광복절"],
  ["2027-08-16","대체공휴일(광복절)"],
  ["2027-09-14","추석"],
  ["2027-09-15","추석"],
  ["2027-09-16","추석"],
  ["2027-10-03","개천절"],
  ["2027-10-04","대체공휴일(개천절)"],
  ["2027-10-09","한글날"],
  ["2027-10-11","대체공휴일(한글날)"],
  ["2027-12-25","성탄절"],
  ["2027-12-27","대체공휴일(성탄절)"],
  ["2028-01-01","신정"],
  ["2028-01-26","설날"],
  ["2028-01-27","설날"],
  ["2028-01-28","설날"],
  ["2028-03-01","삼일절"],
  ["2028-04-12","국회의원선거일"],
  ["2028-05-01","노동절"],
  ["2028-05-02","부처님오신날"],
  ["2028-05-05","어린이날"],
  ["2028-06-06","현충일"],
  ["2028-07-17","제헌절"],
  ["2028-08-15","광복절"],
  ["2028-10-02","추석"],
  ["2028-10-03","개천절·추석"],
  ["2028-10-04","추석"],
  ["2028-10-05","대체공휴일(추석)"],
  ["2028-10-09","한글날"],
  ["2028-12-25","성탄절"]];

// 순수 계산(브라우저·테스트 공용). hol: {"YYYY-MM-DD": 이름}, year: 연도, k: 쓸 연차 일수, satWork: 토요일 근무 여부
export const HOLIDAY_JS = `
function hDay(s){var p=s.split("-");return Date.UTC(+p[0],+p[1]-1,+p[2])/864e5;}
function hIso(n){var d=new Date(n*864e5);return d.getUTCFullYear()+"-"+String(d.getUTCMonth()+1).padStart(2,"0")+"-"+String(d.getUTCDate()).padStart(2,"0");}
function hWd(n){return new Date(n*864e5).getUTCDay();}
function calcHoliday(hol,year,k,satWork){
  var first=hDay("2026-01-01"),last=hDay("2028-12-31");
  var H={};Object.keys(hol).forEach(function(s){H[hDay(s)]=hol[s];});
  function off(n){if(H[n])return true;var w=hWd(n);return w===0||(w===6&&!satWork);}
  var y0=hDay(year+"-01-01"),y1=hDay(year+"-12-31");
  var cand=[];
  for(var a=Math.max(first,y0);a<=y1;a++){
    if(a>first&&off(a-1))continue;
    var b=a,cost=off(a)?0:1;
    if(cost>k)continue;
    while(b+1<=last){
      var c=off(b+1)?0:1;
      if(cost+c>k)break;
      cost+=c;b++;
    }
    var hasHol=false,leave=[],names=[];
    for(var d=a;d<=b;d++){
      if(H[d]){hasHol=true;if(names.indexOf(H[d])<0)names.push(H[d]);}
      else if(!off(d))leave.push(d);
    }
    if(!hasHol)continue;
    cand.push({a:a,b:b,len:b-a+1,leave:leave.map(hIso),names:names,from:hIso(a),to:hIso(b)});
  }
  cand.sort(function(x,y){return y.len-x.len||x.a-y.a;});
  var picked=[];
  cand.forEach(function(c){
    if(picked.length>=8)return;
    for(var i=0;i<picked.length;i++){if(!(c.b<picked[i].a||c.a>picked[i].b))return;}
    picked.push(c);
  });
  picked.sort(function(x,y){return x.a-y.a;});
  var list=[];
  Object.keys(H).map(Number).sort(function(x,y){return x-y;}).forEach(function(n){var s=hIso(n);if(s.slice(0,4)==String(year))list.push({date:s,name:H[n],wd:hWd(n)});});
  return{picked:picked,list:list};
}
`;

const PAGE_JS = `
(function(){
var HOL=__HOL__;
${HOLIDAY_JS}
var WD=["일","월","화","수","목","금","토"];
function g(id){return document.getElementById(id).value;}
function sd(s){var p=s.split("-");return +p[1]+"/"+(+p[2])+"("+WD[hWd(hDay(s))]+")";}
function md(s){var p=s.split("-");return +p[1]+"월 "+(+p[2])+"일("+WD[hWd(hDay(s))]+")";}
function run(){
  var year=+g("yr"),k=+g("k"),sat=document.getElementById("sat").checked;
  var r=calcHoliday(HOL,year,k,sat);
  var out=document.getElementById("out");
  var h="";
  if(!r.picked.length){h+='<div class="sum"><b>이 조건으로 공휴일이 낀 연휴를 만들기 어렵습니다.</b></div>';}
  else{
    h+='<div class="sum"><b>연차 '+k+'일로 만들 수 있는 연휴</b><br>길게 이어지는 순서대로 겹치지 않게 골랐습니다. 아래 표는 날짜 순서입니다.</div>';
    h+='<table><thead><tr><th style="white-space:nowrap">연휴 기간</th><th style="white-space:nowrap">쉬는 날</th><th>연차를 쓸 날</th><th>끼는 공휴일</th></tr></thead><tbody>';
    var best=0;r.picked.forEach(function(c){if(c.len>best)best=c.len;});
    r.picked.forEach(function(c){
      var lv=c.leave.length?c.leave.map(sd).join(", "):"없음(그대로 쉼)";
      h+='<tr><td style="white-space:nowrap">'+sd(c.from)+' ~ '+sd(c.to)+'</td><td style="white-space:nowrap">'+(c.len===best?"<b>"+c.len+"일</b>":c.len+"일")+'</td><td>'+lv+'</td><td>'+c.names.join(", ")+'</td></tr>';
    });
    h+='</tbody></table>';
  }
  h+='<h2>'+year+'년 달력으로 보기</h2><div class="lg"><span><i class="lh"></i>공휴일</span><span><i class="ll"></i>연차 쓸 날</span><span><i class="lr"></i>연휴 구간</span></div><div class="cals">';
  var inR={},lv={};
  r.picked.forEach(function(c){for(var d=hDay(c.from);d<=hDay(c.to);d++)inR[d]=1;c.leave.forEach(function(x){lv[hDay(x)]=1;});});
  for(var m=1;m<=12;m++){
    var f=hDay(year+"-"+String(m).padStart(2,"0")+"-01"),nd=new Date(Date.UTC(year,m,0)).getUTCDate(),w0=hWd(f);
    h+='<div class="cal"><b>'+m+'월</b><div class="g"><span class="w s">일</span><span>월</span><span>화</span><span>수</span><span>목</span><span>금</span><span class="w t">토</span>';
    for(var e=0;e<w0;e++)h+='<span class="e"></span>';
    for(var dd=1;dd<=nd;dd++){
      var n=f+dd-1,iso=hIso(n),nm=HOL[iso],wd=hWd(n),cl=[];
      if(inR[n])cl.push("r");
      if(lv[n])cl.push("l");
      if(nm)cl.push("h");else if(wd===0)cl.push("s");else if(wd===6)cl.push("t");
      var short=nm?nm.replace("대체공휴일(","대체·").replace(")",""):"";
      h+='<span class="'+cl.join(" ")+'"'+(nm?' title="'+nm+'"':'')+'>'+dd+(nm?'<small>'+short+'</small>':(lv[n]?'<small>연차</small>':''))+'</span>';
    }
    h+='</div></div>';
  }
  h+='</div>';
  out.innerHTML=h;
}
["yr","k","sat"].forEach(function(id){var e=document.getElementById(id);e.addEventListener("input",run);e.addEventListener("change",run);});
run();
})();
`;

const CAL_CSS = `<style>
.lg{display:flex;gap:16px;flex-wrap:wrap;font-size:14px;margin:6px 0 10px}.lg i{display:inline-block;width:14px;height:14px;border-radius:4px;margin-right:6px;vertical-align:-2px}
.lh{background:#fde2e2;border:1px solid #f2a7a7}.ll{background:#ffe9a8;border:1px solid #e6c14a}.lr{background:#e6f0ff;border:1px solid #b9d0f5}
.cals{display:grid;grid-template-columns:repeat(3,1fr);gap:14px}@media(max-width:860px){.cals{grid-template-columns:repeat(2,1fr)}}@media(max-width:560px){.cals{grid-template-columns:1fr}}
.cal{border:1px solid var(--line);border-radius:12px;padding:10px 10px 12px;background:#fff}.cal>b{display:block;margin:0 0 6px 4px;font-size:16px}
.cal .g{display:grid;grid-template-columns:repeat(7,1fr);gap:2px;text-align:center}
.cal .g span{position:relative;font-size:13px;line-height:1.1;padding:5px 0 3px;min-height:38px;border-radius:6px;border:1px solid transparent}
.cal .g span.w{min-height:0;font-size:12px;color:var(--sub);padding:2px 0}.cal .g span.s,.cal .g span.w.s{color:#d33}.cal .g span.t,.cal .g span.w.t{color:#2f6fd1}
.cal .g span.r{background:#e6f0ff;border-color:#b9d0f5}.cal .g span.l{background:#ffe9a8;border-color:#e6c14a}.cal .g span.h{background:#fde2e2;border-color:#f2a7a7;color:#c22;font-weight:700}
.cal .g small{display:block;font-size:9px;font-weight:600;margin-top:2px;line-height:1.1;word-break:keep-all}
</style>`;

export function registerHolidayCalc(app: Express, h: CalcHelpers, relatedBox: (slug: string) => string, formCss: string) {
  app.get("/calc/holiday-leave", (req, res, next) => {
    if (h.skip(req)) return next();
    const hol: Record<string, string> = {};
    for (const [d, n] of HOLIDAYS) hol[d] = hol[d] ? `${hol[d]}·${n}` : n;
    const js = PAGE_JS.replace("__HOL__", () => JSON.stringify(hol));
    const yearOpts = HOL_YEARS.map((y, i) => `<option value="${y}"${i === 0 ? " selected" : ""}>${y}년</option>`).join("");
    const kOpts = Array.from({ length: 11 }, (_, i) => `<option value="${i}"${i === 3 ? " selected" : ""}>${i === 0 ? "연차 안 쓰고" : i + "일"}</option>`).join("");
    const body = `${formCss}${CAL_CSS}<h1>연휴·연차 붙여 쓰기 계산기</h1><p class="meta">연차를 며칠 쓰면 공휴일과 주말이 이어져 얼마나 길게 쉴 수 있는지 계산합니다. ${HOL_CHECKED} 확인 · 「관공서의 공휴일에 관한 규정」 기준</p>
<div class="calc box">
<div class="row"><div><label for="yr">연도</label><select id="yr">${yearOpts}</select></div><div><label for="k">쓸 수 있는 연차 일수</label><select id="k">${kOpts}</select></div></div>
<label class="ck"><input id="sat" type="checkbox"> 토요일에도 일합니다<small style="font-weight:400;margin:0">체크하면 토요일도 연차를 써야 쉬는 날로 계산합니다.</small></label>
</div>
<div id="out" class="full"></div>
<h2>이 계산에서 정한 기준은 무엇인가요?</h2>
<p>토요일·일요일과 공휴일(대체공휴일 포함)을 쉬는 날로 보고, 그 사이의 평일에 연차를 붙이는 방식으로 가장 길게 이어지는 구간을 찾습니다. 공휴일이 한 번도 끼지 않는 구간(주말에 연차만 붙인 경우)은 보여 주지 않습니다. 연차를 쓸 수 있는 날짜와 일수는 회사의 승인과 연차 잔여일에 따라 달라집니다. 내 연차가 며칠인지는 <a href="/calc/leave-days">연차휴가 일수 계산기</a>에서 확인하세요.</p>
<div class="src">참고용 계산이며 법적 효력이 없습니다. 정부가 임시공휴일을 새로 지정하면 날짜가 달라질 수 있습니다. 근로자의 공휴일 유급휴일 적용 여부는 사업장 규모와 근로계약에 따라 다를 수 있습니다. 고용노동부(1350)에 확인하세요.</div>
<script>${js}</script>`;
    h.send(res, 200, h.layout({ title: "연휴·연차 붙여 쓰기 계산기 | GMR", description: `연차를 며칠 쓰면 공휴일과 주말이 이어져 얼마나 길게 쉴 수 있는지 계산합니다. ${HOL_YEARS.join("·")}년 공휴일·대체공휴일 반영, ${HOL_CHECKED} 확인.`, canonical: `${h.site}/calc/holiday-leave`, body: body + relatedBox("holiday-leave") }));
  });
}
