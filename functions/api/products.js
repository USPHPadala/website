import { db, json } from "../_lib/db.js";
// Public list: supplier link and cost are never included.
export async function onRequestGet({ env }) {
  const { results } = await (await db(env)).prepare("SELECT id, data, updated, img IS NOT NULL AS has FROM products ORDER BY updated DESC").all();
  return json(results.map(r => { const { link, cost, cur, ...p } = JSON.parse(r.data); return { ...p, id: r.id, img: r.has ? `/api/image/${r.id}?v=${r.updated}` : "" }; }));
}
