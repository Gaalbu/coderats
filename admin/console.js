import "@fontsource/instrument-sans/latin-400.css";
import "@fontsource/instrument-sans/latin-600.css";
import "@fontsource/instrument-sans/latin-700.css";
import "@fontsource/martian-mono/latin-700.css";
import "../extra.css";
import "./console.css";
import {createIcons,LayoutDashboard, Users,ChartNoAxesCombined, CodeXml, Inbox, History, MonitorSmartphone, HardDrive, CircleAlert, LogOut, RefreshCw, ShieldCheck, ShieldAlert, TriangleAlert, CircleCheck, ListPlus, Flame, Snowflake, Info, Lightbulb, OctagonAlert, TrendingUp, TrendingDown, ChevronRight} from "lucide";
import {dashboard, inbox, questionsPage, systemPage,chart, problemTable} from "../dashboard.js";
import {esc} from "../views.js";
import {logo,rat} from "../art.js";
import {beePage,reviewBee} from "./bee.js";

const pages={
  home:["Visão geral","layout-dashboard"],
  training:["Treinos","code-xml"],
  retention:["Retenção","chart-no-axes-combined"],
  accounts:["Contas","users"],
  inbox:["Mensagens","inbox"],
  questions:["Questões","list-plus"],
  beeReviews:["ACs do beecrowd","circle-check"],
  errors:["Erros","circle-alert"],
  sessions:["Sessões","monitor-smartphone"],
  logins:["Falhas de login","shield-alert"],
  audit:["Histórico","history"],
  system:["Servidor","hard-drive"]
};
const groups={"Acompanhar":["home","training","retention","accounts"],"Cuidar":["inbox","questions","beeReviews","errors"],"Segurança":["sessions","logins","audit","system"]};
const icons=()=>createIcons({icons:{LayoutDashboard,Users,ChartNoAxesCombined,CodeXml,Inbox,History,MonitorSmartphone,HardDrive,CircleAlert,LogOut,RefreshCw,ShieldCheck,ShieldAlert,TriangleAlert,CircleCheck,ListPlus,Flame,Snowflake,Info,Lightbulb,OctagonAlert,TrendingUp,TrendingDown,ChevronRight}});
const $=s=>document.querySelector(s), root=$("#root");
const brand='<div class="brand">'+logo+'ACaí</div>';
let session, page, tab="new", report, ops, days, login, revision=0, timeout, note, stale;
function notify(message){
  const out=$("output");
  clearTimeout(note);
  out.textContent=message;
  out.hidden=false;
  note=setTimeout(()=>out.hidden=true,4200);
}
function lock(message=""){
  revision++;
  clearTimeout(timeout);
  if($("dialog").open)$("dialog").close("cancel");
  report=ops=session=null;
  $("output").hidden=true;
  root.innerHTML=`<main class="lock"><section>${brand}<div class="welcome">${rat}</div><h1>Painel privado</h1>
    <form id="login"><label>Usuário<input name="login" maxlength="24" autocomplete="username" autocapitalize="none" required></label>
    <label>Senha<input name="password" type="password" maxlength="128" autocomplete="current-password" required></label>
    <button class="action">Entrar no painel</button><p role="alert">${esc(message)}</p></form></section></main>`;
}
async function api(route,data) {
  const active=session;
  const res=await fetch("/api/"+route,{
    method:data?"POST":"GET",cache:"no-store",redirect:"error",headers:{
      ...(data?{"Content-Type":"application/json"}:{}),
      ...(active?{Authorization:"Bearer "+active.secret}:{})
    },body:data?JSON.stringify(data):undefined
  });
  if(active!==session)throw Error("A sessão mudou.");
  if(active && [401,403].includes(res.status))lock("Entre novamente no painel.");
  const info=await res.json();
  if(!res.ok)throw Object.assign(Error(info.error||"Verifique o acesso."),{status:res.status});
  return info;
}
function shell(){
  page="home";tab="new";days=30;login="";
  root.innerHTML=`<aside>${brand}<small><i data-lucide="shield-check"></i> Painel privado</small><nav>
  ${Object.entries(groups).map(([name,ids])=>`<h2>${name}</h2>`+ids.map(id=>[id,pages[id]]).map(([id,[label,icon]])=>`<button data-do="goto" data-id="${id}"><i data-lucide="${icon}"></i>${label}${id==="inbox"?'<b id="pending"></b>':id==="questions"?'<b id="waiting"></b>':id==="beeReviews"?'<b id="beeWaiting"></b>':""}</button>`).join("")).join("")}
  </nav><button data-do="logout"><i data-lucide="log-out"></i>Sair · @${esc(session.login)}</button></aside>
  <main class="workspace"><header><h1></h1><span id="health" role="status"></span><button data-do="refresh" aria-label="Atualizar" title="Atualizar"><i data-lucide="refresh-cw"></i></button></header>
  <div id="alerts" role="alert"></div><div id="content"></div></main>`;
  icons();
}
function health(s){
  $("#waiting").textContent=s.waiting||"";
  $("#beeWaiting").textContent=s.beeWaiting||"";
  const badge=$("#pending");
  badge.textContent=s.pending||"";
  badge.className=s.reports?"urgent":"";
  badge.title=s.reports?s.reports+(s.reports===1?" denúncia em aberto":" denúncias em aberto"):"";
  $("#health").textContent="Online";
  $("#health").className="ok";
  $("#alerts").textContent=s.alerts.join(" · ");
}
function offline(){
  $("#health").textContent="Sem conexão";
  $("#health").className="";
}
async function refresh(){
  const ticket=++revision;
  const view=page;
  $("header h1").textContent=pages[view][0];
  for(const button of document.querySelectorAll("nav button"))
    button.setAttribute("aria-current",String(button.dataset.id===view));
  const content=$("#content");
  content.setAttribute("aria-busy","true");
  try{
    const query=new URLSearchParams({days,login:view==="inbox"?"":login});
    const system=["sessions","logins","audit","system"].includes(view),extra=["questions","beeReviews"].includes(view);
    const [next,details]=await Promise.all([
      extra?api(view):system?null:api("admin?"+query),
      api(system||view==="accounts"?"operations":"status")
    ]);
    if(ticket!==revision)return;
    if(!extra)report=next;
    ops=details;
    health(ops);
    content.innerHTML=view==="beeReviews"?beePage(next):extra?questionsPage(next):system?systemPage(view,ops):dashboard(report,view,ops,tab);
    icons();
    stale=false;
  }catch(e){
    if(ticket===revision && session){
      const lost=e instanceof TypeError||e.status===503;
      content.textContent=lost?"Sem conexão com o banco. Assim que voltar, esta tela atualiza sozinha":"Não foi possível atualizar. Tente novamente.";
      stale=true;
      if(lost)offline();
    }
    throw e;
  }finally{content.removeAttribute("aria-busy")}
}
async function navigate(id){
  page=id;
  window.scrollTo(0,0);
  $("#content").textContent="Carregando…";
  await refresh();
}
document.addEventListener("submit",async e=>{
  const form=e.target;
  if(form.className==="question"){
    e.preventDefault();
    const b=form.querySelector("button");
    b.disabled=true;
    try{
      await api("saveQuestion",{...Object.fromEntries(new FormData(form)),n:+form.dataset.n});
      notify("Questão no app! Pode levar um minuto pra aparecer");
      await refresh();
    }catch(err){notify(err instanceof TypeError?"Sem conexão com o painel":err.message)}
    finally{b.disabled=false}
    return;
  }
  if(form.id!=="login")return;
  e.preventDefault();
  const b=form.querySelector("button");
  b.disabled=true;
  try{
    session=await api("login",Object.fromEntries(new FormData(form)));
    timeout=setTimeout(()=>lock("Sessão expirada."),session.ttl);
    shell();
    await refresh();
  }catch(e){
    if(!session)lock(e instanceof TypeError?"Não foi possível conectar.":e.message);
    else notify("Falha na atualização");
  }finally{b.disabled=false}
});
function ask(question){
  const dialog=$("dialog");
  $("#question").textContent=question;
  dialog.returnValue="cancel";
  dialog.showModal();
  return new Promise(resolve=>dialog.addEventListener("close",()=>resolve(dialog.returnValue==="ok"),{once:true}));
}
async function perform(button) {
  const {do:action,id,login:target,sid,flag,panel,n,done,i,ip}=button.dataset;
  if(action==="logout"){
    const cloud=session.mode==="cloudflare";
    try{await api("logout",{})}finally{lock();if(cloud)location.assign("/cdn-cgi/access/logout")}
    return;
  }
  if(action==="refresh")return refresh();
  if(["beePhoto","approveBee","declineBee"].includes(action))return reviewBee(button,api,ask,refresh);
  if(action==="goto"){login="";tab="new";return navigate(id)}
  if(action==="folder"){
    tab=id;
    $("#content").innerHTML=inbox(report.feedback,tab);
    icons();
    $(`[data-do="folder"][data-id="${id}"]`).focus();
    return;
  }
  if(action==="filterUser"||action==="account"){
    login=target;
    return navigate(action==="account"?"accounts":"home");
  }
  if(action==="metric"){
    for(const item of document.querySelectorAll(".kpis button")){item.classList.toggle("picked",item===button);item.setAttribute("aria-pressed",item===button)}
    $("#plot").innerHTML=chart(report,+i);
    return;
  }
  if(action==="bar"){$("#point").textContent=button.dataset.tip;return}
  if(action==="rescue"){
    if(!await ask("Criar um código pra @"+target+" trocar a senha? Confirme antes que foi essa pessoa que pediu"))return;
    const {code}=await api("rescue",{login:target});
    // Hyphens that do not break the line, so it is read whole.
    if(await ask("Código de @"+target+": "+code.replaceAll("-","\u2011")+". Vale por 24 horas, uma vez só, e não aparece de novo. Copiar?")){
      await navigator.clipboard.writeText(code);
      notify("Código copiado");
    }
    return refresh();
  }
  const actions={
    suspend:[(flag==="0"?"Suspender e desconectar":"Reativar")+" @"+target+"?",{login:target,suspended:flag==="0"}],
    revoke:["Encerrar esta sessão de @"+target+"?",{sid,panel:panel==="true"}],
    revokeAll:["Desconectar @"+target+" do app em todos os dispositivos?",{login:target}],
    resolve:[null,{n:+n,done:done==="0"}],
    release:["Liberar a espera de "+ip+"?",{ip}],
    removeQuestion:["Tirar esta questão da lista?",{n:+n}],
    backup:["Atualizar a cópia de hoje?",{}]
  };
  const [question,body]=actions[action];
  if(question && !await ask(question))return;
  await api(action,body);
  notify(action==="backup"?"Backup verificado":action==="resolve"?(body.done?"Foi para Resolvidas":"Mensagem reaberta"):"Alteração salva");
  await refresh();
}
document.addEventListener("click",async e=>{
  const b=e.target.closest("[data-do]");
  if(!b||!session)return;
  b.disabled=true;
  try{await perform(b)}catch(err){notify(err instanceof TypeError?"Sem conexão com o painel":err.message)}
  finally{b.disabled=false}
});
// One bubble for every chart. Keyboard focus shows it too.
const tip=document.createElement("div");
tip.className="pointer";
tip.hidden=true;
document.body.append(tip);
function hint(e){
  const mark=e.target.closest?.("[data-tip]");
  tip.hidden=!mark;
  if(!mark)return;
  tip.textContent=mark.dataset.tip;
  const at=mark.getBoundingClientRect(),wide=tip.offsetWidth;
  tip.style.left=Math.max(8,Math.min(innerWidth-wide-8,at.left+at.width/2-wide/2))+"px";
  tip.style.top=(at.top-tip.offsetHeight-8<8?at.bottom+8:at.top-tip.offsetHeight-8)+"px";
}
for(const kind of ["pointerover","focusin"])document.addEventListener(kind,hint);
document.addEventListener("scroll",()=>tip.hidden=true,true);
document.addEventListener("change",e=>{
  const t=e.target;
  if(t.id==="problemOrder")$("#problemRows").innerHTML=problemTable(report,t.selectedIndex===1);
  else if(["period","who"].includes(t.id)){
    days=+$("#period").value;
    login=$("#who").value;
    refresh().catch(e=>notify(e.message));
  }
});
setInterval(async()=>{
  if(!session||document.hidden)return;
  try{
    const fresh=await api("status");
    if(!session)return;
    health(fresh);
    if(stale)await refresh();
  }catch{
    if(session)offline();
  }
},30000);
window.addEventListener("pagehide",()=>lock());
lock();
