import test from "node:test";
import assert from "node:assert/strict";
import {SignJWT,generateKeyPair} from "jose";
import {privateAccess,httpsOrigin} from "./access.js";
import {spawn} from "node:child_process";
import {once} from "node:events";
import {testEnv} from "./test-env.js";

const env={ADMIN_ORIGIN:"https://painel.example.org",ADMIN_IDENTITY:"owner@example.org",ADMIN_MODE:"cloudflare",CF_ACCESS_TEAM:"treino",CF_ACCESS_AUD:"painel"};
const request=(host,headers={})=>({socket:{remoteAddress:"127.0.0.1"},method:"GET",headers:{host,...headers}});
test("o painel exige origem isolada e acesso privado explícito",async()=>{
  assert.throws(()=>httpsOrigin("http://acai.example.org","APP_ORIGIN"));
  assert.throws(()=>privateAccess({...env,CF_ACCESS_AUD:""}));
  assert.throws(()=>privateAccess({...env,APP_ORIGIN:env.ADMIN_ORIGIN}));
  assert.throws(()=>privateAccess({...env,ADMIN_MODE:"local"}));
  const access=privateAccess({});
  await assert.rejects(access.verify(request("example.org")));
  const ts=privateAccess({ADMIN_MODE:"tailscale",ADMIN_IDENTITY:env.ADMIN_IDENTITY,ADMIN_ORIGIN:"https://pc.exemplo.ts.net"});
  const headers={"tailscale-user-login":env.ADMIN_IDENTITY};
  await ts.verify(request("pc.exemplo.ts.net",headers));
  await assert.rejects(ts.verify(request("pc.exemplo.ts.net")));
  await assert.rejects(ts.verify(request("pc.exemplo.ts.net",{"tailscale-user-login":"outra@example.org"})));
  await assert.rejects(ts.verify({...request("pc.exemplo.ts.net",headers),socket:{remoteAddress:"192.0.2.1"}}));
  await assert.rejects(ts.verify({...request("pc.exemplo.ts.net",headers),method:"POST"}));
});
test("Access valida assinatura, emissor, aplicação, validade e usuário",async()=>{
  const keys=await generateKeyPair("RS256");
  const rules=privateAccess(env,keys.publicKey);
  const check=async (claims={},key=keys.privateKey)=>{
    const token=await new SignJWT({
      type:"app",email:env.ADMIN_IDENTITY,sub:"user",iss:"https://treino.cloudflareaccess.com",
      aud:[env.CF_ACCESS_AUD],exp:Math.floor(Date.now()/1000)+600,...claims
    }).setProtectedHeader({alg:"RS256"}).setIssuedAt().sign(key);
    return rules.verify(request("painel.example.org",{"cf-access-jwt-assertion":token}));
  };
  await check();
  await assert.rejects(rules.verify(request("painel.example.org",{"cf-access-authenticated-user-email":env.ADMIN_IDENTITY})));
  for(const bad of [{exp:1},{sub:""},{email:"outro@example.org"},{type:"org"},{aud:["outra"]},{iss:"https://outro.cloudflareaccess.com"}])
    await assert.rejects(check(bad));
  await assert.rejects(check({},(await generateKeyPair("RS256")).privateKey));
});
test("produção exige HTTPS no navegador e não deixa a sessão do jogador acessar o painel",async t=>{
  const env=testEnv("48735","48736");
  env.APP_ORIGIN="https://127.0.0.1:48735";
  env.NODE_ENV="production";
  const child=spawn(process.execPath,["--input-type=module","-e","await import('./server.js'); process.send('ready')"],{env,stdio:["ignore","ignore","inherit","ipc"]});
  t.after(()=>child.kill());
  await once(child,"message");
  const url="http://127.0.0.1:48735/api/";
  const signup=origin=>fetch(url+"register",{method:"POST",headers:{Origin:origin,"Content-Type":"application/json"},body:JSON.stringify({login:"aluno",password:"test-only-password"})});
  assert.equal((await signup("http://127.0.0.1:48735")).status,400);
  const r=await signup(env.APP_ORIGIN);
  assert.equal(r.status,200);
  const cookie=r.headers.get("set-cookie");
  assert.match(cookie,/^__Host-acai=.*HttpOnly.*SameSite=Lax.*Secure/);
  assert.equal((await fetch(url+"me",{headers:{cookie}})).status,200);
  assert.equal((await fetch("http://127.0.0.1:48736/api/admin",{headers:{cookie}})).status,401);
});
