import type { Express, Request, Response } from "express";
import { registerHolidayCalc } from "./holiday-calc";
import { registerTaxCalendar } from "./tax-calendar";

// Calculators for the GMR blog. Server-rendered shell + small inline script;
// all arithmetic runs in the visitor's browser, nothing is sent or stored.
// Registered from blog.ts so routes.ts stays untouched.

// ── 해마다 고칠 숫자 (2027년 최저임금 확정 시 1월에 여기만 수정) ──
// MIN_WAGE: 최저임금위원회 공개 고시 시간급. UI_CAP: 구직급여 1일 상한(고용보험법 시행령 제68조) — 개정 여부도 함께 확인.
export const WAGE_YEAR = 2026;
export const MIN_WAGE = 10320;
const MIN_WAGE_TXT = MIN_WAGE.toLocaleString("en-US");
const UI_CAP = 113500;

// ── 계산기 목록(주제별 그룹, 관련 링크) ──
export interface CalcInfo { slug: string; title: string; group: "일·노동" | "돈·제도"; desc: string; featured?: boolean; related: { label: string; href: string }[] }
export const CALC_LIST: CalcInfo[] = [
  { slug: "weekly-holiday-pay", title: "주휴수당 계산기", group: "일·노동", desc: "시급·월급과 주 근로시간으로 주휴수당과 최저임금 충족 여부를 계산합니다.",
    related: [{ label: "연차휴가 일수 계산기", href: "/calc/leave-days" }, { label: "퇴직금 계산기", href: "/calc/severance-pay" }] },
  { slug: "unemployment-benefit", title: "실업급여(구직급여) 계산기", group: "일·노동", desc: "이직 전 임금과 나이·가입기간으로 1일 금액과 받을 수 있는 일수를 계산합니다.", featured: true,
    related: [{ label: "구직급여 신청 안내(혜택 찾기)", href: "/benefits/i/gSD0000015536" }, { label: "실업크레딧: 연금보험료 75% 지원", href: "/benefits/i/gB55201500004" }, { label: "국민취업지원제도", href: "/benefits/i/g149200005007" }, { label: "퇴직금 계산기", href: "/calc/severance-pay" }] },
  { slug: "parental-leave-pay", title: "육아휴직급여 계산기", group: "일·노동", desc: "월 통상임금과 휴직 기간으로 월별 예상 육아휴직 급여를 계산합니다.", featured: true,
    related: [{ label: "육아휴직급여 신청 안내(혜택 찾기)", href: "/benefits/i/g999000000008" }, { label: "출산전후휴가 급여 안내(혜택 찾기)", href: "/benefits/i/gWII000001460" }, { label: "아동수당", href: "/benefits/i/g135200000120" }, { label: "연차휴가 일수 계산기", href: "/calc/leave-days" }] },
  { slug: "leave-days", title: "연차휴가 일수 계산기", group: "일·노동", desc: "입사일과 기준일로 발생하는 연차 일수를 계산합니다.", featured: false,
    related: [{ label: "대체공휴일은 어떤 경우에 생기나요?", href: "/ko/blog/substitute-holiday" }, { label: "주휴수당 계산기", href: "/calc/weekly-holiday-pay" }, { label: "육아휴직급여 안내(혜택 찾기)", href: "/benefits/i/g999000000008" }] },
  { slug: "severance-pay", title: "퇴직금 계산기", group: "일·노동", desc: "재직기간과 최근 3개월 임금으로 예상 퇴직금을 계산합니다.",
    related: [{ label: "실업급여 계산기", href: "/calc/unemployment-benefit" }, { label: "구직급여 신청 안내(혜택 찾기)", href: "/benefits/i/gSD0000015536" }, { label: "연차휴가 일수 계산기", href: "/calc/leave-days" }] },
  { slug: "holiday-leave", title: "연휴·연차 붙여 쓰기 계산기", group: "일·노동", desc: "연차를 며칠 쓰면 공휴일과 주말이 이어져 얼마나 길게 쉴 수 있는지 계산합니다.", featured: true,
    related: [{ label: "연차휴가 일수 계산기", href: "/calc/leave-days" }, { label: "대체공휴일은 어떤 경우에 생기나요?", href: "/ko/blog/substitute-holiday" }, { label: "주휴수당 계산기", href: "/calc/weekly-holiday-pay" }] },
  { slug: "tax-calendar", title: "신고·납부 달력", group: "돈·제도", desc: "종합소득세·부가가치세·재산세·자동차세 등 해마다 돌아오는 마감일을 달력으로 보고 내 캘린더에 넣습니다.", featured: false,
    related: [{ label: "마감 임박 지원사업(혜택 찾기)", href: "/benefits/deadline" }, { label: "연휴·연차 붙여 쓰기 계산기", href: "/calc/holiday-leave" }, { label: "상속세 계산기", href: "/calc/inheritance-tax" }] },
  { slug: "inheritance-tax", title: "상속세 계산기", group: "돈·제도", desc: "일괄공제·배우자공제를 반영해 예상 상속세를 계산합니다.", featured: true,
    related: [{ label: "상속세 일괄공제 5억 원, 누구나 받을 수 있을까요?", href: "/ko/blog/inheritance-deduction" }, { label: "증여세 계산기", href: "/calc/gift-tax" }] },
  { slug: "gift-tax", title: "증여세 계산기", group: "돈·제도", desc: "증여재산공제와 10년 합산을 반영해 예상 증여세를 계산합니다.",
    related: [{ label: "상속세 계산기", href: "/calc/inheritance-tax" }, { label: "상속세 일괄공제 5억 원, 누구나 받을 수 있을까요?", href: "/ko/blog/inheritance-deduction" }] },
];
const escHtml = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
export function calcCard(c: CalcInfo, suffix = ""): string {
  return `<a class="post" href="/calc/${c.slug}"><span class="pill">${c.group}</span><b>${escHtml(c.title)}</b><span class="d">${escHtml(c.desc)}${suffix}</span></a>`;
}
function relatedBox(slug: string): string {
  const c = CALC_LIST.find((x) => x.slug === slug);
  if (!c) return "";
  const items = [...c.related, { label: "정부 혜택·지원사업 찾아보기", href: "/benefits" }];
  return `<div style="margin:34px 0 8px;padding:18px 20px;border:1px solid var(--line);border-radius:14px;background:var(--bg)"><b style="display:block;margin-bottom:8px">이어서 보면 좋은 곳</b><ul style="margin:0;padding-left:20px;line-height:1.9">${items.map((i) => `<li><a href="${i.href}">${escHtml(i.label)}</a></li>`).join("")}</ul></div>`;
}

export interface CalcHelpers {
  layout: (o: { title: string; description: string; canonical: string; body: string; noindex?: boolean; jsonLd?: object; wide?: boolean }) => string;
  send: (res: Response, status: number, html: string) => void;
  skip: (req: Request) => boolean;
  site: string;
}

// 상속세 및 증여세법(2026-01-02 시행) 제18~21조, 제24~26조, 제69조, 민법 제1009조 기준.
export const INHERIT_JS = `
function inheritTax(x){
  if(x<=0)return 0;
  if(x<=1e8)return x*0.1;
  if(x<=5e8)return 1e7+(x-1e8)*0.2;
  if(x<=1e9)return 9e7+(x-5e8)*0.3;
  if(x<=3e9)return 2.4e8+(x-1e9)*0.4;
  return 1.04e9+(x-3e9)*0.5;
}
function calcInherit(i){
  var base=i.base,kids=i.kids,hasSp=i.spouse;
  if(!(base>0))return{error:"상속세 과세가액을 입력해 주세요."};
  if(!hasSp&&kids<1)return{error:"이 계산기는 상속인이 배우자와 자녀인 경우만 계산합니다. 배우자와 자녀가 모두 없으면 세무서나 세무사에게 확인하세요."};
  var personal=kids*5e7+i.minorYears*1e7+i.seniors*5e7+i.disabledYears*1e7;
  var basic=2e8;
  var spouseOnly=hasSp&&kids<1;
  var lump=spouseOnly?basic+personal:Math.max(basic+personal,5e8);
  var spouseDed=0,limit=0,share=0;
  if(hasSp){
    share=kids<1?1:1.5/(1.5+kids);
    limit=Math.floor((base+(i.funeral||0))*share);
    var actual=(i.spouseActual==null)?limit:i.spouseActual;
    spouseDed=actual<5e8?5e8:Math.min(actual,limit,3e9);
  }
  var total=Math.min(lump+spouseDed,base);
  var taxable=Math.max(0,base-total);
  var tax=taxable<5e5?0:Math.floor(inheritTax(taxable));
  var filed=i.filed?Math.floor(tax*0.97):tax;
  return{base:base,personal:personal,lump:lump,spouseOnly:spouseOnly,spouseDed:spouseDed,limit:limit,share:share,total:total,taxable:taxable,tax:tax,filed:filed,capped:(lump+spouseDed)>base};
}
`;

// 근로자퇴직급여 보장법 제4조·제8조·제9조, 근로기준법 제2조(평균임금·통상임금 하한), 고용노동부 안내(1일 평균임금×30일×재직일수/365, 상여금·연차수당 3/12 가산).
export const RETIRE_JS = `
function ymd(s){var p=String(s).split("-");return Date.UTC(+p[0],+p[1]-1,+p[2]);}
function calcRetire(i){
  if(!i.start||!i.end)return{error:"입사일과 마지막 근무일을 입력해 주세요."};
  var s=ymd(i.start),e=ymd(i.end);
  if(isNaN(s)||isNaN(e)||e<s)return{error:"마지막 근무일은 입사일보다 같거나 늦어야 합니다."};
  var days=Math.round((e-s)/864e5)+1;
  var nd=new Date(e+864e5),tm=nd.getUTCMonth()-3,ty=nd.getUTCFullYear();
  var last=new Date(Date.UTC(ty,tm+1,0)).getUTCDate();
  var st=Date.UTC(ty,tm,Math.min(nd.getUTCDate(),last));
  var days3=Math.round((e-st)/864e5)+1;
  var wage=i.wages3+i.bonus12*3/12+i.leave12*3/12;
  var avg=wage/days3;
  var useOrd=i.ordinaryDaily>0&&i.ordinaryDaily>avg;
  var avgFinal=useOrd?i.ordinaryDaily:avg;
  var out={days:days,days3:days3,avg:avg,avgFinal:avgFinal,useOrd:useOrd,wage:wage};
  if(i.weekly<15){out.none="4주 평균 1주 소정근로시간이 15시간 미만이면 퇴직금 지급 대상이 아닙니다.";return out;}
  if(days<365){out.none="계속근로기간이 1년 미만이면 퇴직금 지급 대상이 아닙니다.";return out;}
  out.pay=Math.floor(avgFinal*30*days/365);
  return out;
}
`;

const RETIRE_PAGE_JS = `
(function(){
${RETIRE_JS}
function n(id){var v=parseFloat(document.getElementById(id).value);return isNaN(v)||v<0?0:v;}
function won(v){return Math.round(v).toString().replace(/\\B(?=(\\d{3})+(?!\\d))/g,",");}
function run(){
  var r=calcRetire({start:document.getElementById("start").value,end:document.getElementById("end").value,weekly:n("weekly"),wages3:n("wages3")*1e4,bonus12:n("bonus12")*1e4,leave12:n("leave12")*1e4,ordinaryDaily:n("ord")});
  var out=document.getElementById("out");
  if(r.error){out.innerHTML='<p class="sum">'+r.error+'</p>';return;}
  var yy=Math.floor(r.days/365),dd=r.days-yy*365;
  var rows=[["재직일수",won(r.days)+"일 (약 "+yy+"년 "+dd+"일)"],["평균임금 산정 기간",won(r.days3)+"일 (마지막 근무일 직전 3개월)"],["3개월 임금 총액(상여·연차수당 3/12 포함)",won(r.wage)+" 원"],["1일 평균임금",won(r.avg)+" 원"]];
  if(r.useOrd)rows.push(["1일 통상임금이 더 커서 이 금액을 적용",won(r.avgFinal)+" 원"]);
  var h='<table><tbody>'+rows.map(function(x){return'<tr><th>'+x[0]+'</th><td>'+x[1]+'</td></tr>';}).join("")+'</tbody></table>';
  if(r.none)h+='<div class="sum"><b>'+r.none+'</b></div>';
  else h+='<div class="sum"><b>예상 퇴직금 약 '+won(r.pay)+' 원</b> (세전, 퇴직소득세 제외)</div>';
  out.innerHTML=h;
}
["start","end","weekly","wages3","bonus12","leave12","ord"].forEach(function(id){var e=document.getElementById(id);e.addEventListener("input",run);e.addEventListener("change",run);});
run();
})();
`;

// 근로기준법 제11조·제60조, 같은 법 시행령 제7조·별표 1(상시 4명 이하 사업장은 제60조 미적용).
export const LEAVE_JS = `
function ymd2(s){var p=String(s).split("-");return{y:+p[0],m:+p[1],d:+p[2]};}
function leaveDays(n){return Math.min(25,15+Math.floor((n-1)/2));}
function calcLeave(i){
  if(!i.start||!i.ref)return{error:"입사일과 기준일을 입력해 주세요."};
  var s=ymd2(i.start),r=ymd2(i.ref);
  if(isNaN(s.y)||isNaN(r.y)||(r.y*10000+r.m*100+r.d)<(s.y*10000+s.m*100+s.d))return{error:"기준일은 입사일보다 같거나 늦어야 합니다."};
  if(!i.fivePlus)return{none:"상시 근로자가 4명 이하인 사업장에는 연차 유급휴가 규정(근로기준법 제60조)이 적용되지 않습니다."};
  var n=r.y-s.y-((r.m*100+r.d)<(s.m*100+s.d)?1:0);
  var months=(r.y-s.y)*12+(r.m-s.m)-(r.d<s.d?1:0);
  var out={years:n,months:months};
  var nextY=s.y+n+1;
  var nd=new Date(Date.UTC(nextY,s.m-1,s.d));
  out.next=nd.getUTCFullYear()+"-"+String(nd.getUTCMonth()+1).padStart(2,"0")+"-"+String(nd.getUTCDate()).padStart(2,"0");
  if(n<1){
    out.mode="first";
    out.days=Math.max(0,Math.min(11,months-(i.missed||0)));
    out.nextDays=15;
    return out;
  }
  if(!i.att80){
    out.mode="lt80";
    out.nextDays=leaveDays(n+1);
    return out;
  }
  out.mode="full";
  out.days=leaveDays(n);
  out.nextDays=leaveDays(n+1);
  return out;
}
`;

// 근로기준법 제18조 제3항·제55조 제1항, 같은 법 시행령 제30조 제1항, 최저임금법 시행령 제5조(환산). 최저임금 ${MIN_WAGE_TXT}원(2026년).
export const WH_JS = `
var WH_MIN=${MIN_WAGE},WH_WK=365/7/12;
function calcWH(i){
  var H=i.hours||0;
  if(H<=0)return{error:"1주 소정근로시간을 입력해 주세요."};
  if(H>68)return{error:"1주 소정근로시간이 너무 큽니다. 다시 확인해 주세요."};
  if(!(i.amount>0))return{error:(i.mode==="month"?"월급":"시급")+"을 입력해 주세요."};
  var wh=Math.min(H,40)/40*8;
  var out={hours:H,whHours:wh,none:H<15};
  var monthBasis=Math.round((H+wh)*WH_WK);
  out.monthBasis=monthBasis;
  var wage=i.mode==="month"?i.amount/monthBasis:i.amount;
  out.wage=wage;
  out.weekly=wh*wage;
  out.monthly=wh*wage*WH_WK;
  out.minOk=wage>=WH_MIN;
  out.minWage=WH_MIN;
  return out;
}
`;

const WH_PAGE_JS = `
(function(){
${WH_JS}
function n(id){var v=parseFloat(document.getElementById(id).value);return isNaN(v)||v<0?0:v;}
function won(v){return Math.round(v).toLocaleString("ko-KR")+"원";}
function run(){
  var mode=document.getElementById("mode").value;
  document.getElementById("amtLabel").textContent=mode==="month"?"월급 (원)":"시급 (원)";
  var r=calcWH({mode:mode,amount:n("amt"),hours:n("hrs")});
  var out=document.getElementById("out");
  if(r.error){out.innerHTML='<p class="sum">'+r.error+'</p>';return;}
  var h="";
  if(r.none){out.innerHTML='<div class="sum"><b>1주 소정근로시간이 15시간 미만이면 주휴수당이 없습니다.</b><br>근로기준법 제18조 제3항에 따라 4주 평균 1주 15시간 미만 근로자에게는 유급휴일 규정이 적용되지 않습니다.</div>';return;}
  h+='<div class="sum"><b>주휴수당 1주 '+won(r.weekly)+' · 한 달 약 '+won(r.monthly)+(mode==="month"?' (월급에 포함된 금액)':'')+'</b><br>'+(mode==="month"?'월급제는 월급에 주휴수당이 이미 들어 있다고 보고 계산한 금액이며, 월급 외에 더 받는 돈이 아닙니다. ':'시급제는 시급 외에 따로 받는 돈입니다. ')+'1주 소정근로일을 개근한 주마다 받고, 한 주에 하루라도 결근하면 그 주의 주휴수당은 없습니다. 월 금액은 한 달을 4.345주로 보고 환산했습니다.</div>';
  h+='<table><tbody><tr><td>1주 주휴시간</td><td>'+r.whHours+'시간</td></tr>';
  if(mode==="month")h+='<tr><td>월 환산 기준 시간 (주휴 포함)</td><td>약 '+r.monthBasis+'시간</td></tr>';
  h+='<tr><td>시간당 임금'+(mode==="month"?' (월급 ÷ 환산 시간)':'')+'</td><td>'+won(r.wage)+'</td></tr></tbody></table>';
  h+=r.minOk?'<p class="meta">시간당 임금이 ${WAGE_YEAR}년 최저임금 ${MIN_WAGE_TXT}원 이상입니다.</p>':'<div class="sum"><b>시간당 임금이 ${WAGE_YEAR}년 최저임금 ${MIN_WAGE_TXT}원보다 낮습니다.</b><br>'+(mode==="month"?'월급을 주휴시간까지 포함한 시간으로 나눠 비교한 결과입니다.':'')+'</div>';
  out.innerHTML=h;
}
["mode","amt","hrs"].forEach(function(id){var e=document.getElementById(id);e.addEventListener("input",run);e.addEventListener("change",run);});
run();
})();
`;

// 고용보험법 제40조·제45조·제46조·제48~50조·별표 1, 같은 법 시행령 제68조. 최저임금은 최저임금위원회 공개 자료(2026년 시간급 ${MIN_WAGE_TXT}원).
export const UI_JS = `
var UI_MIN_WAGE=${MIN_WAGE},UI_CAP_BASE=${UI_CAP};
function uiDays(age50,years){
  var col=years<1?0:years<3?1:years<5?2:years<10?3:4;
  return (age50?[120,180,210,240,270]:[120,150,180,210,240])[col];
}
function uiPeriodDays(endStr){
  var p=String(endStr).split("-");if(p.length<3)return 0;
  var y=+p[0],m=+p[1],d=+p[2];
  var e=Date.UTC(y,m-1,d);
  var nx=new Date(e+86400000);
  var ty=nx.getUTCFullYear(),tm=nx.getUTCMonth()-3,td=nx.getUTCDate();
  var sd=new Date(Date.UTC(ty,tm,1));
  var last=new Date(Date.UTC(sd.getUTCFullYear(),sd.getUTCMonth()+1,0)).getUTCDate();
  var st=Date.UTC(sd.getUTCFullYear(),sd.getUTCMonth(),Math.min(td,last));
  return Math.round((e-st)/86400000)+1;
}
function calcUI(i){
  if(!i.wages3||i.wages3<=0)return{error:"이직 전 3개월 임금 총액을 입력해 주세요."};
  if(!i.days3||i.days3<=0)return{error:"이직일을 입력해 주세요."};
  var hours=i.hours>0?i.hours:8;
  var avg=(i.wages3+(i.bonus||0)*3/12+(i.leave||0)*3/12)/i.days3;
  var base=avg;
  if(i.ordinary>0&&base<i.ordinary)base=i.ordinary;
  var minBase=hours*UI_MIN_WAGE;
  var minDaily=minBase*0.8;
  var daily,mode;
  if(base<minBase){daily=minDaily;mode="min";}
  else{
    var capped=Math.min(base,UI_CAP_BASE);
    daily=capped*0.6;mode=base>UI_CAP_BASE?"cap":"normal";
    if(daily<minDaily){daily=minDaily;mode="min";}
  }
  daily=Math.floor(daily);
  var days=uiDays(!!i.age50,i.years||0);
  return{avg:avg,base:base,minBase:minBase,minDaily:minDaily,daily:daily,mode:mode,days:days,total:daily*days,hours:hours,short:(i.unitDays!=null&&i.unitDays<180)};
}
`;

const UI_PAGE_JS = `
(function(){
${UI_JS}
function n(id){var v=parseFloat(document.getElementById(id).value);return isNaN(v)||v<0?0:v;}
function won(v){return Math.round(v).toLocaleString("ko-KR")+"원";}
function man(v){return Math.floor(v/10000).toLocaleString("ko-KR")+"만 원";}
function run(){
  var endv=document.getElementById("end").value;
  var days3=endv?uiPeriodDays(endv):0;
  document.getElementById("d3").textContent=days3?("이직 전 3개월은 "+days3+"일입니다."):"";
  var r=calcUI({wages3:n("w3")*1e4,bonus:n("bonus")*1e4,leave:n("lv")*1e4,days3:days3,hours:n("hrs"),ordinary:n("ord"),age50:document.getElementById("age").value==="1",years:n("yrs"),unitDays:n("unit")});
  var out=document.getElementById("out");
  if(r.error){out.innerHTML='<p class="sum">'+r.error+'</p>';return;}
  var why=document.getElementById("why").value;
  var h="";
  if(why==="0")h+='<div class="sum"><b>자기 사정으로 퇴사한 경우에는 원칙적으로 구직급여를 받을 수 없습니다.</b><br>다만 임금 체불, 통근이 어려운 사정 같은 정당한 사유가 있으면 인정될 수 있습니다. 아래 금액은 수급이 인정될 때의 금액입니다.</div>';
  if(r.short)h+='<div class="sum"><b>이직일 전 18개월 동안 피보험 단위기간이 180일 미만이면 구직급여를 받을 수 없습니다.</b><br>아래 금액은 요건을 채웠다고 가정한 계산입니다.</div>';
  h+='<div class="sum"><b>1일 구직급여 '+won(r.daily)+' · 최대 '+r.days+'일 → 합계 약 '+man(r.total)+'</b><br>한 달(30일)로 환산하면 약 '+man(r.daily*30)+'입니다.'+(r.mode==="cap"?' 평균임금이 상한을 넘어 상한 기준(11만 3,500원)의 60%가 적용됐습니다.':r.mode==="min"?' 계산액이 하한보다 낮아 하한액(최저임금의 80%)이 적용됐습니다.':'')+'</div>';
  h+='<table><tbody><tr><td>1일 평균임금</td><td>'+won(r.avg)+'</td></tr><tr><td>기초일액</td><td>'+won(r.base)+'</td></tr><tr><td>하한 기준(최저기초일액 · '+r.hours+'시간 × ${MIN_WAGE_TXT}원)</td><td>'+won(r.minBase)+'</td></tr><tr><td>1일 구직급여(60%, 상한·하한 적용 후)</td><td>'+won(r.daily)+'</td></tr><tr><td>소정급여일수</td><td>'+r.days+'일</td></tr></tbody></table>';
  out.innerHTML=h;
}
["end","w3","bonus","lv","hrs","ord","age","yrs","unit","why"].forEach(function(id){var e=document.getElementById(id);e.addEventListener("input",run);e.addEventListener("change",run);});
run();
})();
`;

// 상속세 및 증여세법 제26조(세율), 제47조, 제53조, 제53조의2, 제55~58조, 제69조 제2항.
export const GIFT_JS = `
var GL={spouse:6e8,parent:5e7,parentMinor:2e7,child:5e7,other:1e7,none:0};
function giftTax(b){
  if(b<5e5)return 0;
  if(b<=1e8)return b*0.1;
  if(b<=5e8)return 1e7+(b-1e8)*0.2;
  if(b<=1e9)return 9e7+(b-5e8)*0.3;
  if(b<=3e9)return 2.4e8+(b-1e9)*0.4;
  return 1.04e9+(b-3e9)*0.5;
}
function calcGift(i){
  var gift=i.gift||0,debt=Math.min(i.debt||0,gift),prior=i.prior||0;
  var limit=GL[i.rel];if(limit===undefined)return{error:"증여자와의 관계를 선택해 주세요."};
  if(gift<=0)return{error:"증여받은 재산 가액을 입력해 주세요."};
  var skip=!!i.skip;
  if(skip&&prior>0)return{error:"세대를 건너뛴 증여에 10년 안 이전 증여가 겹치면 할증과 합산 계산이 복잡해 이 계산기로는 계산하지 않습니다. 세무사 또는 국세청 홈택스 모의계산으로 확인해 주세요."};
  var base=gift-debt+(prior>=1e7?prior:0);
  var used=Math.min(prior,limit);
  var ded=Math.min(Math.max(0,limit-used),base);
  var mb=0;
  if(i.marriage&&(i.rel==="parent"||i.rel==="parentMinor")){mb=Math.min(Math.max(0,1e8-(i.mbUsed||0)),base-ded);}
  var taxable=Math.max(0,base-ded-mb);
  var tax=giftTax(taxable);
  var surcharge=0,rate=0;
  if(skip){rate=(i.minor&&gift>2e9)?0.4:0.3;surcharge=tax*rate;}
  var priorTaxable=prior>=1e7?Math.max(0,prior-limit):0;
  var priorTax=giftTax(priorTaxable);
  var credit=0;
  if(priorTax>0&&taxable>0)credit=Math.min(priorTax,tax*priorTaxable/taxable);
  var net=tax+surcharge-credit;
  var filed=net*0.97;
  return{base:base,ded:ded,mb:mb,taxable:taxable,tax:tax,surcharge:surcharge,rate:rate,credit:credit,net:net,filed:filed,addPrior:prior>=1e7};
}
`;

const GIFT_PAGE_JS = `
(function(){
${GIFT_JS}
function won(v){return Math.round(v);}
function man(v){var m=Math.floor(won(v)/10000);return m.toLocaleString("ko-KR")+"만 원";}
function n(id){var v=parseFloat(document.getElementById(id).value);return isNaN(v)||v<0?0:v;}
function run(){
  var rel=document.getElementById("rel").value;
  var r=calcGift({rel:rel,gift:n("gift")*1e4,debt:n("debt")*1e4,prior:n("prior")*1e4,marriage:document.getElementById("mar").checked,mbUsed:n("mbUsed")*1e4,skip:document.getElementById("skip").checked,minor:document.getElementById("minor").checked});
  var out=document.getElementById("out");
  document.getElementById("marBox").style.display=(rel==="parent"||rel==="parentMinor")?"block":"none";
  if(r.error){out.innerHTML='<p class="sum">'+r.error+'</p>';return;}
  var filed=document.getElementById("filed").checked;
  var h='<div class="sum"><b>예상 증여세 약 '+man(filed?r.filed:r.net)+'</b>'+(filed?' (기한 안에 신고해 3% 공제를 받는 경우)':' (신고세액공제 없음)')+'</div>';
  h+='<table><tbody><tr><td>증여세 과세가액'+(r.addPrior?' (10년 안 이전 증여 합산)':'')+'</td><td>'+man(r.base)+'</td></tr><tr><td>증여재산공제</td><td>-'+man(r.ded)+'</td></tr>';
  if(r.mb>0)h+='<tr><td>혼인·출산 증여재산공제</td><td>-'+man(r.mb)+'</td></tr>';
  h+='<tr><td>과세표준</td><td>'+man(r.taxable)+'</td></tr><tr><td>산출세액</td><td>'+man(r.tax)+'</td></tr>';
  if(r.surcharge>0)h+='<tr><td>세대를 건너뛴 증여 할증 ('+Math.round(r.rate*100)+'%)</td><td>+'+man(r.surcharge)+'</td></tr>';
  if(r.credit>0)h+='<tr><td>이전 증여에 낸 세금 공제</td><td>-'+man(r.credit)+'</td></tr>';
  h+='<tr><td>신고세액공제 전 세액</td><td>'+man(r.net)+'</td></tr></tbody></table>';
  if(r.taxable>0&&r.taxable<5e5)h+='<p class="meta">과세표준이 50만 원 미만이라 증여세가 부과되지 않습니다.</p>';
  out.innerHTML=h;
}
["rel","gift","debt","prior","mar","mbUsed","skip","minor","filed"].forEach(function(id){var e=document.getElementById(id);e.addEventListener("input",run);e.addEventListener("change",run);});
run();
})();
`;

const LEAVE_PAGE_JS = `
(function(){
${LEAVE_JS}
function n(id){var v=parseFloat(document.getElementById(id).value);return isNaN(v)||v<0?0:v;}
function today(){var d=new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");}
var refEl=document.getElementById("ref");if(!refEl.value)refEl.value=today();
function run(){
  var r=calcLeave({start:document.getElementById("start").value,ref:document.getElementById("ref").value,att80:document.getElementById("att").value==="1",fivePlus:document.getElementById("five").value==="1",missed:Math.floor(n("missed"))});
  var out=document.getElementById("out");
  document.getElementById("missBox").style.display="block";
  if(r.error){out.innerHTML='<p class="sum">'+r.error+'</p>';return;}
  if(r.none){out.innerHTML='<div class="sum"><b>'+r.none+'</b></div>';return;}
  var h="";
  if(r.mode==="first")h='<div class="sum"><b>입사 1년 미만: 지금까지 발생한 연차 '+r.days+'일</b><br>1개월 개근할 때마다 1일씩 생기며 최대 11일이고, 입사 1주년까지 쓰지 않으면 사라집니다. 입사 1주년('+r.next+')에는 출근율이 80% 이상이면 15일이 새로 생기고, 1년 미만에 쓴 연차를 이 15일에서 빼지 않습니다.</div>';
  else if(r.mode==="full")h='<div class="sum"><b>근속 '+r.years+'년: 이번 1년 동안 사용할 연차 '+r.days+'일</b><br>다음 기념일('+r.next+')에는 '+r.nextDays+'일이 생깁니다. (직전 1년 출근율 80% 이상인 경우)</div>';
  else h='<div class="sum"><b>직전 1년 출근율이 80% 미만이면 15일이 아니라 1개월 개근할 때마다 1일씩 생깁니다.</b><br>(최대 11일) 다음 기념일('+r.next+')에 출근율 80% 이상이면 '+r.nextDays+'일이 생깁니다.</div>';
  out.innerHTML=h;
}
["start","ref","att","five","missed"].forEach(function(id){var e=document.getElementById(id);e.addEventListener("input",run);e.addEventListener("change",run);});
run();
})();
`;

const PAGE_JS = `
(function(){
${INHERIT_JS}
function n(id){var v=parseFloat(document.getElementById(id).value);return isNaN(v)||v<0?0:v;}
function won(v){return Math.round(v).toString().replace(/\\B(?=(\\d{3})+(?!\\d))/g,",");}
function man(v){var m=Math.round(v/1e4);var eok=Math.floor(m/1e4),rest=m%1e4;var s=(eok?eok+"억 ":"")+(rest?won(rest*1e4/1e4)+"만":"");return (s.trim()||"0")+" 원";}
function run(){
  var sp=document.getElementById("spouse").value==="1";
  document.getElementById("spBox").style.display=sp?"block":"none";
  var raw=document.getElementById("spAct").value.trim();
  var r=calcInherit({base:n("base")*1e8,spouse:sp,kids:Math.floor(n("kids")),minorYears:Math.floor(n("minorYears")),seniors:Math.floor(n("seniors")),disabledYears:Math.floor(n("disYears")),spouseActual:(sp&&raw!=="")?parseFloat(raw)*1e8:null,funeral:n("funeral")*1e4,filed:document.getElementById("filed").checked});
  var out=document.getElementById("out");
  if(r.error){out.innerHTML='<p class="sum">'+r.error+'</p>';return;}
  var rows=[["상속세 과세가액",man(r.base)],[r.spouseOnly?"기초공제+인적공제(배우자 단독 상속)":(r.lump>5e8?"일괄공제 대신 기초공제+인적공제":"일괄공제"),man(r.lump)]];
  if(document.getElementById("spouse").value==="1")rows.push(["배우자 상속공제",man(r.spouseDed)]);
  rows.push(["공제 합계"+(r.capped?" (과세가액 한도 적용)":""),man(r.total)],["과세표준",man(r.taxable)],["상속세 산출세액",man(r.tax)]);
  var h='<table><tbody>'+rows.map(function(x){return'<tr><th>'+x[0]+'</th><td>'+x[1]+'</td></tr>';}).join("")+'</tbody></table>';
  h+='<div class="sum"><b>예상 상속세 약 '+man(r.filed)+'</b>'+(document.getElementById("filed").checked?' (기한 안에 신고해 3% 공제를 받는 경우)':' (신고세액공제 없음)')+'</div>';
  if(r.taxable<5e5&&r.base>0)h+='<p class="meta">과세표준이 50만 원 미만이면 상속세가 부과되지 않습니다.</p>';
  out.innerHTML=h;
}
["base","spouse","spAct","kids","minorYears","seniors","disYears","funeral","filed"].forEach(function(id){var e=document.getElementById(id);e.addEventListener("input",run);e.addEventListener("change",run);});
run();
})();
`;


// 고용보험법 제70조, 같은 법 시행령 제95조·제95조의3(월별 지급액), 제98조(감액), 남녀고용평등법 제19조. 2026년 12월 현행 기준.
export const PL_JS = `
function plUtc(s){var a=s.split("-");return Date.UTC(+a[0],+a[1]-1,+a[2]);}
function plAddMonths(t,m){var d=new Date(t),y=d.getUTCFullYear(),mo=d.getUTCMonth()+m,day=d.getUTCDate();var last=new Date(Date.UTC(y,mo+1,0)).getUTCDate();return Date.UTC(y,mo,Math.min(day,last));}
function plIso(t){var d=new Date(t);return d.getUTCFullYear()+"-"+String(d.getUTCMonth()+1).padStart(2,"0")+"-"+String(d.getUTCDate()).padStart(2,"0");}
function plClamp(v,lo,hi){return v>hi?hi:(v<lo?lo:v);}
var PL_LOW=700000;
var PL_BOTH_CAP=[2500000,2500000,3000000,3500000,4000000,4500000];
function plMonthly(type,k,wage){
  if(type==="both"&&k<=6)return{amt:plClamp(wage,PL_LOW,PL_BOTH_CAP[k-1]),cap:PL_BOTH_CAP[k-1],rate:100};
  if(k<=3){var c=type==="single"?3000000:2500000;return{amt:plClamp(wage,PL_LOW,c),cap:c,rate:100};}
  if(k<=6)return{amt:plClamp(wage,PL_LOW,2000000),cap:2000000,rate:100};
  return{amt:plClamp(wage*0.8,PL_LOW,1600000),cap:1600000,rate:80};
}
function calcPL(i){
  var DAY=86400000;
  if(!(i.wage>0))return{error:"월 통상임금을 입력해 주세요."};
  if(!i.start||!i.end)return{error:"육아휴직 시작일과 종료일을 입력해 주세요."};
  var s=plUtc(i.start),e=plUtc(i.end);
  if(isNaN(s)||isNaN(e))return{error:"날짜를 확인해 주세요."};
  if(e<s)return{error:"종료일이 시작일보다 빠릅니다."};
  var days=Math.round((e-s)/DAY)+1;
  if(e>plAddMonths(s,18)-DAY)return{error:"육아휴직은 1년(추가 요건을 갖추면 최대 1년 6개월)까지입니다. 기간을 다시 확인해 주세요."};
  var rows=[],total=0,k=1;
  while(true){
    var bs=plAddMonths(s,k-1),be=plAddMonths(s,k)-DAY;
    if(bs>e)break;
    var m=plMonthly(i.type,k,i.wage);
    var full=e>=be,used=full?Math.round((be-bs)/DAY)+1:Math.round((e-bs)/DAY)+1,bd=Math.round((be-bs)/DAY)+1;
    var amt=full?m.amt:m.amt*used/bd;
    rows.push({k:k,from:plIso(bs),to:plIso(full?be:e),full:full,used:used,bd:bd,monthly:m.amt,cap:m.cap,rate:m.rate,amt:Math.round(amt),low:m.amt===PL_LOW&&((m.rate===100?i.wage:i.wage*0.8)<PL_LOW),capped:(m.rate===100?i.wage:i.wage*0.8)>m.cap});
    total+=Math.round(amt);k++;
  }
  var out={days:days,rows:rows,total:total,months:rows.length,over1y:e>plAddMonths(s,12)-DAY,short:days<30};
  if(i.type==="both"&&i.birth){
    var b=plUtc(i.birth);
    if(!isNaN(b)&&e>plAddMonths(b,18)-DAY)out.birthWarn=true;
  }
  return out;
}
`;

const PL_PAGE_JS = `
(function(){
${PL_JS}
function won(v){return Math.round(v).toLocaleString("ko-KR")+"원";}
function g(id){return document.getElementById(id).value;}
function man(v){return (v/10000).toLocaleString("ko-KR")+"만원";}
function setDefaults(){
  var t=new Date(),y=t.getFullYear(),m=t.getMonth();
  var s=new Date(Date.UTC(y,m,t.getDate())),e=new Date(Date.UTC(y,m+6,t.getDate()-1));
  document.getElementById("st").value=plIso(s.getTime());
  document.getElementById("en").value=plIso(e.getTime());
}
function run(){
  var type=g("type");
  document.getElementById("birthWrap").style.display=type==="both"?"block":"none";
  var r=calcPL({type:type,wage:parseFloat(g("wage"))||0,start:g("st"),end:g("en"),birth:g("birth")});
  var out=document.getElementById("out");
  if(r.error){out.innerHTML='<p class="sum">'+r.error+'</p>';return;}
  var h='<div class="sum"><b>예상 육아휴직 급여 합계 '+won(r.total)+'</b><br>휴직 '+r.days+'일('+r.months+'개월 구간) 동안 월별로 계산해 더한 금액입니다. 본인 한 사람 기준입니다.</div>';
  if(r.short)h+='<div class="sum"><b>휴직 기간이 30일보다 짧습니다.</b><br>육아휴직 급여는 육아휴직을 30일 이상 부여받은 경우(남녀고용평등법 제19조제6항의 육아휴직은 7일 이상)에 지급합니다. 해당 여부를 고용센터에서 확인하세요.</div>';
  if(r.over1y)h+='<div class="sum"><b>휴직 기간이 1년을 넘습니다.</b><br>1년을 넘겨 최대 6개월 더 쓰려면 같은 자녀에 대해 부모가 모두 3개월 이상 육아휴직을 썼거나, 한부모이거나, 장애아동의 부모여야 합니다(남녀고용평등법 제19조제2항).</div>';
  if(r.birthWarn)h+='<div class="sum"><b>휴직 종료일이 자녀 출생 후 18개월을 넘습니다.</b><br>부모 모두 사용 특례는 자녀 출생 후 18개월이 될 때까지 부모가 모두 육아휴직을 하는 경우에 적용됩니다(시행령 제95조의3 제1항). 18개월 뒤의 기간은 일반 기준으로 계산하세요.</div>';
  h+='<table><thead><tr><th>구간</th><th>기간</th><th>월 지급 기준</th><th>예상 지급액</th></tr></thead><tbody>';
  r.rows.forEach(function(x){
    var base=x.rate===80?"통상임금의 80%":"통상임금 100%";
    var note=x.capped?" (상한 "+man(x.cap)+" 적용)":(x.low?" (하한 70만원 적용)":"");
    var part=x.full?"":" · "+x.bd+"일 중 "+x.used+"일분";
    h+='<tr><td>'+x.k+'개월째</td><td>'+x.from+' ~ '+x.to+'</td><td>'+base+note+part+'</td><td>'+won(x.amt)+'</td></tr>';
  });
  h+='</tbody></table>';
  out.innerHTML=h;
}
setDefaults();
["type","wage","st","en","birth"].forEach(function(id){var e=document.getElementById(id);e.addEventListener("input",run);e.addEventListener("change",run);});
run();
})();
`;

const FORM_CSS = `<style>
.calc label{display:block;font-weight:700;font-size:15px;margin:16px 0 4px}.calc small{display:block;color:var(--sub);font-size:13px;font-weight:400;margin-top:2px}
.calc input[type=number],.calc select{width:100%;padding:11px 12px;border:1px solid #cfd6de;border-radius:10px;font-size:16px;background:#fff}
.calc .row{display:grid;grid-template-columns:1fr 1fr;gap:12px}@media(max-width:560px){.calc .row{grid-template-columns:1fr}}
.calc .ck{display:flex;align-items:center;gap:8px;margin-top:16px;font-weight:600}.calc .ck input{width:18px;height:18px}
.calc .box{background:var(--bg);border:1px solid var(--line);border-radius:14px;padding:6px 20px 20px;margin:18px 0}
</style>`;

export function registerCalc(app: Express, h0: CalcHelpers) {
  // 각 계산기 페이지 맨 위에 계산기 목록으로 돌아가는 링크를 붙인다(목록 페이지 자신은 제외).
  const BACK = `<a href="/calc" style="display:inline-block;margin:0 0 12px;font-size:15px;font-weight:600;color:var(--sub);text-decoration:none">← 계산기 목록</a>`;
  const h: CalcHelpers = { ...h0, layout: (o) => h0.layout(o.canonical.endsWith("/calc") || o.wide ? o : { ...o, body: BACK + o.body }) };
  registerHolidayCalc(app, h, relatedBox, FORM_CSS);
  registerTaxCalendar(app, h, relatedBox, FORM_CSS);
  app.get("/calc", (req, res, next) => {
    if (h.skip(req)) return next();
    const grp = (g: string) => `<h2 style="margin:28px 0 12px;font-size:20px">${g}</h2><div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(min(100%,420px),1fr))">${CALC_LIST.filter((c) => c.group === g).map((c) => calcCard(c, ` ${WAGE_YEAR}년 12월 기준.`)).join("\n")}</div>`;
    const body = `<h1>계산기</h1><p class="meta" style="margin-bottom:6px">법령 조문으로 확인한 공식으로 계산합니다. 입력한 값은 이 화면에서만 계산되고 저장·전송되지 않습니다.</p>${grp("일·노동")}${grp("돈·제도")}<p style="margin-top:30px">받을 수 있는 지원금이 궁금하면 <a href="/benefits">정부 혜택 찾기</a>도 이용해 보세요.</p>`;
    h.send(res, 200, h.layout({ title: "계산기 | GMR", description: "법령 조문으로 확인한 공식으로 계산하는 상속세 등 생활 계산기 모음.", canonical: `${h.site}/calc`, body }));
  });

  app.get("/calc/parental-leave-pay", (req, res, next) => {
    if (h.skip(req)) return next();
    const body = `${FORM_CSS}<h1>육아휴직급여 계산기</h1><p class="meta">월 통상임금과 휴직 기간으로 예상 육아휴직 급여를 월별로 계산합니다. 2026년 12월 19일 확인 · 「고용보험법 시행령」 2026년 9월 18일 시행 기준</p>
<div class="calc box">
<label for="type">어떤 경우인가요?</label><select id="type"><option value="gen">일반 (부모 중 한 명이 사용)</option><option value="both">부모가 모두 자녀 출생 후 18개월 안에 육아휴직</option><option value="single">한부모(「한부모가족지원법」 제4조제1호의 모 또는 부)</option></select>
<label for="wage">월 통상임금 (원)<small>육아휴직 시작일을 기준으로 한 월 통상임금입니다. 회사가 정기적·일률적으로 지급하기로 정한 월 임금(기본급과 고정 수당)이며, 정확한 금액은 급여명세서나 회사에 확인하세요.</small></label><input id="wage" type="number" min="0" step="10000" value="3000000">
<div class="row"><div><label for="st">육아휴직 시작일</label><input id="st" type="date"></div><div><label for="en">육아휴직 종료일</label><input id="en" type="date"></div></div>
<div id="birthWrap" style="display:none"><label for="birth">자녀 출생일 (선택)<small>입력하면 휴직 기간이 출생 후 18개월 안에 들어오는지 확인합니다. 임신 중 휴직이면 비워 두세요.</small></label><input id="birth" type="date"></div>
</div>
<div id="out"></div>
<h2>급여는 어떻게 계산하나요?</h2>
<p>육아휴직 시작일부터 3개월까지는 월 통상임금(상한 250만원, 한부모는 300만원), 4개월째부터 6개월째까지는 월 통상임금(상한 200만원), 7개월째부터 종료일까지는 월 통상임금의 80%(상한 160만원)를 받습니다. 월 지급액이 70만원보다 적으면 70만원으로 합니다. 부모가 모두 자녀 출생 후 18개월 안에 육아휴직을 하면 처음 6개월 동안 상한이 월 250만원, 250만원, 300만원, 350만원, 400만원, 450만원으로 올라갑니다. 휴직 기간이 1개월을 채우지 못하면 월 지급액을 휴직한 일수에 비례해 계산합니다. 이 계산기는 월을 휴직 시작일부터 한 달씩 끊어 구간을 나누고, 마지막 구간의 일수는 그 구간의 전체 일수로 나눠 일할 계산합니다.</p>
<h2>이 계산에 빠진 항목은 무엇인가요?</h2>
<p>휴직 기간 중 회사에서 육아휴직을 이유로 받은 금품이 있으면, 그 금액과 급여를 합한 액수가 월 통상임금을 넘는 부분은 급여에서 빠집니다(시행령 제98조). 육아휴직을 나눠 쓴 경우에는 사용한 기간을 합쳐서 구간을 계산하는데(시행령 제95조 제2항), 이 계산기는 이어서 쓰는 한 번의 휴직만 계산합니다. 부모 두 사람의 휴직 기간이 서로 다르면 조문은 부모가 각각 같은 개월 수를 쓴 경우를 기준으로 상한을 정하고 있는데, 이 계산기는 어느 경우에나 같은 월별 상한표를 쓰므로 실제와 다를 수 있습니다. 육아휴직 중 취업, 반복 신청 같은 개별 사정도 계산하지 않았습니다. 고용센터(1350)에서 확인하세요.</p>
<h2>누가, 언제 신청하나요?</h2>
<p>육아휴직을 30일 이상 부여받고, 휴직 시작일 이전에 피보험 단위기간이 합산해 180일 이상이어야 합니다. 신청은 육아휴직을 시작한 날 이후 1개월부터 육아휴직이 끝난 날 이후 12개월 이내에 합니다(고용보험법 제70조).</p>
<h2>어떤 조문으로 계산했나요?</h2>
<p>「고용보험법」 제70조(육아휴직 급여, 급여액은 대통령령으로 정함), 같은 법 시행령 제95조(월별 지급액·일할 계산·분할 사용), 제95조의3(출생 후 18개월 이내 자녀의 육아휴직 급여 특례, 한부모 특례), 제98조(감액), 「남녀고용평등과 일·가정 양립 지원에 관한 법률」 제19조(육아휴직 기간)를 기준으로 했습니다. 일할 계산의 분모는 법 조문에 명시돼 있지 않아 위와 같이 정했습니다.</p>
<div class="src">참고용 계산이며 법적 효력이 없습니다. 실제 지급액은 고용센터가 결정합니다.</div>
<script>${PL_PAGE_JS}</script>`;
    h.send(res, 200, h.layout({ title: "육아휴직급여 계산기 | GMR", description: "월 통상임금과 휴직 기간으로 예상 육아휴직 급여를 월별로 계산합니다. 고용보험법 시행령 기준, 2026년 12월 확인.", canonical: `${h.site}/calc/parental-leave-pay`, body: body + relatedBox("parental-leave-pay") }));
  });

  app.get("/calc/weekly-holiday-pay", (req, res, next) => {
    if (h.skip(req)) return next();
    const body = `${FORM_CSS}<h1>주휴수당 계산기</h1><p class="meta">시급 또는 월급과 주 근로시간으로 주휴수당과 최저임금 충족 여부를 계산합니다. 2026년 12월 19일 확인 · 「근로기준법」 2026년 12월 10일 시행 기준</p>
<div class="calc box">
<label for="mode">임금 형태</label><select id="mode"><option value="hour">시급제</option><option value="month">월급제</option></select>
<label for="amt" id="amtLabel">시급 (원)</label><input id="amt" type="number" min="0" step="10" value="${MIN_WAGE}">
<label for="hrs">1주 소정근로시간<small>근로계약서에 적은 1주 근로시간(휴게시간 제외). 주 5일 8시간이면 40</small></label><input id="hrs" type="number" min="0" max="68" step="0.5" value="40">
</div>
<div id="out"></div>
<h2>주휴수당은 어떤 조건에서 받나요?</h2>
<p>1주 동안 정해진 근로일을 개근하고, 1주 소정근로시간이 15시간 이상이어야 합니다. 1주 소정근로시간이 40시간 이상이면 하루치(8시간) 임금을, 40시간보다 적으면 (1주 소정근로시간 ÷ 40 × 8)시간치 임금을 줍니다. 상시 근로자가 4명 이하인 사업장도 적용됩니다.</p>
<h2>이 계산에 빠진 항목은 무엇인가요?</h2>
<p>주중에 입사·퇴사하는 주, 휴일·공휴일이 낀 주, 최저임금에 넣는 임금과 넣지 않는 임금의 구분(상여금·복리후생비 등), 근로일이 주마다 달라지는 경우, 통상임금에 포함되는 고정 수당, 초과근로 가산수당은 계산하지 않았습니다. 월급제의 환산 기준 시간은 (1주 소정근로시간 + 주휴시간) × 365 ÷ 7 ÷ 12를 반올림한 값입니다. 해당하면 고용노동부(1350)에 확인하세요.</p>
<h2>어떤 조문으로 계산했나요?</h2>
<p>「근로기준법」 제55조 제1항(1주에 평균 1회 이상 유급휴일), 같은 법 시행령 제30조 제1항(1주 소정근로일을 개근한 사람에게 부여), 「근로기준법」 제18조 제3항(1주 소정근로시간 15시간 미만은 적용 제외), 「최저임금법 시행령」 제5조(월급을 시간급으로 환산할 때 주휴시간 포함)를 기준으로 했습니다. 주휴시간이 1주 소정근로시간에 비례한다는 계산은 법 조문이 아니라 고용노동부 행정해석을 따른 것입니다. ${WAGE_YEAR}년 최저임금은 시간당 ${MIN_WAGE_TXT}원(최저임금위원회 공개 자료)입니다.</p>
<div class="src">참고용 계산이며 법적 효력이 없습니다. 실제 지급은 근로계약과 회사 규정, 고용노동부 상담으로 확인하세요.</div>
<script>${WH_PAGE_JS}</script>`;
    h.send(res, 200, h.layout({ title: "주휴수당 계산기 | GMR", description: "시급 또는 월급과 주 근로시간으로 주휴수당과 최저임금 충족 여부를 계산합니다. 근로기준법 기준, 2026년 12월 확인.", canonical: `${h.site}/calc/weekly-holiday-pay`, body: body + relatedBox("weekly-holiday-pay") }));
  });

  app.get("/calc/unemployment-benefit", (req, res, next) => {
    if (h.skip(req)) return next();
    const body = `${FORM_CSS}<h1>실업급여(구직급여) 계산기</h1><p class="meta">이직 전 임금과 나이·가입기간으로 1일 금액과 받을 수 있는 일수를 계산합니다. 2026년 12월 19일 확인 · 「고용보험법」 2026년 11월 27일 시행 기준</p>
<div class="calc box">
<label for="why">퇴사 이유</label><select id="why"><option value="1">권고사직·해고·계약 만료·회사 사정 등 (비자발적)</option><option value="0">자기 사정으로 퇴사</option></select>
<label for="end">이직일 (마지막 근무일)</label><input id="end" type="date"><p class="meta" id="d3"></p>
<label for="w3">이직 전 3개월 동안 받은 임금 총액 (만 원)<small>세전 금액. 기본급·수당을 모두 더합니다. 연장·야간수당 포함</small></label><input id="w3" type="number" min="0" step="10" value="900">
<label for="bonus">지난 1년 상여금 (만 원)<small>정기 상여금이 있다면. 없으면 0</small></label><input id="bonus" type="number" min="0" step="10" value="0">
<label for="lv">지난 1년 연차수당 (만 원)<small>없으면 0</small></label><input id="lv" type="number" min="0" step="10" value="0">
<label for="hrs">하루 소정근로시간<small>근로계약서상 하루 근로시간(휴게시간 제외). 보통 8</small></label><input id="hrs" type="number" min="1" max="8" step="0.5" value="8">
<label for="ord">통상임금 일액 (원)<small>모르면 비워 두세요. 평균임금이 통상임금보다 낮으면 통상임금을 쓰는 규정(제45조 제2항)이 있습니다</small></label><input id="ord" type="number" min="0" step="100" value="0">
<label for="age">이직일 현재 나이</label><select id="age"><option value="0">50세 미만</option><option value="1">50세 이상 (또는 장애인)</option></select>
<label for="yrs">고용보험 가입(피보험) 기간 (년)<small>같은 회사 기준. 6개월이면 0.5, 3년 2개월이면 3.17</small></label><input id="yrs" type="number" min="0" step="0.1" value="2">
<label for="unit">이직일 전 18개월 동안 피보험 단위기간 (일)<small>보험료를 낸 달의 유급일수 합. 1년 근무면 약 365. 180일 이상이어야 합니다. 모르면 비워 두세요</small></label><input id="unit" type="number" min="0" step="1" value="365">
</div>
<div id="out"></div>
<h2>소정급여일수는 며칠인가요?</h2>
<table><thead><tr><th>피보험기간</th><th>50세 미만</th><th>50세 이상·장애인</th></tr></thead><tbody><tr><td>1년 미만</td><td>120일</td><td>120일</td></tr><tr><td>1~3년 미만</td><td>150일</td><td>180일</td></tr><tr><td>3~5년 미만</td><td>180일</td><td>210일</td></tr><tr><td>5~10년 미만</td><td>210일</td><td>240일</td></tr><tr><td>10년 이상</td><td>240일</td><td>270일</td></tr></tbody></table>
<h2>이 계산에 빠진 항목은 무엇인가요?</h2>
<p>일용근로자·건설일용근로자, 자영업자 실업급여, 단시간 근로자의 소정근로시간 산정 방식, 대기기간(실업 신고 후 7일)과 실업인정 과정, 취업촉진수당, 구직급여를 받는 도중 취업·소득 신고로 줄거나 중단되는 경우, 수급 자격 제한(중대한 귀책사유 해고 등)의 개별 판단은 계산하지 않았습니다. 실제 수급 가능 여부와 금액은 고용24(고용센터)에서 정합니다. 상한 11만 3,500원은 시행령 개정으로 바뀔 수 있습니다.</p>
<h2>어떤 조문으로 계산했나요?</h2>
<p>「고용보험법」 제40조(수급 요건: 이직 전 18개월 동안 피보험 단위기간 180일 이상 등), 제45조(기초일액 = 평균임금, 통상임금보다 적으면 통상임금, 최저기초일액 = 소정근로시간 × 최저임금, 상한은 시행령), 같은 법 시행령 제68조(기초일액 상한 11만 3,500원), 제46조(구직급여일액 = 기초일액의 60%, 하한은 최저기초일액의 80%), 제48조(수급기간 12개월), 제49조(대기기간 7일), 제50조와 별표 1(소정급여일수), 제58조(이직 사유에 따른 제한)를 기준으로 했습니다. ${WAGE_YEAR}년 최저임금은 시간당 ${MIN_WAGE_TXT}원(최저임금위원회 공개 자료)입니다. 1일 상한은 68,100원(11만 3,500원의 60%), 소정근로 8시간이면 하한은 66,048원입니다.</p>
<div class="src">참고용 계산이며 법적 효력이 없습니다. 실제 수급 자격과 금액은 고용24 또는 가까운 고용센터에서 확인하세요.</div>
<script>${UI_PAGE_JS}</script>`;
    h.send(res, 200, h.layout({ title: "실업급여(구직급여) 계산기 | GMR", description: "이직 전 임금과 나이·가입기간으로 구직급여 1일 금액과 받을 수 있는 일수를 계산합니다. 고용보험법 기준, 2026년 12월 확인.", canonical: `${h.site}/calc/unemployment-benefit`, body: body + relatedBox("unemployment-benefit") }));
  });

  app.get("/calc/gift-tax", (req, res, next) => {
    if (h.skip(req)) return next();
    const body = `${FORM_CSS}<h1>증여세 계산기</h1><p class="meta">증여재산공제와 10년 합산을 반영해 예상 증여세를 계산합니다. 2026년 12월 19일 확인 · 「상속세 및 증여세법」 2026년 1월 2일 시행 기준</p>
<div class="calc box">
<label for="rel">증여한 사람과 받는 사람의 관계</label><select id="rel"><option value="parent">부모·조부모 등 직계존속 → 성인 자녀·손주</option><option value="parentMinor">직계존속 → 미성년 자녀·손주</option><option value="spouse">배우자</option><option value="child">자녀 등 직계비속 → 부모 (거꾸로 증여)</option><option value="other">그 밖의 친족 (4촌 이내 혈족, 3촌 이내 인척)</option><option value="none">친족이 아닌 사람 (공제 없음)</option></select>
<label for="gift">이번에 증여받은 재산 가액 (만 원)</label><input id="gift" type="number" min="0" step="100" value="10000">
<label for="debt">함께 넘겨받은 채무 (만 원)<small>전세보증금·대출 등. 배우자나 직계존비속끼리의 부담부증여는 채무를 넘겨받지 않은 것으로 추정되어, 국가·지방자치단체 채무 등 객관적으로 인정되는 경우만 뺍니다. 모르면 0</small></label><input id="debt" type="number" min="0" step="100" value="0">
<label for="prior">10년 안에 같은 사람에게서 받은 이전 증여액 (만 원)<small>증여자가 직계존속이면 그 배우자가 준 것도 합칩니다. 이전 증여는 1건이고, 그때 공제를 한도까지 받았다고 가정합니다. 없으면 0</small></label><input id="prior" type="number" min="0" step="100" value="0">
<div id="marBox" style="display:block"><label class="ck"><input id="mar" type="checkbox"> 혼인일 전후 2년 안 또는 자녀 출생·입양 후 2년 안에 받는 증여입니다 (혼인·출산 공제 1억 원)</label>
<label for="mbUsed">이미 받은 혼인·출산 공제액 (만 원)<small>혼인과 출산 공제를 합쳐 평생 1억 원 한도입니다. 처음이면 0</small></label><input id="mbUsed" type="number" min="0" step="100" value="0"></div>
<label class="ck"><input id="skip" type="checkbox"> 자녀를 건너뛰고 손주 등에게 증여합니다 (세대를 건너뛴 증여)</label>
<label class="ck"><input id="minor" type="checkbox"> 받는 사람이 미성년자입니다 (세대를 건너뛴 증여에서 20억 원 초과 시 할증 40%)</label>
<label class="ck"><input id="filed" type="checkbox" checked> 기한 안에 신고해 신고세액공제 3%를 받는다</label>
</div>
<div id="out"></div>
<h2>관계별 증여재산공제는 얼마인가요?</h2>
<table><thead><tr><th>증여한 사람</th><th>10년 동안 공제</th></tr></thead><tbody><tr><td>배우자</td><td>6억 원</td></tr><tr><td>직계존속 (성인 자녀가 받을 때)</td><td>5천만 원</td></tr><tr><td>직계존속 (미성년 자녀가 받을 때)</td><td>2천만 원</td></tr><tr><td>직계비속</td><td>5천만 원</td></tr><tr><td>그 밖의 친족</td><td>1천만 원</td></tr></tbody></table>
<h2>이 계산에 빠진 항목은 무엇인가요?</h2>
<p>재산의 평가(시가·기준시가 산정), 감정평가수수료, 비거주자 증여, 가업승계·창업자금 등 특례, 증여받은 재산을 신고기한 안에 돌려준 경우, 증여자별로 여러 건의 이전 증여가 있는 경우, 사망한 자녀를 대신해 손주가 받는 경우(할증 제외), 외국 납부세액공제, 취득세 등 다른 세금은 계산하지 않았습니다. 해당하면 세무사나 국세청(126)에 확인하세요.</p>
<h2>어떤 조문으로 계산했나요?</h2>
<p>「상속세 및 증여세법」 제47조(증여세 과세가액, 10년 안 동일인 증여 1천만 원 이상이면 합산, 부담부증여 채무), 제53조(증여재산 공제), 제53조의2(혼인·출산 증여재산 공제 1억 원), 제55조(과세표준, 50만 원 미만 부과 안 함), 제56조·제26조(세율), 제57조(세대를 건너뛴 증여 할증 30%, 미성년자에게 20억 원 초과 증여하면 40%), 제58조(이전 증여에 낸 세액 공제), 제69조 제2항(신고세액공제 3%)을 기준으로 했습니다.</p>
<div class="src">참고용 계산이며 법적 효력이 없습니다. 실제 신고는 국세청 홈택스나 세무사로 확인하세요.</div>
<script>${GIFT_PAGE_JS}</script>`;
    h.send(res, 200, h.layout({ title: "증여세 계산기 | GMR", description: "증여재산공제와 10년 합산을 반영해 예상 증여세를 계산합니다. 상속세 및 증여세법 기준, 2026년 12월 확인.", canonical: `${h.site}/calc/gift-tax`, body: body + relatedBox("gift-tax") }));
  });

  app.get("/calc/leave-days", (req, res, next) => {
    if (h.skip(req)) return next();
    const rows = [
      `<tr><td>1~2년</td><td>15일</td></tr>`,
      ...[3, 5, 7, 9, 11, 13, 15, 17, 19].map((y) => `<tr><td>${y}~${y + 1}년</td><td>${15 + Math.floor((y - 1) / 2)}일</td></tr>`),
      `<tr><td>21년 이상</td><td>25일</td></tr>`,
    ];
    const body = `${FORM_CSS}<h1>연차휴가 일수 계산기</h1><p class="meta">입사일과 기준일로 발생하는 연차 일수를 계산합니다. 2026년 12월 19일 확인 · 「근로기준법」 2026년 12월 10일 시행 기준</p>
<div class="calc box">
<div class="row"><div><label for="start">입사일</label><input id="start" type="date"></div><div><label for="ref">기준일<small>비워 두면 오늘</small></label><input id="ref" type="date"></div></div>
<label for="five">상시 근로자가 5명 이상인 사업장인가요?</label><select id="five"><option value="1">예 (5명 이상)</option><option value="0">아니요 (4명 이하)</option></select>
<label for="att">입사 1년이 지났다면, 직전 1년 출근율이 80% 이상인가요?<small>업무상 부상·질병 휴업, 출산 전후 휴가, 육아휴직 등은 출근한 것으로 봅니다. 1년 미만이면 무시됩니다.</small></label><select id="att"><option value="1">예 (80% 이상)</option><option value="0">아니요 (80% 미만)</option></select>
<div id="missBox"><label for="missed">입사 1년 미만이라면, 개근하지 못한 달 수<small>1개월 개근해야 1일이 생깁니다. 모두 개근했다면 0</small></label><input id="missed" type="number" min="0" step="1" value="0"></div>
</div>
<div id="out"></div>
<h2>근속연수별 연차는 며칠인가요?</h2>
<table><thead><tr><th>근속 기간 (완료 연수)</th><th>1년 동안 사용할 연차</th></tr></thead><tbody>${rows.join("")}</tbody></table>
<p class="meta">직전 1년 출근율이 80% 이상인 경우입니다. 25일이 한도입니다.</p>
<h2>이 계산에 빠진 항목은 무엇인가요?</h2>
<p>단시간근로자(시간 단위로 비례 계산), 미사용 연차수당, 연차 사용 촉진 제도, 회사 규정으로 정한 더 많은 연차, 회계연도 기준 부여 방식은 계산하지 않았습니다. 해당하면 회사나 고용노동부(1350)에 확인하세요. 연차는 1년 안에 쓰지 않으면 사라지지만, 회사의 책임으로 쓰지 못한 경우는 예외입니다.</p>
<h2>어떤 조문으로 계산했나요?</h2>
<p>「근로기준법」 제60조 제1항(1년간 80% 이상 출근 시 15일), 제2항(1년 미만이거나 출근율 80% 미만이면 1개월 개근 시 1일), 제4항(3년 이상이면 최초 1년을 초과하는 근속연수 매 2년에 1일 가산, 한도 25일), 제6항(업무상 부상 등은 출근으로 봄), 제7항(1년 안에 쓰지 않으면 소멸)을 기준으로 했습니다. 5명 이상 사업장 구분은 제11조와 같은 법 시행령 제7조·별표 1에 따른 것으로, 상시 4명 이하 사업장에는 제60조가 적용되지 않습니다.</p>
<div class="src">참고용 계산이며 법적 효력이 없습니다. 실제 연차는 회사의 취업규칙과 근로계약, 고용노동부 상담으로 확인하세요.</div>
<script>${LEAVE_PAGE_JS}</script>`;
    h.send(res, 200, h.layout({ title: "연차휴가 일수 계산기 | GMR", description: "입사일과 기준일로 발생하는 연차휴가 일수를 계산합니다. 근로기준법 제60조 기준, 2026년 12월 확인.", canonical: `${h.site}/calc/leave-days`, body: body + relatedBox("leave-days") }));
  });

  app.get("/calc/severance-pay", (req, res, next) => {
    if (h.skip(req)) return next();
    const body = `${FORM_CSS}<h1>퇴직금 계산기</h1><p class="meta">재직기간과 최근 3개월 임금으로 예상 퇴직금을 계산합니다. 2026년 12월 19일 확인 · 「근로자퇴직급여 보장법」 2026년 9월 18일 시행, 「근로기준법」 2026년 12월 10일 시행 기준</p>
<div class="calc box">
<div class="row"><div><label for="start">입사일</label><input id="start" type="date"></div><div><label for="end">마지막 근무일</label><input id="end" type="date"></div></div>
<label for="weekly">1주 소정근로시간 (4주 평균)<small>15시간 미만이면 퇴직금 지급 대상이 아닙니다. 보통 주 5일 8시간 근무면 40</small></label><input id="weekly" type="number" min="0" step="1" value="40">
<label for="wages3">마지막 근무일 직전 3개월간 받은 임금 총액 (만 원, 세전)<small>기본급과 각종 수당을 모두 더한 금액입니다. 상여금과 연차수당은 아래에 따로 적어 주세요. 예: 월 300만 원씩이면 900</small></label><input id="wages3" type="number" min="0" step="1" value="900">
<label for="bonus12">퇴직 전 12개월간 받은 상여금 합계 (만 원)<small>1개월을 넘는 기간 단위로 받은 상여금입니다. 3/12만 평균임금에 반영합니다. 없으면 0</small></label><input id="bonus12" type="number" min="0" step="1" value="0">
<label for="leave12">퇴직 전 12개월간 받은 연차수당 합계 (만 원)<small>미사용 연차를 수당으로 받은 금액입니다. 3/12만 반영합니다. 없으면 0</small></label><input id="leave12" type="number" min="0" step="1" value="0">
<label for="ord">1일 통상임금 (원, 선택)<small>평균임금이 통상임금보다 적으면 통상임금이 평균임금이 됩니다. 모르면 비워 두세요.</small></label><input id="ord" type="number" min="0" step="100" placeholder="비워 두면 비교하지 않음">
</div>
<div id="out"></div>
<h2>이 계산에 빠진 항목은 무엇인가요?</h2>
<p>육아휴직·출산휴가·업무상 요양 등으로 평균임금 산정에서 빼야 하는 기간, 일용근로자, 퇴직금 중간정산, 퇴직연금(DB·DC) 가입 사업장의 적립금, 퇴직소득세는 계산하지 않았습니다. 해당하면 실제 금액이 달라질 수 있으니 회사나 고용노동부(1350)에 확인하세요.</p>
<h2>어떤 기준으로 계산했나요?</h2>
<p>「근로자퇴직급여 보장법」 제4조(계속근로기간 1년 미만, 4주 평균 주 15시간 미만은 제외)와 제8조(계속근로기간 1년에 30일분 이상의 평균임금), 「근로기준법」 제2조(평균임금은 산정 사유가 생긴 날 이전 3개월 임금 총액을 그 기간의 총일수로 나눈 금액, 통상임금보다 적으면 통상임금)를 기준으로 했습니다. 재직일수에 따른 비례 계산(퇴직금 = 1일 평균임금 × 30일 × 재직일수 ÷ 365)과 상여금·연차수당의 3/12 반영은 고용노동부 안내 방식입니다. 퇴직금은 퇴직한 날부터 14일 이내에 지급해야 합니다(같은 법 제9조).</p>
<div class="src">참고용 계산이며 법적 효력이 없습니다. 실제 금액은 회사의 임금 대장과 고용노동부 상담으로 확인하세요.</div>
<script>${RETIRE_PAGE_JS}</script>`;
    h.send(res, 200, h.layout({ title: "퇴직금 계산기 | GMR", description: "재직기간과 최근 3개월 임금으로 예상 퇴직금을 계산합니다. 근로자퇴직급여 보장법·근로기준법 기준, 2026년 12월 확인.", canonical: `${h.site}/calc/severance-pay`, body: body + relatedBox("severance-pay") }));
  });

  app.get("/calc/inheritance-tax", (req, res, next) => {
    if (h.skip(req)) return next();
    const body = `${FORM_CSS}<h1>상속세 계산기</h1><p class="meta">상속인이 배우자와 자녀인 경우의 예상 상속세를 계산합니다. 2026년 12월 19일 확인 · 「상속세 및 증여세법」 2026년 1월 2일 시행 기준</p>
<div class="calc box">
<label for="base">상속세 과세가액 (억 원)<small>상속재산에서 채무·장례비 등을 뺀 금액입니다. 예: 12억 5천만 원이면 12.5</small></label><input id="base" type="number" step="0.1" min="0" value="10">
<label for="spouse">배우자가 있나요?</label><select id="spouse"><option value="1">있음</option><option value="0">없음</option></select>
<div id="spBox"><label for="spAct">배우자가 실제로 상속받는 금액 (억 원)<small>비워 두면 법정상속분(배우자 1.5 : 자녀 1)대로 받는 것으로 계산합니다.</small></label><input id="spAct" type="number" step="0.1" min="0" placeholder="비워 두면 법정상속분"></div>
<label for="kids">자녀 수 (태아 포함)</label><input id="kids" type="number" min="0" step="1" value="2">
<div class="row"><div><label for="minorYears">미성년자 공제 연수 합계<small>미성년 상속인·동거가족 각각의 "19세가 될 때까지 남은 햇수"를 더한 값. 1년 미만은 1년. 없으면 0</small></label><input id="minorYears" type="number" min="0" step="1" value="0"></div>
<div><label for="seniors">65세 이상 상속인·동거가족 수 (배우자 제외)</label><input id="seniors" type="number" min="0" step="1" value="0"></div></div>
<label for="disYears">장애인 공제 연수 합계<small>장애인 상속인·동거가족 각각의 기대여명 연수(통계청 고시표)를 더한 값. 없으면 0</small></label><input id="disYears" type="number" min="0" step="1" value="0">
<label for="funeral">그중 장례비용 (만 원)<small>배우자 공제 한도 계산에만 쓰입니다. 장례비용은 500만~1,000만 원(봉안시설은 별도 최대 500만 원)까지 인정됩니다. 모르면 0 (시행령 제17조 문언 기준)</small></label><input id="funeral" type="number" min="0" step="10" value="0">
<label class="ck"><input id="filed" type="checkbox" checked> 기한 안에 신고해 신고세액공제 3%를 받는다</label>
</div>
<div id="out"></div>
<h2>이 계산에 빠진 항목은 무엇인가요?</h2>
<p>비과세 상속재산, 가업·영농 상속공제, 금융재산 상속공제, 동거주택 상속공제, 미리 증여한 재산의 합산, 증여세액공제 등 다른 세액공제, 최대주주 주식 할증, 유언으로 다른 사람에게 준 재산, 상속을 포기한 사람이 있는 경우, 감정평가 수수료 공제, 자녀가 없는 경우의 직계존속 상속은 계산하지 않았습니다. 해당하면 실제 세액이 달라지니 세무서나 세무사에게 확인하세요.</p>
<h2>어떤 조문으로 계산했나요?</h2>
<p>「상속세 및 증여세법」 제18조(기초공제 2억 원), 제19조(배우자 상속공제, 한도 30억 원·최소 5억 원), 제20조(그 밖의 인적공제), 제21조(일괄공제 5억 원), 제24조·제25조(공제 한도와 과세표준), 제26조(세율), 제69조(신고세액공제 3%), 같은 법 시행령 제9조(장례비용)·제17조(배우자 공제 한도 계산의 재산 범위)와 「민법」 제1009조(배우자 법정상속분)를 기준으로 했습니다. 자세한 설명은 <a href="/ko/blog/inheritance-deduction">상속세 일괄공제 5억 원, 누구나 받을 수 있을까요?</a> 글에 정리했습니다.</p>
<div class="src">참고용 계산이며 법적 효력이 없습니다. 실제 신고와 납부는 세무서나 세무사에게 확인하세요.</div>
<script>${PAGE_JS}</script>`;
    h.send(res, 200, h.layout({ title: "상속세 계산기 | GMR", description: "일괄공제와 배우자 상속공제를 반영해 예상 상속세를 계산합니다. 법 조문 기준, 2026년 12월 확인.", canonical: `${h.site}/calc/inheritance-tax`, body: body + relatedBox("inheritance-tax") }));
  });
}
