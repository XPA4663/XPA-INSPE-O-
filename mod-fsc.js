/* ======================= MÓDULO: FSC – FOLHA DE SERVIÇO DE CAMPO =======================
   Uma folha por serviço: dados do serviço, equipamentos atendidos (TAG), escopo executado
   (Sim / Não / N/A), observações e assinaturas na tela (XPA e cliente).
   PDF de uma página no padrão XPA (sem capa), para o cliente assinar ao final do serviço.
   Escopo: modelos prontos, modelos salvos no aparelho ou colado da proposta (uma atividade por linha). */
(function(){
const ST=['Sim','Não','N/A'];
const LS_MOD='xpa-fsc-modelos';

/* modelos de escopo que já vêm no app */
const MODELOS_FIXOS=[
  {nome:'Corretiva em disjuntores MT a pequeno volume de óleo (banho de prata e vedações)',
   titulo:'Corretiva em disjuntores MT a pequeno volume de óleo',
   itens:[
    'Extração dos disjuntores e ensaio de resistência de contatos "como encontrado"',
    'Drenagem do óleo, desmontagem dos polos e inspeção com registro fotográfico',
    'Limpeza e banho de nitrato de prata nos contatos fixos e móveis',
    'Substituição dos kits de vedação e limpeza das câmaras e tubos isolantes',
    'Reposição de óleo isolante novo, com ensaio de rigidez dielétrica',
    'Montagem, lubrificação e ajustes de curso e penetração dos contatos',
    'Ensaios finais (contatos, isolamento 5 kVcc, oscilografia) e testes funcionais',
    'Reinserção nos cubículos e recolhimento do óleo usado']},
];
function modelosSalvos(){ try{ return JSON.parse(localStorage.getItem(LS_MOD)||'[]'); }catch(e){ return []; } }
function gravarModelos(l){ try{ localStorage.setItem(LS_MOD,JSON.stringify(l)); return true; }catch(e){ return false; } }
const todosModelos=()=>MODELOS_FIXOS.map(m=>Object.assign({fixo:true},m)).concat(modelosSalvos());

(function(){ if(document.getElementById('fsc-css')) return; const st=document.createElement('style'); st.id='fsc-css'; st.textContent=`
.fsc-it{display:grid;grid-template-columns:1fr auto auto;gap:6px;align-items:center;padding:6px 0;border-bottom:1px solid #EEF0F4}
.fsc-it:last-child{border-bottom:0}
.fsc-it textarea{min-height:38px}
.fsc-sn{display:flex;gap:4px}
.fsc-sn button{padding:6px 9px;min-width:42px;border-radius:7px;border:1px solid #D5DAE2;background:#fff;font-size:13px}
.fsc-sn button.on-Sim{background:#E5F4E4;border-color:#2F8F4E;color:#1E6B37;font-weight:bold}
.fsc-sn button.on-Não{background:#FBEBEB;border-color:#C0392B;color:#9B2C22;font-weight:bold}
.fsc-sn button.on-N\\/A{background:#F0EFEC;border-color:#8A93A6;color:#4A5263;font-weight:bold}
.fsc-tag{display:grid;grid-template-columns:1fr 1.4fr auto auto;gap:6px;align-items:center;margin-bottom:6px}
.fsc-tag input{min-width:0}
.fsc-ex{padding:6px 10px;border-radius:7px;border:1px solid #D5DAE2;background:#fff;font-size:13px;white-space:nowrap}
.fsc-ex.on{background:#E5F4E4;border-color:#2F8F4E;color:#1E6B37;font-weight:bold}
.fsc-ass{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.fsc-ass .box{border:1px dashed #B8C2D6;border-radius:8px;min-height:90px;display:flex;align-items:center;justify-content:center;background:#fff;cursor:pointer}
.fsc-ass img{max-width:100%;max-height:86px}
.fsc-pad{width:100%;height:200px;border:1px solid #D5DAE2;border-radius:8px;background:#fff;touch-action:none}
.fsc-it .x,.fsc-tag .x{width:auto;padding:6px 11px}
.fsc-it textarea{resize:vertical;overflow:hidden}
@media(max-width:520px){.fsc-it{grid-template-columns:1fr auto}.fsc-it textarea{grid-column:1 / -1}.fsc-tag{grid-template-columns:1fr 1fr}.fsc-tag .fsc-ex{justify-self:start}.fsc-tag .x{justify-self:end}.fsc-ass{grid-template-columns:1fr}}`; document.head.appendChild(st); })();

function novoH(){ return {numero:'', rev:'', titulo:'', pedido:'', pt:'', equipe:'', contato:'', escopo:[], tags:[],
  assXpa:'', assXpaNome:'', assCli:'', assCliNome:''}; }
const photoIds=()=>[];
const linhas=(t)=>String(t||'').split(/\r?\n/).map(s=>s.replace(/^\s*(?:[-•*·]|\d+[.)\-–]?)\s*/,'').trim()).filter(Boolean);

/* ---------- tela ---------- */
function vJob(){
  const h=CUR.h; h.escopo=h.escopo||[]; h.tags=h.tags||[];
  const marc=h.escopo.filter(e=>e.st).length;
  $('#app').innerHTML=storageBanner()+datalists()+`<div class="row" style="margin-bottom:8px"><button id="back">‹ Trabalhos</button></div>
  <div class="sec">Dados do serviço</div>
  <div class="card hdr"><div class="grid">
    ${field('cliente','Cliente',h)}${field('local','Local / subestação',h)}
    ${field('titulo','Serviço (aparece no título da folha)',h,'text','Ex.: Corretiva em disjuntores MT Siemens')}
    ${field('numero','Proposta nº',h,'text','Ex.: 11_26090')}${field('rev','Revisão da proposta',h,'text','Ex.: 01')}
    ${field('pedido','Pedido de compra nº',h)}${field('data','Data de execução',h,'date')}
    ${field('pt','PT nº',h)}${field('equipe','Equipe XPA',h,'text','Ex.: 01 técnico e 01 auxiliar')}
    ${field('contato','Contato técnico do cliente',h)}
  </div></div>

  <div class="sec">Equipamentos atendidos (${h.tags.length})</div>
  <div class="card" id="tg">${h.tags.map((t,i)=>`<div class="fsc-tag" data-i="${i}">
      <input data-t="tag" value="${esc(t.tag)}" placeholder="TAG">
      <input data-t="desc" value="${esc(t.desc)}" placeholder="Tipo / descrição (opcional)">
      <button class="fsc-ex ${t.exec?'on':''}" data-ex="${i}">${t.exec?'✓ Executado':'Executado?'}</button>
      <button class="danger x" data-rmt="${i}" title="Remover">×</button></div>`).join('')||'<div class="empty">Nenhum equipamento lançado.</div>'}
    <div class="row" style="margin-top:6px"><button class="lbtn" id="addt">+ Equipamento</button><button class="lbtn" id="colt">📋 Colar lista de TAGs</button>${h.tags.length?'<button class="lbtn" id="allt">✓ Marcar todos executados</button>':''}</div></div>

  <div class="sec">Escopo executado (${marc}/${h.escopo.length} marcados)</div>
  <div class="card" id="es">${h.escopo.map((e,i)=>`<div class="fsc-it" data-i="${i}">
      <textarea data-e="${i}" rows="1">${esc(e.t)}</textarea>
      <div class="fsc-sn">${ST.map(s=>`<button data-st="${i}" data-v="${s}" class="${e.st===s?'on-'+s:''}">${s}</button>`).join('')}</div>
      <button class="danger x" data-rme="${i}" title="Remover">×</button></div>`).join('')||'<div class="empty">Escopo vazio. Carregue um modelo ou cole o escopo da proposta.</div>'}
    <div class="row" style="margin-top:8px;flex-wrap:wrap"><button class="lbtn" id="mod">📂 Carregar modelo</button><button class="lbtn" id="col">📋 Colar escopo da proposta</button><button class="lbtn" id="adde">+ Atividade</button>
      ${h.escopo.length?'<button class="lbtn" id="alls">✓ Tudo "Sim"</button><button class="lbtn" id="salv">💾 Salvar como modelo</button>':''}</div></div>

  <div class="sec">Observações</div>
  <div class="card hdr">${field('obs','Observações (pendências, componentes a substituir, esperas, serviços fora do escopo)',h,'textarea')}</div>

  <div class="sec">Assinaturas</div>
  <div class="card"><div class="fsc-ass">
    <div><label>Responsável XPA</label><div class="box" data-ass="assXpa">${h.assXpa?`<img src="${h.assXpa}">`:'<span class="note">Toque para assinar</span>'}</div>
      <div class="hdr">${field('assXpaNome','Nome',h)}</div></div>
    <div><label>Cliente</label><div class="box" data-ass="assCli">${h.assCli?`<img src="${h.assCli}">`:'<span class="note">Toque para assinar</span>'}</div>
      <div class="hdr">${field('assCliNome','Nome',h,'text',h.contato||'')}</div></div>
  </div><div class="note" style="margin-top:6px">Ao assinar, o cliente declara que os serviços marcados foram executados e os equipamentos entregues para reenergização.</div></div>`
  +(window.equipeHtml?equipeHtml():'')+`<div class="row" style="margin-top:14px"><button class="btn ghost" id="bk">Exportar backup</button><button class="btn danger" id="del">Excluir trabalho</button></div>`;

  document.querySelectorAll('.hdr').forEach(el=>bindFields(el,h));
  bindJobFooter();
  // equipamentos
  document.querySelectorAll('.fsc-tag').forEach(row=>{ const t=h.tags[+row.dataset.i];
    row.querySelectorAll('[data-t]').forEach(inp=>{ const fn=()=>{ t[inp.dataset.t]=inp.value; saveCur(); }; inp.oninput=fn; inp.onchange=fn; }); });
  document.querySelectorAll('[data-ex]').forEach(b=>b.onclick=()=>{ const t=h.tags[+b.dataset.ex]; t.exec=!t.exec; saveCur(); vJob(); });
  document.querySelectorAll('[data-rmt]').forEach(b=>b.onclick=()=>{ h.tags.splice(+b.dataset.rmt,1); saveCur(); vJob(); });
  $('#addt').onclick=()=>{ h.tags.push({tag:'',desc:'',exec:false}); saveCur(); vJob(); };
  $('#colt').onclick=()=>colar('Colar lista de TAGs','Uma TAG por linha. Para incluir a descrição, separe com ";" (ex.: GA.16.DJ; 3AC · 800 A).',txt=>{
    linhas(txt).forEach(l=>{ const [tag,...d]=l.split(/\s*[;\t]\s*/); h.tags.push({tag,desc:d.join(' '),exec:false}); }); });
  if($('#allt')) $('#allt').onclick=()=>{ h.tags.forEach(t=>t.exec=true); saveCur(); vJob(); };
  // escopo
  const fit=(ta)=>{ ta.style.height='auto'; ta.style.height=(ta.scrollHeight+2)+'px'; };
  document.querySelectorAll('[data-e]').forEach(ta=>{ fit(ta); ta.oninput=()=>{ h.escopo[+ta.dataset.e].t=ta.value; saveCur(); fit(ta); }; });
  document.querySelectorAll('[data-st]').forEach(b=>b.onclick=()=>{ const e=h.escopo[+b.dataset.st]; e.st=(e.st===b.dataset.v)?'':b.dataset.v; saveCur(); vJob(); });
  document.querySelectorAll('[data-rme]').forEach(b=>b.onclick=()=>{ h.escopo.splice(+b.dataset.rme,1); saveCur(); vJob(); });
  $('#adde').onclick=()=>{ h.escopo.push({t:'',st:''}); saveCur(); vJob(); };
  $('#mod').onclick=escolherModelo;
  $('#col').onclick=()=>colar('Colar escopo da proposta','Cole as atividades do escopo, uma por linha. Marcadores (•, -, 1.) são retirados.',txt=>{
    linhas(txt).forEach(t=>h.escopo.push({t,st:''})); });
  if($('#alls')) $('#alls').onclick=()=>{ h.escopo.forEach(e=>{ if(!e.st) e.st='Sim'; }); saveCur(); vJob(); toast('Atividades sem marcação ficaram como "Sim".'); };
  if($('#salv')) $('#salv').onclick=salvarModelo;
  document.querySelectorAll('[data-ass]').forEach(el=>el.onclick=()=>assinar(el.dataset.ass));
  setBar(`<button class="btn" id="drv">☁️ Drive${h.driveLink?' ✓':''}</button><button class="btn gold" id="pdf">Gerar folha (PDF)</button>`);
  $('#pdf').onclick=()=>gerarPDF();
  $('#drv').onclick=driveOpcoes;
}

/* ---------- modelos ---------- */
function escolherModelo(){
  const ms=todosModelos();
  $('#mbox').innerHTML=`<p style="margin-top:0;font-weight:bold;color:var(--navy)">Carregar modelo de escopo</p>
  <div style="display:grid;gap:6px;max-height:55vh;overflow:auto">${ms.map((m,i)=>`<div class="row" style="gap:6px"><button class="tp" data-m="${i}" style="text-align:left;flex:1">${m.fixo?'📌':'💾'} <b>${esc(m.nome)}</b><br><span class="note">${m.itens.length} atividade(s)</span></button>${m.fixo?'':`<button class="danger" data-dm="${i}" title="Excluir modelo">×</button>`}</div>`).join('')}</div>
  <p class="note">As atividades do modelo são somadas às que já estão na folha.</p>
  <div class="row" style="justify-content:flex-end"><button id="mn">Cancelar</button></div>`;
  $('#modal').classList.add('show');
  $('#mn').onclick=()=>$('#modal').classList.remove('show');
  document.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>{ const m=ms[+b.dataset.m], h=CUR.h;
    m.itens.forEach(t=>h.escopo.push({t,st:''})); if(!h.titulo&&m.titulo) h.titulo=m.titulo;
    saveCur(); $('#modal').classList.remove('show'); vJob(); toast(`Modelo carregado: ${m.itens.length} atividade(s).`); });
  document.querySelectorAll('[data-dm]').forEach(b=>b.onclick=()=>{ const m=ms[+b.dataset.dm];
    gravarModelos(modelosSalvos().filter(x=>x.nome!==m.nome)); escolherModelo(); toast('Modelo excluído.'); });
}
function salvarModelo(){
  const h=CUR.h;
  $('#mbox').innerHTML=`<p style="margin-top:0;font-weight:bold;color:var(--navy)">Salvar escopo como modelo</p>
  <label>Nome do modelo</label><input id="mnome" value="${esc(h.titulo||'')}" placeholder="Ex.: Preventiva de cabine primária">
  <p class="note">Fica salvo neste aparelho, com as ${h.escopo.length} atividade(s) atuais (sem as marcações).</p>
  <div class="row" style="justify-content:flex-end"><button id="mc">Cancelar</button> <button class="btn gold" id="mo">Salvar</button></div>`;
  $('#modal').classList.add('show');
  $('#mc').onclick=()=>$('#modal').classList.remove('show');
  $('#mo').onclick=()=>{ const nome=$('#mnome').value.trim(); if(!nome){ toast('Informe o nome do modelo.'); return; }
    const l=modelosSalvos().filter(x=>x.nome!==nome); l.push({nome,titulo:h.titulo||'',itens:h.escopo.map(e=>e.t).filter(Boolean)});
    $('#modal').classList.remove('show'); toast(gravarModelos(l)?'Modelo salvo neste aparelho.':'Não foi possível salvar o modelo neste aparelho.'); };
}
function colar(titulo,dica,fn){
  $('#mbox').innerHTML=`<p style="margin-top:0;font-weight:bold;color:var(--navy)">${titulo}</p><p class="note" style="margin-top:0">${dica}</p>
  <textarea id="ctx" style="min-height:180px"></textarea>
  <div class="row" style="justify-content:flex-end;margin-top:8px"><button id="cc">Cancelar</button> <button class="btn gold" id="co">Adicionar</button></div>`;
  $('#modal').classList.add('show'); $('#ctx').focus();
  $('#cc').onclick=()=>$('#modal').classList.remove('show');
  $('#co').onclick=()=>{ fn($('#ctx').value); saveCur(); $('#modal').classList.remove('show'); vJob(); };
}

/* ---------- assinatura na tela ---------- */
function assinar(k){
  $('#mbox').innerHTML=`<p style="margin-top:0;font-weight:bold;color:var(--navy)">${k==='assCli'?'Assinatura do cliente':'Assinatura do responsável XPA'}</p>
  <canvas class="fsc-pad" id="pad"></canvas>
  <div class="row" style="justify-content:space-between;margin-top:8px"><button id="plim">Limpar</button><span><button id="pcan">Cancelar</button> <button class="btn gold" id="pok">Salvar</button></span></div>`;
  $('#modal').classList.add('show');
  const c=$('#pad'), r=c.getBoundingClientRect(), dpr=window.devicePixelRatio||1;
  c.width=r.width*dpr; c.height=r.height*dpr; const g=c.getContext('2d'); g.scale(dpr,dpr);
  g.lineWidth=2.2; g.lineCap='round'; g.lineJoin='round'; g.strokeStyle='#0A1733';
  let des=false, vaz=true; const pos=e=>{ const b=c.getBoundingClientRect(); return [e.clientX-b.left,e.clientY-b.top]; };
  c.onpointerdown=e=>{ des=true; vaz=false; c.setPointerCapture(e.pointerId); const [x,y]=pos(e); g.beginPath(); g.moveTo(x,y); };
  c.onpointermove=e=>{ if(!des) return; const [x,y]=pos(e); g.lineTo(x,y); g.stroke(); };
  c.onpointerup=c.onpointercancel=()=>{ des=false; };
  $('#plim').onclick=()=>{ g.clearRect(0,0,c.width,c.height); vaz=true; };
  $('#pcan').onclick=()=>$('#modal').classList.remove('show');
  $('#pok').onclick=()=>{ if(vaz){ CUR.h[k]=''; } else {
      const o=document.createElement('canvas'); const s=Math.min(1,600/c.width); o.width=c.width*s; o.height=c.height*s;
      o.getContext('2d').drawImage(c,0,0,o.width,o.height); CUR.h[k]=o.toDataURL('image/png'); CUR.h[k+'Em']=Date.now(); }
    saveCur(); $('#modal').classList.remove('show'); vJob(); };
}

/* ---------- PDF de uma página, padrão XPA ---------- */
async function montarPDF(){
  const h=CUR.h;
  const {jsPDF}=window.jspdf; const doc=new jsPDF({unit:'mm',format:'a4'});
  const W=210, M=14, INK=[27,35,51], LIGHT=[184,194,214], CW=W-2*M;
  const fx=(t)=>String(t??'').replace(/[µμ]/g,'u').replace(/Ω/g,'ohm').replace(/[≥]/g,'>=').replace(/[≤]/g,'<=').replace(/[–—]/g,'-').replace(/[  ]/g,' ');
  const prop=h.numero?`${h.numero}${h.rev?' · Rev. '+h.rev:''}`:'';
  const ROT=`FOLHA DE SERVIÇO DE CAMPO${h.numero?' · PROPOSTA Nº '+h.numero:''}${h.rev?' · REV. '+h.rev:''}`;
  const tbl=(o)=>{ doc.autoTable(Object.assign({margin:{left:M,right:M,top:22,bottom:24},theme:'grid',
    styles:{fontSize:8.5,cellPadding:1.8,lineColor:C_LINE,lineWidth:.2,textColor:INK,valign:'middle'},headStyles:{fillColor:[19,36,74],textColor:255}},o)); return doc.lastAutoTable.finalY; };
  const ensure=(y,need)=>{ if(y+need>276){ doc.addPage(); return 22; } return y; };
  const band=(t,y)=>{ y=ensure(y,20); doc.setFillColor(...C_BAND); doc.rect(M,y,CW,7.5,'F'); doc.setFillColor(...C_GOLD); doc.rect(M,y,1.4,7.5,'F');
    doc.setTextColor(255); doc.setFont('helvetica','bold'); doc.setFontSize(10); doc.text(fx(t),M+4,y+5.2); doc.setTextColor(...INK); return y+9.5; };

  // faixa de título
  let y=18; doc.setFillColor(...C_NAVY); doc.rect(M,y,CW,17,'F');
  try{ doc.addImage(LOGO_BRANCO,'PNG',M+4,y+3,28.6,11); }catch(e){}
  doc.setFillColor(...C_GOLD); doc.rect(W-M-24,y,24,17,'F');
  doc.setTextColor(...C_NAVY); doc.setFont('helvetica','bold'); doc.setFontSize(13); doc.text('FSC',W-M-12,y+10.5,{align:'center'});
  doc.setTextColor(255); doc.setFontSize(14); doc.text('Folha de Serviço de Campo',M+36+(CW-60)/2,y+7.8,{align:'center'});
  doc.setFont('helvetica','normal'); doc.setFontSize(8.5); doc.setTextColor(...LIGHT);
  doc.text(doc.splitTextToSize(fx(h.titulo||''),CW-66)[0]||'',M+36+(CW-60)/2,y+13,{align:'center'});
  y+=21;

  // identificação
  const kv={columnStyles:{0:{fontStyle:'bold',fillColor:C_BG,textColor:C_NAVY,cellWidth:34},1:{cellWidth:57},2:{fontStyle:'bold',fillColor:C_BG,textColor:C_NAVY,cellWidth:38}},styles:{fontSize:8.5,cellPadding:2,minCellHeight:7.5}};
  y=tbl(Object.assign({startY:y,body:[
    ['Cliente',fx(h.cliente),'Proposta nº',fx(prop)],
    ['Local / subestação',fx(h.local),'Pedido de compra nº',fx(h.pedido)],
    ['Data de execução',h.data?fmtDate(h.data):'','PT nº',fx(h.pt)],
    ['Equipe XPA',fx(h.equipe),'Contato técnico do cliente',fx(h.contato)]],
    didParseCell:c=>{ if(c.section==='body'&&c.row.index===0&&c.column.index===1) c.cell.styles.fontStyle='bold'; }},kv))+4;

  // equipamentos
  const tags=(h.tags||[]).filter(t=>t.tag||t.desc);
  if(tags.length){ y=band(`1. Equipamentos atendidos (${tags.length})`,y);
    const n=tags.length>8?3:2, rows=[]; // em colunas para caber na página
    for(let i=0;i<tags.length;i+=n){ const r=[]; for(let j=0;j<n;j++){ const t=tags[i+j]; r.push(t?fx(t.tag):'', t?fx(t.desc||''):'', t?(t.exec?'Sim':'Não'):''); } rows.push(r); }
    const head=[]; for(let j=0;j<n;j++) head.push('TAG','Descrição','Exec.');
    const cs={}; const wTag=n===3?20:26, wEx=n===3?12:14, wDe=(CW-n*(wTag+wEx))/n;
    for(let j=0;j<n;j++){ cs[j*3]={cellWidth:wTag,fontStyle:'bold'}; cs[j*3+1]={cellWidth:wDe,textColor:C_MUT,fontSize:7.5}; cs[j*3+2]={cellWidth:wEx,halign:'center'}; }
    y=tbl({startY:y,head:[head],body:rows,columnStyles:cs,styles:{fontSize:8,cellPadding:1.6},headStyles:{fillColor:[19,36,74],textColor:255,fontSize:7.5},
      didParseCell:c=>{ if(c.section==='body'&&c.column.index%3===2){ if(c.cell.raw==='Sim') c.cell.styles.textColor=[30,107,55]; if(c.cell.raw==='Não') c.cell.styles.textColor=[155,44,34]; c.cell.styles.fontStyle='bold'; } }})+4; }

  // escopo
  const sec=tags.length?2:1;
  y=band(`${sec}. Escopo executado`,y);
  const esc_=(h.escopo||[]).filter(e=>e.t);
  y=tbl({startY:y,head:[['Atividade','Sim','Não','N/A']],
    body:esc_.length?esc_.map((e,i)=>[`${i+1}.  ${fx(e.t)}`,e.st==='Sim'?'X':'',e.st==='Não'?'X':'',e.st==='N/A'?'X':'']):[['(sem atividades)','','','']],
    columnStyles:{1:{cellWidth:12,halign:'center',fontStyle:'bold'},2:{cellWidth:12,halign:'center',fontStyle:'bold'},3:{cellWidth:12,halign:'center',fontStyle:'bold'}},
    headStyles:{fillColor:[19,36,74],textColor:255,halign:'left'},styles:{fontSize:8.3,cellPadding:1.9},
    didParseCell:c=>{ if(c.section==='head'&&c.column.index>0) c.cell.styles.halign='center';
      if(c.section==='body'&&c.cell.raw==='X') c.cell.styles.textColor=c.column.index===1?[30,107,55]:c.column.index===2?[155,44,34]:[74,82,99]; }})+4;

  // observações
  y=band(`${sec+1}. Observações`,y);
  if(h.obs&&h.obs.trim()){ doc.setFont('helvetica','normal'); doc.setFontSize(8.8); doc.setTextColor(...INK);
    for(const ln of doc.splitTextToSize(fx(h.obs),CW-2)){ y=ensure(y,5); doc.text(ln,M+1,y+3); y+=4.3; } y+=3; }
  else { doc.setDrawColor(154,163,181); doc.setLineWidth(0.2); for(let i=0;i<3;i++){ y+=7; doc.line(M,y,W-M,y); } y+=4; }

  // declaração + assinaturas (bloco inteiro na mesma página)
  y=ensure(y,58);
  doc.setFont('helvetica','italic'); doc.setFontSize(8); doc.setTextColor(...C_MUT);
  doc.splitTextToSize('O cliente declara que os serviços acima foram executados e os equipamentos entregues para reenergização. O relatório técnico e a ART serão entregues conforme o prazo da proposta.',CW).forEach(l=>{ doc.text(l,M,y+3); y+=3.8; });
  y+=4; const cw=(CW-10)/2;
  [[h.assXpa,h.assXpaNome,'XPA Engenharia Elétrica',h.assXpaEm],[h.assCli,h.assCliNome||h.contato,'Cliente'+(h.cliente?' – '+h.cliente:''),h.assCliEm]].forEach(([img,nome,tit,em],i)=>{
    const x=M+i*(cw+10);
    doc.setFillColor(19,36,74); doc.rect(x,y,cw,6.5,'F'); doc.setTextColor(255); doc.setFont('helvetica','bold'); doc.setFontSize(8.5);
    doc.text(doc.splitTextToSize(fx(tit),cw-6)[0],x+3,y+4.5);
    if(img){ try{ doc.addImage(img,'PNG',x+cw/2-27,y+8,54,18); }catch(e){} }
    doc.setDrawColor(...C_NAVY); doc.setLineWidth(0.3); doc.line(x+4,y+27,x+cw-4,y+27);
    doc.setTextColor(...C_NAVY); doc.setFont('helvetica','bold'); doc.setFontSize(8.5); doc.text(fx(nome)||'Nome:',x+cw/2,y+31.5,{align:'center'});
    doc.setFont('helvetica','normal'); doc.setFontSize(7.5); doc.setTextColor(...C_MUT);
    doc.text(em?'Assinado na tela em '+new Date(em).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'}):'Data: ____/____/________',x+cw/2,y+35.5,{align:'center'}); });
  y+=40;

  // cabeçalho e rodapé em todas as páginas
  const tot=doc.getNumberOfPages();
  for(let p=1;p<=tot;p++){ doc.setPage(p);
    try{ doc.addImage(LOGO_COR,'PNG',M,4.8,20.8,8); }catch(e){}
    doc.setFont('helvetica','normal'); doc.setTextColor(...C_MUT); doc.setFontSize(7);
    doc.text(fx(ROT),W-M,11.5,{align:'right'}); doc.setDrawColor(...C_LINE); doc.setLineWidth(0.2); doc.line(M,14,W-M,14);
    doc.setFontSize(6.8); doc.text(`Responsável técnico: ${h.resp||RESP_PADRAO}`,M,280.5);
    doc.text(doc.splitTextToSize(fx(`Folha de Serviço de Campo · ${h.cliente||''}`),110)[0],W-M,280.5,{align:'right'});
    doc.setFillColor(...C_NAVY); doc.rect(0,284,W,13,'F'); doc.setFillColor(...C_GOLD); doc.rect(0,284,W,.8,'F');
    try{ doc.addImage(LOGO_BRANCO,'PNG',M,286.4,20.8,8); }catch(e){}
    doc.setFontSize(7); doc.setTextColor(...LIGHT); doc.text(`${EMPRESA.site} · ${EMPRESA.email} · (11) 2987-4200`,M+25,291.5);
    doc.setFillColor(...C_GOLD); doc.rect(W-M-18,286.5,18,8,'F'); doc.setTextColor(...C_NAVY); doc.setFont('helvetica','bold'); doc.setFontSize(8);
    doc.text(`${p} / ${tot}`,W-M-9,291.8,{align:'center'}); }
  const fname=`FSC_${slug(h.numero||'')}_${slug(h.cliente||'cliente')}_${h.data||''}.pdf`.replace(/__+/g,'_');
  return {blob:doc.output('blob'), fname, tot};
}
/* v5.5: confere o cliente com o cadastro antes de gerar / salvar (evita pasta duplicada no Drive) */
async function clienteOk(){
  if(!window.CLIENTES) return true; const job=CUR, h=job.h; const r=await CLIENTES.conferir(h.cliente);
  if(r===null){ toast('Corrija o nome do cliente.'); return false; }
  if(r!==h.cliente){ h.cliente=r; if(CUR===job){ saveCur(); if(VIEW==='job') vJob(); } }
  return true;
}
async function gerarPDF(){
  if(!pdfPronto()) return; if(!(await clienteOk())) return; const h=CUR.h; toast('Gerando folha...');
  const {blob,fname,tot}=await montarPDF();
  window.XPA_PDF_INFO={h, titulo:'Folha de Serviço de Campo', arquivo:fname, painel:window.__XPA_PAINEL||null}; window.__XPA_PAINEL=null;
  if(driveAuto()&&online()) salvarNoDrive(blob,fname);
  const ok=await saveFile(fname, blob); if(ok) toast(tot>1?`Folha gerada (${tot} páginas: escopo longo).`:'Folha gerada.');
}

/* ---------- Google Drive: Folha de Serviço de Campo / <Cliente> ----------
   Login Google (Firebase, provedor Google) só com a permissão drive.file: o app enxerga apenas
   as pastas e arquivos que ele mesmo criou. Token guardado na sessão por ~50 min. */
const DRV_RAIZ='Folha de Serviço de Campo', DRV_API='https://www.googleapis.com/drive/v3/files', DRV_UP='https://www.googleapis.com/upload/drive/v3/files';
const DRV_FOLDER='application/vnd.google-apps.folder';
const driveAuto=()=>{ try{ return localStorage.getItem('xpa-fsc-drive-auto')==='1'; }catch(e){ return false; } };
const online=()=>navigator.onLine!==false;
async function driveToken(forcar){
  try{ const t=JSON.parse(sessionStorage.getItem('xpa-drive-tok')||'null'); if(!forcar&&t&&t.exp>Date.now()) return t.tok; }catch(e){}
  if(!window.firebase||!firebase.auth) throw new Error('login Google indisponível (sem internet?)');
  const app=firebase.apps.find(a=>a.name==='xpa-drive')||firebase.initializeApp(window.FIREBASE_CONFIG,'xpa-drive');
  const pv=new firebase.auth.GoogleAuthProvider(); pv.addScope('https://www.googleapis.com/auth/drive.file');
  let mail=''; try{ mail=localStorage.getItem('xpa-drive-conta')||''; }catch(e){}
  pv.setCustomParameters(mail?{login_hint:mail}:{prompt:'select_account'});
  const r=await app.auth().signInWithPopup(pv);
  const tok=r.credential&&r.credential.accessToken; if(!tok) throw new Error('o Google não liberou o acesso ao Drive');
  try{ sessionStorage.setItem('xpa-drive-tok',JSON.stringify({tok,exp:Date.now()+50*60e3})); if(r.user&&r.user.email) localStorage.setItem('xpa-drive-conta',r.user.email); }catch(e){}
  return tok;
}
async function drv(tok,url,opt={}){
  const r=await fetch(url,Object.assign({},opt,{headers:Object.assign({Authorization:'Bearer '+tok},opt.headers||{})}));
  if(r.status===401){ const e=new Error('sessão do Google expirou'); e.auth=true; throw e; }
  if(!r.ok){ let m=''; try{ m=(await r.json()).error.message; }catch(e){} throw new Error(m||('erro '+r.status+' no Drive')); }
  return r.json();
}
const qs=(v)=>String(v).replace(/\\/g,'\\\\').replace(/'/g,"\\'");
async function pasta(tok,nome,pai){
  const q=`name='${qs(nome)}' and mimeType='${DRV_FOLDER}' and trashed=false`+(pai?` and '${pai}' in parents`:` and 'root' in parents`);
  const l=await drv(tok,`${DRV_API}?q=${encodeURIComponent(q)}&fields=files(id,name)&spaces=drive`);
  if(l.files&&l.files.length) return l.files[0].id;
  if(pai&&window.CLIENTES){ /* v5.5: pasta já existente com o mesmo nome, só com maiúscula/acento diferente */
    const q2=`mimeType='${DRV_FOLDER}' and trashed=false and '${pai}' in parents`;
    const l2=await drv(tok,`${DRV_API}?q=${encodeURIComponent(q2)}&fields=files(id,name)&spaces=drive&pageSize=200`);
    const f=(l2.files||[]).find(x=>CLIENTES.norm(x.name)===CLIENTES.norm(nome)); if(f) return f.id; }
  const c=await drv(tok,DRV_API+'?fields=id',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:nome,mimeType:DRV_FOLDER,parents:[pai||'root']})});
  return c.id;
}
async function enviar(tok,blob,fname,pai){
  const q=`name='${qs(fname)}' and '${pai}' in parents and trashed=false`;
  const l=await drv(tok,`${DRV_API}?q=${encodeURIComponent(q)}&fields=files(id)&spaces=drive`);
  const ex=l.files&&l.files[0];
  const meta=ex?{name:fname}:{name:fname,parents:[pai],mimeType:'application/pdf'};
  const fd=new FormData(); fd.append('metadata',new Blob([JSON.stringify(meta)],{type:'application/json'})); fd.append('file',blob,fname);
  return drv(tok,ex?`${DRV_UP}/${ex.id}?uploadType=multipart&fields=id,webViewLink`:`${DRV_UP}?uploadType=multipart&fields=id,webViewLink`,{method:ex?'PATCH':'POST',body:fd});
}
async function salvarNoDrive(blob,fname){
  const h=CUR.h, job=CUR; const cli=String(h.cliente||'').trim().replace(/[\\/]/g,'-');
  if(!cli){ toast('Preencha o cliente para salvar no Drive.'); return false; }
  if(!online()){ toast('Sem internet: salve no Drive quando tiver conexão.'); return false; }
  const passo=async(forcar)=>{ const tok=await driveToken(forcar); const raiz=await pasta(tok,DRV_RAIZ,null); const pc=await pasta(tok,cli,raiz); return enviar(tok,blob,fname,pc); };
  try{ toast('Salvando no Drive...'); let r; try{ r=await passo(false); }catch(e){ if(e.auth){ sessionStorage.removeItem('xpa-drive-tok'); r=await passo(true); } else throw e; }
    job.h.driveLink=r.webViewLink||''; job.h.driveEm=Date.now(); if(CUR===job){ saveCur(); }
    toast(`Salvo no Drive: ${DRV_RAIZ} / ${cli}`); if(CUR===job&&VIEW==='job') vJob(); return true;
  }catch(e){ console.error(e); const m=String(e&&(e.code||e.message)||e);
    toast(/popup-blocked/.test(m)?'O navegador bloqueou a janela do Google. Permita pop-ups e tente de novo.':/popup-closed|cancelled/.test(m)?'Login do Google cancelado.':/operation-not-allowed/.test(m)?'Login Google não ativado no Firebase (ver LEIA-ME).':/unauthorized-domain/.test(m)?'Domínio do app não autorizado no Firebase (ver LEIA-ME).':'Não foi possível salvar no Drive ('+(e.message||m)+').');
    return false; }
}
async function driveManual(){
  if(!pdfPronto()) return; if(!(await clienteOk())) return; const {blob,fname}=await montarPDF(); await salvarNoDrive(blob,fname);
}
function driveOpcoes(){
  let conta=''; try{ conta=localStorage.getItem('xpa-drive-conta')||''; }catch(e){}
  const h=CUR.h;
  $('#mbox').innerHTML=`<p style="margin-top:0;font-weight:bold;color:var(--navy)">Salvar no Google Drive</p>
  <p class="note" style="margin-top:0">A folha vai para <b>${esc(DRV_RAIZ)} / ${esc(h.cliente||'(cliente)')}</b> no Drive da conta Google escolhida${conta?` (<b>${esc(conta)}</b>)`:''}. A pasta do cliente é criada se não existir; gerar de novo substitui o arquivo.</p>
  ${h.driveLink?`<p class="note">Último envio: ${new Date(h.driveEm).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'})} · <a href="${esc(h.driveLink)}" target="_blank" rel="noopener">abrir no Drive</a></p>`:''}
  <label style="display:flex;gap:8px;align-items:center;margin:8px 0"><input type="checkbox" id="dauto" style="width:auto" ${driveAuto()?'checked':''}> Salvar no Drive sempre que gerar a folha</label>
  <div style="display:grid;gap:8px"><button class="btn gold" id="dgo">☁️ Salvar agora</button>${conta?'<button id="dtroca">Trocar conta Google</button>':''}<button id="dno">Fechar</button></div>`;
  $('#modal').classList.add('show');
  $('#dauto').onchange=e=>{ try{ localStorage.setItem('xpa-fsc-drive-auto',e.target.checked?'1':'0'); }catch(err){} };
  $('#dno').onclick=()=>$('#modal').classList.remove('show');
  $('#dgo').onclick=()=>{ $('#modal').classList.remove('show'); driveManual(); };
  if($('#dtroca')) $('#dtroca').onclick=()=>{ try{ localStorage.removeItem('xpa-drive-conta'); sessionStorage.removeItem('xpa-drive-tok'); }catch(e){} $('#modal').classList.remove('show'); driveManual(); };
}

registrar({
  k:'fsc', nome:'Folha de serviço de campo', curto:'FSC', icone:'✍️', anexos:['anexDoc'],
  desc:'Folha de uma página para o cliente assinar ao fim do serviço: dados do serviço, TAGs atendidas, escopo executado (Sim / Não / N/A), observações e assinaturas na tela.',
  novoH, photoIds, vJob, vItem:()=>go('job'),
  resumo:(x)=>{ const h=x.h||{}; const e=(h.escopo||[]); const n=e.filter(i=>i.st).length;
    return {txt:`${h.titulo?h.titulo+' · ':''}${n}/${e.length} atividade(s)`, pill:h.assCli?{k:'ok',t:'Assinado'}:(e.some(i=>i.st==='Não')?{k:'att',t:'Item não executado'}:null)}; },
  pdf:gerarPDF, excel:gerarPDF,
  pendencias:(x)=>{ const h=x.h||{}, out=[]; const e=h.escopo||[]; if(!e.length) out.push('Escopo vazio');
    const sm=e.filter(i=>!i.st).length; if(sm) out.push(`${sm} atividade(s) sem marcação`);
    if(!h.assXpa) out.push('Falta assinatura do responsável XPA'); if(!h.assCli) out.push('Falta assinatura do cliente'); return out; },
});
})();
