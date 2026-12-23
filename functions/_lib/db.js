export const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
export async function db(env) {
  if (!env.DB) throw new Error("Database is not connected");
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS products (id TEXT PRIMARY KEY, data TEXT NOT NULL, img TEXT, updated INTEGER NOT NULL)").run();
  return env.DB;
}
