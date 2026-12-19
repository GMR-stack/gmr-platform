import type { Express } from "express";
import type { CalcHelpers } from "./calc";
import { HOLIDAYS, HOL_YEARS, HOL_CHECKED } from "./holiday-calc";

// 신고·납부 달력. 일정은 아래 EVENTS의 월·일 규칙에서 만들고, 기한이 토·일·공휴일이면 다음 날로 넘긴다.
// 근거(2026-12-19 현행 원문 대조): 소득세법 제65·70·70의2·76·78·128·164조, 부가가치세법 제48·49·66·67조, 법인세법 제60조,
// 지방세법 제79(③)·83(③)·95·103의23·115·128조, 종합부동산세법 제16조, 조세특례제한법 제100조의6·100조의30, 소득세법 제110조,
// 국제조세조정에 관한 법률 제53조, 국민건강보험법 제78조, 국민연금법 제89조, 고용산재보험료징수법 제16조의7·16조의10(4대보험은 민법 제161조로 쉬는 날 이월),
// 기한 특례는 국세기본법 제5조·지방세기본법 제24조(토·일·공휴일·대체공휴일·노동절이면 다음 날).
// 해마다 고칠 것: 법령이 바뀌면 EVENTS를 고치고, 새 해 공휴일은 holiday-calc.ts의 HOLIDAYS에 넣는다.
export type TaxGroup = 0 | 1 | 2 | 3;
export const TAX_GROUPS = ["소득·근로", "부가세·법인세", "재산·자동차·주민세", "4대보험"];
interface Ev { id: string; g: TaxGroup; t: string; from?: [number, number]; due: [number, number] | "monthly10"; law: string; note: string }
export const EVENTS: Ev[] = [
  { id: "wh", g: 0, t: "원천징수세액 납부", due: "monthly10", law: "소득세법 제128조", note: "급여·사례금을 줄 때 떼어 둔 세금을 다음 달 10일까지 냅니다. 대통령령으로 정한 일부 원천징수의무자는 반기별(1월·7월 10일)로 낼 수 있습니다." },
  { id: "bizstat", g: 0, t: "사업장 현황신고(면세사업자)", due: [2, 10], law: "소득세법 제78조", note: "사업자가 전년도 사업장 현황을 신고합니다. 부가가치세 신고를 한 과세사업자는 신고한 것으로 보므로 주로 면세사업자가 해당합니다." },
  { id: "eitc-h", g: 0, t: "근로장려금 반기 신청(하반기 소득분)", from: [3, 1], due: [3, 15], law: "조세특례제한법 제100조의6 제7항", note: "대통령령으로 정한 근로소득만 있는 사람이 신청할 수 있는 반기 신청입니다." },
  { id: "stmt", g: 0, t: "근로·사업소득 지급명세서 제출", due: [3, 10], law: "소득세법 제164조", note: "근로소득·퇴직소득·원천징수 대상 사업소득을 지급한 쪽이 지급명세서를 냅니다(일용근로소득은 지급한 달의 다음 달 말일)." },
  { id: "income", g: 0, t: "종합소득세 확정신고·납부", from: [5, 1], due: [5, 31], law: "소득세법 제70조·제76조", note: "개인지방소득세도 같은 기한까지 신고·납부합니다(지방세법 제95조)." },
  { id: "eitc", g: 0, t: "근로장려금 정기 신청", from: [5, 1], due: [5, 31], law: "조세특례제한법 제100조의6 제1항", note: "종합소득세 확정신고 기간에 신청합니다." },
  { id: "honest", g: 0, t: "종합소득세 신고(성실신고확인 대상 사업자)", from: [5, 1], due: [6, 30], law: "소득세법 제70조의2 제2항", note: "성실신고확인서를 제출하는 사업자는 6월 30일까지 신고합니다." },
  { id: "child", g: 0, t: "자녀장려금 정기 신청", from: [5, 1], due: [5, 31], law: "조세특례제한법 제100조의30 제1항", note: "종합소득세 확정신고 기간에 신청합니다." },
  { id: "capgain", g: 0, t: "양도소득세 확정신고·납부(전년도 양도분)", from: [5, 1], due: [5, 31], law: "소득세법 제110조 제1항", note: "전년도에 부동산·주식 등을 팔아 양도소득이 있는 사람이 신고합니다. 예정신고(양도일이 속한 달의 말일부터 2개월 이내)를 했다면 확정신고는 하지 않을 수 있습니다." },
  { id: "overseas", g: 0, t: "해외금융계좌 신고", from: [6, 1], due: [6, 30], law: "국제조세조정에 관한 법률 제53조 제1항", note: "전년도 매월 말일 중 하루라도 해외금융계좌 잔액(여러 개면 합산)이 대통령령으로 정한 금액을 넘은 거주자·내국법인이 신고합니다." },
  { id: "eitc-s", g: 0, t: "근로장려금 반기 신청(상반기 소득분)", from: [9, 1], due: [9, 15], law: "조세특례제한법 제100조의6 제7항", note: "대통령령으로 정한 근로소득만 있는 사람이 신청할 수 있는 반기 신청입니다." },
  { id: "mid", g: 0, t: "종합소득세 중간예납 납부", from: [11, 1], due: [11, 30], law: "소득세법 제65조", note: "대상자에게는 11월 1일~15일에 납부고지서가 나오고 11월 30일까지 냅니다." },
  { id: "vat-jan", g: 1, t: "부가가치세 확정신고·납부(7~12월분)", due: [1, 25], law: "부가가치세법 제49조·제67조", note: "일반과세자는 제2기(7~12월), 간이과세자는 1~12월 과세기간 전체를 신고합니다. 간이과세자는 7월에 예정부과 세액도 한 번 냅니다." },
  { id: "corp", g: 1, t: "법인세 신고·납부(12월 결산 법인)", due: [3, 31], law: "법인세법 제60조", note: "사업연도 종료일이 속하는 달의 말일부터 3개월 이내입니다. 12월에 결산하는 법인 기준이고, 성실신고확인서를 내면 4개월입니다." },
  { id: "corp-local", g: 1, t: "법인지방소득세 신고·납부(12월 결산 법인)", due: [4, 30], law: "지방세법 제103조의23", note: "법인세 신고 대상 법인은 사업연도 종료일이 속하는 달의 말일부터 4개월 이내에 신고합니다. 성실신고확인서를 내면 5개월입니다." },
  { id: "vat-apr", g: 1, t: "부가가치세 예정신고·납부(1~3월분)", due: [4, 25], law: "부가가치세법 제48조", note: "법인사업자는 신고·납부하고, 개인 일반과세자는 직전 납부세액의 절반이 고지됩니다(고지 금액이 일정액 미만이면 고지되지 않음)." },
  { id: "vat-jul", g: 1, t: "부가가치세 확정신고·납부(1~6월분)", due: [7, 25], law: "부가가치세법 제49조·제66조", note: "일반과세자는 제1기(1~6월) 확정신고, 간이과세자는 예정부과 세액 납부 기한입니다." },
  { id: "vat-oct", g: 1, t: "부가가치세 예정신고·납부(7~9월분)", due: [10, 25], law: "부가가치세법 제48조", note: "법인사업자는 신고·납부하고, 개인 일반과세자는 직전 납부세액의 절반이 고지됩니다." },
  { id: "car-y", g: 2, t: "자동차세 연세액 신고납부(연납)", from: [1, 16], due: [1, 31], law: "지방세법 제128조", note: "연세액을 한꺼번에 미리 내는 신고납부 기간이며, 미리 낸 기간만큼 일정 금액을 공제합니다. 3월·6월·9월에도 연납 신고납부 기간(각 16일~말일)이 있습니다." },
  { id: "car-1", g: 2, t: "자동차세 1기분(1~6월분)", from: [6, 16], due: [6, 30], law: "지방세법 제128조", note: "납기가 있는 달의 1일 현재 소유자에게 부과합니다." },
  { id: "prop-1", g: 2, t: "재산세(건축물·주택 절반·선박·항공기)", from: [7, 16], due: [7, 31], law: "지방세법 제115조", note: "주택은 세액의 절반을 이때, 나머지 절반을 9월에 냅니다. 세액이 20만 원 이하이면 지방자치단체 조례에 따라 7월에 한꺼번에 낼 수도 있습니다." },
  { id: "res", g: 2, t: "주민세 개인분", from: [8, 16], due: [8, 31], law: "지방세법 제79조 제3항", note: "과세기준일(7월 1일) 현재 주소지에 내며, 금액은 지방자치단체 조례로 정합니다." },
  { id: "res-biz", g: 2, t: "주민세 사업소분", from: [8, 1], due: [8, 31], law: "지방세법 제83조 제3항", note: "과세기준일(7월 1일) 현재 사업소가 있는 납세의무자가 신고·납부합니다. 과세 대상 여부는 관할 지방자치단체에서 확인하세요." },
  { id: "prop-2", g: 2, t: "재산세(토지·주택 나머지 절반)", from: [9, 16], due: [9, 30], law: "지방세법 제115조", note: "토지는 9월에 냅니다." },
  { id: "jb", g: 2, t: "종합부동산세", from: [12, 1], due: [12, 15], law: "종합부동산세법 제16조", note: "납부고지서가 나오고 12월 1일~15일에 냅니다. 신고납부 방식을 고르면 이 기간에 직접 신고합니다." },
  { id: "car-2", g: 2, t: "자동차세 2기분(7~12월분)", from: [12, 16], due: [12, 31], law: "지방세법 제128조", note: "납기가 있는 달의 1일 현재 소유자에게 부과합니다." },
];

EVENTS.push(
  { id: "ins", g: 3, t: "4대보험료 납부(건강·국민연금·고용·산재)", due: "monthly10", law: "국민건강보험법 제78조, 국민연금법 제89조, 보험료징수법 제16조의7", note: "그 달 보험료를 다음 달 10일까지 냅니다. 농어업인의 분기별 납부, 건강보험 지역가입자의 분기 납부처럼 예외가 있습니다." },
  { id: "ins-pay", g: 3, t: "고용·산재보험 보수총액 신고", due: [3, 15], law: "고용산재보험료징수법 제16조의10 제1항", note: "사업주가 전년도에 근로자에게 지급한 보수총액을 공단에 신고합니다." },
);

const WD = ["일", "월", "화", "수", "목", "금", "토"];
const pad = (n: number) => String(n).padStart(2, "0");
const iso = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`;
const HOLSET = new Set(HOLIDAYS.map((h) => h[0]));
const lastHolYear = Math.max(...HOLIDAYS.map((h) => +h[0].slice(0, 4)));
const isOff = (s: string) => {
  const dt = new Date(s + "T00:00:00Z"), w = dt.getUTCDay();
  // 자료가 없는 해는 주말과 1월 1일만 쉬는 날로 본다.
  return w === 0 || w === 6 || HOLSET.has(s) || (+s.slice(0, 4) > lastHolYear && s.slice(5) === "01-01");
};
export function shiftDue(s: string): string {
  let t = Date.parse(s + "T00:00:00Z"), cur = s;
  while (isOff(cur)) { t += 864e5; cur = new Date(t).toISOString().slice(0, 10); }
  return cur;
}
export interface OutEv { id: string; g: number; t: string; from: string | null; due: string; orig: string; law: string; note: string }
export function eventsFor(year: number): OutEv[] {
  const out: OutEv[] = [];
  for (const e of EVENTS) {
    if (e.due === "monthly10") {
      for (let m = 1; m <= 12; m++) { const o = iso(year, m, 10); out.push({ id: e.id + m, g: e.g, t: e.t, from: null, due: shiftDue(o), orig: o, law: e.law, note: e.note }); }
    } else {
      const o = iso(year, e.due[0], e.due[1]);
      out.push({ id: e.id, g: e.g, t: e.t, from: e.from ? iso(year, e.from[0], e.from[1]) : null, due: shiftDue(o), orig: o, law: e.law, note: e.note });
    }
  }
  return out.sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : a.g - b.g));
}

// ── 캘린더(.ics) 파일 ──
const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
function fold(line: string): string {
  const out: string[] = []; let cur = "", bytes = 0;
  for (const ch of line) {
    const b = Buffer.byteLength(ch);
    if (bytes + b > 70) { out.push(cur); cur = " " + ch; bytes = 1 + b; } else { cur += ch; bytes += b; }
  }
  out.push(cur); return out.join("\r\n");
}
const md = (s: string) => `${+s.slice(5, 7)}/${+s.slice(8)}(${WD[new Date(s + "T00:00:00Z").getUTCDay()]})`;
export function buildIcs(year: number, groups: number[]): string {
  const ev = eventsFor(year).filter((e) => groups.includes(e.g));
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
  const L: string[] = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//GMR//Tax Calendar//KO", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", `X-WR-CALNAME:${esc(`GMR 신고·납부 달력 ${year}`)}`];
  for (const e of ev) {
    const d = e.due.replace(/-/g, "");
    const next = new Date(Date.parse(e.due + "T00:00:00Z") + 864e5).toISOString().slice(0, 10).replace(/-/g, "");
    const period = e.from ? ` (${md(e.from)} ~ ${md(e.due)})` : "";
    const shifted = e.orig !== e.due ? `\n원래 기한 ${md(e.orig)}이 쉬는 날이어서 다음 날로 넘어간 날짜입니다.` : "";
    L.push("BEGIN:VEVENT", `UID:tax-${e.id}-${d}@globalmarketradar.com`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${d}`, `DTEND;VALUE=DATE:${next}`,
      `SUMMARY:${esc(`[마감] ${e.t}${period}`)}`,
      `DESCRIPTION:${esc(`${e.note}${shifted}\n근거: ${e.law}\n참고용이며 개인별 기한은 국세청·지방자치단체 안내로 확인하세요. https://globalmarketradar.com/calc/tax-calendar`)}`,
      "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${esc(`${e.t} 마감 3일 전`)}`, "TRIGGER:-P3D", "END:VALARM", "END:VEVENT");
  }
  L.push("END:VCALENDAR");
  return L.map(fold).join("\r\n") + "\r\n";
}

const CSS = `<style>
.tc-ctl{display:flex;flex-wrap:wrap;gap:10px 18px;align-items:center;margin:10px 0 6px}.tc-ctl select{padding:9px 10px;border:1px solid #cfd6de;border-radius:10px;font-size:16px;background:#fff}
.tc-ctl label.f{display:inline-flex;align-items:center;gap:6px;font-size:15px;font-weight:600;cursor:pointer}.tc-ctl input{width:17px;height:17px}
.tc-lg{display:flex;gap:14px;flex-wrap:wrap;font-size:14px;margin:8px 0 12px}.tc-lg i{display:inline-block;width:14px;height:14px;border-radius:4px;margin-right:6px;vertical-align:-2px}
.g0{background:#dbe8ff;border:1px solid #9bbcf0}.g1{background:#d9f2df;border:1px solid #8fcf9f}.g2{background:#ffe9a8;border:1px solid #e6c14a}.g3{background:#eadcfb;border:1px solid #bf9be8}
.tc-next{margin:8px 0 14px;padding:14px 18px;border:1px solid var(--line);border-radius:14px;background:var(--bg);line-height:1.9}
.tc-cals{display:grid;grid-template-columns:repeat(3,1fr);gap:14px}@media(max-width:900px){.tc-cals{grid-template-columns:repeat(2,1fr)}}@media(max-width:600px){.tc-cals{grid-template-columns:1fr}}
.tc-m{border:1px solid var(--line);border-radius:12px;padding:10px 10px 12px;background:#fff}.tc-m>b{display:block;margin:0 0 6px 4px;font-size:16px}
.tc-g{display:grid;grid-template-columns:repeat(7,1fr);gap:2px;text-align:center}.tc-g span{position:relative;font-size:13px;line-height:1.1;padding:6px 0 4px;min-height:32px;border-radius:6px;border:1px solid transparent}
.tc-g .w{min-height:0;font-size:12px;color:var(--sub);padding:2px 0}.tc-g .su{color:#d33}.tc-g .sa{color:#2f6fd1}.tc-g .ho{color:#d33;font-weight:700}
.tc-g .rg0{background:#eef4ff}.tc-g .rg1{background:#eef9f0}.tc-g .rg2{background:#fff6d6}.tc-g .rg3{background:#f5eefd}
.tc-g .due{font-weight:800;color:#111}.tc-g small{display:block;font-size:9px;font-weight:700;margin-top:1px}
.tc-l{margin:10px 2px 0;padding:0;list-style:none;font-size:14px;line-height:1.6}.tc-l li{padding:6px 0;border-top:1px solid var(--line)}.tc-l li:first-child{border-top:0}
.tc-l .d{display:inline-block;min-width:64px;font-weight:700}.tc-l .s{display:block;color:var(--sub);font-size:12.5px}.tc-l .none{color:var(--sub)}
.tc-dl{display:inline-block;margin:6px 0 0;padding:10px 16px;border-radius:10px;background:var(--ac);color:#fff!important;font-weight:700;text-decoration:none}
</style>`;

const PAGE_JS = `
(function(){
var DATA=__DATA__,TODAY=__TODAY__,HOL=__HOL__,GN=__GN__;
var WD=["일","월","화","수","목","금","토"];
function g(id){return document.getElementById(id);}
function dow(s){return new Date(s+"T00:00:00Z").getUTCDay();}
function md(s){return +s.slice(5,7)+"/"+(+s.slice(8))+"("+WD[dow(s)]+")";}
function sel(){var o=[];for(var i=0;i<4;i++)if(g("g"+i).checked)o.push(i);return o;}
function run(){
  var y=g("yr").value,G=sel(),ev=DATA[y].filter(function(e){return G.indexOf(e.g)>=0;});
  var due={},rng={};
  ev.forEach(function(e){(due[e.due]=due[e.due]||[]).push(e);
    if(e.from){var a=Date.parse(e.from+"T00:00:00Z"),b=Date.parse(e.due+"T00:00:00Z");for(var t=a;t<b;t+=864e5){var k=new Date(t).toISOString().slice(0,10);(rng[k]=rng[k]||[]).push(e);}}});
  var h='';
  var up=ev.filter(function(e){return e.due>=TODAY;}).slice(0,5);
  if(up.length&&TODAY.slice(0,4)===y){h+='<div class="tc-next"><b>가까운 마감</b><br>'+up.map(function(e){return md(e.due)+' '+e.t;}).join('<br>')+'</div>';}
  h+='<div class="tc-cals">';
  for(var m=1;m<=12;m++){
    var p=function(n){return String(n).padStart(2,"0");};
    var f=y+"-"+p(m)+"-01",w0=dow(f),nd=new Date(Date.UTC(+y,m,0)).getUTCDate();
    h+='<div class="tc-m"><b>'+m+'월</b><div class="tc-g">'+WD.map(function(w,i){return'<span class="w'+(i===0?' su':i===6?' sa':'')+'">'+w+'</span>';}).join("");
    for(var e=0;e<w0;e++)h+='<span></span>';
    var list=[];
    for(var d=1;d<=nd;d++){
      var s=y+"-"+p(m)+"-"+p(d),wd=dow(s),c=due[s],r=rng[s],cl=[];
      if(c){cl.push("g"+c[0].g,"due");}else if(r){cl.push("rg"+r[0].g);}
      if(HOL[s])cl.push("ho");else if(wd===0)cl.push("su");else if(wd===6)cl.push("sa");
      h+='<span class="'+cl.join(" ")+'"'+(HOL[s]?' title="'+HOL[s]+'"':'')+'>'+d+(c&&c.length>1?'<small>'+c.length+'건</small>':'')+'</span>';
    }
    h+='</div>';
    ev.filter(function(x){return x.due.slice(5,7)===p(m);}).forEach(function(x){
      list.push('<li><span class="d">'+md(x.due)+'</span>'+x.t+'<span class="s">'+(x.from?md(x.from)+' ~ '+md(x.due)+' · ':'')+x.law+(x.orig!==x.due?' · 원래 '+md(x.orig)+'이 쉬는 날이라 다음 날로 넘어감':'')+'</span></li>');});
    h+='<ul class="tc-l">'+(list.length?list.join(""):'<li class="none">이 달에는 마감이 없습니다.</li>')+'</ul></div>';
  }
  h+='</div>';
  g("out").innerHTML=h;
  g("dl").href="/calc/tax-calendar.ics?year="+y+"&g="+G.join(",");
  g("dl").style.display=G.length?"inline-block":"none";
}
["yr","g0","g1","g2","g3"].forEach(function(id){g(id).addEventListener("change",run);});
run();
})();
`;

export function registerTaxCalendar(app: Express, h: CalcHelpers, relatedBox: (slug: string) => string, formCss: string) {
  const years = HOL_YEARS;
  app.get("/calc/tax-calendar.ics", (req, res, next) => {
    if (h.skip(req)) return next();
    const y = parseInt(String(req.query.year), 10);
    if (!years.includes(y)) return res.status(404).type("text/plain").send("지원하지 않는 연도입니다.");
    const groups = String(req.query.g ?? "0,1,2,3").split(",").map((x) => parseInt(x, 10)).filter((x) => x >= 0 && x <= 3);
    res.set("Content-Disposition", `attachment; filename="gmr-tax-calendar-${y}.ics"`).type("text/calendar; charset=utf-8").send(buildIcs(y, groups.length ? groups : [0, 1, 2, 3]));
  });
  app.get("/calc/tax-calendar", (req, res, next) => {
    if (h.skip(req)) return next();
    const data: Record<number, OutEv[]> = {};
    for (const y of years) data[y] = eventsFor(y);
    const hol: Record<string, string> = {};
    for (const [d, n] of HOLIDAYS) hol[d] = hol[d] ? `${hol[d]}·${n}` : n;
    const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
    const defYear = years.includes(+today.slice(0, 4)) ? +today.slice(0, 4) : years[0];
    const js = PAGE_JS.replace("__DATA__", () => JSON.stringify(data)).replace("__TODAY__", () => JSON.stringify(today)).replace("__HOL__", () => JSON.stringify(hol)).replace("__GN__", () => JSON.stringify(TAX_GROUPS));
    const yOpts = years.map((y) => `<option value="${y}"${y === defYear ? " selected" : ""}>${y}년</option>`).join("");
    const chk = TAX_GROUPS.map((n, i) => `<label class="f"><input type="checkbox" id="g${i}" checked><i class="g${i}" style="display:inline-block;width:14px;height:14px;border-radius:4px"></i>${n}</label>`).join("");
    const body = `${formCss}${CSS}<h1>신고·납부 달력</h1><p class="meta">종합소득세, 부가가치세, 재산세, 자동차세, 4대보험료처럼 해마다 돌아오는 신고·납부 마감일을 달력으로 모았습니다. ${HOL_CHECKED} 확인 · 마감일이 토요일·일요일·공휴일이면 다음 날로 넘겨 계산했습니다(국세기본법 제5조, 지방세기본법 제24조, 4대보험은 민법 제161조).</p>
<div class="tc-ctl"><select id="yr" aria-label="연도">${yOpts}</select>${chk}</div>
<div class="tc-lg"><span><i class="g0"></i>진한 칸: 마감일</span><span><i style="background:#eef4ff;border:1px solid #cfdcf5"></i>연한 칸: 신고·납부 기간</span><span style="color:#d33;font-weight:700">빨간 숫자: 공휴일</span></div>
<div id="out"></div>
<p style="margin-top:18px"><a class="tc-dl" id="dl" href="#">내 캘린더에 넣기 (.ics 파일 받기)</a><span class="meta" style="display:block;margin-top:6px">구글·애플·네이버 캘린더 등에서 가져오기로 열면 마감일마다 하루 종일 일정과 3일 전 알림이 들어갑니다. 위에서 고른 연도와 종류만 담깁니다.</span></p>
<h2>이 달력에 빠진 것은 무엇인가요?</h2>
<p>양도·상속·증여가 일어난 날짜에 따라 기한이 달라지는 신고(양도소득세 예정신고, 상속세, 증여세, 취득세 등)와 각 지방자치단체가 조례로 따로 정하는 납기(등록면허세 면허분 등)는 담지 않았습니다. 사업장 규모나 업종에 따라 신고 대상이 아닐 수 있고, 세무서·지방자치단체의 안내문 기한이 우선합니다. 정부가 임시공휴일을 지정하면 마감일이 하루 늦춰질 수 있습니다. 상속세·증여세는 <a href="/calc/inheritance-tax">상속세 계산기</a>, <a href="/calc/gift-tax">증여세 계산기</a>에서 계산해 볼 수 있습니다.</p>
<div class="src">참고용이며 법적 효력이 없습니다. 실제 신고·납부 대상과 기한은 국세청(126)·위택스·관할 지방자치단체에서 확인하세요.</div>
<script>${js}</script>`;
    h.send(res, 200, h.layout({ title: "신고·납부 달력 | GMR", description: `종합소득세·부가가치세·재산세·자동차세 등 ${years.join("·")}년 신고·납부 마감일을 달력으로 보고 내 캘린더에 넣을 수 있습니다. 공휴일에 따른 기한 이월 반영.`, canonical: `${h.site}/calc/tax-calendar`, body: body + relatedBox("tax-calendar") }));
  });
}
