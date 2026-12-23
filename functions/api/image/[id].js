import { db } from "../../_lib/db.js";
export async function onRequestGet({ env, params }) {
  const row = await (await db(env)).prepare("SELECT img FROM products WHERE id = ?").bind(params.id).first();
  const m = row && row.img && row.img.match(/^data:image\/jpeg;base64,(.+)$/);
  if (!m) return new Response("Not found", { status: 404 });
  return new Response(Uint8Array.from(atob(m[1]), c => c.charCodeAt(0)), { headers: { "content-type": "image/jpeg", "cache-control": "public, max-age=86400", "x-content-type-options": "nosniff" } });
}
