// Everything under /seller requires a valid Cloudflare Access sign-in. Fails closed.
const b64 = s => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
const part = s => JSON.parse(new TextDecoder().decode(b64(s)));
const deny = (text, status) => new Response(text, { status, headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" } });

async function signedIn(request, env) {
  const token = request.headers.get("Cf-Access-Jwt-Assertion");
  if (!token) return false;
  const [h, p, s] = token.split(".");
  const head = part(h), body = part(p);
  const base = env.TEAM_DOMAIN.startsWith("http") ? env.TEAM_DOMAIN : "https://" + env.TEAM_DOMAIN;
  const now = Date.now() / 1000;
  if (head.alg !== "RS256" || body.iss !== base || ![].concat(body.aud).includes(env.ACCESS_AUD) || !(body.exp > now)) return false;
  if (String(body.email || "").toLowerCase() !== env.SELLER_EMAIL.toLowerCase()) return false;
  const { keys } = await (await fetch(base + "/cdn-cgi/access/certs")).json();
  const jwk = keys.find(k => k.kid === head.kid);
  if (!jwk) return false;
  const key = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
  return crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, b64(s), new TextEncoder().encode(h + "." + p));
}

export async function onRequest({ request, env, next }) {
  if (!env.TEAM_DOMAIN || !env.ACCESS_AUD || !env.SELLER_EMAIL) return deny("Seller sign-in is not set up yet.", 503);
  let ok = false;
  try { ok = await signedIn(request, env); } catch {}
  if (!ok) return deny("Please sign in to see this page.", 403);
  if (request.method !== "GET" && request.method !== "HEAD") {
    if (request.headers.get("origin") !== new URL(request.url).origin || !(request.headers.get("content-type") || "").startsWith("application/json"))
      return deny("Request refused.", 403);
  }
  return next();
}
