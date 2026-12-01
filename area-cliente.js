/* ======================= ÁREA DO CLIENTE (site XPA – Locaweb) =======================
   v5.0 (01/12/2026): REVISÃO. Com a revisão ligada no servidor, o envio do técnico vira rascunho e leva junto os dados
   do trabalho (textos e fotos). O revisor abre o rascunho no app (revisao.js), gera o PDF final e envia com
   "Enviar versão final para assinatura"; a assinatura ICP e a publicação são feitas no painel do site.
   v4.9 (30/11/2026): envia também o serviço do semáforo, a validade, o nº da ART, as pendências com fotos
   e os indicadores (índice de conformidade e resultado de cada equipamento).
   Publica o PDF gerado pelo app direto na Área do Cliente (banco MySQL da Locaweb),
   na empresa escolhida, com aviso por e-mail opcional.
   - Configuração (endereço da API e chave) fica só neste aparelho (localStorage).
   - Sem internet, o envio entra numa fila (IndexedDB) e sai sozinho quando a conexão voltar.
   Depende de: $, esc, toast, today (index.html) e do modal #modal/#mbox. */
(function(){
const CFG_KEY='xpa_area_cliente', CACHE_EMP='xpa_area_cliente_empresas', URL_PADRAO='https://www.xpaengenharia.com.br/cliente/api.php';
const TIPOS={ensaio:'Relatório de ensaios', manutencao:'Relatório de manutenção', preditiva:'Inspeção preditiva', laudo:'Laudo', estudo:'Estudo técnico', art:'ART', certificado:'Certificado de calibração', outro:'Outro'};
/* v4.9 – painel de serviços recorrentes (semáforo) */
const CATS={'':'— não atualizar o semáforo —', nr10:'NR-10 (PIE / Inspeção)', spda:'SPDA (NBR 5419)', estudos:'Estudos elétricos (Seletividade / Arc Flash)', preventiva:'Preventiva da subestação',
  epi:'Ensaios de EPIs e EPCs', visual:'Inspeção visual', termografia:'Termografia', poda:'Conservação do pátio (poda e limpeza)'};
const CAT_MESES={nr10:12, spda:12, estudos:60, preventiva:12, epi:6, visual:12, termografia:12, poda:3};
const CAT_MOD={nr10:'nr10', spda:'spda', seletividade:'estudos', se:'preventiva', epi:'epi', visual:'visual', motvisual:'visual', termo:'termografia', poda:'poda'};
/* poda: a validade segue a "Periodicidade recomendada" escolhida no relatório */
const MESES_PERIODO={'30 dias':1,'60 dias':2,'90 dias':3,'4 meses':4,'6 meses':6};
const MAX_FOTOS=18; /* o servidor aceita 20 arquivos por envio (PDF + fotos) */
function catPadrao(info,filename){ const p=info.painel||{}; if(p.modulo&&CAT_MOD[p.modulo]) return CAT_MOD[p.modulo];
  const s=((info.titulo||'')+' '+filename).toLowerCase();
  if(/poda|ro[cç]ada|capina|conserva[cç][aã]o do p[aá]tio/.test(s)) return 'poda'; if(/termograf/.test(s)) return 'termografia'; if(/\bepis?\b|\bepcs?\b|luvas?\b/.test(s)) return 'epi'; if(/inspe[cç][aã]o visual/.test(s)) return 'visual';
  if(/nr-?10|pie\b|prontu/.test(s)) return 'nr10'; if(/spda|5419|para-?raio/.test(s)) return 'spda';
  if(/seletividade|arc ?flash|curto-?circuito/.test(s)) return 'estudos'; if(/subesta|preventiva/.test(s)) return 'preventiva'; return ''; }
function somaMeses(d,m){ if(!/^\d{4}-\d{2}-\d{2}$/.test(d||'')) return ''; const [a,b,c]=d.split('-').map(Number); const x=new Date(a,b-1+m,c); if(x.getDate()!==c) x.setDate(0);
  return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0'); }
async function fotoBlob(id){ try{ const P=await getPhoto(id); if(!P||!P.data) return null;
  const img=await new Promise((ok,no)=>{ const i=new Image(); i.onload=()=>ok(i); i.onerror=no; i.src=P.data; });
  const k=Math.min(1,1280/Math.max(img.width,img.height)); const c=document.createElement('canvas'); c.width=Math.round(img.width*k); c.height=Math.round(img.height*k);
  c.getContext('2d').drawImage(img,0,0,c.width,c.height); return await new Promise(ok=>c.toBlob(ok,'image/jpeg',0.8)); }catch(e){ return null; } }
async function montarPendencias(lista){ const pend=[], fotos=[];
  for(const p of lista||[]){ const x={tag:p.tag||'', equipamento:p.equipamento||'', item:p.item||'', norma:p.norma||'', descricao:p.descricao||'', recomendacao:p.recomendacao||'', sev:p.sev||'C', foto:null};
    if(fotos.length<MAX_FOTOS && (p.fotos||[]).length){ const b=await fotoBlob(p.fotos[0]); if(b){ x.foto=fotos.length; fotos.push(b); } }
    pend.push(x); }
  return {pend, fotos}; }
const cfg=()=>{ try{ return JSON.parse(localStorage.getItem(CFG_KEY)||'{}'); }catch(e){ return {}; } };
const setCfg=(c)=>localStorage.setItem(CFG_KEY,JSON.stringify(c));
const empCache=()=>{ try{ return JSON.parse(localStorage.getItem(CACHE_EMP)||'[]'); }catch(e){ return []; } };
const modal=(html)=>{ $('#mbox').innerHTML=html; $('#modal').classList.add('show'); };
const fechar=()=>$('#modal').classList.remove('show');

async function api(acao, opts={}){
  const c=cfg(); if(!c.chave) throw new Error('Configure a chave do aplicativo.');
  const r=await fetch((c.url||URL_PADRAO)+'?acao='+acao,{method:opts.body?'POST':'GET', headers:{'X-XPA-Chave':c.chave}, body:opts.body, cache:'no-store'});
  let j=null; try{ j=await r.json(); }catch(e){}
  if(!r.ok||!j||!j.ok){ const err=new Error((j&&j.erro)||('Erro '+r.status+' no servidor')); err.status=r.status; throw err; }
  return j;
}
async function carregarEmpresas(){
  const j=await api('empresas'); localStorage.setItem(CACHE_EMP,JSON.stringify(j.empresas)); return j.empresas;
}

/* ---------- fila offline (IndexedDB) ---------- */
const DB='xpa_area_cliente_fila';
function idb(){ return new Promise((ok,no)=>{ const q=indexedDB.open(DB,1); q.onupgradeneeded=()=>q.result.createObjectStore('fila',{keyPath:'id'}); q.onsuccess=()=>ok(q.result); q.onerror=()=>no(q.error); }); }
async function filaOp(modo,fn){ const db=await idb(); return new Promise((ok,no)=>{ const t=db.transaction('fila',modo); const st=t.objectStore('fila'); const r=fn(st); t.oncomplete=()=>ok(r&&r.result); t.onerror=()=>no(t.error); }); }
const filaAdd=(it)=>filaOp('readwrite',st=>st.put(it));
const filaDel=(id)=>filaOp('readwrite',st=>st.delete(id));
const filaTodos=()=>filaOp('readonly',st=>st.getAll());

/* v5.0: dados do trabalho (o mesmo formato do "Exportar backup") para a revisão no servidor */
async function dadosBlob(job){ if(!job) return null; const photos={};
  for(const id of photoIdsJob(job)){ const p=await getPhoto(id); if(p) photos[id]=p; }
  const j=JSON.parse(JSON.stringify(job)); delete j.revisao;
  return new Blob([JSON.stringify({app:'xpa-inspecoes', v:2, job:j, photos})],{type:'application/json'}); }
async function atualizarStatus(){ try{ const j=await api('status'); setCfg(Object.assign(cfg(),{revisao:!!j.revisao, revisor:!!j.revisor})); return j; }catch(e){ return null; } }
function montarForm(it){ const fd=new FormData();
  ['empresa_id','tipo','titulo','data_servico','equipamento','unidade'].forEach(k=>fd.append(k,it[k]||''));
  fd.append('avisar',it.avisar?'1':'0'); fd.append('id_app',it.id); fd.append('arquivo',it.blob,it.filename);
  if(it.dados) fd.append('dados',it.dados,'dados_trabalho.json'); /* v5.0 */
  /* v4.9: painel */
  if(it.categoria) fd.append('categoria',it.categoria); if(it.data_validade) fd.append('data_validade',it.data_validade); if(it.num_art) fd.append('num_art',it.num_art);
  if(it.indicadores) fd.append('indicadores',JSON.stringify(it.indicadores)); if(it.substituir) fd.append('substituir','1');
  if(it.pendencias&&it.pendencias.length){ fd.append('pendencias',JSON.stringify(it.pendencias)); (it.pendFotos||[]).forEach((b,i)=>fd.append('pend_foto_'+i,b,'pendencia_'+i+'.jpg')); }
  return fd; }
async function enviar(it){ return api('publicar',{body:montarForm(it)}); }

let enviando=false;
async function processarFila(silencioso, forcar){
  if(enviando||!navigator.onLine||!cfg().chave) return; enviando=true;
  try{ const itens=await filaTodos(); let n=0;
    for(const it of itens){
      if(it.erro&&!forcar) continue; /* recusado pelo servidor: só reenvia quando pedido (XPA_AREA_CLIENTE.enviarFila) */
      try{ await enviar(it); await filaDel(it.id); n++; }
      catch(e){
        if(e.status&&e.status>=400&&e.status<500&&e.status!==429){ it.erro=e.message; await filaAdd(it);
          if(!silencioso) toast('Envio da fila recusado: '+e.message);
          if(e.status===401) break; /* chave inválida: parar para não bloquear o IP */ }
        else break; /* sem conexão ou servidor fora: tenta de novo mais tarde */ } }
    if(n&&!silencioso) toast(n+' relatório(s) da fila publicado(s) na Área do Cliente.');
  } catch(e){} finally{ enviando=false; }
}
window.addEventListener('online',()=>processarFila());
setTimeout(()=>processarFila(),5000);
setInterval(()=>processarFila(true),60000);

/* ---------- telas ---------- */
function telaConfig(depois){
  const c=cfg();
  modal(`<p style="margin-top:0;font-weight:bold;color:var(--navy)">Área do Cliente – configurar</p>
  <p class="note" style="margin-top:0">Crie a chave no site: Área do Cliente &gt; Painel XPA &gt; <b>Chaves do app XPA Inspeções</b>. Cada aparelho usa a sua.</p>
  <label class="note">Endereço da API</label><input id="acUrl" value="${esc(c.url||URL_PADRAO)}" style="width:100%;margin-bottom:8px">
  <label class="note">Chave do aplicativo</label><input id="acChave" value="${esc(c.chave||'')}" placeholder="xpa_…" style="width:100%" autocomplete="off">
  <div id="acMsg" class="note" style="min-height:18px;margin-top:6px"></div>
  <div class="row" style="justify-content:flex-end;gap:8px"><button id="acCan">Cancelar</button><button class="btn gold" id="acOk">Salvar e testar</button></div>`);
  $('#acCan').onclick=fechar;
  $('#acOk').onclick=async()=>{ const url=$('#acUrl').value.trim()||URL_PADRAO, chave=$('#acChave').value.trim();
    setCfg({url,chave}); $('#acMsg').textContent='Testando…';
    try{ const j=await api('status'); setCfg(Object.assign(cfg(),{revisao:!!j.revisao, revisor:!!j.revisor})); await carregarEmpresas(); $('#acMsg').textContent='Conectado ('+j.chave+')'+(j.revisor?' · revisor':'')+'.'; toast('Área do Cliente configurada.'); processarFila(false,true); setTimeout(()=>{ fechar(); if(depois) depois(); },600); }
    catch(e){ $('#acMsg').textContent='Não conectou: '+e.message; } };
}

function tipoPadrao(nome){ const s=(nome||'').toLowerCase();
  if(/termogr|ultrass|preditiv/.test(s)) return 'preditiva';
  if(/laudo|spda|nr-?10/.test(s)) return 'laudo';
  if(/ensaio|vlf|epi|tangente/.test(s)) return 'ensaio';
  if(/estudo/.test(s)) return 'estudo';
  if(/manuten|inspe|gerador|motor|subesta|visita/.test(s)) return 'manutencao';
  return 'outro'; }
const norm=(s)=>(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
function empresaProvavel(lista, cliente){ const c=norm(cliente); if(!c) return '';
  const p=lista.find(e=>norm(e.nome)===c)||lista.find(e=>norm(e.nome).includes(c)||c.includes(norm(e.nome)));
  if(p) return p.id; const w=c.split(' ').filter(x=>x.length>3);
  const q=lista.find(e=>w.some(x=>norm(e.nome).includes(x))); return q?q.id:''; }

async function telaEnviar(filename, blob){
  if(!cfg().chave){ telaConfig(()=>telaEnviar(filename,blob)); return; }
  const info=window.XPA_PDF_INFO||{}; const h=info.h||{};
  const job=(typeof CUR!=='undefined')?CUR:null; const rev=job&&job.revisao?job.revisao:null; /* v5.0: modo revisor */
  const revOn=!rev&&cfg().revisao!==false; /* técnico: vai para revisão */
  let lista=empCache();
  modal(`<p style="margin-top:0;font-weight:bold;color:var(--navy)">${rev?'Enviar versão final para assinatura':(revOn?'Enviar para revisão':'Publicar na Área do Cliente')}</p>
  ${rev?`<p class="note" style="margin-top:0">Rascunho nº ${rev.id}${rev.empresa?' · '+esc(rev.empresa):''}. Depois do envio, assine o PDF no painel do site (Revisão de relatórios) para publicar.</p>`:''}
  ${revOn?`<p class="note" style="margin-top:0">O relatório vai para a revisão da XPA. O cliente só recebe depois de revisado e assinado.</p>`:''}
  <p class="note" style="margin-top:0;word-break:break-all">${esc(filename)}</p>
  <label class="note">Empresa cliente</label><select id="acEmp" style="width:100%;margin-bottom:8px"></select>
  <label class="note">Tipo de documento</label><select id="acTipo" style="width:100%;margin-bottom:8px">${Object.entries(TIPOS).map(([k,v])=>`<option value="${k}">${esc(v)}</option>`).join('')}</select>
  <label class="note">Título (como o cliente vê)</label><input id="acTit" style="width:100%;margin-bottom:8px">
  <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
    <div><label class="note">Data do serviço</label><input id="acData" type="date" style="width:100%"></div>
    <div><label class="note">Unidade</label><input id="acUni" style="width:100%"></div></div>
  <label class="note">Equipamento / área (opcional)</label><input id="acEq" style="width:100%;margin-bottom:8px">
  <div style="border:1px solid var(--line,#E2E6ED);border-radius:10px;padding:10px;margin:4px 0 10px">
    <p class="note" style="margin:0 0 6px;font-weight:bold;color:var(--navy)">Painel do cliente (semáforo)</p>
    <label class="note">Serviço</label><select id="acCat" style="width:100%;margin-bottom:8px">${Object.entries(CATS).map(([k,v])=>`<option value="${k}">${esc(v)}</option>`).join('')}</select>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
      <div><label class="note">Validade / próximo vencimento</label><input id="acVal" type="date" style="width:100%"></div>
      <div><label class="note">Nº da ART</label><input id="acArt" style="width:100%" placeholder="opcional"></div></div>
    <label style="display:flex;gap:8px;align-items:center;font-size:13px;margin-top:8px"><input type="checkbox" id="acSub" style="-webkit-appearance:checkbox;appearance:auto;width:18px;height:18px;flex:0 0 18px;margin:0;padding:0"> Relatório antigo: substituir a versão já publicada com o mesmo título</label>
    <label id="acPendL" style="display:none;gap:8px;align-items:center;font-size:13px;margin-top:8px"><input type="checkbox" id="acPend" checked style="-webkit-appearance:checkbox;appearance:auto;width:18px;height:18px;flex:0 0 18px;margin:0;padding:0"> <span id="acPendT"></span></label>
  </div>
  <label style="display:flex;gap:8px;align-items:center;font-size:13px"><input type="checkbox" id="acAv" checked style="-webkit-appearance:checkbox;appearance:auto;width:18px;height:18px;flex:0 0 18px;margin:0;padding:0"> Avisar os usuários da empresa por e-mail</label>
  <div id="acMsg" class="note" style="min-height:18px;margin-top:6px"></div>
  <div class="row" style="justify-content:space-between;gap:8px;flex-wrap:wrap"><button id="acCfg">⚙️ Configurar</button>
    <span style="display:flex;gap:8px"><button id="acCan">Cancelar</button><button class="btn gold" id="acOk">${rev?'✍️ Enviar para assinatura':(revOn?'📤 Enviar para revisão':'🌐 Publicar')}</button></span></div>`);
  const preencher=()=>{ const sel=$('#acEmp'); const atual=sel.value;
    sel.innerHTML='<option value="">— escolha —</option>'+lista.map(e=>`<option value="${e.id}">${esc(e.nome)}${e.acessos?'':' (sem acessos)'}</option>`).join('');
    sel.value=atual||empresaProvavel(lista,h.cliente)||''; };
  preencher();
  $('#acTipo').value=tipoPadrao((info.titulo||'')+' '+filename);
  $('#acTit').value=[h.numero, info.titulo].filter(Boolean).join(' – ')||filename.replace(/\.pdf$/i,'').replace(/_/g,' ');
  $('#acData').value=/^\d{4}-\d{2}-\d{2}$/.test(h.data||'')?h.data:today();
  $('#acUni').value=h.local||'';
  /* v4.9: painel */
  const pendLista=((info.painel||{}).pend)||[];
  const calcVal=()=>{ const c=$('#acCat').value; const m=(c==='poda'&&MESES_PERIODO[h.periodo])||CAT_MESES[c]||12; $('#acVal').value=c?somaMeses($('#acData').value,m):''; };
  $('#acCat').value=catPadrao(info,filename); calcVal();
  $('#acCat').onchange=calcVal; $('#acData').addEventListener('change',calcVal);
  $('#acArt').value=h.artNum||h.art||'';
  if(pendLista.length){ const n=k=>pendLista.filter(p=>p.sev===k).length;
    $('#acPendL').style.display='flex';
    $('#acPendT').textContent=`Enviar ${pendLista.length} pendência(s) ao painel (Críticas ${n('A')} · Altas ${n('B')} · Moderadas ${n('C')}), com fotos`; }
  if(rev&&rev.meta){ const m=rev.meta; /* v5.0: o que o técnico escolheu continua valendo; o revisor pode mudar */
    if(rev.empresa_id) $('#acEmp').value=String(rev.empresa_id);
    if(m.tipo) $('#acTipo').value=m.tipo; if(m.titulo) $('#acTit').value=m.titulo; if(m.data_servico) $('#acData').value=m.data_servico;
    if(m.unidade!==undefined) $('#acUni').value=m.unidade; if(m.equipamento) $('#acEq').value=m.equipamento;
    if(m.categoria!==undefined){ $('#acCat').value=m.categoria; } if(m.data_validade) $('#acVal').value=m.data_validade; if(m.num_art) $('#acArt').value=m.num_art;
    $('#acAv').checked=String(m.avisar)==='1'; $('#acSub').checked=String(m.substituir)==='1'; }
  if(revOn){ $('#acPendL').style.display='none'; $('#acPend').checked=false; }
  $('#acCan').onclick=fechar; $('#acCfg').onclick=()=>telaConfig(()=>telaEnviar(filename,blob));
  if(navigator.onLine) atualizarStatus(); /* v5.0: revisão ligada/desligada e permissão de revisor */
  if(navigator.onLine) carregarEmpresas().then(l=>{ lista=l; preencher(); }).catch(e=>{ if(!lista.length) $('#acMsg').textContent='Não foi possível carregar as empresas: '+e.message; });
  else if(!lista.length) $('#acMsg').textContent='Sem internet e sem lista de empresas salva. Abra esta tela uma vez com internet.';
  $('#acOk').onclick=async()=>{
    const it={ id:'r'+Date.now().toString(36)+Math.random().toString(36).slice(2,8), filename, blob,
      empresa_id:$('#acEmp').value, tipo:$('#acTipo').value, titulo:$('#acTit').value.trim(), data_servico:$('#acData').value,
      equipamento:$('#acEq').value.trim(), unidade:$('#acUni').value.trim(), avisar:$('#acAv').checked, criado:Date.now(),
      categoria:$('#acCat').value, data_validade:$('#acCat').value?$('#acVal').value:'', num_art:$('#acArt').value.trim(),
      indicadores:((info.painel||{}).ind)||null, substituir:$('#acSub').checked };
    if(!it.empresa_id){ $('#acMsg').textContent='Escolha a empresa cliente.'; return; }
    if(rev||revOn){ $('#acMsg').textContent='Preparando os dados do trabalho…'; try{ it.dados=await dadosBlob(job); }catch(e){ it.dados=null; } $('#acMsg').textContent=''; }
    if(rev){ /* v5.0: versão final do revisor – envio direto (o revisor está online) */
      if(pendLista.length&&$('#acPend').checked){ const m=await montarPendencias(pendLista); it.pendencias=m.pend; it.pendFotos=m.fotos; }
      const b=$('#acOk'); b.disabled=true; b.textContent='Enviando…';
      try{ const j=await api('revisao_final&id='+encodeURIComponent(rev.id),{body:montarForm(it)});
        rev.enviado=Date.now(); if(typeof saveCur==='function') saveCur(); fechar(); toast(j.mensagem||'Versão final enviada.');
        if(window.XPA_REVISAO) XPA_REVISAO.finalEnviada(rev); }
      catch(e){ b.disabled=false; b.textContent='✍️ Enviar para assinatura'; $('#acMsg').textContent='Não enviado: '+e.message; }
      return; }
    if(pendLista.length&&$('#acPend').checked){ $('#acMsg').textContent='Preparando as fotos das pendências…';
      const m=await montarPendencias(pendLista); it.pendencias=m.pend; it.pendFotos=m.fotos; $('#acMsg').textContent=''; }
    it.empresa_nome=(lista.find(e=>String(e.id)===String(it.empresa_id))||{}).nome||'';
    const b=$('#acOk'); b.disabled=true; b.textContent='Enviando…';
    if(!navigator.onLine){ await filaAdd(it); fechar(); toast('Sem internet: o relatório será publicado quando a conexão voltar.'); return; }
    try{ const j=await enviar(it); fechar(); toast(j.mensagem||'Relatório publicado na Área do Cliente.'); }
    catch(e){ if(!e.status||e.status>=500||e.status===429){ await filaAdd(it); fechar(); toast('Falha de conexão: o envio ficou na fila e será repetido automaticamente.'); }
      else{ b.disabled=false; b.textContent=revOn?'📤 Enviar para revisão':'🌐 Publicar'; $('#acMsg').textContent='Não enviado: '+e.message; } }
  };
}

/* ---------- integra no "Arquivo pronto" de todos os módulos ---------- */
const original=window.saveFile;
if(typeof original==='function'){
  window.saveFile=async function(filename, data){
    const r=await original.apply(this,arguments);
    if(/\.pdf$/i.test(filename)&&$('#modal').classList.contains('show')&&$('#fNo')){
      const blob=data instanceof Blob?data:new Blob([data],{type:'application/pdf'});
      const rv=(typeof CUR!=='undefined'&&CUR&&CUR.revisao);
      const btn=document.createElement('button'); btn.className=rv?'btn gold':'btn'; btn.id='fArea';
      btn.textContent=rv?'✍️ Enviar versão final para assinatura':(cfg().revisao!==false&&cfg().chave?'📤 Enviar para revisão':'🌐 Publicar na Área do Cliente');
      $('#fNo').parentNode.insertBefore(btn,$('#fNo')); btn.onclick=()=>telaEnviar(filename,blob);
    }
    return r;
  };
}
window.XPA_AREA_CLIENTE={configurar:(depois)=>telaConfig(depois), fila:filaTodos, enviarFila:()=>processarFila(false,true), api, temChave:()=>!!cfg().chave,
  ehRevisor:()=>!!cfg().revisor, atualizarStatus};
})();
