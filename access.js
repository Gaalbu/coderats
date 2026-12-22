import { check } from "./accounts.js";

export function httpsOrigin(value, field) {
  if(!value)throw Error("Defina "+field+" para usar HTTPS.");
  const url = new URL(value);
  if (url.protocol !== "https:" || url.origin !== value)
    throw Error(field + " deve ser uma origem HTTPS sem barra final.");
  return url;
}

// Only this fixed, configured issuer can supply verification keys.
export function privateAccess(env, keys) {
  const mode = env.ADMIN_MODE || "local";
  const port = Number(env.ADMIN_PORT || 4174);
  const identity = env.ADMIN_IDENTITY?.trim().toLowerCase();
  if (!["local","cloudflare","tailscale"].includes(mode) || !Number.isInteger(port) || port < 1 || port > 65535)
    throw Error("Confira ADMIN_MODE e ADMIN_PORT.");
  const local = mode === "local";
  const origin = local ? "http://127.0.0.1:" + port : env.ADMIN_ORIGIN;
  if (local && (env.ADMIN_ORIGIN || env.ADMIN_IDENTITY || env.CF_ACCESS_TEAM || env.CF_ACCESS_AUD))
    throw Error("Defina ADMIN_MODE para usar acesso remoto.");
  if (!local) {
    const url = httpsOrigin(origin, "ADMIN_ORIGIN");
    if (!identity || !/^[^\s@,]+@[^\s@,]+$/.test(identity) ||
        url.hostname === (env.APP_ORIGIN && new URL(env.APP_ORIGIN).hostname))
      throw Error("Use um ADMIN_IDENTITY individual e separe os hosts do app e do painel.");
    if(mode==="tailscale" && !url.hostname.endsWith(".ts.net"))
      throw Error("Use o endereço HTTPS do Tailscale Serve.");
  }
  const host = new URL(origin).host;
  const team = env.CF_ACCESS_TEAM, audience = env.CF_ACCESS_AUD;
  const issuer = "https://" + team + ".cloudflareaccess.com";
  if(mode==="cloudflare"){
    if (!team || !/^[a-z0-9-]+$/.test(team) || !audience?.trim())
      throw Error("Configure CF_ACCESS_TEAM e CF_ACCESS_AUD.");
  }
  async function verify(req) {
    check(req.socket.remoteAddress==="127.0.0.1" && req.headers.host===host, "Acesso restrito",403);
    if (req.method !== "GET" || req.headers.origin)
      check(req.headers.origin===origin, "Origem inválida",403);
    if (local) return;
    if (mode==="tailscale") {
      // Only Tailscale Serve can be placed in front of this loopback port.
      check(req.headers["tailscale-user-login"]?.toLowerCase()===identity, "Acesso restrito",403);
      return;
    }
    try {
      // Only this way in needs the package.
      const { createRemoteJWKSet, jwtVerify } = await import("jose");
      keys ??= createRemoteJWKSet(new URL(issuer+"/cdn-cgi/access/certs"));
      const {payload}=await jwtVerify(req.headers["cf-access-jwt-assertion"],keys,{
        algorithms:["RS256"],issuer,audience,requiredClaims:["exp","iat","sub","email"]
      });
      if (payload.email.toLowerCase()===identity && payload.type==="app" && payload.sub) return;
    } catch { /* Invalid identities and unreachable key providers both fail closed. */ }
    check(false,"Identidade não autorizada",403);
  }
  return {port,mode,origin,verify};
}
