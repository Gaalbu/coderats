import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { check, token, digest, matches, deviceName, throttle } from "./accounts.js";
import { guard, network } from "./guard.js";
import { mark } from "./operations.js";
import { questions } from "./questions.js";
import { beeReviews } from "./bee-reviews.js";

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
  const {sql}=db, watch=guard(db), extra=questions(db), bee=beeReviews(db);
  async function login(b,device,ip){
    const now=Date.now(), who=String(b.login||"").trim().toLowerCase();
    // What was typed may be a password by mistake, so only real names are kept.
    const tried=/^[a-z0-9_]{3,24}$/.test(who)?who:"(inválido)";
    await watch.wait(ip,tried,"painel");
    await throttle(db,"painel",6,"Aguarde um minuto antes de tentar outra vez");
    const owner=await sql("SELECT id,login,secret FROM users WHERE admin=1 AND suspended=0").get();
    const valid=typeof b.password==="string" && b.password && b.password.length<=128;
    const right=await matches(valid?b.password:"",owner?.secret);
    if(!valid || !right || owner.login!==who){
      await watch.fail(ip,tried,"painel",device);
      check(false,"Acesso não autorizado",401);
    }
    await watch.clear(ip,tried,"painel");
    const secret=token(),expires=now+30*60000;
    await sql("INSERT INTO admin_sessions VALUES(?,?,?,?,?,?,?)").run(token(),digest(secret),owner.id,device,now,now,expires);
    await ops.audit("Entrada no painel",owner.login,access.mode,device);
    return {secret,ttl:expires-Date.now(),login:owner.login,mode:access.mode};
  }
  async function authorize(req) {
    const secret=req.headers.authorization?.match(/^Bearer ([a-f0-9]{48})$/)?.[1];
    const session=secret && await sql(`SELECT sid,id,login,seen FROM admin_sessions JOIN users USING(id)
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
      const action=path.slice(5), read=["admin","operations","status","questions","beeReviews"].includes(action);
      check(req.method===(read?"GET":"POST"),"Método inválido",405);
      const b=read?null:await body(req);
      if(action==="login")return json(await login(b,device,network(req.socket.remoteAddress)));
      const session=await authorize(req);
      ops.reached(true);
      if(action==="logout"){
        await sql("DELETE FROM admin_sessions WHERE sid=?").run(session.sid);
        await ops.audit("Saída do painel",session.login,"",device);
      }else if(action==="admin"){
        return json(await stats.dashboard(Number(params.get("days")||30),params.get("login")||""));
      }else if(action==="operations" || action==="status"){
        const [info,waiting,beeWaiting]=await Promise.all([
          action==="operations"?ops.overview(session):ops.status(),extra.waiting(),bee.waiting()
        ]);
        return json({...info,waiting,beeWaiting});
      }else if(action==="beeReviews"){
        return json(await bee.list());
      }else if(action==="beePhoto"){
        return json(await bee.photo(b));
      }else if(action==="decideBee"){
        await bee.decide(session,b);
      }else if(action==="questions"){
        return json(await extra.all());
      }else if(action==="saveQuestion"){
        await ops.audit("Questão aprovada",session.login,await extra.save(b,session.id));
      }else if(action==="removeQuestion"){
        await extra.remove(b.n);
        await ops.audit("Questão removida",session.login,"#"+Number(b.n));
      }else if(action==="resolve"){
        check(typeof b.done==="boolean" && Number.isSafeInteger(b.n),"Dados inválidos");
        await stats.manage({admin:true},action,b);
        await ops.audit(b.done?"Mensagem resolvida":"Mensagem reaberta",session.login,"#"+b.n);
      }else if(["suspend","revoke","revokeAll","release"].includes(action)){
        await ops.moderate(session,action,b);
      }else if(action==="rescue"){
        return json(await ops.rescue(session,b));
      }else if(action==="backup"){
        await ops.snapshot(true,session.login);
      }else check(false,"Não encontrado",404);
      json({});
    }catch(error){
      // There is nowhere to write it down while the database is out of reach.
      if(error.unreachable){
        ops.reached(false);
        res.statusCode=503;
        return json({error:"Sem conexão com o banco. Confira a internet deste computador"});
      }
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
