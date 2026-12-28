import type { Express, Request, Response } from "express";
import fs from "fs";
import path from "path";
import { marked } from "marked";
import { registerCalc, CALC_LIST, calcCard } from "./calc";
import { registerBenefits } from "./benefits";
import { registerWorld } from "./world";
import { registerKorea } from "./korea";
import { registerPopular } from "./popular";

// Korean blog served as plain server-rendered HTML under /ko/blog.
// Self-contained on purpose: no React bundle, no shared page files, no DB.
// Posts live in blog-content/ko/*.md (front matter + markdown).

const SITE = "https://globalmarketradar.com";
const BASE = "/ko/blog";
// The Cardlogue-only host (see server/static.ts) must never show the blog.
const CARDLOGUE_ONLY_HOST = "cardlogue.globalmarketradar.com";
const CONTENT_DIR = path.resolve(process.cwd(), "blog-content", "ko");
// Local testing only: BLOG_PREVIEW=1 also lists drafts. Never set on Render.
const PREVIEW = process.env.BLOG_PREVIEW === "1";

interface Post {
  slug: string;
  title: string;
  description: string;
  date: string; // YYYY-MM-DD
  updated: string; // YYYY-MM-DD
  pillar: string;
  draft: boolean;
  html: string;
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function todayKst(): string {
  return new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);
}

function parseFrontMatter(raw: string): { meta: Record<string, string>; body: string } {
  const m = raw.replace(/^\uFEFF/, "").match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!m) return { meta: {}, body: raw };
  const meta: Record<string, string> = {};
  for (const line of m[1].split(/\r?\n/)) {
    const kv = line.match(/^([A-Za-z_]+):\s*(.*)$/);
    if (kv) meta[kv[1]] = kv[2].trim().replace(/^["']|["']$/g, "");
  }
  return { meta, body: m[2] };
}

function loadPosts(): Post[] {
  if (!fs.existsSync(CONTENT_DIR)) return [];
  const today = todayKst();
  const posts: Post[] = [];
  for (const file of fs.readdirSync(CONTENT_DIR)) {
    if (!file.endsWith(".md") || file.startsWith("_")) continue;
    const slug = file.replace(/\.md$/, "");
    if (!/^[a-z0-9][a-z0-9-]*$/.test(slug)) continue;
    const { meta, body } = parseFrontMatter(fs.readFileSync(path.join(CONTENT_DIR, file), "utf-8"));
    if (!meta.title || !/^\d{4}-\d{2}-\d{2}$/.test(meta.date || "")) continue;
    const draft = meta.draft === "true";
    if (!PREVIEW && (draft || meta.date > today)) continue;
    posts.push({
      slug,
      title: meta.title,
      description: meta.description || "",
      date: meta.date,
      updated: /^\d{4}-\d{2}-\d{2}$/.test(meta.updated || "") ? meta.updated : meta.date,
      pillar: meta.pillar || "",
      draft,
      html: marked.parse(body, { async: false, breaks: true }) as string,
    });
  }
  return posts.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
}

const EMAIL = "globalmarketradar@gmail.com";
const PILLARS: Record<string, string> = { "money-law": "돈·제도", "numbers-calendar": "날짜·숫자", "ai-howto": "AI 사용법" };
const CSS = `
:root{--ink:#14202b;--sub:#5a6672;--line:#e5e9ee;--bg:#f7f9fb;--ac:#1456b8;--ac2:#e8f0fc}
*{box-sizing:border-box}html{scroll-behavior:smooth}
body{margin:0;font-family:-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR",sans-serif;color:var(--ink);background:#fff;line-height:1.8;font-size:17px;word-break:keep-all}
a{color:var(--ac)}
.hd{position:sticky;top:0;z-index:5;background:rgba(255,255,255,.92);backdrop-filter:blur(8px);border-bottom:1px solid var(--line)}
.hd div{max-width:1200px;margin:0 auto;padding:0 20px;height:60px;display:flex;justify-content:space-between;align-items:center}
.logo{display:flex;align-items:center;gap:9px;color:var(--ink);text-decoration:none;font-weight:800;font-size:20px;letter-spacing:.5px}
.logo img{width:34px;height:34px;border-radius:50%;object-fit:cover}
nav.top{display:flex;gap:22px;font-size:15px}nav.top a{color:var(--sub);text-decoration:none;font-weight:600}nav.top a:hover{color:var(--ac)}
main{max-width:1200px;margin:0 auto;padding:36px 20px 72px}
.wrap{max-width:1200px;margin:0 auto;padding:0 20px}
@media(min-width:1000px){main p,main ul,main ol,main blockquote{max-width:860px}main:has(.calc.box){display:grid;grid-template-columns:minmax(0,560px) minmax(0,1fr);column-gap:40px;align-items:start}main:has(.calc.box)>*{grid-column:1/-1}main:has(.calc.box)>.calc.box{grid-column:1}main:has(.calc.box)>#out:not(.full){grid-column:2;position:sticky;top:78px;margin-top:18px}}
h1{font-size:30px;line-height:1.4;margin:6px 0 14px;letter-spacing:-.3px}h2{font-size:22px;margin:42px 0 10px;line-height:1.4}h3{font-size:18px;margin:28px 0 6px}
.meta{color:var(--sub);font-size:14px}
table{border-collapse:collapse;width:100%;margin:18px 0;font-size:15px}th,td{border:1px solid var(--line);padding:9px 11px;text-align:left;vertical-align:top}th{background:var(--bg)}
blockquote{margin:16px 0;padding:6px 16px;border-left:4px solid var(--ac);background:var(--ac2);color:#234}
.hero{background:linear-gradient(180deg,#eef4fc 0%,#f7f9fb 100%);border-bottom:1px solid var(--line)}
.btn2{display:inline-block;margin:26px 0 0 10px;border:1.5px solid var(--ac);color:var(--ac)!important;padding:10.5px 22px;border-radius:10px;font-weight:700;text-decoration:none;background:#fff}
.chips{display:flex;flex-wrap:wrap;gap:10px}.chips a{padding:9px 16px;border:1px solid var(--line);border-radius:99px;text-decoration:none;color:var(--ink,#1c2733);font-weight:600;background:#fff}.chips a:hover{border-color:var(--ac);color:var(--ac)}
.bnr{display:block;margin:28px 0 0;padding:22px 24px;border-radius:16px;background:linear-gradient(135deg,#eaf2ff,#f4f9ff);border:1px solid #cfe0fa;text-decoration:none;color:inherit}.bnr:hover{border-color:var(--ac);box-shadow:0 8px 24px rgba(20,86,184,.14)}.bnr b{display:block;font-size:20px;margin:0 0 6px}.bnr .d{display:block;color:#4a5560;font-size:15px}.bnr .go{display:inline-block;margin-top:10px;color:var(--ac);font-weight:800}
.cols{display:grid;grid-template-columns:1fr 1fr;gap:28px;align-items:start}@media(max-width:820px){.cols{grid-template-columns:1fr}}
.hero .wrap{padding-top:72px;padding-bottom:64px}
.hero .tag{display:inline-block;background:var(--ac2);color:var(--ac);font-weight:700;font-size:13px;padding:4px 12px;border-radius:99px;margin-bottom:18px}
.hero h1{font-size:42px;line-height:1.3;margin:0 0 16px;letter-spacing:-.8px}.hero p{margin:0;max-width:560px;color:var(--sub);font-size:18px}
.btn{display:inline-block;margin-top:26px;background:var(--ac);color:#fff!important;padding:12px 24px;border-radius:10px;font-weight:700;text-decoration:none}
.sec{padding:52px 0 8px}.sec h2{margin:0 0 20px;font-size:24px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:16px}
.post{display:block;border:1px solid var(--line);border-radius:14px;padding:20px;text-decoration:none;color:var(--ink);background:#fff;transition:.15s}
.post:hover{border-color:var(--ac);box-shadow:0 6px 20px rgba(20,86,184,.12);transform:translateY(-2px)}
.post b{display:block;font-size:18px;line-height:1.5;margin:8px 0 6px}.post span.d{display:block;color:var(--sub);font-size:14.5px;line-height:1.65}
.pill{display:inline-block;background:var(--ac2);color:var(--ac);font-size:12.5px;font-weight:700;padding:2px 10px;border-radius:99px}
.date{display:block;margin-top:12px;color:#5a6672;font-size:13.5px}
.more{display:inline-block;margin-top:18px;font-weight:700;text-decoration:none}
.svc{display:flex;gap:16px;align-items:center;border:1px solid var(--line);border-radius:14px;padding:20px;background:#fff;transition:.15s}.svc:hover{border-color:var(--ac);box-shadow:0 6px 20px rgba(20,86,184,.12)}
.svc img{width:52px;height:52px;border-radius:22%}.svc b{font-size:18px}.svc p{margin:2px 0 6px;color:var(--sub);font-size:15px}
.toc{background:var(--bg);border:1px solid var(--line);border-radius:12px;padding:14px 18px;margin:18px 0 8px;font-size:15px}
.toc b{display:block;margin-bottom:4px}.toc ol{margin:0;padding-left:20px}.toc a{text-decoration:none}
.sum{background:var(--ac2);border-radius:12px;padding:14px 18px;margin:16px 0;font-size:16px}.sum b{color:var(--ac)}
.chips{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 22px}.chips a{padding:6px 14px;border:1px solid var(--line);border-radius:99px;text-decoration:none;color:var(--sub);font-size:14.5px;font-weight:600}.chips a.on{background:var(--ac);border-color:var(--ac);color:#fff}
.rel{margin-top:44px;padding-top:8px;border-top:1px solid var(--line)}.rel h2{font-size:20px;margin:22px 0 14px}
.src{margin-top:40px;padding-top:16px;border-top:1px solid var(--line);color:var(--sub);font-size:14px}
.draft{background:#fff3cd;padding:2px 8px;border-radius:6px;font-size:13px;margin-left:8px}
footer{background:#10202b;color:#a9b6c2;margin-top:56px;font-size:14px}footer .wrap{padding-top:32px;padding-bottom:32px}
footer a{color:#d3dde6;text-decoration:none;margin-right:14px}footer b{color:#fff;font-size:17px}
@media(max-width:560px){.hero h1{font-size:32px}.hero .wrap{padding-top:48px;padding-bottom:44px}nav.top{gap:10px;font-size:13px;overflow-x:auto;scrollbar-width:none;min-width:0}nav.top a{white-space:nowrap}}
@media(max-width:900px){.hd div{gap:12px}nav.top{overflow-x:auto;scrollbar-width:none;min-width:0;gap:14px}nav.top a{white-space:nowrap}}
`;

function layout(opts: { title: string; description: string; canonical: string; body: string; jsonLd?: object; noindex?: boolean; ogType?: string; wide?: boolean }): string {
  const t = escapeHtml(opts.title);
  const d = escapeHtml(opts.description);
  const ld = opts.jsonLd ? `<script type="application/ld+json">${JSON.stringify(opts.jsonLd).replace(/</g, "\\u003c")}</script>` : "";
  return `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${t}</title><meta name="description" content="${d}">
<meta name="google-site-verification" content="q488bxxFjQaUip4Kl15ggezdNHRj0fXomMjHrNK6XMI"><meta name="naver-site-verification" content="fad8b8138ae726588a58b8ef5695681ce037eabb"><meta name="naver-site-verification" content="60c99f5a4ecb2d8158e42de755c89b6f720ea74a">
<link rel="icon" href="/gmr-logo.jpg"><link rel="canonical" href="${opts.canonical}"><link rel="alternate" type="application/rss+xml" title="GMR 블로그" href="${BASE}/rss.xml">${opts.noindex ? '<meta name="robots" content="noindex">' : ""}
<meta property="og:type" content="${opts.ogType || "website"}"><meta property="og:locale" content="ko_KR"><meta property="og:title" content="${t}"><meta property="og:description" content="${d}"><meta property="og:url" content="${opts.canonical}">
<style>${CSS}</style>${ld}</head><body>
<div class="hd"><div><a class="logo" href="/"><img src="/gmr-logo.jpg" alt="GMR" width="34" height="34">GMR</a><nav class="top"><a href="${BASE}">블로그</a><a href="/calc">계산기</a><a href="/benefits">혜택 찾기</a><a href="/world">세계 순위</a><a href="/korea">동네 통계</a><a href="/#services">서비스</a><a href="/about">소개</a><a href="/contact">문의</a></nav></div></div>
${opts.wide ? opts.body : `<main>${opts.body}</main>`}
<footer><div class="wrap"><b>GMR</b> · Global Market Radar<br>글마다 확인한 날짜와 출처를 적습니다. 내용이 바뀌면 글을 고치거나 내립니다.<br><br><a href="/about">소개</a><a href="/contact">문의</a><a href="/privacy">개인정보처리방침</a><a href="/terms">이용약관</a></div></footer>
</body></html>`;
}

function send(res: Response, status: number, html: string) {
  res.status(status).setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", PREVIEW ? "no-store" : "public, max-age=300");
  res.send(html);
}

function withHeadingIds(html: string): { html: string; toc: { id: string; text: string }[] } {
  const toc: { id: string; text: string }[] = [];
  const out = html.replace(/<h2>([\s\S]*?)<\/h2>/g, (_m, inner: string) => {
    const id = `s${toc.length + 1}`;
    toc.push({ id, text: inner.replace(/<[^>]+>/g, "") });
    toc[toc.length - 1].text = toc[toc.length - 1].text.replace(/&#39;|&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&"); // 제목은 이미 HTML 문자로 바뀌어 있어 목차에서 두 번 바뀌지 않게 되돌림
    return `<h2 id="${id}">${inner}</h2>`;
  });
  return { html: out, toc };
}

function chips(active: string): string {
  const all = [["", "전체", BASE], ...Object.entries(PILLARS).map(([k, v]) => [k, v, `${BASE}/topic/${k}`])];
  return `<div class="chips">${all.map(([k, v, h]) => `<a href="${h}"${k === active ? ' class="on"' : ""}>${v}</a>`).join("")}</div>`;
}

export function registerBlog(app: Express) {
  const skipOnCardlogueHost = (req: Request) => req.hostname === CARDLOGUE_ONLY_HOST;

  registerCalc(app, { layout, send, skip: skipOnCardlogueHost, site: SITE });
  registerBenefits(app, { layout, send, skip: skipOnCardlogueHost, site: SITE });
  registerWorld(app, { layout, send, skip: skipOnCardlogueHost, site: SITE });
  registerKorea(app, { layout, send, skip: skipOnCardlogueHost, site: SITE });
  registerPopular(app, { layout, send, skip: skipOnCardlogueHost, site: SITE });

  const recent = () => loadPosts().filter((p) => !p.draft).slice(0, 6);
  const postItems = (ps: Post[]) =>
    ps.map((p) => `<a class="post" href="${BASE}/${p.slug}"><span class="pill">${PILLARS[p.pillar] || "생활 정보"}</span><b>${escapeHtml(p.title)}</b><span class="d">${escapeHtml(p.description)}</span><span class="date">${p.date}</span></a>`).join("");

  app.get("/", (req, res, next) => {
    if (skipOnCardlogueHost(req)) return next();
    const ps = recent();
    const body = `<section class="hero"><div class="wrap"><span class="tag">공식 자료로 확인합니다</span><h1>제도와 숫자,<br>원문까지 확인해서 쉽게 풀어 드립니다</h1><p>달라지는 제도·지원금, 숫자로 보는 생활, AI 사용법을 법령과 공식 통계로 확인해 정리합니다.</p><a class="btn" href="${BASE}">최신 글 보기</a><a class="btn2" href="/calc">계산기 바로가기</a><a class="btn2" href="/benefits">정부 혜택 찾기</a></div></section>
<div class="wrap"><a class="bnr" href="/benefits"><b>내게 맞는 정부 혜택·지원사업 찾기</b><span class="d">정부24 보조금24와 기업마당 공개 데이터 1만 건 이상을 대상·분야·지역으로 거릅니다. 개인·가구, 소상공인·창업 모두 이용할 수 있어요.</span><span class="go">혜택 찾으러 가기 →</span></a></div>
<div class="wrap" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:0 16px"><a class="bnr" href="/world"><b>세계 속 한국, 숫자로 보기</b><span class="d">세계은행·UNDP 지표로 한국이 세계 몇 위인지, 해마다 어떻게 바뀌었는지 순위 경주·지도로 봅니다.</span><span class="go">세계 순위 보러 가기 →</span></a><a class="bnr" href="/korea"><b>우리 동네 통계 지도</b><span class="d">출산율·고령인구 비율·1인 가구 같은 국가 통계로 우리 동네가 전국 몇 위인지 확인합니다.</span><span class="go">동네 통계 보러 가기 →</span></a></div>
<div class="wrap"><div class="cols">
<section class="sec"><h2>최근 글</h2>${ps.length ? `<div class="grid" style="grid-template-columns:1fr">${postItems(ps.slice(0, 3))}</div><a class="more" href="${BASE}">글 전체 보기 →</a>` : "<p>준비 중입니다.</p>"}</section>
<section class="sec"><h2>계산기</h2><div class="grid" style="grid-template-columns:1fr">${CALC_LIST.filter((c) => c.featured).map((c) => calcCard(c)).join("")}</div><a class="more" href="/calc">계산기 전체 보기 (${CALC_LIST.length}개) →</a></section>
</div>
<section class="sec" id="services"><h2>서비스</h2><a class="svc" href="/cardlogue" style="text-decoration:none;color:inherit"><img src="/cardlogue-icon.png" alt="Cardlogue"><div><b>Cardlogue</b><p>명함을 찍으면 AI가 정리해 주는 명함 스캐너, 팀 명함첩.</p><span class="more" style="margin:0">Cardlogue 알아보기 →</span></div></a></section>
<section class="sec" style="margin-top:8px"><h2>자주 찾는 주제</h2><div class="chips"><a href="/calc/severance-pay">퇴직금</a><a href="/calc/leave-days">연차휴가</a><a href="/calc/unemployment-benefit">실업급여</a><a href="/calc/weekly-holiday-pay">주휴수당</a><a href="/calc/inheritance-tax">상속세</a><a href="/calc/gift-tax">증여세</a><a href="/calc/parental-leave-pay">육아휴직급여 계산</a><a href="/benefits/i/gSSE000000170">기초연금</a><a href="/benefits/i/g105100000001">근로·자녀장려금</a><a href="/benefits/i/g161300000099">청년월세 지원</a><a href="/benefits/i/g135200000120">아동수당</a><a href="/benefits/i/g336000000096">주거급여</a></div></section>
<section class="sec"><h2>GMR은 어떤 곳인가요?</h2><p>GMR은 생활에 필요한 제도와 숫자를 법령·공식 통계로 확인해 정리하고, 그 근거로 계산기와 앱 서비스를 만듭니다. 글마다 확인한 자료와 날짜를 적습니다. <a href="/about">자세히 보기</a></p></section></div>`;
    send(res, 200, layout({ title: "GMR — 공식 자료로 확인한 제도·숫자·AI 사용법", description: "제도·지원금, 숫자로 보는 생활, AI 사용법을 공식 자료로 확인해 정리하는 블로그와 The Navy의 앱 서비스.", canonical: `${SITE}/`, body, wide: true, jsonLd: { "@context": "https://schema.org", "@type": "Organization", name: "GMR", alternateName: "Global Market Radar", url: SITE, logo: `${SITE}/navy-icon.png`, email: EMAIL } }));
  });

  app.get("/about", (req, res, next) => {
    if (skipOnCardlogueHost(req)) return next();
    const body = `<h1>소개</h1><p>GMR(Global Market Radar)은 앱과 웹 서비스를 운영하고, 생활에 필요한 제도와 숫자를 쉽게 정리하는 정보 블로그를 함께 운영합니다.</p>
<h2>블로그는 어떻게 쓰나요?</h2><p>법령은 국가법령정보센터 원문, 통계는 공공기관 자료로 확인한 내용만 씁니다. 글마다 확인한 자료와 날짜를 적고, 확인하지 못한 내용은 싣지 않습니다. 개인 사정에 대한 조언이 아니라 공식 안내를 쉽게 풀어 쓴 정리이므로, 실제 판단은 해당 기관이나 전문가에게 확인하세요. 잘못된 내용을 발견하면 <a href="/contact">문의</a>로 알려 주세요. 확인 후 고치거나 내립니다.</p>
<h2>서비스</h2><p><a href="/cardlogue">Cardlogue</a> — 명함을 찍으면 AI가 정리해 주는 명함 스캐너와 팀 명함첩.</p>`;
    send(res, 200, layout({ title: "소개 | GMR", description: "GMR이 운영하는 서비스와 블로그의 운영 원칙을 소개합니다.", canonical: `${SITE}/about`, body }));
  });

  app.get("/contact", (req, res, next) => {
    if (skipOnCardlogueHost(req)) return next();
    const body = `<h1>문의</h1><p>질문, 글 정정 요청, 협업 제안 모두 아래 이메일로 보내 주세요.</p><p><a href="mailto:${EMAIL}">${EMAIL}</a></p>`;
    send(res, 200, layout({ title: "문의 | GMR", description: "GMR 문의 방법: 질문, 글 정정 요청, 협업 제안.", canonical: `${SITE}/contact`, body }));
  });

  app.get([BASE, `${BASE}/`], (req, res, next) => {
    if (skipOnCardlogueHost(req)) return next();
    const posts = loadPosts();
    const body = `<h1>블로그</h1><p class="meta" style="margin-bottom:24px">제도·지원금, 숫자로 보는 생활, AI 사용법을 공식 자료로 확인해 정리합니다.</p>${chips("")}${
      posts.length ? `<div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(min(100%,520px),1fr))">${postItems(posts)}</div>` : "<p>준비 중입니다.</p>"
    }`;
    send(
      res,
      200,
      layout({
        title: "블로그 | GMR",
        description: "제도·지원금, 숫자로 보는 생활, AI 사용법을 공식 자료로 확인해 정리합니다.",
        canonical: `${SITE}${BASE}`,
        body,
        noindex: posts.length === 0,
      }),
    );
  });

  app.get(`${BASE}/topic/:pillar`, (req, res, next) => {
    if (skipOnCardlogueHost(req)) return next();
    const key = req.params.pillar;
    const label = PILLARS[key];
    if (!label) return next();
    const posts = loadPosts().filter((p) => p.pillar === key);
    const body = `<h1>${label}</h1><p class="meta" style="margin-bottom:18px">${label} 주제의 글 모음입니다.</p>${chips(key)}${
      posts.length ? `<div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(min(100%,520px),1fr))">${postItems(posts)}</div>` : "<p>준비 중입니다.</p>"
    }`;
    send(res, 200, layout({ title: `${label} | GMR 블로그`, description: `${label} 주제의 글 모음`, canonical: `${SITE}${BASE}/topic/${key}`, body, noindex: posts.length === 0 }));
  });

  app.get(`${BASE}/rss.xml`, (req, res, next) => {
    if (skipOnCardlogueHost(req)) return next();
    const posts = loadPosts().filter((p) => !p.draft).slice(0, 30);
    const items = posts
      .map((p) => `<item><title>${escapeHtml(p.title)}</title><link>${SITE}${BASE}/${p.slug}</link><guid>${SITE}${BASE}/${p.slug}</guid><pubDate>${new Date(p.date + "T09:00:00+09:00").toUTCString()}</pubDate><description>${escapeHtml(p.description)}</description></item>`)
      .join("");
    res.type("application/rss+xml").send(`<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>GMR 블로그</title><link>${SITE}${BASE}</link><description>제도·지원금, 숫자로 보는 생활, AI 사용법을 공식 자료로 확인해 정리합니다.</description><language>ko</language>${items}</channel></rss>`);
  });

  app.get(`${BASE}/:slug`, (req, res, next) => {
    if (skipOnCardlogueHost(req)) return next();
    const post = loadPosts().find((p) => p.slug === req.params.slug);
    if (!post) {
      return send(
        res,
        404,
        layout({ title: "글을 찾을 수 없습니다", description: "", canonical: `${SITE}${BASE}`, noindex: true, body: `<h1>글을 찾을 수 없습니다</h1><p><a href="${BASE}">블로그 목록으로</a></p>` }),
      );
    }
    const url = `${SITE}${BASE}/${post.slug}`;
    const { html: bodyHtml, toc } = withHeadingIds(post.html);
    const summary = post.description ? `<div class="sum"><b>한 줄 요약</b><br>${escapeHtml(post.description)}</div>` : "";
    const tocHtml = toc.length >= 3 ? `<nav class="toc"><b>목차</b><ol>${toc.map((t) => `<li><a href="#${t.id}">${escapeHtml(t.text)}</a></li>`).join("")}</ol></nav>` : "";
    const others = loadPosts().filter((p) => !p.draft && p.slug !== post.slug);
    const related = [...others.filter((p) => p.pillar === post.pillar), ...others.filter((p) => p.pillar !== post.pillar)].slice(0, 3);
    const relHtml = related.length ? `<section class="rel"><h2>같이 보면 좋은 글</h2><div class="grid" style="grid-template-columns:1fr">${postItems(related)}</div></section>` : "";
    const body = `<article><span class="pill">${PILLARS[post.pillar] || "생활 정보"}</span><h1>${escapeHtml(post.title)}${post.draft ? '<span class="draft">초안</span>' : ""}</h1><div class="meta">${post.date}${
      post.updated !== post.date ? ` (수정 ${post.updated})` : ""
    }</div>${summary}${tocHtml}${bodyHtml}</article>${relHtml}<p><a href="${BASE}">← 블로그 목록</a></p>`;
    send(
      res,
      200,
      layout({
        title: `${post.title} | GMR`,
        description: post.description,
        canonical: url,
        body,
        ogType: "article",
        noindex: post.draft,
        jsonLd: {
          "@context": "https://schema.org",
          "@type": "Article",
          headline: post.title,
          description: post.description,
          inLanguage: "ko",
          datePublished: post.date,
          dateModified: post.updated,
          mainEntityOfPage: url,
          author: { "@type": "Organization", name: "GMR" },
          publisher: { "@type": "Organization", name: "GMR", url: SITE },
        },
      }),
    );
  });

  // Separate from /sitemap.xml on purpose; submit this one in Search Console.
  app.get("/blog-sitemap.xml", (req, res, next) => {
    if (skipOnCardlogueHost(req)) return next();
    const posts = loadPosts().filter((p) => !p.draft);
    const urls = [
      `  <url><loc>${SITE}/</loc></url>`,
      `  <url><loc>${SITE}/about</loc></url>`,
      `  <url><loc>${SITE}/contact</loc></url>`,
      `  <url><loc>${SITE}/calc</loc></url>`,
      `  <url><loc>${SITE}/calc/inheritance-tax</loc></url>`,
      `  <url><loc>${SITE}/calc/severance-pay</loc></url>`,
      `  <url><loc>${SITE}/calc/leave-days</loc></url>`,
      `  <url><loc>${SITE}/calc/gift-tax</loc></url>`,
      `  <url><loc>${SITE}/calc/unemployment-benefit</loc></url>`,
      `  <url><loc>${SITE}/calc/weekly-holiday-pay</loc></url>`,
      `  <url><loc>${SITE}/calc/parental-leave-pay</loc></url>`,
      `  <url><loc>${SITE}/calc/holiday-leave</loc></url>`,
      `  <url><loc>${SITE}/calc/tax-calendar</loc></url>`,
      `  <url><loc>${SITE}/world</loc></url>`,
      `  <url><loc>${SITE}/world/map</loc></url>`,
      `  <url><loc>${SITE}/world/rank</loc></url>`,
      `  <url><loc>${SITE}/world/compare</loc></url>`,
      `  <url><loc>${SITE}/world/race</loc></url>`,
      `  <url><loc>${SITE}/world/bump</loc></url>`,
      `  <url><loc>${SITE}/world/motion</loc></url>`,
      `  <url><loc>${SITE}/en/world</loc></url>`,
      `  <url><loc>${SITE}/en/world/race</loc></url>`,
      `  <url><loc>${SITE}/en/world/bump</loc></url>`,
      `  <url><loc>${SITE}/en/world/motion</loc></url>`,
      `  <url><loc>${SITE}/en/world/compare</loc></url>`,
      `  <url><loc>${SITE}/korea</loc></url>`,
      posts.length ? `  <url><loc>${SITE}${BASE}</loc></url>` : "",
      ...Object.keys(PILLARS).filter((k) => posts.some((p) => p.pillar === k)).map((k) => `  <url><loc>${SITE}${BASE}/topic/${k}</loc></url>`),
      ...posts.map((p) => `  <url><loc>${SITE}${BASE}/${p.slug}</loc><lastmod>${p.updated}</lastmod></url>`),
    ]
      .filter(Boolean)
      .join("\n");
    res.type("application/xml").send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`);
  });
}
