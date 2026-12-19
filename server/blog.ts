import type { Express, Request, Response } from "express";
import fs from "fs";
import path from "path";
import { marked } from "marked";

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

const CSS = `
*{box-sizing:border-box}body{margin:0;font-family:-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR",sans-serif;color:#1b2430;background:#fff;line-height:1.8;font-size:17px}
a{color:#0a5bd3}header,footer{max-width:760px;margin:0 auto;padding:20px 20px}
header{display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #e6e9ee}
header a{color:#0b2a4a;text-decoration:none;font-weight:700}
main{max-width:760px;margin:0 auto;padding:28px 20px 60px}
h1{font-size:28px;line-height:1.4;margin:8px 0 12px}h2{font-size:22px;margin:40px 0 10px;line-height:1.4}h3{font-size:18px;margin:28px 0 6px}
.meta{color:#5b6675;font-size:14px;margin-bottom:24px}
table{border-collapse:collapse;width:100%;margin:18px 0;font-size:15px}th,td{border:1px solid #d9dee5;padding:9px 11px;text-align:left;vertical-align:top}th{background:#f3f6fa}
blockquote{margin:16px 0;padding:6px 16px;border-left:4px solid #0a5bd3;background:#f5f8fd;color:#334}
.src{margin-top:40px;padding-top:16px;border-top:1px solid #e6e9ee;color:#4b5565;font-size:14px}
ul.list{list-style:none;padding:0}ul.list li{padding:18px 0;border-bottom:1px solid #eef0f3}ul.list a{font-size:19px;font-weight:700;text-decoration:none;color:#0b2a4a}
ul.list p{margin:6px 0 0;color:#4b5565;font-size:15px}footer{color:#6b7686;font-size:13px;border-top:1px solid #e6e9ee}
.draft{background:#fff3cd;padding:2px 8px;border-radius:6px;font-size:13px;margin-left:8px}
`;

function layout(opts: { title: string; description: string; canonical: string; body: string; jsonLd?: object; noindex?: boolean; ogType?: string }): string {
  const t = escapeHtml(opts.title);
  const d = escapeHtml(opts.description);
  const ld = opts.jsonLd ? `<script type="application/ld+json">${JSON.stringify(opts.jsonLd).replace(/</g, "\\u003c")}</script>` : "";
  return `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${t}</title><meta name="description" content="${d}">
<link rel="canonical" href="${opts.canonical}">${opts.noindex ? '<meta name="robots" content="noindex">' : ""}
<meta property="og:type" content="${opts.ogType || "website"}"><meta property="og:locale" content="ko_KR"><meta property="og:title" content="${t}"><meta property="og:description" content="${d}"><meta property="og:url" content="${opts.canonical}">
<style>${CSS}</style>${ld}</head><body>
<header><a href="${BASE}">The Navy 블로그</a><span style="color:#6b7686;font-size:14px">공식 자료로 확인한 생활 정보</span></header>
<main>${opts.body}</main>
<footer>© The Navy · 글마다 확인한 날짜와 출처를 적습니다. 내용이 바뀌면 글을 고치거나 내립니다.<br><a href="/privacy">개인정보처리방침</a></footer>
</body></html>`;
}

function send(res: Response, status: number, html: string) {
  res.status(status).setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", PREVIEW ? "no-store" : "public, max-age=300");
  res.send(html);
}

export function registerBlog(app: Express) {
  const skipOnCardlogueHost = (req: Request) => req.hostname === CARDLOGUE_ONLY_HOST;

  app.get([BASE, `${BASE}/`], (req, res, next) => {
    if (skipOnCardlogueHost(req)) return next();
    const posts = loadPosts();
    const items = posts
      .map(
        (p) =>
          `<li><a href="${BASE}/${p.slug}">${escapeHtml(p.title)}</a>${p.draft ? '<span class="draft">초안</span>' : ""}<p>${escapeHtml(p.description)}</p><div class="meta">${p.date}</div></li>`,
      )
      .join("");
    const body = `<h1>블로그</h1><p class="meta">제도·지원금, 숫자로 보는 생활, AI 사용법을 공식 자료로 확인해 정리합니다.</p>${
      posts.length ? `<ul class="list">${items}</ul>` : "<p>준비 중입니다.</p>"
    }`;
    send(
      res,
      200,
      layout({
        title: "블로그 | The Navy",
        description: "제도·지원금, 숫자로 보는 생활, AI 사용법을 공식 자료로 확인해 정리합니다.",
        canonical: `${SITE}${BASE}`,
        body,
        noindex: posts.length === 0,
      }),
    );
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
    const body = `<article><h1>${escapeHtml(post.title)}${post.draft ? '<span class="draft">초안</span>' : ""}</h1><div class="meta">${post.date}${
      post.updated !== post.date ? ` (수정 ${post.updated})` : ""
    }</div>${post.html}</article><p><a href="${BASE}">← 블로그 목록</a></p>`;
    send(
      res,
      200,
      layout({
        title: `${post.title} | The Navy`,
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
          author: { "@type": "Organization", name: "The Navy" },
          publisher: { "@type": "Organization", name: "The Navy", url: SITE },
        },
      }),
    );
  });

  // Separate from /sitemap.xml on purpose; submit this one in Search Console.
  app.get("/blog-sitemap.xml", (req, res, next) => {
    if (skipOnCardlogueHost(req)) return next();
    const posts = loadPosts().filter((p) => !p.draft);
    const urls = [
      posts.length ? `  <url><loc>${SITE}${BASE}</loc></url>` : "",
      ...posts.map((p) => `  <url><loc>${SITE}${BASE}/${p.slug}</loc><lastmod>${p.updated}</lastmod></url>`),
    ]
      .filter(Boolean)
      .join("\n");
    res.type("application/xml").send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`);
  });
}
