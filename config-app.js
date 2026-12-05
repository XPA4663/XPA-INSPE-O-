/* ======================= v5.9 (05/12/2026) – TELA DE CONFIGURAÇÕES =======================
   Botão "⚙️ Configurações" na tela inicial, reunindo o que antes ficava espalhado:
   conta, nome no relatório, chave da Área do Cliente, Google Drive, clientes e modelos salvos
   neste aparelho, sincronização e versão do app. */
(function(){
const APP_VERSAO='5.9';
const LS=(k,v)=>{ try{ if(v===undefined) return localStorage.getItem(k); if(v===null) localStorage.removeItem(k); else localStorage.setItem(k,v); }catch(e){ return null; } };
const J=(k,d)=>{ try{ return JSON.parse(localStorage.getItem(k)||'')||d; }catch(e){ return d; } };
const fechar=()=>$('#modal').classList.remove('show');

(function(){ const st=document.createElement('style'); st.textContent=`
.cfg-sec{font-size:12px;font-weight:bold;color:#6B7385;text-transform:uppercase;letter-spacing:.4px;margin:14px 0 6px}
.cfg-box{border:1px solid #E2E6ED;border-radius:10px;padding:10px;background:#fff}
.cfg-row{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:5px 0}
.cfg-row+.cfg-row{border-top:1px solid #EEF0F4}
.cfg-ok{color:#1E6B37;font-weight:bold}.cfg-no{color:#9B2C22;font-weight:bold}
.cfg-row button{padding:6px 10px;font-size:13px;white-space:nowrap}
.cfg-x{padding:2px 9px!important;color:#9B2C22}`; document.head.appendChild(st); })();

async function abrir(){
  const AC=window.XPA_AREA_CLIENTE; const acCfg=J('xpa_area_cliente',{}); const temChave=!!(AC&&AC.temChave());
  const conta=(typeof FBUSER!=='undefined'&&FBUSER&&FBUSER.email)||'';
  const drive=LS('xpa-drive-conta')||''; const auto=LS('xpa-fsc-drive-auto')==='1';
  const extras=J('xpa-clientes-extras',[]); const modelos=J('xpa-fsc-modelos',[]);
  const pend=(typeof PENDING!=='undefined')?PENDING:0;
  $('#mbox').innerHTML=`<p style="margin-top:0;font-weight:bold;color:var(--navy);font-size:17px">⚙️ Configurações</p>
  <div style="max-height:66vh;overflow:auto;padding-right:2px">
  <div class="cfg-sec">Conta</div>
  <div class="cfg-box"><div class="cfg-row"><span>👤 ${esc(conta||'—')}</span>${conta?'<button id="cfSair">Sair</button>':''}</div>
    <div class="cfg-row"><span>Sincronização</span><span class="${pend?'cfg-no':'cfg-ok'}">${pend?pend+' item(ns) pendente(s)':'✓ em dia'}</span></div></div>

  <div class="cfg-sec">Relatórios</div>
  <div class="cfg-box"><label class="note">Seu nome (aparece nos relatórios de equipe)</label>
    <input id="cfNome" value="${esc(LS('xpa_meu_nome')||'')}" placeholder="Ex.: Magidiel Xavier" style="width:100%"></div>

  <div class="cfg-sec">Área do Cliente e leitura de placa</div>
  <div class="cfg-box"><div class="cfg-row"><span>Chave do app: ${temChave?`<span class="cfg-ok">configurada</span>${acCfg.revisor?' · revisor':''}`:'<span class="cfg-no">não configurada</span>'}</span>
    <button id="cfChave">${temChave?'Trocar':'Configurar'}</button></div>
    <div class="cfg-row"><span class="note">A chave é criada no site: Área do Cliente › Painel XPA › Chaves do app.</span><button id="cfTeste" ${temChave?'':'disabled'}>Testar</button></div></div>

  <div class="cfg-sec">Google Drive (folha de serviço de campo)</div>
  <div class="cfg-box"><div class="cfg-row"><span>Conta: ${drive?esc(drive):'<span class="note">nenhuma (escolhida no 1º envio)</span>'}</span>${drive?'<button id="cfDrv">Trocar</button>':''}</div>
    <label class="cfg-row" style="justify-content:flex-start"><input type="checkbox" id="cfAuto" style="width:auto" ${auto?'checked':''}> Salvar no Drive sempre que gerar a folha</label></div>

  <div class="cfg-sec">Clientes cadastrados neste aparelho (${extras.length})</div>
  <div class="cfg-box">${extras.length?extras.map((n,i)=>`<div class="cfg-row"><span>${esc(n)}</span><button class="cfg-x" data-cx="${i}" title="Remover">×</button></div>`).join(''):'<span class="note">Nenhum. A lista fixa da XPA vem junto com o app.</span>'}</div>

  <div class="cfg-sec">Modelos de escopo salvos (${modelos.length})</div>
  <div class="cfg-box">${modelos.length?modelos.map((m,i)=>`<div class="cfg-row"><span>${esc(m.nome||m.titulo||'Modelo '+(i+1))}</span><button class="cfg-x" data-mx="${i}" title="Remover">×</button></div>`).join(''):'<span class="note">Nenhum. Salve um escopo na folha de serviço de campo para usar de novo.</span>'}</div>

  <div class="cfg-sec">App</div>
  <div class="cfg-box"><div class="cfg-row"><span>Versão ${APP_VERSAO} · ${esc(location.host)}</span><button id="cfAtu">Procurar atualização</button></div>
    <div class="cfg-row"><span class="note">Instalar na tela inicial: Chrome › ⋮ › Instalar app (iPhone: Safari › Compartilhar › Tela de Início).</span></div></div>
  </div>
  <div class="row" style="justify-content:flex-end;margin-top:10px"><button class="btn gold" id="cfOk">Fechar</button></div>`;
  $('#modal').classList.add('show');
  $('#cfOk').onclick=fechar;
  $('#cfNome').onchange=e=>{ LS('xpa_meu_nome',e.target.value.trim()||null); toast('Nome salvo.'); };
  $('#cfAuto').onchange=e=>LS('xpa-fsc-drive-auto',e.target.checked?'1':'0');
  if($('#cfDrv')) $('#cfDrv').onclick=()=>{ LS('xpa-drive-conta',null); try{ sessionStorage.removeItem('xpa-drive-tok'); }catch(e){} toast('Na próxima vez o app pede a conta Google.'); abrir(); };
  $('#cfChave').onclick=()=>{ if(AC) AC.configurar(()=>abrir()); };
  $('#cfTeste').onclick=async()=>{ const b=$('#cfTeste'); b.disabled=true; b.textContent='Testando…';
    const j=AC&&AC.atualizarStatus?await AC.atualizarStatus():null; b.disabled=false; b.textContent='Testar';
    toast(j?`Conectado${j.chave?' ('+j.chave+')':''}${j.revisor?' · revisor':''}.`:'Não conectou: confira a chave e a internet.'); };
  document.querySelectorAll('[data-cx]').forEach(b=>b.onclick=()=>{ const l=J('xpa-clientes-extras',[]); l.splice(+b.dataset.cx,1); LS('xpa-clientes-extras',JSON.stringify(l)); abrir(); });
  document.querySelectorAll('[data-mx]').forEach(b=>b.onclick=()=>confirmBox('Remover este modelo de escopo?',()=>{ const l=J('xpa-fsc-modelos',[]); l.splice(+b.dataset.mx,1); LS('xpa-fsc-modelos',JSON.stringify(l)); abrir(); }));
  if($('#cfSair')) $('#cfSair').onclick=()=>{ const s=$('#lg_sair'); if(s) s.click(); else fechar(); };
  $('#cfAtu').onclick=async()=>{ const b=$('#cfAtu'); b.disabled=true; b.textContent='Procurando…';
    try{ const r=navigator.serviceWorker&&await navigator.serviceWorker.getRegistration(); if(r){ await r.update(); }
      if(r&&(r.waiting||r.installing)){ toast('Atualização encontrada. Reabrindo o app…'); setTimeout(()=>location.reload(),1500); }
      else { b.textContent='Você já está na versão mais recente'; } }catch(e){ b.disabled=false; b.textContent='Procurar atualização'; toast('Sem internet para procurar atualização.'); } };
}
window.abrirConfiguracoes=abrir;
})();
