import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import type { Express, Request, Response } from "express";

// GMR "정부 혜택 찾기". Public data only (보조금24 + 기업마당), refreshed into benefits-data/*.json by an
// external script. Server-rendered, no JS needed, nothing about the visitor is stored.
// Registered from blog.ts so routes.ts stays untouched. Never touches /cardlogue.

export interface BenefitsHelpers {
  layout: (o: { title: string; description: string; canonical: string; body: string; noindex?: boolean; jsonLd?: object; wide?: boolean }) => string;
  send: (res: Response, status: number, html: string) => void;
  skip: (req: Request) => boolean;
  site: string;
}

interface Item {
  id: string; src: "g" | "b"; name: string; summary: string; who: string[]; field: string; type: string; region: string;
  org: string; orgType: string; deadline: string; start?: string; end?: string; target: string; criteria?: string;
  content: string; how: string; tel: string; url: string; applyUrl?: string; views: number; updated: string; tags?: string[]; who2?: string;
}

const REGIONS = ["서울", "부산", "대구", "인천", "광주", "대전", "울산", "세종", "경기", "강원", "충북", "충남", "전북", "전남", "경북", "경남", "제주"];
const PAGE = 20;

const esc = (s: unknown) =>
  String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
const nl = (s: string) => esc(s).replace(/\n/g, "<br>");
const safeUrl = (u?: string) => (u && /^https?:\/\//i.test(u) ? u : "");
const todayKst = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);

function load(dir: string) {
  const read = (f: string): Item[] => {
    try { return JSON.parse(fs.readFileSync(path.join(dir, f), "utf-8")); } catch { return []; }
  };
  const gov = read("gov24.json"), biz = read("bizinfo.json");
  let explain: Record<string, { easy: string; h?: string }> = {};
  try { explain = JSON.parse(fs.readFileSync(path.join(dir, "explain.json"), "utf-8")); } catch { /* none yet */ }
  let fetched = "";
  try { fetched = JSON.parse(fs.readFileSync(path.join(dir, "meta.json"), "utf-8")).fetched || ""; } catch { /* no meta */ }
  // 설명을 쓴 뒤 원문이 바뀐 항목은 설명을 숨긴다(낡은 설명 방지).
  const hash = (x: Item) => crypto.createHash("md5").update([x.summary, x.target, x.criteria || "", x.content, x.how, x.deadline].join("\x01"), "utf8").digest("hex").slice(0, 12);
  const byId = new Map(gov.map((x) => [x.id, x]));
  for (const id of Object.keys(explain)) {
    const x = byId.get(id);
    if (!x || explain[id].h !== hash(x)) delete explain[id];
  }
  return { gov, biz, fetched, explain };
}

export function registerBenefits(app: Express, h: BenefitsHelpers) {
  const dir = path.resolve(process.cwd(), "benefits-data");
  const { gov, biz, fetched, explain } = load(dir);
  const all = [...gov, ...biz];
  const byId = new Map(all.map((x) => [x.id, x]));

  const isPeople = (x: Item) => x.src === "g" && (x.who.includes("개인") || x.who.includes("가구"));
  const isBiz = (x: Item) => x.src === "b" || x.who.includes("소상공인") || x.who.includes("법인/시설/단체");
  // 신청 상태: open(신청 중) / always(상시) / ended(신청기간 종료) / unknown(시기 확인 필요)
  type St = { k: "open" | "always" | "ended" | "varies" | "rel" | "unknown"; end?: string };
  const stCache = new Map<string, St>();
  let stDay = "";
  function parseGov(text: string, today: string): St {
    const t = text || "";
    let year = "", last = "";
    for (const q of t.matchAll(/(20\d{2})(\d{2})(\d{2})/g)) {
      const iso = `${q[1]}-${q[2]}-${q[3]}`;
      if (+q[2] >= 1 && +q[2] <= 12 && +q[3] >= 1 && +q[3] <= 31 && iso > last) last = iso;
    }
    const re = /(?:(\d{4})\s*(?:[.\-]|년)\s*)?(\d{1,2})\s*(?:[.\-]|월)\s*(\d{1,2})/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(t))) {
      if (m[1]) year = m[1];
      if (!year) continue;
      const mo = +m[2], d = +m[3];
      if (mo < 1 || mo > 12 || d < 1 || d > 31) continue;
      const iso = `${year}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      if (iso > last) last = iso;
    }
    if (last) return last < today ? { k: "ended", end: last } : { k: "open", end: last };
    if (/상시|수시|연중|언제든/.test(t)) return { k: "always" };
    if (/별\s*상이|별로\s*다|따라\s*다를/.test(t)) return { k: "varies" };
    if (/이내|이후|생일|속하는\s*달|지체\s*없이|매년|정기|반기|상반기|하반기|학기/.test(t)) return { k: "rel" };
    return { k: "unknown" };
  }
  function status(x: Item, today: string): St {
    if (stDay !== today) { stCache.clear(); stDay = today; }
    const c = stCache.get(x.id);
    if (c) return c;
    let r: St;
    if (x.src === "b") r = x.end ? (x.end < today ? { k: "ended", end: x.end } : { k: "open", end: x.end }) : /상시|수시|연중/.test(x.deadline || "") ? { k: "always" } : { k: "unknown" };
    else r = parseGov(x.deadline, today);
    stCache.set(x.id, r);
    return r;
  }
  const isClosed = (x: Item, today: string) => status(x, today).k === "ended";
  const dday = (end: string, today: string) => Math.round((Date.parse(end) - Date.parse(today)) / 864e5);
  function badge(x: Item, today: string) {
    const st = status(x, today);
    if (st.k === "open") { const d = dday(st.end!, today); return `<span class="tag ok">신청 중${d <= 14 ? ` · D-${d}` : ""}</span>`; }
    if (st.k === "always") return '<span class="tag al">상시 신청</span>';
    if (st.k === "ended") return '<span class="tag red">신청기간 종료</span>';
    if (st.k === "varies") return '<span class="tag unk">접수기관별로 다름</span>';
    if (st.k === "rel") return '<span class="tag unk">정해진 시기·조건에 신청</span>';
    return '<span class="tag unk">시기 확인 필요</span>';
  }
  // 쉬운 설명이 붙은 항목만 검색 노출(index). 나머지는 사이트 안 검색용(noindex).
  const isIndexable = (x: Item, _today: string) => !!explain[x.id];

  const css = `<style>
.bf h1{font-size:30px;margin:28px 0 6px}.bf .meta{color:var(--sub);font-size:14px;margin:0 0 18px}
.bf .tabs{display:flex;gap:8px;margin:18px 0}.bf .tabs a{padding:9px 18px;border-radius:99px;border:1px solid var(--line);color:var(--sub);text-decoration:none;font-weight:700}
.bf .tabs a.on{background:var(--ac);border-color:var(--ac);color:#fff}
.bf form.f{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;background:var(--bg);border:1px solid var(--line);border-radius:14px;padding:14px;margin-bottom:18px}
.bf form.f input,.bf form.f select{width:100%;padding:10px;border:1px solid var(--line);border-radius:8px;font:inherit;background:#fff}
.bf form.f .sr{grid-column:1/-1;display:flex;gap:10px}.bf form.f .sr input{flex:1;padding:16px 18px;font-size:18px;border:2px solid var(--ac);border-radius:12px}.bf form.f .sr button{padding:0 30px;font-size:17px;border-radius:12px}
.bf form.f button{padding:10px 16px;border:0;border-radius:8px;background:var(--ac);color:#fff;font-weight:700;cursor:pointer}
.bf .il{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,520px),1fr));gap:0 14px}.bf .il .item{margin-bottom:12px}
.bf .item{display:block;border:1px solid var(--line);border-radius:14px;padding:18px;margin-bottom:12px;text-decoration:none;color:inherit;background:#fff;transition:.15s}
.bf .item:hover{border-color:var(--ac);box-shadow:0 6px 20px rgba(20,86,184,.12)}
.bf .item b{display:block;font-size:17px;margin:6px 0}.bf .item p{margin:0 0 8px;color:var(--sub);font-size:14.5px}
.bf .tag{display:inline-block;font-size:12.5px;padding:2px 9px;border-radius:99px;background:var(--ac2);color:var(--ac);font-weight:700;margin-right:6px}
.bf .tag.g{background:#eef1f4;color:#4a5560}.bf .tag.red{background:#fdecec;color:#c0392b}.bf .tag.ok{background:#e4f6ea;color:#1b7a3d}.bf .tag.al{background:#e6f0ff;color:#1456b8}.bf .tag.unk{background:#f1f1f1;color:#666}
.bf .sm{font-size:13px;color:#5a6672}
.bf .pg{display:flex;gap:6px;flex-wrap:wrap;margin:18px 0}.bf .pg a,.bf .pg span{padding:7px 12px;border:1px solid var(--line);border-radius:8px;text-decoration:none;color:var(--sub)}.bf .pg span{background:var(--ac);color:#fff;border-color:var(--ac)}
.bf dl{margin:0}.bf dt{font-weight:800;margin:22px 0 6px}.bf dd{margin:0;line-height:1.75}
.bf .note{background:var(--bg);border:1px solid var(--line);border-radius:12px;padding:14px;font-size:14px;color:var(--sub);margin:22px 0}
.bf .btn3{display:inline-block;background:var(--ac);color:#fff!important;padding:11px 20px;border-radius:10px;font-weight:700;text-decoration:none}
</style>`;

  function who2(x: Item) {
    return x.src === "b" ? "사업자·창업" : x.who.join("·").replace("법인/시설/단체", "법인·단체");
  }
  function dl(x: Item) {
    if (x.src === "b" && x.end) return `${x.start} ~ ${x.end}`;
    return (x.deadline || "공식 안내 확인").replace(/[○●ㆍ]/g, " ").replace(/\s+/g, " ").trim();
  }
  function card(x: Item, today: string) {
    const sum = x.summary || x.content.replace(/\s+/g, " ").slice(0, 110);
    return `<a class="item" href="/benefits/i/${x.id}"><span class="tag">${esc(who2(x))}</span>${x.field ? `<span class="tag g">${esc(x.field)}</span>` : ""}${x.region && x.region !== "전국" ? `<span class="tag g">${esc(x.region)}</span>` : ""}${badge(x, today)}<b>${esc(x.name)}</b><p>${esc(sum)}</p><span class="sm">${esc(x.org)} · 신청기한 ${esc(dl(x).slice(0, 60))}</span></a>`;
  }
  function pager(base: URLSearchParams, page: number, pages: number, basePath = "/benefits") {
    if (pages <= 1) return "";
    const out: string[] = [];
    const link = (p: number, label: string) => {
      const q = new URLSearchParams(base); q.set("page", String(p));
      return `<a href="${basePath}?${esc(q.toString())}">${label}</a>`;
    };
    const lo = Math.max(1, page - 2), hi = Math.min(pages, page + 2);
    if (page > 1) out.push(link(page - 1, "이전"));
    for (let p = lo; p <= hi; p++) out.push(p === page ? `<span>${p}</span>` : link(p, String(p)));
    if (page < pages) out.push(link(page + 1, "다음"));
    return `<div class="pg">${out.join("")}</div>`;
  }
  const opt = (v: string, cur: string, label?: string) => `<option value="${esc(v)}"${v === cur ? " selected" : ""}>${esc(label ?? v)}</option>`;

  // ---- 목록 ----
  app.get("/benefits", (req, res, next) => {
    if (h.skip(req)) return next();
    const today = todayKst();
    const tab = req.query.tab === "biz" ? "biz" : "people";
    const whoQ = String(req.query.who || ""), fieldQ = String(req.query.field || "");
    const regionQ = String(req.query.region || ""), q = String(req.query.q || "").trim().slice(0, 40);
    const showClosed = req.query.closed === "1";
    const page = Math.max(1, parseInt(String(req.query.page || "1"), 10) || 1);

    let pool = all.filter(tab === "people" ? isPeople : isBiz);
    if (tab === "people" && whoQ === "가구") pool = pool.filter((x) => x.who.includes("가구"));
    if (tab === "people" && whoQ === "개인") pool = pool.filter((x) => x.who.includes("개인"));
    if (tab === "biz" && whoQ === "소상공인") pool = pool.filter((x) => x.who.includes("소상공인") || x.who2 === "소상공인");
    if (tab === "biz" && whoQ === "법인") pool = pool.filter((x) => x.who.includes("법인/시설/단체"));
    if (tab === "biz" && whoQ === "창업") pool = pool.filter((x) => x.src === "b" && /창업/.test(`${x.target}${x.field}${(x.tags || []).join(",")}`));
    if (regionQ) pool = pool.filter((x) => x.region === regionQ || x.region === "전국");
    if (fieldQ) pool = pool.filter((x) => x.field === fieldQ);
    if (q) { const k = q.toLowerCase(); pool = pool.filter((x) => `${x.name} ${x.summary} ${x.org}`.toLowerCase().includes(k)); }
    if (!showClosed) pool = pool.filter((x) => !isClosed(x, today));

    const fields = new Map<string, number>();
    for (const x of all.filter(tab === "people" ? isPeople : isBiz)) if (x.field) fields.set(x.field, (fields.get(x.field) || 0) + 1);
    const sorted = [...pool];
    if (tab === "biz") {
      sorted.sort((a, b) => {
        const ad = a.end && a.end >= today ? a.end : "9999", bd = b.end && b.end >= today ? b.end : "9999";
        return ad === bd ? b.views - a.views : ad < bd ? -1 : 1;
      });
    } else sorted.sort((a, b) => b.views - a.views);

    const pages = Math.max(1, Math.ceil(sorted.length / PAGE));
    const p = Math.min(page, pages);
    const slice = sorted.slice((p - 1) * PAGE, p * PAGE);
    const base = new URLSearchParams();
    if (tab === "biz") base.set("tab", "biz");
    if (whoQ) base.set("who", whoQ);
    if (fieldQ) base.set("field", fieldQ);
    if (regionQ) base.set("region", regionQ);
    if (q) base.set("q", q);
    if (showClosed) base.set("closed", "1");

    const whoOpts = tab === "people"
      ? [opt("", whoQ, "전체(개인·가구)"), opt("개인", whoQ, "개인"), opt("가구", whoQ, "가구")]
      : [opt("", whoQ, "전체(사업자)"), opt("소상공인", whoQ, "소상공인"), opt("창업", whoQ, "창업·벤처"), opt("법인", whoQ, "법인·단체")];
    const fieldOpts = [opt("", fieldQ, "모든 분야"), ...[...fields.entries()].sort((a, b) => b[1] - a[1]).map(([f, n]) => opt(f, fieldQ))];
    const regionOpts = [opt("", regionQ, "전국 전체"), ...REGIONS.map((r) => opt(r, regionQ))];
    const filtered = base.toString() !== "" && base.toString() !== "tab=biz";
    const title = tab === "people" ? "정부 혜택 찾기 (개인·가구)" : "정부 지원사업 찾기 (소상공인·창업·기업)";
    const body = `${css}<div class="bf"><h1>정부 혜택 찾기</h1><p class="meta">대상·분야·지역 조건별로 정부 혜택과 지원사업을 찾아 봅니다. ${fetched ? `${esc(fetched)} 기준.` : ""} 신청 자격과 금액은 반드시 공식 안내에서 다시 확인하세요.</p>
<div class="tabs"><a class="${tab === "people" ? "on" : ""}" href="/benefits">개인·가구</a><a class="${tab === "biz" ? "on" : ""}" href="/benefits?tab=biz">사업자·창업</a></div>
<p class="sm" style="margin:0 0 10px">대상별로 모아 보기: ${AUDS.map((x) => `<a href="/benefits/for/${x.slug}">${esc(x.short)}</a>`).join(" · ")}</p>
<form class="f" method="get" action="/benefits" id="bff">${tab === "biz" ? '<input type="hidden" name="tab" value="biz">' : ""}<select name="who" aria-label="대상">${whoOpts.join("")}</select><select name="field" aria-label="분야">${fieldOpts.join("")}</select><select name="region" aria-label="지역">${regionOpts.join("")}</select><label class="sm" style="display:flex;align-items:center;gap:6px"><input type="checkbox" name="closed" value="1"${showClosed ? " checked" : ""} style="width:auto">마감 포함</label><div class="sr"><input name="q" value="${esc(q)}" placeholder="검색어를 입력하세요 (예: 출산, 청년, 월세)" maxlength="40" aria-label="검색어"><button type="submit">검색</button></div></form>
<p class="sm">${sorted.length.toLocaleString("ko-KR")}건 ${tab === "biz" ? "· 마감이 가까운 순" : "· 조회수 순"}${regionQ ? ` · ${esc(regionQ)} 지역과 전국 대상 혜택` : ""}</p>
${slice.length ? `<div class="il">${slice.map((x) => card(x, today)).join("")}</div>` : "<p>조건에 맞는 항목이 없습니다. 조건을 줄여 보세요.</p>"}${pager(base, p, pages)}
<script>(function(){var f=document.getElementById("bff");if(!f)return;f.addEventListener("change",function(e){var t=e.target;if(t&&t.name!=="q")f.submit();});})();</script><div class="note">이 목록은 정부·지자체가 공개한 정보를 그대로 모은 것이며, 개별 자격 판정이 아닙니다. 소득·재산·거주지 같은 요건과 최신 내용은 각 항목의 공식 안내 링크에서 확인하세요.</div></div>`;
    h.send(res, 200, h.layout({ title: `${title} | GMR`, description: "대상·분야·지역별로 찾아볼 수 있는 정부 혜택·지원사업 검색.", canonical: `${h.site}/benefits${tab === "biz" ? "?tab=biz" : ""}`, body: `<div class="wrap">${body}</div>`, wide: true, noindex: filtered || p > 1 }));
  });

  // ---- 대상별 모음 (청년·신혼육아·어르신·소상공인창업) ----
  // 분류는 혜택의 이름·요약·대상(원문)에 해당 낱말이 들어 있는지로만 판단한다. 자격 판정이 아니다.
  interface Aud { slug: string; label: string; short: string; word: string; intro: string; pick: (x: Item) => boolean }
  const nameSum = (x: Item) => `${x.name} ${x.summary}`;
  const nameSumTarget = (x: Item) => `${x.name} ${x.summary} ${(x.target || "").slice(0, 160)}`;
  const RE_DIS = /장애인|장애아|발달장애|중증장애|장애수당|장애연금/, RE_STU = /학생|청소년|초등|중학|고등학|대학생|학자금|장학|교복|급식|방과후|학교밖/, RE_LOW = /저소득|기초생활|차상위|취약계층|수급자|조손|위기가구|긴급복지|생계급여|의료급여|주거급여|교육급여/, RE_FARM = /농업인|어업인|농민|어민|귀농|귀어|농촌|영농|농어업|임업인|축산/, RE_VET = /보훈|국가유공|참전|독립유공|제대군인/, RE_SING = /한부모|다문화|결혼이민|북한이탈|새터민|외국인\s*주민|이주민/, RE_YOUTH = /청년/, RE_FAMILY = /신혼|출산|임신|임산부|산모|영유아|육아|보육|난임|다자녀|둘째|셋째|신생아|어린이집|부모급여|아동수당/, RE_SENIOR = /어르신|노인|고령|기초연금|65세\s*이상|치매|경로|장수/;
  const AUDS: Aud[] = [
    { slug: "youth", label: "청년", short: "청년", word: "청년", intro: "혜택의 이름·요약·대상에 '청년'이 들어간 것을 모았습니다. 주거·일자리·금융처럼 분야가 다양하고, 지방자치단체가 정한 것이 많아 사는 지역을 고르면 그 지역 혜택과 전국 공통 혜택만 보입니다.", pick: (x) => isPeople(x) && RE_YOUTH.test(nameSum(x)) },
    { slug: "newlywed-family", label: "신혼·임신·육아", short: "신혼·육아", word: "임신", intro: "신혼부부, 임신·출산, 영유아·육아와 관련된 혜택을 모았습니다. 이름·요약에 신혼, 임신, 출산, 육아, 보육 같은 낱말이 있거나 분야가 '임신·출산'인 혜택입니다. 거주 지역을 고르면 해당 지역 혜택과 전국 공통 혜택이 나옵니다.", pick: (x) => isPeople(x) && (x.field === "임신·출산" || RE_FAMILY.test(nameSum(x))) },
    { slug: "senior", label: "어르신", short: "어르신", word: "어르신", intro: "이름·요약·대상에 어르신, 노인, 고령, 65세 이상, 기초연금, 치매 같은 낱말이 있는 혜택을 모았습니다. 의료·돌봄·생활 지원이 많고, 지역별로 다르게 운영되는 경우가 많아 거주 지역을 고르는 것이 좋습니다.", pick: (x) => isPeople(x) && RE_SENIOR.test(nameSumTarget(x)) },
    { slug: "disabled", label: "장애인", short: "장애인", word: "장애인", intro: "이름·요약에 장애인, 장애아, 발달장애, 중증장애 같은 낱말이 있는 혜택을 모았습니다. 수당·이동 지원·돌봄·감면 혜택이 많고 지역별로 다르게 운영되는 경우가 많아 거주 지역을 고르면 해당 지역과 전국 공통 혜택만 보입니다.", pick: (x) => isPeople(x) && RE_DIS.test(nameSum(x)) },
    { slug: "student", label: "학생·청소년", short: "학생·청소년", word: "학생", intro: "이름·요약에 학생, 청소년, 장학, 학자금, 교복, 급식 같은 낱말이 있는 혜택을 모았습니다. 장학금과 교육비 지원이 많고, 학교나 지방자치단체마다 신청 조건이 다릅니다.", pick: (x) => isPeople(x) && RE_STU.test(nameSum(x)) },
    { slug: "low-income", label: "저소득·취약계층", short: "저소득·취약계층", word: "저소득", intro: "이름·요약에 저소득, 기초생활, 차상위, 취약계층, 수급자, 위기가구, 긴급복지 같은 낱말이 있는 혜택을 모았습니다. 소득·재산 기준이 있는 혜택이 대부분이라 자격은 반드시 공식 안내에서 확인하세요.", pick: (x) => isPeople(x) && RE_LOW.test(nameSum(x)) },
    { slug: "farmer", label: "농어업인", short: "농어업인", word: "농업", intro: "이름·요약에 농업인, 어업인, 귀농·귀어, 영농, 축산 같은 낱말이 있거나 분야가 '농림축산어업'인 혜택을 모았습니다. 시·군에서 운영하는 지원이 많아 거주 지역을 고르는 것이 좋습니다.", pick: (x) => isPeople(x) && (x.field === "농림축산어업" || RE_FARM.test(nameSum(x))) },
    { slug: "veteran", label: "국가유공자·보훈", short: "보훈", word: "보훈", intro: "이름·요약에 보훈, 국가유공, 참전, 독립유공, 제대군인 같은 낱말이 있는 혜택을 모았습니다. 수당과 의료·교육 지원이 있고 지방자치단체가 따로 주는 혜택도 많습니다.", pick: (x) => isPeople(x) && RE_VET.test(nameSum(x)) },
    { slug: "single-multicultural", label: "한부모·다문화", short: "한부모·다문화", word: "한부모", intro: "이름·요약에 한부모, 다문화, 결혼이민, 북한이탈, 외국인 주민 같은 낱말이 있는 혜택을 모았습니다. 생활비·교육·정착 지원이 있고 지역마다 운영 방식이 다릅니다.", pick: (x) => isPeople(x) && RE_SING.test(nameSum(x)) },
    { slug: "small-business", label: "소상공인·창업", short: "소상공인·창업", word: "창업", intro: "소상공인과 창업·중소기업을 대상으로 하는 지원사업을 모았습니다. 기업마당 공고와 소상공인 대상 혜택이 함께 들어 있고, 신청 마감이 있는 것은 마감이 가까운 순으로 먼저 보여 드립니다.", pick: (x) => x.src === "b" || x.who.includes("소상공인") },
  ];
  const audPool = new Map(AUDS.map((a) => [a.slug, all.filter(a.pick)]));
  const audLinks = (cur = "") => `<div class="tabs" style="margin:6px 0 18px;flex-wrap:wrap">${AUDS.map((a) => `<a class="${a.slug === cur ? "on" : ""}" style="white-space:nowrap;padding:8px 15px" href="/benefits/for/${a.slug}">${esc(a.short)}</a>`).join("")}</div>`;

  app.get("/benefits/for", (req, res, next) => {
    if (h.skip(req)) return next();
    const today = todayKst();
    const cards = AUDS.map((a) => {
      const n = (audPool.get(a.slug) || []).filter((x) => !isClosed(x, today)).length;
      return `<a class="item" href="/benefits/for/${a.slug}"><b>${esc(a.label)} 혜택 모음</b><p>${esc(a.intro.split(". ")[0])}.</p><span class="sm">${n.toLocaleString("ko-KR")}건</span></a>`;
    }).join("");
    const body = `${css}<div class="bf"><h1>대상별 정부 혜택 모음</h1><p class="meta">${fetched ? esc(fetched) + " 기준 · " : ""}받을 수 있는 대상에 맞춰 혜택을 모아 봤습니다. 신청 자격과 금액은 공식 안내에서 다시 확인하세요.</p><div class="il">${cards}</div><p><a href="/benefits">조건으로 직접 찾기 →</a></p></div>`;
    h.send(res, 200, h.layout({ title: "대상별 정부 혜택 모음 | GMR", description: "청년, 신혼·임신·육아, 어르신, 장애인, 학생·청소년, 저소득·취약계층, 농어업인, 보훈, 한부모·다문화, 소상공인·창업 대상 정부 혜택과 지원사업을 대상별로 모았습니다.", canonical: `${h.site}/benefits/for`, body: `<div class="wrap">${body}</div>`, wide: true }));
  });

  app.get("/benefits/for/:slug", (req, res, next) => {
    if (h.skip(req)) return next();
    const aud = AUDS.find((a) => a.slug === req.params.slug);
    if (!aud) return next();
    const today = todayKst();
    const regionQ = REGIONS.includes(String(req.query.region || "")) || req.query.region === "전국" ? String(req.query.region) : "";
    const fieldQ = String(req.query.field || "").slice(0, 20);
    const page = Math.max(1, parseInt(String(req.query.page || "1"), 10) || 1);
    const full = (audPool.get(aud.slug) || []).filter((x) => !isClosed(x, today));
    let pool = full;
    if (regionQ === "전국") pool = pool.filter((x) => x.region === "전국");
    else if (regionQ) pool = pool.filter((x) => x.region === regionQ || x.region === "전국");
    const fieldCnt = new Map<string, number>();
    for (const x of pool) if (x.field) fieldCnt.set(x.field, (fieldCnt.get(x.field) || 0) + 1);
    if (fieldQ) pool = pool.filter((x) => x.field === fieldQ);
    // 정렬: 마감이 정해진 것은 가까운 순, 그다음 쉬운 설명이 있는 것, 조회수 순
    const endOf = (x: Item) => { const st = status(x, today); return st.k === "open" && st.end ? st.end : "9999"; };
    const sorted = [...pool].sort((a, b) => {
      const ea = endOf(a), eb = endOf(b);
      if (aud.slug === "small-business" && ea !== eb) return ea < eb ? -1 : 1;
      const xa = explain[a.id] ? 1 : 0, xb = explain[b.id] ? 1 : 0;
      return xb - xa || b.views - a.views;
    });
    const soon = sorted.filter((x) => { const e = endOf(x); return e !== "9999" && e <= new Date(Date.parse(today) + 30 * 864e5).toISOString().slice(0, 10); }).sort((a, b) => (endOf(a) < endOf(b) ? -1 : 1)).slice(0, 6);
    const pages = Math.max(1, Math.ceil(sorted.length / PAGE));
    const p = Math.min(page, pages);
    const slice = sorted.slice((p - 1) * PAGE, p * PAGE);
    const base = new URLSearchParams();
    if (regionQ) base.set("region", regionQ);
    if (fieldQ) base.set("field", fieldQ);
    const pth = `/benefits/for/${aud.slug}`;
    const optx = (v: string, cur: string, label: string) => `<option value="${esc(v)}"${v === cur ? " selected" : ""}>${esc(label)}</option>`;
    const regionSel = [optx("", regionQ, "전체 지역"), optx("전국", regionQ, "전국 공통만"), ...REGIONS.map((r) => optx(r, regionQ, `${r} (전국 공통 포함)`))].join("");
    const fieldSel = [optx("", fieldQ, "모든 분야"), ...[...fieldCnt.entries()].sort((a, b) => b[1] - a[1]).map(([f, n]) => optx(f, fieldQ, `${f} (${n})`))].join("");
    const filtered = !!(regionQ || fieldQ);
    const body = `${css}<div class="bf"><a href="/benefits/for" style="font-size:15px;font-weight:600;color:var(--sub);text-decoration:none">← 대상별 모음</a><h1>${esc(aud.label)} 정부 혜택 모음</h1>
<p class="meta">${fetched ? esc(fetched) + " 기준 · " : ""}신청기간이 끝난 혜택은 뺐습니다. 신청 자격과 금액은 반드시 공식 안내에서 다시 확인하세요.</p>${audLinks(aud.slug)}
<p style="max-width:860px;line-height:1.8">${esc(aud.intro)}</p>
<form class="f" method="get" action="${pth}" id="aff" style="max-width:760px;grid-template-columns:repeat(auto-fit,minmax(200px,1fr))"><select name="region" aria-label="지역">${regionSel}</select><select name="field" aria-label="분야">${fieldSel}</select>${filtered ? `<a href="${pth}" style="align-self:center;font-weight:700;font-size:14px">조건 지우기</a>` : ""}</form>
<script>(function(){var f=document.getElementById("aff");if(f)f.addEventListener("change",function(){f.submit();});})();</script>
${!filtered && soon.length ? `<h2>마감이 가까운 혜택</h2><div class="il">${soon.map((x) => card(x, today)).join("")}</div>` : ""}
<h2>${filtered ? "조건에 맞는 혜택" : "전체 혜택"} <span style="font-size:15px;color:var(--sub);font-weight:600">${sorted.length.toLocaleString("ko-KR")}건${regionQ && regionQ !== "전국" ? ` · ${esc(regionQ)}과 전국 공통` : ""}</span></h2>
${slice.length ? `<div class="il">${slice.map((x) => card(x, today)).join("")}</div>` : "<p>조건에 맞는 항목이 없습니다. 지역이나 분야를 바꿔 보세요.</p>"}${pager(base, p, pages, pth)}
<div class="note">이 모음은 혜택의 이름·요약·대상에 위 낱말이 들어 있는지로 분류한 것이며 개별 자격 판정이 아닙니다. 나이·소득·거주지 같은 요건과 최신 내용은 각 혜택의 공식 안내에서 확인하세요.</div>
<p><a href="/benefits${aud.slug === "small-business" ? "?tab=biz" : ""}">조건으로 직접 찾기 →</a></p></div>`;
    h.send(res, 200, h.layout({ title: `${aud.label} 정부 혜택 모음${regionQ ? ` (${regionQ})` : ""} | GMR`, description: `${aud.label} 대상 정부 혜택·지원사업 ${full.length.toLocaleString("ko-KR")}건을 지역·분야별로 모았습니다. 신청기간이 끝난 혜택은 제외했습니다.`, canonical: `${h.site}${pth}`, body: `<div class="wrap">${body}</div>`, wide: true, noindex: filtered || p > 1 }));
  });

  // ---- 마감 임박 ----
  app.get("/benefits/deadline", (req, res, next) => {
    if (h.skip(req)) return next();
    const today = todayKst();
    const week = new Date(Date.now() + 9 * 3600e3 + 7 * 864e5).toISOString().slice(0, 10);
    const open = biz.filter((x) => x.end && x.end >= today).sort((a, b) => (a.end! < b.end! ? -1 : a.end! > b.end! ? 1 : b.views - a.views));
    const soon = open.filter((x) => x.end! <= week), later = open.filter((x) => x.end! > week).slice(0, 60);
    // 날짜가 많은 자료라 이번 달·다음 달 달력으로 먼저 보여 준다(날짜를 누르면 그날 마감 목록).
    const calData = open.map((x) => ({ d: x.end!, id: x.id, n: x.name })).filter((x) => x.d <= new Date(Date.UTC(+today.slice(0, 4), +today.slice(5, 7) + 1, 0)).toISOString().slice(0, 10));
    const calHtml = `<style>.dc{display:grid;grid-template-columns:repeat(2,1fr);gap:14px;margin:8px 0 6px}@media(max-width:700px){.dc{grid-template-columns:1fr}}
.dc .m{border:1px solid var(--line);border-radius:12px;padding:10px 10px 12px;background:#fff}.dc .m>b{display:block;margin:0 0 6px 4px;font-size:16px}
.dc .g{display:grid;grid-template-columns:repeat(7,1fr);gap:2px;text-align:center}.dc .g span,.dc .g button{font:inherit;font-size:13px;min-height:40px;padding:5px 0 3px;border-radius:6px;border:1px solid transparent;background:none;color:inherit}
.dc .g .w{min-height:0;font-size:12px;color:var(--sub);padding:2px 0}.dc .su{color:#d33}.dc .sa{color:#2f6fd1}.dc .g .pa{color:#b5bcc5}
.dc .g button.has{background:#ffe9a8;border-color:#e6c14a;font-weight:700;cursor:pointer}.dc .g button.sel{outline:2px solid var(--ac)}.dc .g button.has small{display:block;font-size:10px;font-weight:600;margin-top:2px}
.dc .g .td{border-color:var(--ac)}#dcl{margin:6px 0 4px}#dcl .item{margin-top:8px}</style>
<h2>달력으로 보기</h2><p class="meta" style="margin-bottom:4px">노란 날짜를 누르면 그날 마감되는 지원사업이 나옵니다.</p><div class="dc" id="dc"></div><div id="dcl"></div>
<script>(function(){var D=${JSON.stringify(calData).replace(/</g, "\\u003c")},T=${JSON.stringify(today)},by={};D.forEach(function(x){(by[x.d]=by[x.d]||[]).push(x);});
var W=["일","월","화","수","목","금","토"],y=+T.slice(0,4),mo=+T.slice(5,7),h="";
function p2(n){return String(n).padStart(2,"0");}
for(var k=0;k<2;k++){var Y=y,M=mo+k;if(M>12){Y++;M-=12;}var w0=new Date(Date.UTC(Y,M-1,1)).getUTCDay(),nd=new Date(Date.UTC(Y,M,0)).getUTCDate();
h+='<div class="m"><b>'+Y+'년 '+M+'월</b><div class="g">'+W.map(function(w,i){return'<span class="w'+(i===0?' su':i===6?' sa':'')+'">'+w+'</span>';}).join("");
for(var e=0;e<w0;e++)h+='<span></span>';
for(var d=1;d<=nd;d++){var iso=Y+"-"+p2(M)+"-"+p2(d),wd=(w0+d-1)%7,c=by[iso],cl=(wd===0?"su":wd===6?"sa":"")+(iso<T?" pa":"")+(iso===T?" td":"");
h+=c?'<button type="button" class="has '+cl+'" data-d="'+iso+'">'+d+'<small>'+c.length+'건</small></button>':'<span class="'+cl+'">'+d+'</span>';}
h+='</div></div>';}
document.getElementById("dc").innerHTML=h;
document.getElementById("dc").addEventListener("click",function(ev){var b=ev.target.closest("button[data-d]");if(!b)return;var s=this.querySelector(".sel");if(s)s.classList.remove("sel");b.classList.add("sel");var L=by[b.getAttribute("data-d")],o='<h3 style="margin:12px 0 0;font-size:16px">'+(+b.getAttribute("data-d").slice(5,7))+'월 '+(+b.getAttribute("data-d").slice(8))+'일 마감 ('+L.length+'건)</h3>';
L.forEach(function(x){var a=document.createElement("a");a.className="item";a.href="/benefits/i/"+x.id;var bb=document.createElement("b");bb.textContent=x.n;a.appendChild(bb);o+=a.outerHTML;});document.getElementById("dcl").innerHTML=o;});
})();</script>`;
    const body = `${css}<div class="bf"><h1>마감 임박 지원사업</h1><p class="meta">${fetched ? esc(fetched) + " 기준 · " : ""}신청 마감일이 정해진 지원사업만 마감이 가까운 순으로 보여 드립니다. 마감일은 공식 공고에서 한 번 더 확인하세요.</p>
${calHtml}<h2>7일 안에 마감 (${soon.length}건)</h2>${soon.length ? `<div class="il">${soon.map((x) => card(x, today)).join("")}</div>` : "<p>7일 안에 마감되는 공고가 없습니다.</p>"}
<h2>그다음 마감 (${later.length}건)</h2><div class="il">${later.map((x) => card(x, today)).join("")}</div>
<p><a href="/benefits?tab=biz">전체 사업자·창업 지원사업 보기 →</a></p></div>`;
    h.send(res, 200, h.layout({ title: "마감 임박 지원사업 | GMR", description: "신청 마감이 가까운 정부 지원사업 공고를 마감일 순으로 모았습니다.", canonical: `${h.site}/benefits/deadline`, body: `<div class="wrap">${body}</div>`, wide: true }));
  });

  // ---- 상세 ----
  app.get("/benefits/i/:id", (req, res, next) => {
    if (h.skip(req)) return next();
    const x = byId.get(String(req.params.id));
    if (!x) {
      return h.send(res, 404, h.layout({ title: "항목을 찾을 수 없습니다", description: "", canonical: `${h.site}/benefits`, noindex: true, body: `<div class="bf"><h1>항목을 찾을 수 없습니다</h1><p><a href="/benefits">혜택 찾기로 돌아가기</a></p></div>` }));
    }
    const today = todayKst();
    const row = (t: string, v: string) => (v && v.trim() ? `<dt>${t}</dt><dd>${nl(v)}</dd>` : "");
    const official = safeUrl(x.url), apply = safeUrl(x.applyUrl);
    const srcName = x.src === "g" ? "정부24(보조금24)" : "기업마당";
    const body = `${css}<div class="bf"><p class="sm"><a id="bk" href="/benefits${x.src === "b" ? "?tab=biz" : ""}">← 목록으로</a></p><script>(function(){var a=document.getElementById("bk"),r=document.referrer||"";if(a&&r.indexOf(location.host+"/benefits")>-1&&r.indexOf("/benefits/i/")<0)a.addEventListener("click",function(e){e.preventDefault();history.back();});})();</script>
<span class="tag">${esc(who2(x))}</span>${x.field ? `<span class="tag g">${esc(x.field)}</span>` : ""}${x.type ? `<span class="tag g">${esc(x.type)}</span>` : ""}${badge(x, today)}
<h1>${esc(x.name)}</h1><p class="meta">${esc(x.org)}${x.region && x.region !== "전국" ? ` · ${esc(x.region)}` : ""} · 확인일 ${esc(fetched || "-")} · 신청기한 ${esc(dl(x))}</p>
${(() => { const st = status(x, today); if (st.k === "ended") return `<div class="note" style="background:#fdecec;border-color:#f3b8b8;color:#7a1d1d"><b>신청기간이 지난 안내입니다.</b> 이 안내에 적힌 마지막 신청 날짜는 ${esc(st.end)}입니다. 해마다 다시 열리는 사업일 수 있으니, 새 일정은 아래 공식 링크에서 확인하세요.</div>`; if (st.k === "open") return `<div class="note" style="background:#e4f6ea;border-color:#a9dcba;color:#14532d"><b>신청 중입니다.</b> 안내에 적힌 마지막 날짜는 ${esc(st.end)}입니다(D-${dday(st.end!, today)}). 마감 직전에는 서버가 몰릴 수 있으니 미리 확인하세요.</div>`; if (st.k === "always") return '<div class="note" style="background:#e6f0ff;border-color:#b9d2f7;color:#12356b"><b>상시 신청하는 사업입니다.</b> 신청 기간이 따로 정해져 있지 않습니다. 다만 예산이 소진되면 일찍 끝날 수 있습니다.</div>'; if (st.k === "varies") return '<div class="note"><b>접수기관마다 신청 시기가 다릅니다.</b> 지금 신청할 수 있는지는 해당 기관의 공고에서 확인해 주세요.</div>'; if (st.k === "rel") return '<div class="note"><b>정해진 시기나 본인 상황에 따라 신청합니다.</b> 예를 들어 휴가·급여가 끝난 뒤 일정 기간 안에, 또는 매년 정해진 기간에 신청하는 방식입니다. 아래 신청기한 문구를 확인해 주세요.</div>'; return '<div class="note"><b>신청 시기를 이 안내만으로는 판단할 수 없습니다.</b> 아래 신청기한 문구와 공식 링크에서 직접 확인해 주세요.</div>'; })()}
${explain[x.id] ? `<div class="note" style="background:#f4f9ff;border-color:#cfe0fa;color:#1c2733;font-size:16px;line-height:1.8"><b style="display:block;margin-bottom:8px">쉽게 풀어 쓰면</b>${nl(explain[x.id].easy)}<div class="sm" style="margin-top:10px">아래 원문을 ${esc(fetched || "")} 기준으로 풀어 쓴 설명입니다. 정확한 조건은 아래 원문과 공식 안내를 따르세요.</div></div>` : ""}<dl>${row("한눈에 보기", x.summary)}${row(x.src === "b" ? "대상" : "누가 받을 수 있나요?", x.target)}${row("선정 기준", x.criteria || "")}${row(x.src === "b" ? "사업 개요" : "무엇을 지원하나요?", x.content)}${row("신청 방법", x.how)}${row("문의", x.tel)}</dl>
<p style="margin-top:26px">${official ? `<a class="btn3" href="${esc(official)}" target="_blank" rel="noopener nofollow">${srcName}에서 공식 내용 보기</a>` : ""}${apply ? ` <a class="btn3" style="background:#fff;color:var(--ac)!important;border:1.5px solid var(--ac)" href="${esc(apply)}" target="_blank" rel="noopener nofollow">신청 사이트</a>` : ""}</p>
<div class="note">이 페이지는 ${esc(fetched || "")} 기준입니다. 지원 대상, 금액, 기한은 바뀔 수 있고 개별 자격 여부는 공식 안내와 담당 기관이 판단합니다. 신청 전에 위 공식 링크에서 최신 내용을 확인하세요.</div></div>`;
    const idx = isIndexable(x, today);
    const desc = (x.summary || x.content.replace(/\s+/g, " ")).slice(0, 120);
    h.send(res, 200, h.layout({ title: `${x.name} | 정부 혜택 찾기 | GMR`, description: desc, canonical: `${h.site}/benefits/i/${x.id}`, body, noindex: !idx }));
  });

  // ---- 사이트맵 (색인 대상만) ----
  app.get("/benefits-sitemap.xml", (req, res, next) => {
    if (h.skip(req)) return next();
    const today = todayKst();
    const urls = [`${h.site}/benefits`, `${h.site}/benefits?tab=biz`, `${h.site}/benefits/deadline`, `${h.site}/benefits/for`, ...AUDS.map((x) => `${h.site}/benefits/for/${x.slug}`), ...all.filter((x) => isIndexable(x, today)).map((x) => `${h.site}/benefits/i/${x.id}`)];
    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${esc(u)}</loc></url>`).join("\n")}\n</urlset>\n`;
    res.status(200).type("application/xml").send(xml);
  });
}
