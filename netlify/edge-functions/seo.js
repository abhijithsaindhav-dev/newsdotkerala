// Search-engine pages for news dot kerala.
// Stories live as JSON on the repo's "stories" branch (no redeploy per day), so this edge
// function builds real, crawlable HTML for every story, section and the home page, plus
// sitemap.xml, news-sitemap.xml (Google News) and feed.xml (RSS), from that JSON at request time.

const udec=x=>{try{return decodeURIComponent(x)}catch(e){return x}};
const DATA = "https://raw.githubusercontent.com/abhijithsaindhav-dev/newsdotkerala/stories/data/";
const SITE = "https://newsdotkerala.online";
const NAME = "news dot kerala";
const TAGLINE = "കേരളത്തിന്റെ ന്യൂസ് പോയിന്റ്";
const HOME_DESC = "news dot kerala – കേരളം, ദേശീയം, പ്രവാസം, ലോകം, ബിസിനസ്, സിനിമ, കായികം: മലയാളത്തിൽ പ്രധാന വാർത്തകൾ.";
const CATS = { kerala: "കേരളം", national: "ദേശീയം", gulf: "പ്രവാസം", world: "ലോകം", business: "ബിസിനസ്", cinema: "സിനിമ", iffk: "IFFK", sports: "കായികം" };
const ML = ["ജനുവരി", "ഫെബ്രുവരി", "മാർച്ച്", "ഏപ്രിൽ", "മേയ്", "ജൂൺ", "ജൂലൈ", "ഓഗസ്റ്റ്", "സെപ്റ്റംബർ", "ഒക്ടോബർ", "നവംബർ", "ഡിസംബർ"];

const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const json = (v) => JSON.stringify(v).replace(/</g, "\\u003c");
const storyUrl = (s) => `${SITE}/news/${encodeURIComponent(s.id)}`;
// "time" (HH:MM, IST) is set by the runs; older stories without it came from the 6 AM run
const iso = (s) => `${s.date}T${/^\d\d:\d\d$/.test(s.time || "") ? s.time : "06:00"}:00+05:30`;
const dLong = (s) => { const [y, m, d] = String(s.date || "").split("-").map(Number); return m ? `${d} ${ML[m - 1]} ${y}` : ""; };
const imgUrl = (s, w) => {
  const i = s.img || {};
  if (i.url) return i.url;
  if (!i.f) return "";
  const name = i.f.split("/").pop();
  return `https://upload.wikimedia.org/wikipedia/commons/thumb/${i.f.split("/").map(x=>encodeURIComponent(udec(x))).join("/")}/${w}px-${encodeURIComponent(udec(name))}`;
};

async function getJSON(path) {
  try {
    const r = await fetch(DATA + path, { headers: { "User-Agent": "newsdotkerala-edge" } });
    return r.ok ? await r.json() : null;
  } catch { return null; }
}
const clean = (d) => (Array.isArray(d) ? d : d?.stories || []).filter((s) => s && s.id && s.title)
  .sort((a, b) => String(b.date).localeCompare(String(a.date)) || String(b.time || "").localeCompare(String(a.time || "")) || String(a.id).localeCompare(String(b.id)));
const latest = async () => clean(await getJSON("latest.json"));
const monthKeys = () => { // this month and the previous one, YYYY-MM
  const now = new Date(Date.now() + 5.5 * 3600e3);
  const prev = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));
  const k = (d) => `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
  return [k(now), k(prev)];
};
async function findStory(id, list) {
  const hit = list.find((s) => s.id === id);
  if (hit) return hit;
  const m = /^(\d{4})(\d{2})\d{2}-\d+$/.exec(id);
  if (!m) return null;
  return clean(await getJSON(`archive/${m[1]}-${m[2]}.json`)).find((s) => s.id === id) || null;
}

// ---------- head tags ----------
function head({ title, desc, url, image, type = "website", extra = "" }) {
  return `<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${esc(url)}">
<meta name="robots" content="index,follow,max-image-preview:large,max-snippet:-1">
<meta property="og:site_name" content="${NAME}">
<meta property="og:locale" content="ml_IN">
<meta property="og:type" content="${type}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${esc(url)}">
<meta property="og:image" content="${esc(image || SITE + "/og-default.png")}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(desc)}">
<meta name="twitter:image" content="${esc(image || SITE + "/og-default.png")}">
<link rel="alternate" type="application/rss+xml" title="${NAME}" href="${SITE}/feed.xml">
${extra}`;
}
const publisher = { "@type": "NewsMediaOrganization", name: NAME, url: SITE + "/", logo: { "@type": "ImageObject", url: SITE + "/logo.png", width: 512, height: 512 } };
const ld = (o) => `<script type="application/ld+json">${json(o)}</script>`;

// ---------- server-rendered bodies (replaced by the page script once it loads) ----------
const listLinks = (l) => `<ul class="ssr-list">${l.map((s) => `<li><a href="/news/${encodeURIComponent(s.id)}"><span class="cat">${esc(CATS[s.cat] || "")}</span> <strong>${esc(s.title)}</strong></a>${s.dek ? `<p>${esc(s.dek)}</p>` : ""}</li>`).join("")}</ul>`;
function storyBody(s) {
  const i = s.img || {};
  const u = imgUrl(s, 960);
  return `<div class="wrap"><article class="story">
<div class="crumb"><a href="/">ഹോം</a> / <a href="/section/${esc(s.cat)}">${esc(CATS[s.cat] || "")}</a></div>
<h1>${esc(s.title)}</h1>${s.dek ? `<p class="dek">${esc(s.dek)}</p>` : ""}
<div class="by"><div><strong>ന്യൂസ് ഡോട്ട് കേരള ഡെസ്ക്</strong><span class="meta">${s.place ? esc(s.place) + " · " : ""}<time datetime="${esc(iso(s))}">${esc(dLong(s))}</time></span></div></div>
${u ? `<div class="art art-${esc(s.cat)}"><img src="${esc(u)}" alt="${esc(s.title)}" referrerpolicy="no-referrer"></div>${i.by ? `<p class="cap">ചിത്രം (പ്രതീകാത്മകം): ${esc(i.by)}${i.lic ? " / " + esc(i.lic) : ""}</p>` : ""}` : ""}
<div class="body">${(s.body || []).map((p, n) => `<p>${n === 0 && s.place ? `<span class="dl">${esc(s.place)}: </span>` : ""}${esc(p)}</p>`).join("")}</div>
</article></div>`;
}

async function page(context, req, { status = 200, headHtml, bodyHtml, boot }) {
  const r = await fetch(new URL("/index.html", req.url));
  let html = await r.text();
  // replacer functions, so "$" in story text is never read as a replacement pattern
  html = html.replace(/<title>[\s\S]*?<\/title>\s*<meta name="description"[^>]*>/, () => headHtml);
  html = html.replace('<main id="main"></main>', () => `<main id="main">${bodyHtml}</main>${boot ? `<script>window.__BOOT=${json(boot)}</script>` : ""}`);
  return new Response(html, {
    status,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "public, max-age=0, must-revalidate",
      "netlify-cdn-cache-control": "public, s-maxage=300, stale-while-revalidate=900",
    },
  });
}

// ---------- XML ----------
const xml = (body, type = "application/xml") => new Response(`<?xml version="1.0" encoding="UTF-8"?>\n${body}`, {
  headers: { "content-type": `${type}; charset=utf-8`, "netlify-cdn-cache-control": "public, s-maxage=600, stale-while-revalidate=1800" },
});
async function allStories(list) {
  const seen = new Set(list.map((s) => s.id));
  const out = [...list];
  for (const k of monthKeys()) for (const s of clean(await getJSON(`archive/${k}.json`))) if (!seen.has(s.id)) { seen.add(s.id); out.push(s); }
  return out;
}

export default async (req, context) => {
  const url = new URL(req.url);
  if (url.hostname === "newsdotkerala.netlify.app") return Response.redirect(SITE + url.pathname + url.search, 301);
  const path = url.pathname.replace(/\/+$/, "") || "/";
  const list = await latest();

  if (path === "/sitemap.xml") {
    const all = await allStories(list);
    const newest = list[0]?.date || new Date().toISOString().slice(0, 10);
    const urls = [`<url><loc>${SITE}/</loc><lastmod>${newest}</lastmod><changefreq>hourly</changefreq><priority>1.0</priority></url>`,
      ...Object.keys(CATS).map((c) => `<url><loc>${SITE}/section/${c}</loc><lastmod>${newest}</lastmod><changefreq>hourly</changefreq><priority>0.8</priority></url>`),
      ...all.map((s) => `<url><loc>${esc(storyUrl(s))}</loc><lastmod>${esc(s.date)}</lastmod>${imgUrl(s, 1200) ? `<image:image><image:loc>${esc(imgUrl(s, 1200))}</image:loc></image:image>` : ""}</url>`)];
    return xml(`<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${urls.join("\n")}\n</urlset>`);
  }
  if (path === "/news-sitemap.xml") { // Google News: only the last 2 days
    const cutoff = new Date(Date.now() - 2 * 86400e3 + 5.5 * 3600e3).toISOString().slice(0, 10);
    const recent = list.filter((s) => String(s.date) >= cutoff);
    return xml(`<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">\n${recent.map((s) =>
      `<url><loc>${esc(storyUrl(s))}</loc><news:news><news:publication><news:name>${NAME}</news:name><news:language>ml</news:language></news:publication><news:publication_date>${esc(iso(s))}</news:publication_date><news:title>${esc(s.title)}</news:title></news:news></url>`).join("\n")}\n</urlset>`);
  }
  if (path === "/feed.xml") {
    const items = list.slice(0, 50).map((s) => `<item><title>${esc(s.title)}</title><link>${esc(storyUrl(s))}</link><guid isPermaLink="true">${esc(storyUrl(s))}</guid><pubDate>${new Date(iso(s)).toUTCString()}</pubDate><category>${esc(CATS[s.cat] || s.cat)}</category><description>${esc(s.dek || "")}</description></item>`).join("\n");
    return xml(`<rss version="2.0"><channel><title>${NAME}</title><link>${SITE}/</link><description>${esc(TAGLINE)}</description><language>ml</language>\n${items}\n</channel></rss>`, "application/rss+xml");
  }

  let m = /^\/news\/([^/]+)$/.exec(path);
  if (m) {
    const id = decodeURIComponent(m[1]);
    const s = await findStory(id, list);
    if (!s) {
      return page(context, req, { status: 404, headHtml: head({ title: `വാർത്ത കണ്ടെത്താനായില്ല | ${NAME}`, desc: HOME_DESC, url: SITE + "/" }).replace('index,follow', 'noindex,follow'),
        bodyHtml: `<div class="wrap"><div class="story"><h1>ഈ വാർത്ത കണ്ടെത്താനായില്ല</h1><p class="dek"><a href="/">ഹോം പേജിലേക്ക് മടങ്ങുക →</a></p></div></div>` });
    }
    const image = imgUrl(s, 1200);
    const article = {
      "@context": "https://schema.org", "@type": "NewsArticle", mainEntityOfPage: storyUrl(s), url: storyUrl(s),
      headline: s.title.slice(0, 110), description: s.dek || "", inLanguage: "ml", articleSection: CATS[s.cat] || s.cat,
      datePublished: iso(s), dateModified: iso(s), ...(image ? { image: [image] } : {}),
      ...(s.place ? { contentLocation: { "@type": "Place", name: s.place } } : {}),
      author: { "@type": "Organization", name: "news dot kerala desk", url: SITE + "/" }, publisher,
      articleBody: (s.body || []).join("\n\n"),
    };
    const crumbs = { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "ഹോം", item: SITE + "/" },
      { "@type": "ListItem", position: 2, name: CATS[s.cat] || s.cat, item: `${SITE}/section/${s.cat}` },
      { "@type": "ListItem", position: 3, name: s.title, item: storyUrl(s) }] };
    return page(context, req, {
      headHtml: head({ title: `${s.title} | ${NAME}`, desc: s.dek || s.title, url: storyUrl(s), image, type: "article",
        extra: `<meta property="article:published_time" content="${esc(iso(s))}">\n<meta property="article:section" content="${esc(CATS[s.cat] || s.cat)}">\n${ld(article)}\n${ld(crumbs)}` }),
      bodyHtml: storyBody(s), boot: { story: s },
    });
  }

  m = /^\/section\/([a-z]+)$/.exec(path);
  if (m && CATS[m[1]]) {
    const c = m[1], l = list.filter((s) => s.cat === c);
    return page(context, req, {
      headHtml: head({ title: `${CATS[c]} വാർത്തകൾ | ${NAME}`, desc: `${CATS[c]}: news dot kerala-യിലെ ഏറ്റവും പുതിയ മലയാളം വാർത്തകൾ.`, url: `${SITE}/section/${c}` }),
      bodyHtml: `<div class="wrap"><div class="phead"><h1>${esc(CATS[c])}</h1></div>${listLinks(l)}</div>`,
    });
  }

  if (path === "/") {
    const site = { "@context": "https://schema.org", "@type": "WebSite", name: NAME, alternateName: "ന്യൂസ് ഡോട്ട് കേരള", url: SITE + "/", inLanguage: "ml", publisher };
    return page(context, req, {
      headHtml: head({ title: `${NAME} – ${TAGLINE}`, desc: HOME_DESC, url: SITE + "/", extra: ld(site) }),
      bodyHtml: `<div class="wrap"><h1 class="ssr-h">${NAME} – ${esc(TAGLINE)}</h1>${listLinks(list.slice(0, 40))}</div>`,
    });
  }
  return context.next();
};

export const config = {
  path: ["/", "/news/*", "/section/*", "/sitemap.xml", "/news-sitemap.xml", "/feed.xml"],
  cache: "manual",
};
