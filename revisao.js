/* ======================= MODO REVISOR (v5.0 – 01/12/2026) =======================
   O técnico envia o relatório como rascunho; o servidor corrige ortografia e concordância e guarda as sugestões.
   Aqui, no computador do revisor:
     1. abre o rascunho (link do painel "?revisar=N" ou botão "Revisões pendentes" na tela inicial);
     2. mostra cada sugestão com o texto original ao lado do corrigido; aceita tudo ou uma por uma, e edita;
     3. aplica no trabalho e abre o editor normal (dá para mudar qualquer coisa);
     4. o PDF sai pelo gerador de sempre; na tela do arquivo, "Enviar versão final para assinatura" (area-cliente.js).
   Depende de: $, esc, toast, go, render, writeDoc, photoCache, INSPS, CUR, VIEW, UID, saveCur (index.html) e XPA_AREA_CLIENTE. */
(function(){
let REV=null;            /* {revisao, dados, escolhas:[{ok, txt}]} – tela de sugestões aberta */

/* ---------- diferença palavra a palavra (para destacar o que mudou) ---------- */
function tokens(s){ return String(s||'').split(/(\s+|[.,;:!?()"“”])/).filter(t=>t!==''); }
function diff(a,b){
  const A=tokens(a), B=tokens(b), n=A.length, m=B.length;
  if(n*m>600000) return {o:esc(a), s:esc(b)};
  const L=Array.from({length:n+1},()=>new Uint16Array(m+1));
  for(let i=n-1;i>=0;i--) for(let j=m-1;j>=0;j--) L[i][j]=A[i]===B[j]?L[i+1][j+1]+1:Math.max(L[i+1][j],L[i][j+1]);
  let i=0,j=0,o='',s='';
  while(i<n&&j<m){
    if(A[i]===B[j]){ o+=esc(A[i]); s+=esc(B[j]); i++; j++; }
    else if(L[i+1][j]>=L[i][j+1]){ o+=/^\s+$/.test(A[i])?esc(A[i]):`<del>${esc(A[i])}</del>`; i++; }
    else { s+=/^\s+$/.test(B[j])?esc(B[j]):`<ins>${esc(B[j])}</ins>`; j++; }
  }
  while(i<n){ o+=/^\s+$/.test(A[i])?esc(A[i]):`<del>${esc(A[i])}</del>`; i++; }
  while(j<m){ s+=/^\s+$/.test(B[j])?esc(B[j]):`<ins>${esc(B[j])}</ins>`; j++; }
  return {o,s};
}
function css(){ if(document.getElementById('revCss')) return;
  const st=document.createElement('style'); st.id='revCss';
  st.textContent=`.rv-card{border:1px solid var(--line,#E2E6ED);border-radius:12px;padding:12px;margin:10px 0;background:#fff}
  .rv-card.off{opacity:.55}.rv-rot{font-size:12px;color:var(--muted,#667085);margin-bottom:6px;font-weight:bold}
  .rv-lado{display:grid;grid-template-columns:1fr 1fr;gap:10px}@media(max-width:700px){.rv-lado{grid-template-columns:1fr}}
  .rv-lado>div{font-size:13.5px;line-height:1.45;padding:8px 10px;border-radius:8px;white-space:pre-wrap;word-break:break-word}
  .rv-o{background:#FDF2F2}.rv-s{background:#EEF8F0}.rv-lado del{background:#F8C9C9;color:#8A1C1C}.rv-lado ins{background:#BFE8C6;color:#155B22;text-decoration:none}
  .rv-cab{font-size:11px;text-transform:uppercase;letter-spacing:.04em;color:var(--muted,#667085);margin-bottom:3px}
  .rv-ed{width:100%;min-height:54px;margin-top:8px;font-size:13.5px}.rv-ac{display:flex;gap:8px;align-items:center;font-size:13px;margin-top:6px}
  .rv-ac input{-webkit-appearance:checkbox;appearance:auto;width:18px;height:18px;margin:0}
  .rv-banner{background:#FFF7E0;border:1px solid #E7C25A;border-radius:10px;padding:10px 12px;margin:0 0 10px;font-size:13px}
  .rv-banner button{margin-left:6px}`;
  document.head.appendChild(st); }

/* ---------- caminho dentro do trabalho (ex.: ["items",3,"obs"]) ---------- */
function ler(obj,p){ let o=obj; for(const k of p){ if(o==null) return undefined; o=o[k]; } return o; }
function gravar(obj,p,v){ let o=obj; for(let i=0;i<p.length-1;i++){ if(o[p[i]]==null) return false; o=o[p[i]]; } o[p[p.length-1]]=v; return true; }

/* ---------- abrir um rascunho ---------- */
async function abrir(id){
  const AC=window.XPA_AREA_CLIENTE; if(!AC){ toast('Módulo da Área do Cliente não carregou.'); return; }
  if(!AC.temChave()){ toast('Configure a chave deste computador (precisa ser de revisor).'); AC.configurar(()=>abrir(id)); return; }
  if(typeof flushSave==='function') await flushSave();
  toast('Baixando o rascunho nº '+id+'… (a correção automática pode levar até 1 minuto)');
  let j; try{ j=await AC.api('revisao_obter&id='+encodeURIComponent(id)); }
  catch(e){ if(e.status===403) AC.configurar(()=>abrir(id)); toast('Não abriu: '+e.message); return; }
  const sug=(j.revisao.sugestoes||[]).map(s=>Object.assign({},s,{atual:ler(j.dados.job,s.p)}));
  REV={revisao:j.revisao, dados:j.dados, sug, escolhas:sug.map(s=>({ok:s.atual===s.o, txt:s.s}))};
  CUR=null; VIEW='revisao'; render(); window.scrollTo(0,0);
}
function telaSugestoes(){
  css(); const r=REV.revisao, sug=REV.sug; const ia=r.ia_status;
  const nOk=()=>REV.escolhas.filter(x=>x.ok).length;
  const aviso= ia==='ok'?(sug.length?`O servidor encontrou <b>${sug.length}</b> correção(ões). Confira, aceite ou recuse cada uma e edite o que quiser.`:'O servidor não encontrou nada para corrigir nos textos.')
    : ia==='desligada'?'A correção automática está desligada no servidor (falta a chave da IA no config.php). Revise os textos direto no editor.'
    : ia==='sem_dados'?'Este envio não tem os dados do trabalho.'
    : `A correção automática ainda não terminou (${esc(ia)}${r.ia_erro?': '+esc(r.ia_erro):''}). Você pode revisar direto no editor ou tentar abrir de novo em alguns minutos.`;
  $('#app').innerHTML=`<h2>Revisão – ${esc(r.titulo||'Rascunho nº '+r.id)}</h2>
    <div class="card note">${esc(r.empresa||'')} · enviado por ${esc(r.enviado_por||'—')} em ${esc(String(r.criado_em||'').slice(0,16).split(' ').map((x,i)=>i?x:fmtDate(x)).join(' '))}<br>${aviso}</div>
    ${sug.length?`<div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn" id="rvTodas">✅ Aceitar todas</button><button class="btn ghost" id="rvNenhuma">Recusar todas</button><span class="note" id="rvCont" style="align-self:center"></span></div>`:''}
    <div id="rvLista">${sug.map((s,i)=>{ const d=diff(s.o,s.s); const mudou=s.atual!==s.o;
      return `<div class="rv-card" data-i="${i}"><div class="rv-rot">${esc(s.rot||s.p.join(' › '))}</div>
      ${mudou?`<div class="note" style="color:#9B1C1C">Este texto mudou no app depois do envio; a sugestão vem desmarcada.</div>`:''}
      <div class="rv-lado"><div class="rv-o"><div class="rv-cab">Original</div>${d.o}</div><div class="rv-s"><div class="rv-cab">Corrigido</div>${d.s}</div></div>
      <label class="rv-ac"><input type="checkbox" class="rvOk" ${REV.escolhas[i].ok?'checked':''}> Aceitar a correção</label>
      <details><summary class="note">Editar o texto</summary><textarea class="rv-ed">${esc(REV.escolhas[i].txt)}</textarea></details></div>`; }).join('')}</div>`;
  const cont=()=>{ const c=$('#rvCont'); if(c) c.textContent=nOk()+' de '+sug.length+' aceita(s)'; document.querySelectorAll('.rv-card').forEach(el=>el.classList.toggle('off',!REV.escolhas[+el.dataset.i].ok)); };
  document.querySelectorAll('.rv-card').forEach(el=>{ const i=+el.dataset.i;
    el.querySelector('.rvOk').onchange=e=>{ REV.escolhas[i].ok=e.target.checked; cont(); };
    el.querySelector('.rv-ed').oninput=e=>{ REV.escolhas[i].txt=e.target.value; REV.escolhas[i].ok=true; el.querySelector('.rvOk').checked=true; cont(); }; });
  if($('#rvTodas')){ $('#rvTodas').onclick=()=>{ REV.escolhas.forEach(x=>x.ok=true); document.querySelectorAll('.rvOk').forEach(c=>c.checked=true); cont(); };
    $('#rvNenhuma').onclick=()=>{ REV.escolhas.forEach(x=>x.ok=false); document.querySelectorAll('.rvOk').forEach(c=>c.checked=false); cont(); }; }
  cont();
  setBar(`<button class="btn ghost" id="rvSair">Cancelar</button><button class="btn gold" id="rvAplicar">Aplicar e abrir o relatório</button>`);
  $('#rvSair').onclick=()=>{ REV=null; go('home'); };
  $('#rvAplicar').onclick=aplicar;
}
async function aplicar(){
  const b=$('#rvAplicar'); b.disabled=true; b.textContent='Aplicando…';
  try{
    const r=REV.revisao, job=JSON.parse(JSON.stringify(REV.dados.job)); let n=0;
    REV.sug.forEach((s,i)=>{ const e=REV.escolhas[i]; if(!e.ok) return; if(ler(job,s.p)!==s.atual) return; if(gravar(job,s.p,e.txt)) n++; });
    for(const [id,p] of Object.entries(REV.dados.photos||{})){ photoCache[id]=p; await writeDoc(id,p); }
    job.kind='job'; delete job.shared; delete job.os; job.updatedAt=Date.now(); if(UID) job.uid=UID;
    job.revisao={id:r.id, empresa_id:r.empresa_id, empresa:r.empresa||'', titulo:r.titulo||'', meta:r.meta||{}, aplicadas:n, aberto:Date.now()};
    const ex=INSPS.findIndex(x=>x.id===job.id); if(ex>=0) INSPS[ex]=job; else INSPS.push(job);
    await writeDoc(job.id, JSON.parse(JSON.stringify(job)));
    REV=null; CUR=job; go('job');
    toast(n?n+' correção(ões) aplicada(s). Revise o que quiser e gere o PDF.':'Nenhuma correção aplicada. Revise o que quiser e gere o PDF.');
  }catch(e){ console.error(e); b.disabled=false; b.textContent='Aplicar e abrir o relatório'; toast('Não foi possível aplicar: '+(e&&e.message||e)); }
}

/* ---------- lista de rascunhos (tela inicial do revisor) ---------- */
async function lista(){
  const AC=window.XPA_AREA_CLIENTE;
  $('#mbox').innerHTML=`<p style="margin-top:0;font-weight:bold;color:var(--navy)">Revisões pendentes</p><div id="rvL" class="note">Carregando…</div>
    <div class="row" style="justify-content:flex-end;margin-top:8px"><button id="rvLx">Fechar</button></div>`;
  $('#modal').classList.add('show'); $('#rvLx').onclick=()=>$('#modal').classList.remove('show');
  try{ const j=await AC.api('revisoes'); const l=j.revisoes||[];
    $('#rvL').innerHTML=l.length?`<div class="list">${l.map(x=>`<div class="it" data-id="${x.id}" style="${x.tem_dados?'':'opacity:.6'}"><div style="flex:1"><div class="t">${esc(x.titulo)}</div>
      <div class="s">${esc(x.empresa||'')} · ${esc(x.enviado_por||'')} · ${x.status==='assinatura'?'✍️ aguardando assinatura':'📝 para revisar'}${x.tem_dados?'':' · sem dados (app antigo)'}</div></div><span style="color:var(--muted)">›</span></div>`).join('')}</div>`
      :'Nenhum relatório aguardando revisão.';
    document.querySelectorAll('#rvL .it').forEach(el=>el.onclick=()=>{ $('#modal').classList.remove('show'); abrir(el.dataset.id); });
  }catch(e){ $('#rvL').textContent='Não carregou: '+e.message; }
}
function finalEnviada(rev){ if(CUR&&CUR.revisao===rev) render(); }

/* ---------- integra na navegação ---------- */
const renderOrig=window.render;
window.render=function(){
  if(VIEW==='revisao'){ if(REV) return telaSugestoes(); VIEW='home'; }
  const r=renderOrig.apply(this,arguments);
  try{
    if(VIEW==='home'&&window.XPA_AREA_CLIENTE&&XPA_AREA_CLIENTE.ehRevisor()){
      const d=document.createElement('div'); d.className='row'; d.style.margin='0 0 10px';
      d.innerHTML='<button class="btn" id="rvLista">📝 Revisões pendentes</button>';
      const h=$('#app h2'); if(h) h.parentNode.insertBefore(d,h); else $('#app').prepend(d);
      $('#rvLista').onclick=lista; }
    if((VIEW==='job'||VIEW==='item')&&CUR&&CUR.revisao){ css(); const rv=CUR.revisao;
      const d=document.createElement('div'); d.className='rv-banner';
      d.innerHTML=`✍️ <b>Modo revisor</b> – rascunho nº ${esc(rv.id)}${rv.empresa?' · '+esc(rv.empresa):''}. ${rv.enviado?'Versão final enviada em '+new Date(rv.enviado).toLocaleString('pt-BR')+'. Assine no painel do site.':'Edite o que precisar e gere o PDF; na tela do arquivo, use <b>Enviar versão final para assinatura</b>.'}<button class="btn ghost" id="rvSairModo">Sair do modo revisor</button>`;
      $('#app').prepend(d);
      $('#rvSairModo').onclick=()=>{ delete CUR.revisao; saveCur(); render(); toast('Modo revisor encerrado para este trabalho.'); }; }
  }catch(e){ console.error(e); }
  return r;
};
function verificarUrl(){
  try{ const u=new URL(location.href); const id=u.searchParams.get('revisar');
    if(!id) return; u.searchParams.delete('revisar'); history.replaceState(null,'',u.pathname+(u.search||'')+u.hash);
    if(/^\d+$/.test(id)) abrir(id);
  }catch(e){}
  if(window.XPA_AREA_CLIENTE&&XPA_AREA_CLIENTE.temChave()&&navigator.onLine) XPA_AREA_CLIENTE.atualizarStatus().then(()=>{ if(VIEW==='home') render(); });
}
window.XPA_REVISAO={abrir, lista, verificarUrl, finalEnviada, _diff:diff};
})();
