import { db, json } from "../../_lib/db.js";
const str = (v, n) => String(v ?? "").trim().slice(0, n);
export async function onRequestGet({ env }) {
  const { results } = await (await db(env)).prepare("SELECT id, data, updated, img IS NOT NULL AS has FROM products ORDER BY updated DESC").all();
  return json(results.map(r => ({ ...JSON.parse(r.data), id: r.id, img: r.has ? `/api/image/${r.id}?v=${r.updated}` : "" })));
}
export async function onRequestPost({ request, env }) {
  const b = await request.json();
  const price = Math.round(Number(b.price));
  if (!str(b.name, 120) || !(price > 0)) return json({ error: "Add a name and a selling price." }, 400);
  const id = /^[\w-]{1,40}$/.test(b.id || "") ? b.id : "p" + crypto.randomUUID().slice(0, 12);
  const link = str(b.link, 500);
  const data = {
    name: str(b.name, 120), brand: str(b.brand, 60), cat: str(b.cat, 20), desc: str(b.desc, 300), price,
    eta: /^\d{4}-\d\d-\d\d$/.test(b.eta) ? b.eta : "", cost: str(b.cost, 20), cur: str(b.cur, 3),
    link: /^https:\/\//.test(link) ? link : "", opts: [].concat(b.opts || []).slice(0, 60).map(o => ({ n: str(o.n, 60), ok: !!o.ok })).filter(o => o.n), hue: Number(b.hue) % 4 || 0
  };
  const img = str(b.img, 700000);
  if (img && !/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(img)) return json({ error: "That photo could not be saved." }, 400);
  await (await db(env)).prepare("INSERT INTO products (id, data, img, updated) VALUES (?1, ?2, ?3, ?4) ON CONFLICT(id) DO UPDATE SET data = ?2, img = COALESCE(?3, img), updated = ?4")
    .bind(id, JSON.stringify(data), img || null, Date.now()).run();
  return json({ id });
}
export async function onRequestDelete({ request, env }) {
  const { id } = await request.json();
  await (await db(env)).prepare("DELETE FROM products WHERE id = ?").bind(String(id)).run();
  return json({ ok: true });
}
