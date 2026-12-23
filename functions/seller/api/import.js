import { json } from "../../_lib/db.js";
// Sites whose terms bar automated reading: entered by hand.
const MANUAL = ["selkirk.com"];
const UA = "USPHPadalaImporter/1.0 (+https://usph.app)";
class Refused extends Error {}

function check(u) {
  const url = new URL(u);
  const h = url.hostname.toLowerCase();
  if (url.protocol !== "https:" || !h.includes(".") || /^[\d.]+$/.test(h) || h.includes(":")) throw new Refused("Paste a normal https:// product link.");
  if (MANUAL.some(d => h === d || h.endsWith("." + d))) throw new Refused("This store's terms don't allow automatic reading. Type the details in yourself.");
  return url;
}
async function get(u, max, accept) {
  let url = check(u);
  for (let i = 0; i < 5; i++) {
    const r = await fetch(url.href, { redirect: "manual", headers: { "user-agent": UA, accept, "accept-language": "en-US,en" }, signal: AbortSignal.timeout(10000) });
    if (r.status >= 300 && r.status < 400 && r.headers.get("location")) { url = check(new URL(r.headers.get("location"), url).href); continue; }
    if (!r.ok) throw new Refused(`The store did not let us read that page (error ${r.status}).`);
    const chunks = []; let size = 0;
    for await (const c of r.body) { size += c.length; if (size > max) throw new Refused("That page or photo is too large."); chunks.push(c); }
    const bytes = new Uint8Array(size); let at = 0; for (const c of chunks) { bytes.set(c, at); at += c.length; }
    return { bytes, url, type: (r.headers.get("content-type") || "").split(";")[0] };
  }
  throw new Refused("The link redirects too many times.");
}
const ent = s => String(s ?? "").replace(/&(#x?[0-9a-f]+|amp|lt|gt|quot|apos|nbsp);/gi, (m, e) => {
  if (e[0] !== "#") return { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " }[e.toLowerCase()];
  const n = e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : +e.slice(1);
  return n <= 0x10ffff ? String.fromCodePoint(n) : m;
});
const clean = s => ent(ent(s).replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim();

export function extract(html) {
  const metas = {};
  for (const tag of html.match(/<meta\b[^>]*>/gi) || []) {
    const a = {}; for (const m of tag.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) a[m[1].toLowerCase()] = m[2] ?? m[3];
    const k = a.property || a.name || a.itemprop; if (k && a.content && !metas[k]) metas[k] = ent(a.content);
  }
  const nodes = [];
  const walk = x => { if (Array.isArray(x)) x.forEach(walk); else if (x && typeof x === "object") { nodes.push(x); walk(x["@graph"]); walk(x.mainEntity); } };
  for (const m of html.matchAll(/<script\b[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) { try { walk(JSON.parse(m[1])); } catch {} }
  const is = (n, t) => [].concat(n["@type"]).includes(t);
  const ld = nodes.find(n => is(n, "ProductGroup")) || nodes.find(n => is(n, "Product")) || {};
  const vars = [].concat(ld.hasVariant || []);
  const offer = [].concat(ld.offers || vars[0]?.offers || [])[0] || {};
  let img = [].concat(ld.image || vars[0]?.image || [])[0] || "";
  img = img.url || img.contentUrl || img;
  return {
    name: clean(ld.name || metas["og:title"] || html.match(/<title[^>]*>([^<]*)/i)?.[1]),
    brand: clean(ld.brand?.name || (typeof ld.brand === "string" ? ld.brand : "")),
    desc: clean(ld.description || metas["og:description"] || metas.description),
    price: String(offer.price || offer.lowPrice || [].concat(offer.priceSpecification || [])[0]?.price || metas["product:price:amount"] || metas["og:price:amount"] || metas.price || "").replace(/,/g, ""),
    cur: offer.priceCurrency || metas["product:price:currency"] || metas["og:price:currency"] || metas.priceCurrency || "",
    opts: vars.length > 1 ? vars.map(v => ({ n: clean(v.name || v.sku).replace(clean(ld.name), "").replace(/^[\s\-,|]+/, ""), ok: !/OutOfStock|SoldOut|Discontinued/i.test([].concat(v.offers || [])[0]?.availability || "") })) : [],
    image: typeof img === "string" && img ? ent(img) : metas["og:image"] || ""
  };
}

export async function onRequestPost({ request }) {
  try {
    const { url: link } = await request.json();
    const page = await get(link, 4e6, "text/html");
    const p = extract(new TextDecoder().decode(page.bytes));
    const handle = page.url.pathname.match(/\/products\/([^/]+)/);
    if (handle) try {
      const s = JSON.parse(new TextDecoder().decode((await get(page.url.origin + "/products/" + handle[1] + ".js", 2e6, "application/json")).bytes));
      const vs = s.variants || [], sel = page.url.searchParams.get("variant");
      const v = vs.find(x => String(x.id) === sel) || vs.find(x => x.available) || vs[0];
      p.name = s.title || p.name; p.brand = s.vendor || p.brand; p.desc = clean(s.description) || p.desc; p.image = p.image || s.featured_image || "";
      if (v && (sel || !p.price)) p.price = String(v.price / 100);
      if (vs.length > 1) p.opts = vs.map(x => ({ n: x.title, ok: !!x.available }));
    } catch {}
    let img = "";
    if (p.image) try {
      const i = await get(new URL(p.image, page.url).href.replace(/^http:/, "https:"), 3e6, "image/jpeg,image/png,image/webp");
      if (/^image\/(jpeg|png|webp|gif|avif)$/.test(i.type)) { let s = ""; for (let k = 0; k < i.bytes.length; k += 32768) s += String.fromCharCode(...i.bytes.subarray(k, k + 32768)); img = `data:${i.type};base64,${btoa(s)}`; }
    } catch {}
    delete p.image;
    if (!p.price && !p.brand && !img) return json({ error: "No product details found on that page. Type them in, or use the bookmark." }, 422);
    return json({ ...p, name: p.name.slice(0, 120), desc: p.desc.slice(0, 300), img, link: link });
  } catch (e) {
    return json({ error: e instanceof Refused ? e.message : "That link could not be read." }, 422);
  }
}
