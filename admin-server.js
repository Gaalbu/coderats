import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { timingSafeEqual } from "node:crypto";
import { check, token, digest, passwordHash, deviceName, throttle } from "./accounts.js";
import { mark } from "./operations.js";

const mime={html:"text/html; charset=utf-8",js:"text/javascript",css:"text/css",woff:"font/woff",woff2:"font/woff2"};
async function body(req) {
  check(req.headers["content-type"]==="application/json","Formato inválido",415);
  let length=0;
  const parts=[];
  for await(const part of req){
    length+=part.length;
    check(length<=8192,"Pedido muito grande",413);
    parts.push(part);
  }
  let data;
  try {data=JSON.parse(Buffer.concat(parts).toString())} catch {}
  check(data && typeof data==="object" && !Array.isArray(data),"Dados inválidos");
  return data;
}

export function adminServer(db, access, ops, stats) {
  const {sql}=db;
  async function login(b,device){
    const now=Date.now();
    await throttle(db,"painel",6,"Aguarde um minuto antes de tentar outra vez");
    const owner=await sql("SELECT id,login,secret FROM users WHERE admin=1 AND suspended=0").get();
    const valid=typeof b.password==="string" && b.password.length>=8 && b.password.length<=128;
    const [salt,expected]=owner?.secret?.split(":")||[];
    const hash=await passwordHash(valid?b.password:"",salt||token());
    check(valid && owner && expected?.length===128 && timingSafeEqual(hash,Buffer.from(expected,"hex")) &&
          owner.login===String(b.login).trim().toLowerCase(),"Acesso não autorizado",401);
    const secret=token(),expires=now+30*60000;
    await sql("INSERT INTO admin_sessions VALUES(?,?,?,?,?,?,?)").run(token(),digest(secret),owner.id,device,now,now,expires);
    await ops.audit("Entrada no painel",owner.login,access.mode,device);
    return {secret,ttl:expires-Date.now(),login:owner.login,mode:access.mode};
  }
  async function authorize(req) {
    const secret=req.headers.authorization?.match(/^Bearer ([a-f0-9]{48})$/)?.[1];
    const session=secret && await sql(`SELECT sid,login,seen FROM admin_sessions JOIN users USING(id)
       WHERE hash=? AND expires>? AND admin=1 AND suspended=0`).get(digest(secret),Date.now());
    check(session,"Entre novamente no painel",401);
    if(Date.now()-session.seen>30000)await sql("UPDATE admin_sessions SET seen=? WHERE sid=?").run(Date.now(),session.sid);
    return session;
  }
  return createServer(async (req,res)=>{
    res.setHeader("Cache-Control","no-store");
    res.setHeader("X-Content-Type-Options","nosniff");
    res.setHeader("Referrer-Policy","no-referrer");
    res.setHeader("Content-Security-Policy","default-src 'self'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; object-src 'none'; form-action 'self'");
    const device=deviceName(req.headers["user-agent"]);
    const json=data=>{res.setHeader("Content-Type","application/json");res.end(JSON.stringify(data))};
    try {
      await access.verify(req);
      const [path,query]=req.url.split("?");
      const params=new URLSearchParams(query);
      if(!path.startsWith("/api/")){
        const file=path==="/"?"index.html":path.slice(1);
        check(req.method==="GET" && (file==="index.html" || /^assets\/[\w-]+\.(js|css|woff2?)$/.test(file)),"Não encontrado",404);
        const content=await readFile("admin-dist/"+file).catch(()=>null);
        check(content,"Não encontrado",404);
        res.setHeader("Content-Type",mime[file.split(".").pop()]);
        return res.end(content);
      }
      const action=path.slice(5), read=["admin","operations","status"].includes(action);
      check(req.method===(read?"GET":"POST"),"Método inválido",405);
      const b=read?null:await body(req);
      if(action==="login")return json(await login(b,device));
      const session=await authorize(req);
      if(action==="logout"){
        await sql("DELETE FROM admin_sessions WHERE sid=?").run(session.sid);
        await ops.audit("Saída do painel",session.login,"",device);
      }else if(action==="admin"){
        return json(await stats.dashboard(Number(params.get("days")||30),params.get("login")||""));
      }else if(action==="operations"){
        return json(await ops.overview(session));
      }else if(action==="status"){
        return json(await ops.status());
      }else if(action==="resolve"){
        check(typeof b.done==="boolean" && Number.isSafeInteger(b.n),"Dados inválidos");
        await stats.manage({admin:true},action,b);
        await ops.audit(b.done?"Mensagem resolvida":"Mensagem reaberta",session.login,"#"+b.n);
      }else if(["suspend","revoke","revokeAll"].includes(action)){
        await ops.moderate(session,action,b);
      }else if(action==="backup"){
        await ops.snapshot(true,session.login);
      }else check(false,"Não encontrado",404);
      json({});
    }catch(error){
      res.statusCode=error.status||500;
      const note=task=>task.catch(e=>console.error("Falha ao anotar erro:",e.message));
      if([401,403,429].includes(res.statusCode))await note(ops.denied(device));
      if(res.statusCode>=500){
        console.error(error);
        await note(mark(db,"failures"));
      }
      json({error:error.status?error.message:"Falha interna no painel"});
    }
  });
}
