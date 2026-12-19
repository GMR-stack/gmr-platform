import fs from "node:fs";
import path from "node:path";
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
const TOP_INDEXED = 300;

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
  let fetched = "";
  try { fetched = JSON.parse(fs.readFileSync(path.join(dir, "meta.json"), "utf-8")).fetched || ""; } catch { /* no meta */ }
  return { gov, biz, fetched };
}

export function registerBenefits(app: Express, h: BenefitsHelpers) {
  const dir = path.resolve(process.cwd(), "benefits-data");
  const { gov, biz, fetched } = load(dir);
  const all = [...gov, ...biz];
  const byId = new Map(all.map((x) => [x.id, x]));
  const topGov = new Set([...gov].sort((a, b) => b.views - a.views).slice(0, TOP_INDEXED).map((x) => x.id));

  const isPeople = (x: Item) => x.src === "g" && (x.who.includes("개인") || x.who.includes("가구"));
  const isBiz = (x: Item) => x.src === "b" || x.who.includes("소상공인") || x.who.includes("법인/시설/단체");
  const isClosed = (x: Item, today: string) => !!x.end && x.end < today;
  const isIndexable = (x: Item, today: string) => {
    if (x.src === "g") return topGov.has(x.id);
    if (isClosed(x, today)) return false;
    return true;
  };

  const css = `<style>
.bf h1{font-size:30px;margin:28px 0 6px}.bf .meta{color:var(--sub);font-size:14px;margin:0 0 18px}
.bf .tabs{display:flex;gap:8px;margin:18px 0}.bf .tabs a{padding:9px 18px;border-radius:99px;border:1px solid var(--line);color:var(--sub);text-decoration:none;font-weight:700}
.bf .tabs a.on{background:var(--ac);border-color:var(--ac);color:#fff}
.bf form.f{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;background:var(--bg);border:1px solid var(--line);border-radius:14px;padding:14px;margin-bottom:18px}
.bf form.f input,.bf form.f select{width:100%;padding:10px;border:1px solid var(--line);border-radius:8px;font:inherit;background:#fff}
.bf form.f .sr{grid-column:1/-1;display:flex;gap:10px}.bf form.f .sr input{flex:1;padding:16px 18px;font-size:18px;border:2px solid var(--ac);border-radius:12px}.bf form.f .sr button{padding:0 30px;font-size:17px;border-radius:12px}
.bf form.f button{padding:10px 16px;border:0;border-radius:8px;background:var(--ac);color:#fff;font-weight:700;cursor:pointer}
.bf .item{display:block;border:1px solid var(--line);border-radius:14px;padding:18px;margin-bottom:12px;text-decoration:none;color:inherit;background:#fff;transition:.15s}
.bf .item:hover{border-color:var(--ac);box-shadow:0 6px 20px rgba(20,86,184,.12)}
.bf .item b{display:block;font-size:17px;margin:6px 0}.bf .item p{margin:0 0 8px;color:var(--sub);font-size:14.5px}
.bf .tag{display:inline-block;font-size:12.5px;padding:2px 9px;border-radius:99px;background:var(--ac2);color:var(--ac);font-weight:700;margin-right:6px}
.bf .tag.g{background:#eef1f4;color:#4a5560}.bf .tag.red{background:#fdecec;color:#c0392b}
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
    const closed = isClosed(x, today);
    const sum = x.summary || x.content.replace(/\s+/g, " ").slice(0, 110);
    return `<a class="item" href="/benefits/i/${x.id}"><span class="tag">${esc(who2(x))}</span>${x.field ? `<span class="tag g">${esc(x.field)}</span>` : ""}${x.region && x.region !== "전국" ? `<span class="tag g">${esc(x.region)}</span>` : ""}${closed ? '<span class="tag red">마감</span>' : ""}<b>${esc(x.name)}</b><p>${esc(sum)}</p><span class="sm">${esc(x.org)} · 신청기한 ${esc(dl(x).slice(0, 60))}</span></a>`;
  }
  function pager(base: URLSearchParams, page: number, pages: number) {
    if (pages <= 1) return "";
    const out: string[] = [];
    const link = (p: number, label: string) => {
      const q = new URLSearchParams(base); q.set("page", String(p));
      return `<a href="/benefits?${esc(q.toString())}">${label}</a>`;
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
    const body = `${css}<div class="bf"><h1>정부 혜택 찾기</h1><p class="meta">공식 공개 데이터(정부24 보조금24, 기업마당)를 모아 조건별로 찾아 봅니다. ${fetched ? `${esc(fetched)} 기준.` : ""} 신청 자격과 금액은 반드시 공식 안내에서 다시 확인하세요.</p>
<div class="tabs"><a class="${tab === "people" ? "on" : ""}" href="/benefits">개인·가구</a><a class="${tab === "biz" ? "on" : ""}" href="/benefits?tab=biz">사업자·창업</a></div>
<form class="f" method="get" action="/benefits" id="bff">${tab === "biz" ? '<input type="hidden" name="tab" value="biz">' : ""}<select name="who" aria-label="대상">${whoOpts.join("")}</select><select name="field" aria-label="분야">${fieldOpts.join("")}</select><select name="region" aria-label="지역">${regionOpts.join("")}</select><label class="sm" style="display:flex;align-items:center;gap:6px"><input type="checkbox" name="closed" value="1"${showClosed ? " checked" : ""} style="width:auto">마감 포함</label><div class="sr"><input name="q" value="${esc(q)}" placeholder="검색어를 입력하세요 (예: 출산, 청년, 월세)" maxlength="40" aria-label="검색어"><button type="submit">검색</button></div></form>
<p class="sm">${sorted.length.toLocaleString("ko-KR")}건 ${tab === "biz" ? "· 마감이 가까운 순" : "· 조회수 순"}${regionQ ? ` · ${esc(regionQ)} 지역과 전국 대상 혜택` : ""}</p>
${slice.length ? slice.map((x) => card(x, today)).join("") : "<p>조건에 맞는 항목이 없습니다. 조건을 줄여 보세요.</p>"}${pager(base, p, pages)}
<script>(function(){var f=document.getElementById("bff");if(!f)return;f.addEventListener("change",function(e){var t=e.target;if(t&&t.name!=="q")f.submit();});})();</script><div class="note">이 목록은 정부·지자체가 공개한 정보를 그대로 모은 것이며, 개별 자격 판정이 아닙니다. 소득·재산·거주지 같은 요건과 최신 내용은 각 항목의 공식 안내 링크에서 확인하세요.</div></div>`;
    h.send(res, 200, h.layout({ title: `${title} | GMR`, description: "정부24 보조금24와 기업마당의 공개 데이터를 모아, 대상·분야·지역별로 찾아볼 수 있는 정부 혜택·지원사업 검색.", canonical: `${h.site}/benefits${tab === "biz" ? "?tab=biz" : ""}`, body: `<div class="wrap">${body}</div>`, wide: true, noindex: filtered || p > 1 }));
  });

  // ---- 마감 임박 ----
  app.get("/benefits/deadline", (req, res, next) => {
    if (h.skip(req)) return next();
    const today = todayKst();
    const week = new Date(Date.now() + 9 * 3600e3 + 7 * 864e5).toISOString().slice(0, 10);
    const open = biz.filter((x) => x.end && x.end >= today).sort((a, b) => (a.end! < b.end! ? -1 : a.end! > b.end! ? 1 : b.views - a.views));
    const soon = open.filter((x) => x.end! <= week), later = open.filter((x) => x.end! > week).slice(0, 60);
    const body = `${css}<div class="bf"><h1>마감 임박 지원사업</h1><p class="meta">${fetched ? esc(fetched) + " 기준 · " : ""}기업마당 공고 중 신청 마감일이 정해진 것만 마감이 가까운 순으로 보여 드립니다. 마감일은 공식 공고에서 한 번 더 확인하세요.</p>
<h2>7일 안에 마감 (${soon.length}건)</h2>${soon.length ? soon.map((x) => card(x, today)).join("") : "<p>7일 안에 마감되는 공고가 없습니다.</p>"}
<h2>그다음 마감 (${later.length}건)</h2>${later.map((x) => card(x, today)).join("")}
<p><a href="/benefits?tab=biz">전체 사업자·창업 지원사업 보기 →</a></p></div>`;
    h.send(res, 200, h.layout({ title: "마감 임박 지원사업 | GMR", description: "신청 마감이 가까운 정부 지원사업 공고를 마감일 순으로 모았습니다. 기업마당 공고 기준.", canonical: `${h.site}/benefits/deadline`, body: `<div class="wrap">${body}</div>`, wide: true }));
  });

  // ---- 상세 ----
  app.get("/benefits/i/:id", (req, res, next) => {
    if (h.skip(req)) return next();
    const x = byId.get(String(req.params.id));
    if (!x) {
      return h.send(res, 404, h.layout({ title: "항목을 찾을 수 없습니다", description: "", canonical: `${h.site}/benefits`, noindex: true, body: `<div class="bf"><h1>항목을 찾을 수 없습니다</h1><p><a href="/benefits">혜택 찾기로 돌아가기</a></p></div>` }));
    }
    const today = todayKst();
    const closed = isClosed(x, today);
    const row = (t: string, v: string) => (v && v.trim() ? `<dt>${t}</dt><dd>${nl(v)}</dd>` : "");
    const official = safeUrl(x.url), apply = safeUrl(x.applyUrl);
    const srcName = x.src === "g" ? "정부24(보조금24)" : "기업마당";
    const body = `${css}<div class="bf"><p class="sm"><a href="/benefits${x.src === "b" ? "?tab=biz" : ""}">← 목록으로</a></p>
<span class="tag">${esc(who2(x))}</span>${x.field ? `<span class="tag g">${esc(x.field)}</span>` : ""}${x.type ? `<span class="tag g">${esc(x.type)}</span>` : ""}${closed ? '<span class="tag red">마감</span>' : ""}
<h1>${esc(x.name)}</h1><p class="meta">${esc(x.org)}${x.region && x.region !== "전국" ? ` · ${esc(x.region)}` : ""} · 확인일 ${esc(fetched || "-")} · 신청기한 ${esc(dl(x))}</p>
${closed ? '<div class="note"><b>이미 마감된 공고입니다.</b> 비슷한 새 공고가 올라오는지 목록에서 확인해 보세요.</div>' : ""}
<dl>${row("한눈에 보기", x.summary)}${row(x.src === "b" ? "대상" : "누가 받을 수 있나요?", x.target)}${row("선정 기준", x.criteria || "")}${row(x.src === "b" ? "사업 개요" : "무엇을 지원하나요?", x.content)}${row("신청 방법", x.how)}${row("문의", x.tel)}</dl>
<p style="margin-top:26px">${official ? `<a class="btn3" href="${esc(official)}" target="_blank" rel="noopener nofollow">${srcName}에서 공식 내용 보기</a>` : ""}${apply ? ` <a class="btn3" style="background:#fff;color:var(--ac)!important;border:1.5px solid var(--ac)" href="${esc(apply)}" target="_blank" rel="noopener nofollow">신청 사이트</a>` : ""}</p>
<div class="note">이 페이지는 ${srcName}가 공개한 정보를 ${esc(fetched || "")} 기준으로 옮긴 것입니다. 지원 대상, 금액, 기한은 바뀔 수 있고 개별 자격 여부는 공식 안내와 담당 기관이 판단합니다. 신청 전에 위 공식 링크에서 최신 내용을 확인하세요.</div></div>`;
    const idx = isIndexable(x, today);
    const desc = (x.summary || x.content.replace(/\s+/g, " ")).slice(0, 120);
    h.send(res, 200, h.layout({ title: `${x.name} | 정부 혜택 찾기 | GMR`, description: desc, canonical: `${h.site}/benefits/i/${x.id}`, body, noindex: !idx }));
  });

  // ---- 사이트맵 (색인 대상만) ----
  app.get("/benefits-sitemap.xml", (req, res, next) => {
    if (h.skip(req)) return next();
    const today = todayKst();
    const urls = [`${h.site}/benefits`, `${h.site}/benefits?tab=biz`, `${h.site}/benefits/deadline`, ...all.filter((x) => isIndexable(x, today)).map((x) => `${h.site}/benefits/i/${x.id}`)];
    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${esc(u)}</loc></url>`).join("\n")}\n</urlset>\n`;
    res.status(200).type("application/xml").send(xml);
  });
}
