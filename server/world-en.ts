// /en/world 영어판. 공개 /world 화면을 그대로 쓰되 글자만 영어로 바꾼다.
// 화면 글자(HTML·버튼)는 DICT로 바꾸고, 자료에서 오는 글자(분야·지표·나라 이름)는 EN_CLIENT가 브라우저에서 바꾼다.
import { TOPICS } from "./world-topics";

export const EN_B = "/en/world";

export const CATS_EN: Record<string, string> = {
  HDI: "Human Development (UN)", econ: "Economy & Growth", price: "Prices & Exchange Rates", trade: "Trade, Balance of Payments & Tourism",
  fin: "Finance", gov: "Public Finance, Security & Politics", pop: "Population", health: "Health", edu: "Education & Science",
  labor: "Labor & Income Distribution", env: "Environment & Climate", energy: "Energy", agri: "Agriculture & Land", ict: "ICT & Transport",
};

// TOPICS와 같은 순서·같은 개수. 한국 중심 문구는 나라 중립 문구로 바꿨다.
export const TOPICS_EN: { title: string; desc: string }[] = [
  { title: "Biggest economies race", desc: "How the top 10 countries by total GDP changed year by year, as a bar chart race." },
  { title: "Highest GDP per capita", desc: "Countries with the highest GDP per person (population 1M+)." },
  { title: "Income rank over time", desc: "How Korea, Japan, China, the US and Germany ranked in GDP per capita (PPP) over the years." },
  { title: "Income: KR, JP, CN, US, DE, UK", desc: "GDP per capita side by side, with each country's world rank." },
  { title: "Asia GDP per capita map", desc: "Watch Asian countries change color year by year on a map." },
  { title: "Top merchandise exporters", desc: "Bar chart race of the top 10 countries by merchandise exports." },
  { title: "Most visited countries", desc: "How the top 10 countries by international tourist arrivals changed." },
  { title: "Unemployment rate compared", desc: "Unemployment rates and world ranks of Korea, Japan, China, the US, Germany and the UK." },
  { title: "Fertility rate rank over time", desc: "How the fertility-rate ranks of Korea, Japan, China, the US and Germany changed." },
  { title: "Lowest fertility rates TOP 10", desc: "The 10 countries with the lowest total fertility rate, year by year. Lowest first." },
  { title: "World fertility rate map", desc: "Total fertility rate by country, shown as changing map colors." },
  { title: "Oldest populations", desc: "The 12 countries with the largest share of people aged 65 and over." },
  { title: "Aging: rank over time", desc: "How the share of people aged 65+ ranked for Korea and other major countries." },
  { title: "Most populous countries race", desc: "How the top 10 countries by total population changed." },
  { title: "Most densely populated countries", desc: "Countries (population 1M+) with the most people per km²." },
  { title: "Share of people living in cities", desc: "How urbanization spread around the world, on a map." },
  { title: "Life expectancy map", desc: "How life expectancy rose in each country over the years." },
  { title: "Life expectancy compared", desc: "Life expectancy and world ranks of Korea, Japan, China, the US, Germany and the UK." },
  { title: "Highest health spending", desc: "Countries that spend the most on health per person." },
  { title: "Doctors per 1,000 people", desc: "Compare the number of physicians per 1,000 people." },
  { title: "University enrollment compared", desc: "Compare gross enrollment rates in tertiary education." },
  { title: "Top Human Development Index", desc: "How the 10 countries with the highest UNDP Human Development Index changed." },
  { title: "Human Development Index map", desc: "How each country's color changed from 1990 to today." },
  { title: "Internet users map", desc: "How internet use spread around the world." },
  { title: "Top fixed broadband subscriptions", desc: "Countries with the most fixed broadband subscriptions per 100 people." },
  { title: "Biggest CO2 emitters", desc: "How the top 10 countries by CO2 emissions changed." },
  { title: "Highest CO2 emissions per person", desc: "Countries (population 1M+) with the highest emissions per person." },
  { title: "Renewable energy share compared", desc: "Compare the share of renewables in final energy consumption." },
  { title: "Highest military spending share", desc: "Countries with the highest military spending as a share of GDP." },
  { title: "Women in parliament compared", desc: "Compare the share of parliament seats held by women." },
];

const TOOL_EN: Record<string, string> = { race: "Bar chart race", bump: "Rank over time", motion: "Animated map", compare: "Comparison" };
const TAGS_EN: Record<string, string> = { econ: "Money & Economy", pop: "Population & Family", life: "Health, Education & Life", green: "Digital, Environment & Security" };

export const META_EN: Record<string, { title: string; description: string; h1: string; intro: string }> = {
  compare: { title: "Compare Countries with World Bank & UNDP Data", description: "Pick a few countries and compare World Bank and UNDP indicators side by side with flags and world ranks.", h1: "Country Comparison", intro: "Pick countries and an indicator to see a flag-labeled comparison chart with each country's world rank." },
  race: { title: "Bar Chart Race: Country Rankings Over Time", description: "Watch the top countries in any World Bank or UNDP indicator trade places year by year in an animated bar chart race.", h1: "Bar Chart Race", intro: "Pick an indicator and watch the top countries trade places year by year." },
  bump: { title: "Country Rank Changes Over Time", description: "See how the world rank of selected countries rose and fell year by year, drawn as lines with flags.", h1: "Rank Over Time", intro: "Pick countries to see how their world rank in the selected indicator rose and fell over the years. Higher is a better rank." },
  motion: { title: "Animated World Map of Country Data", description: "Watch World Bank and UNDP indicators change year by year as an animated world map.", h1: "Animated World Map", intro: "Pick an indicator to play a world map whose colors change every year. Choose a continent to zoom in." },
};

// 공개 화면에 보이는 글자. 긴 것부터 바꾼다(짧은 말이 긴 문장 일부를 먼저 바꾸지 않게).
const DICT: [string, string][] = [
  ['<option value="auto">자동</option>', '<option value="auto">Auto</option>'],
  ["예: 인구 100만 명 이상 나라", "e.g. countries with 1M+ people"],
  ["영상 저장은 처음부터 끝까지 재생하면서 녹화합니다(크롬·엣지 권장). 최신 크롬에서는 MP4로, 그렇지 않으면 WebM으로 저장됩니다. WebM이 안 열리면 편집 프로그램이나 변환 사이트에서 MP4로 바꿔 쓰세요. 녹화 중에는 이 탭을 다른 탭으로 돌리지 마세요.", "Video saving records while playing from start to end (Chrome or Edge recommended)."],
  ["고른 효과가 영상 저장에도 그대로 들어갑니다. 효과음은 GMR이 직접 만든 소리라 저작권 문제가 없습니다.", "Selected effects are included in saved videos. Sound effects are made by GMR."],
  ["음악은 이 브라우저에만 저장되고 서버로 보내지지 않습니다. 저작권이 해결된 음악만 쓰세요.", "Music stays in this browser and is never uploaded. Use only music you have rights to."],
  ["이 브라우저는 영상 저장을 지원하지 않습니다. 크롬이나 엣지에서 열어 주세요.", "This browser cannot save video. Please use Chrome or Edge."],
  ["음악 파일을 읽지 못해 음악 없이 저장합니다. 다른 음악 파일(MP3)을 골라 주세요.", "Could not read the music file, saving without music."],
  ["녹화 중… 끝날 때까지 기다려 주세요", "Recording… please wait"],
  ["배경음악 (내 컴퓨터의 음악 파일)", "Background music (file on your computer)"],
  ["영상 효과 (원하는 것만 골라 넣기)", "Video effects"],
  ["직접 쓰면 영상 제목이 됩니다", "Custom video title"],
  ["저장된 음악이 없습니다.", "No saved music."],
  ["영상 저장 때 음악 넣기", "Add music to saved video"],
  ["저장된 음악 지우기", "Remove saved music"],
  ["세로 9:16 (쇼츠·릴스)", "Vertical 9:16"],
  ["제목 (비우면 자동)", "Title (auto if empty)"],
  ["부제 (비우면 자동)", "Subtitle (auto if empty)"],
  ["문구 팝업 (WOW 등)", "Text pop-up"],
  ["화면에 크게 뜰 문구", "Pop-up text"],
  ["효과가 터지는 시점", "Effect timing"],
  ["효과음 함께 넣기", "Add sound effect"],
  ["색종이 터뜨리기", "Confetti"],
  ["📷 현재 화면 저장", "📷 Save frame"],
  ["🎬 영상 저장", "🎬 Save video"],
  ["저장된 음악:", "Saved music:"],
  ["효과 미리보기", "Preview effect"],
  ["화면 번쩍임", "Flash"],
  ["화면 흔들림", "Shake"],
  ["어두운 배경", "Dark"],
  ["밝은 배경", "Light"],
  ["정사각 1:1", "Square 1:1"],
  ["가로 16:9", "Wide 16:9"],
  ["화면 비율", "Aspect ratio"],
  ["영상 언어", "Video language"],
  ["음악 볼륨", "Music volume"],
  ["음악 파일", "music file"],
  ["준비 중…", "Preparing…"],
  ['aria-label="팝업 문구"', 'aria-label="Pop-up text"'],
  ["<label>배경</label>", "<label>Background</label>"],
  ["출처: 세계은행(World Bank, 세계개발지표 WDI, CC BY 4.0), UNDP(인간개발보고서 자료, CC BY 3.0 IGO), 국기 그림은 flag-icons(MIT). 소프트파워 지수는 브랜드 파이낸스(Brand Finance) 글로벌 소프트파워 지수 발표 점수입니다. 순위는 인구 100만 명 이상 나라끼리 값이 큰 순서로 센 것입니다. 순위·그래프는 GMR이 가공한 것으로 세계은행·UNDP의 공식 입장이 아닙니다.",
    "Sources: World Bank (World Development Indicators, CC BY 4.0), UNDP (Human Development Report data, CC BY 3.0 IGO). Flags: flag-icons (MIT). Soft Power scores are from the Brand Finance Global Soft Power Index. Ranks count countries with a population of 1 million or more, highest value first. Rankings and charts are processed by GMR and are not official positions of the World Bank or UNDP."],
  ["이 지표는 연도별 자료가 부족해서 만들 수 없습니다. 다른 지표를 골라 주세요.", "This indicator does not have enough yearly data. Please pick another one."],
  ["자동 (한국어=한국, 영어=없음)", "Auto (none)"],
  ["나라 직접 고르기 (4~8개국 권장)", "Pick countries (4–8 recommended)"],
  ["값이 작은 순서 (낮은 나라부터)", "Lowest first"],
  ["강조 나라 (노란색·하단 배지)", "Highlight country (yellow)"],
  ["나라 (이름을 입력해 추가)", "Countries (type a name to add)"],
  ["나라는 10개까지 고를 수 있습니다.", "You can pick up to 10 countries."],
  ["나라는 8개까지 고를 수 있습니다.", "You can pick up to 8 countries."],
  ["나라는 7개까지 고를 수 있습니다.", "You can pick up to 7 countries."],
  ["나라 걸러내기: 인구", "Filter countries: population"],
  ["나라 걸러내기: 면적", "Filter countries: area"],
  ["예: 출산, 소득, 인터넷", "e.g. fertility, income, internet"],
  ["상위 나라 순위 경주", "Top countries race"],
  ["📋 요약 문장 복사", "📋 Copy summary"],
  ["📷 이미지 저장(PNG)", "📷 Save image (PNG)"],
  ["찾는 지표가 없습니다", "No matching indicator"],
  ["나라를 추가해 주세요", "Add a country"],
  ["1,000만 명 이상", "10M+ people"],
  ["5,000만 명 이상", "50M+ people"],
  ["100만 명 이상", "1M+ people"],
  ["500만 명 이상", "5M+ people"],
  ["1억 명 이상", "100M+ people"],
  ["100만㎢ 이상", "1,000,000 km²+"],
  ["50만㎢ 이상", "500,000 km²+"],
  ["10만㎢ 이상", "100,000 km²+"],
  ["1만㎢ 이상", "10,000 km²+"],
  ["한·미·일·중·독·영", "KR·US·JP·CN·DE·UK"],
  ["한·일·중·미·독", "KR·JP·CN·US·DE"],
  ["한·일·중", "KR·JP·CN"],
  ["동아시아 6곳", "East Asia 6"],
  ["한국과 신흥국", "Korea & emerging"],
  ["나라 이름 입력", "Type a country name"],
  ["보여줄 나라 수", "Number of countries"],
  ["▶ 다시 재생", "▶ Replay"],
  ["⏸ 일시정지", "⏸ Pause"],
  ["⏮ 처음으로", "⏮ Restart"],
  ["▶ 재생", "▶ Play"],
  ["복사됨 ✓", "Copied ✓"],
  ["상위 10개국", "Top 10"], ["상위 8개국", "Top 8"], ["상위 12개국", "Top 12"], ["상위 15개국", "Top 15"],
  ["값이 큰 순서", "Highest first"],
  ["정렬 기준", "Sort by"],
  ["보기 방식", "View"],
  ["지표 찾기", "Find an indicator"],
  ["지표 검색", "Search indicators"],
  ["재생 속도", "Speed"],
  ["지도 범위", "Map area"],
  ["강조 없음", "None"],
  ["나라 추가", "Add country"],
  ["유라시아·아프리카", "Eurasia & Africa"],
  ["아메리카 전체", "All Americas"],
  ["세계 전체", "World"],
  [">아시아<", ">Asia<"], [">중동<", ">Middle East<"], [">유럽<", ">Europe<"], [">아프리카<", ">Africa<"], [">북·중미<", ">North & Central America<"], [">남미<", ">South America<"], [">오세아니아<", ">Oceania<"],
  [">제한 없음<", ">No limit<"],
  [">보통<", ">Normal<"], [">느리게<", ">Slow<"], [">빠르게<", ">Fast<"],
  ["<label>분야</label>", "<label>Category</label>"], ["<label>지표</label>", "<label>Indicator</label>"], ["<label>연도</label>", "<label>Year</label>"],
  ['aria-label="분야"', 'aria-label="Category"'], ['aria-label="지표"', 'aria-label="Indicator"'], ['aria-label="연도"', 'aria-label="Year"'], ['aria-label="빼기"', 'aria-label="Remove"'],
];

export function enBody(html: string): string {
  let s = html;
  for (const [k, v] of DICT) s = s.split(k).join(v);
  return s.split('href="/world').join(`href="${EN_B}`);
}

// 브라우저에서 자료 글자(분야·지표·나라 이름)를 영어로 바꾼다. COMMON 바로 뒤, 도구 코드 앞에 넣는다.
export const EN_CLIENT = String.raw`(function(){var CE=${JSON.stringify(CATS_EN)};
var _boot=boot;boot=function(cb){_boot(function(){
  for(var k in IDX.cats)if(CE[k])IDX.cats[k]=CE[k];
  var dn=null;try{dn=new Intl.DisplayNames(["en"],{type:"region"});}catch(e){}
  NMAP={};for(var c in IDX.countries){var o=IDX.countries[c],e=o.en||o.ko;if(dn&&o.a2){try{var q=dn.of(o.a2.toUpperCase());if(q&&q!==o.a2.toUpperCase())e=q;}catch(x){}}o.ko=e;NMAP[e.replace(/\s/g,"").toLowerCase()]=c;}
  IDX.indicators.forEach(function(i){var u=i.unit||"",E=(/\(/.test(i.en||"")&&!/^(100만|백만)/.test(u))?"":(UNITS[u]!=null?UNITS[u]:u);i.name=i.en||i.name;i.tname=i.name;i.unit=E;});
  st.lang="en";cb();});};
findC=function(t){return NMAP[String(t||"").replace(/\s/g,"").toLowerCase()]||null;};
unL=function(i){return i.unit||"";};lblI=function(i){return i.name;};})();`;

export const enTabs = (on: string) => `<div class="cr-tabs"><a href="${EN_B}"${on === "h" ? ' class="on"' : ""}>Topics</a><a href="${EN_B}/race"${on === "r" ? ' class="on"' : ""}>Bar chart race</a><a href="${EN_B}/bump"${on === "b" ? ' class="on"' : ""}>Rank over time</a><a href="${EN_B}/motion"${on === "m" ? ' class="on"' : ""}>Animated map</a><a href="${EN_B}/compare"${on === "c" ? ' class="on"' : ""}>Compare</a><a href='/world' lang="ko">한국어</a></div>`;

// 공통 틀(h.layout)이 만든 페이지의 머리·메뉴·바닥글을 영어로 바꾼다. 공통 틀 파일은 고치지 않는다.
export function enChrome(html: string, koUrl: string, enUrl: string): string {
  return addHreflang(html, koUrl, enUrl)
    .replace('<html lang="ko">', '<html lang="en">')
    .replace('content="ko_KR"', 'content="en_US"')
    .replace(/<nav class="top">[\s\S]*?<\/nav>/, `<nav class="top"><a href="${EN_B}">World Rankings</a><a href="${EN_B}/race">Bar Chart Race</a><a href="${EN_B}/motion">World Map</a><a href="${EN_B}/compare">Compare</a><a href="/cardlogue">Cardlogue</a></nav>`)
    .replace(/<footer>[\s\S]*?<\/footer>/, `<footer><div class="wrap"><b>GMR</b> · Global Market Radar<br>Country rankings built from World Bank and UNDP open data.<br><br><a href="/about">About</a><a href="/contact">Contact</a><a href="/privacy">Privacy</a><a href="/terms">Terms</a></div></footer>`);
}

export function addHreflang(html: string, koUrl: string, enUrl: string): string {
  return html.replace("</head>", `<link rel="alternate" hreflang="ko" href="${koUrl}"><link rel="alternate" hreflang="en" href="${enUrl}"><link rel="alternate" hreflang="x-default" href="${enUrl}"></head>`);
}

// 영어판 첫 화면(주제 카드). 한국 순위 배지는 넣지 않는다.
export function buildHubEn(css: string, srcEn: string, nInd: number, ver: string): string {
  const enc = (s: string) => encodeURIComponent(s);
  const cards = TOPICS.map((t, i) => {
    const e = TOPICS_EN[i]; if (!e) return "";
    const q = [`ind=${t.ind}`, `title=${enc(e.title)}`];
    if (t.top) q.push(`top=${t.top}`); if (t.order) q.push(`order=${t.order}`); if (t.isos) q.push(`isos=${t.isos}`); if (t.region) q.push(`region=${t.region}`);
    if (t.tool !== "compare") q.push("play=1"); else q.push("ratio=wide");
    return `<a class="tc" href="${EN_B}/${t.tool}#${q.join("&")}" data-tag="${t.tag}"><span class="tc-t ${t.tool}">${TOOL_EN[t.tool]}</span><h3>${e.title}</h3><p>${e.desc}</p></a>`;
  }).join("");
  const chips = `<button type="button" class="on" data-f="all">All</button>${Object.entries(TAGS_EN).map(([k, v]) => `<button type="button" data-f="${k}">${v}</button>`).join("")}`;
  return `${css}<div class="cr pub"><div class="hub-hero"><h1>World Rankings by Country, Animated</h1><p class="meta">See where countries rank in ${nInd} World Bank and UNDP indicators and how those ranks changed over the years. Click a topic card to play it.</p></div>${enTabs("h")}
<div class="hub-search"><input id="hq" type="search" placeholder="Search indicators (e.g. fertility, income, internet, emissions)" autocomplete="off" aria-label="Search indicators"><div class="hub-sr" id="hs"></div></div>
<h2 class="hub-h">${TOPICS.length} topics to start with</h2><div class="hub-chips" id="hc">${chips}</div><div class="hub-grid" id="hg">${cards}</div>
<h2 class="hub-h">Explore on your own</h2><div class="hub-tools"><a href="${EN_B}/race"><b>Bar chart race</b><span>Top countries trading places year by year</span></a><a href="${EN_B}/bump"><b>Rank over time</b><span>Lines showing how chosen countries' ranks rose and fell</span></a><a href="${EN_B}/motion"><b>Animated map</b><span>A world or continent map whose colors change each year</span></a><a href="${EN_B}/compare"><b>Country comparison</b><span>Flag-labeled comparison chart with world ranks</span></a></div>
<p class="cr-note">Ranks count countries with a population of 1 million or more, highest value first, using the latest year with enough data. A higher rank is not always better (e.g. unemployment).</p>${srcEn}</div>
<script>window.WVER="${ver}";(function(){var g=function(i){return document.getElementById(i);},IDX=null,CE=${JSON.stringify(CATS_EN)};
g("hc").addEventListener("click",function(e){var b=e.target.closest("button[data-f]");if(!b)return;var f=b.getAttribute("data-f");[].forEach.call(g("hc").children,function(x){x.classList.toggle("on",x===b);});[].forEach.call(g("hg").children,function(c){c.style.display=f==="all"||c.getAttribute("data-tag")===f?"":"none";});});
var q=g("hq"),s=g("hs");
function show(){var t=q.value.trim().toLowerCase();if(!t||!IDX){s.style.display="none";return;}var r=IDX.indicators.filter(function(i){return(i.en||"").toLowerCase().indexOf(t)>=0;}).slice(0,10);
s.innerHTML=r.map(function(i){var h="#ind="+i.id;return'<div class="it"><b>'+i.en+"</b><small>"+(CE[i.cat]||"")+'</small><span><a href="${EN_B}/race'+h+'&play=1">Bar chart race</a> <a href="${EN_B}/motion'+h+'&play=1">Animated map</a> <a href="${EN_B}/compare'+h+'">Compare</a></span></div>';}).join("")||'<div class="it">No matching indicator</div>';s.style.display="block";}
q.addEventListener("input",function(){if(IDX)return show();fetch("/world/index.json?v="+(window.WVER||"")).then(function(r){return r.json();}).then(function(j){IDX=j;show();});});
document.addEventListener("click",function(e){if(!e.target.closest(".hub-search"))s.style.display="none";});})();</script>`;
}
