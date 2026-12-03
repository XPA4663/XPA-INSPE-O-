/* ======================= FÁBRICA DE MÓDULOS DE CHECKLIST (subestação, inspeção visual, gerador, motores…) =======================
   Um módulo de checklist tem: tipos de item (TIPOS) com campos, itens de inspeção e grupos de medições;
   uma função de avaliação das medições (avaliar) e os textos do relatório (tx). */

/* ---------- limites e utilidades compartilhados ---------- */
// NETA MTS Tab. 100.1 – resistência de isolamento mínima (MΩ) para disjuntores, chaves, barramentos e cabos, por tensão nominal (V)
function limRI(volts){ if(volts===null) return null; if(volts<=250) return 25; if(volts<=1000) return 100; if(volts<=2500) return 500; if(volts<=5000) return 1000; if(volts<=8000) return 2000; if(volts<=15000) return 5000; if(volts<=25000) return 20000; return 100000; }
// NETA MTS Tab. 100.5 – transformadores (MΩ, a 20 °C)
function limRItrafo(volts,seco){ if(volts===null) return null; if(volts<=600) return seco?500:100; if(volts<=5000) return seco?5000:1000; return seco?25000:5000; }
// IEEE 43 – mínimo para máquinas rotativas (MΩ, a 40 °C): kV+1 (enrolamentos antigos) / 100 MΩ (pós-1970) / 5 MΩ (rotor, máquinas < 1 kV)
function limRImaq(volts){ if(volts===null) return null; return volts<1000 ? 5 : 100; }
function kV(v){ const x=num(v); return x===null?null:x*1000; }
const evMin=(val,lim,unit)=>{ if(val===null) return null; if(lim===null) return {st:null,lim:'—'}; return {st:val>=lim?'ok':(val>=lim*0.5?'att':'nc'), lim:'≥ '+fmtN(lim)+' '+unit}; };
const evMax=(val,lim,unit,attFrac)=>{ if(val===null) return null; if(lim===null) return {st:null,lim:'—'}; const f=attFrac||0.8; return {st:val<=lim*f?'ok':(val<=lim?'att':'nc'), lim:'≤ '+fmtN(lim)+' '+unit}; };
const evFaixa=(val,min,max,unit)=>{ if(val===null) return null; const ok=val>=min&&val<=max; const tol=(max-min)*0.1; const att=val>=min-tol&&val<=max+tol; return {st:ok?'ok':att?'att':'nc', lim:fmtN(min)+' a '+fmtN(max)+' '+unit}; };
function desvioPct(arr){ const v=arr.filter(x=>x!==null); if(v.length<2) return null; const mn=Math.min(...v), mx=Math.max(...v); if(mn<=0) return null; return (mx-mn)/mn*100; }
function desequilibrio(arr){ const v=arr.filter(x=>x!==null); if(v.length<2) return null; const avg=v.reduce((a,b)=>a+b,0)/v.length; if(avg<=0) return null; return Math.max(...v.map(x=>Math.abs(x-avg)))/avg*100; }

const RES={
  ok:  {label:'Conforme',                 curto:'Conforme',      acao:'Em condições normais de operação. Manter o plano de manutenção.'},
  att: {label:'Atenção',                  curto:'Atenção',       acao:'Observação registrada: acompanhar e reavaliar na próxima inspeção.'},
  nc:  {label:'Não conforme – programar', curto:'NC – programar', acao:'Não conformidade: programar a correção para a próxima parada.'},
  crit:{label:'Não conforme – urgente',   curto:'NC – urgente',  acao:'Não conformidade crítica: corrigir imediatamente ou antes da reenergização.'},
  pend:{label:'Sem avaliação',            curto:'Pendente',      acao:'Itens ainda não avaliados.'},
};
const RANK_RES={ok:0,att:1,nc:2,crit:3};
const SEV={A:{label:'A – Urgente',curto:'A',desc:'Risco imediato à segurança ou à continuidade: corrigir de imediato.'},B:{label:'B – Programar',curto:'B',desc:'Deficiência que evolui: corrigir na próxima parada programada.'},C:{label:'C – Observação',curto:'C',desc:'Desvio menor: acompanhar e corrigir em rotina.'}};
const STATUS={C:{label:'Conforme'},A:{label:'Atenção'},NC:{label:'Não conforme'},NA:{label:'Não se aplica'}};
const C_RES={ok:[46,125,50],att:[181,134,0],nc:[211,84,0],crit:[198,40,40],pend:[138,147,166]};
const C_ST={C:[46,125,50],A:[181,134,0],NC:[198,40,40],NA:[138,147,166]};
const CRIT_GERAL=[['Conforme','Todos os itens conformes e medições dentro dos limites.',RES.ok.acao],['Atenção','Desvios menores ou medições próximas ao limite.',RES.att.acao],['Não conforme – programar','Não conformidade de severidade B ou medição fora do limite.',RES.nc.acao],['Não conforme – urgente','Não conformidade de severidade A (risco à segurança ou à continuidade).',RES.crit.acao]];

function criarModuloChecklist(cfg){
  const TIPOS=cfg.TIPOS, TIPOS_ORD=cfg.TIPOS_ORD||Object.keys(cfg.TIPOS);
  const comMeds=cfg.comMeds!==false && TIPOS_ORD.some(k=>(TIPOS[k].meds||[]).length);
  const avaliar=cfg.avaliar||(()=>[]);
  const IN=cfg.itemNome||'equipamento', INP=cfg.itemNomePl||(IN+'s');
  const INcap=IN.charAt(0).toUpperCase()+IN.slice(1), INPcap=INP.charAt(0).toUpperCase()+INP.slice(1);
  const tx=Object.assign({
    dadosSec:'Dados do trabalho', antes:'Antes da intervenção', depois:'Depois da intervenção', outras:'Outras fotos (placa, detalhes)',
    titulo:cfg.nome, capa1:cfg.nome, capa2:'', xlsTitulo:cfg.nome.toUpperCase(),
    objetivo:[], metodologia:[], limitacoes:'', condSec:'Condições e instrumentos', lblData:'Data', normas:[], criterios:[],
    consideracoes:null,
  },cfg.tx||{});
  const worst=(a,b)=>{ if(!a) return b; if(!b) return a; return RANK_RES[a]>=RANK_RES[b]?a:b; };
  /* ---------- ensaios previstos: cada grupo de medições pode ser desmarcado (e.ensOff[gid] = motivo) ---------- */
  const gidOf=g=>g.id||slug(g.g);
  /* grupos 'legado': só aparecem em itens antigos (quando a condição deixa de valer, somem por completo) */
  const medsDe=(e,T)=>(T.meds||[]).filter(g=>!(g.legado&&g.quando&&!g.quando(e.d||{})));
  const has=(o,k)=>!!(o&&Object.prototype.hasOwnProperty.call(o,k));
  const naAuto=(e,g)=>!!(g.quando&&!g.quando(e.d||{})&&!has(e.ensOn,gidOf(g)));
  const ensOff=(e,g)=>has(e.ensOff,gidOf(g))||naAuto(e,g);
  const motivoOff=(e,g)=>{ const v=has(e.ensOff,gidOf(g))?String(e.ensOff[gidOf(g)]||'').trim():''; return v||(naAuto(e,g)?(g.naMotivo||'Não se aplica a este equipamento'):''); };
  function mFilt(e,T){ if(!e.ensOff||!Object.keys(e.ensOff).length) return e;
    const off=new Set(medsDe(e,T).filter(g=>ensOff(e,g)).flatMap(g=>g.f.map(f=>f[0])));
    const m={}; for(const [k,v] of Object.entries(e.m||{})) if(!off.has(k)) m[k]=v; return Object.assign({},e,{m}); }
  const temValor=(e,g)=>g.f.some(f=>{ const v=(e.m||{})[f[0]]; return v!==undefined&&v!==null&&String(v).trim()!==''; });
  function ensStatus(e,T){ const gs=comMeds?medsDe(e,T):[]; const on=gs.filter(g=>!ensOff(e,g)); return {total:gs.length, prev:on.length, feitos:on.filter(g=>temValor(e,g)).length, pend:on.filter(g=>!temValor(e,g)), off:gs.filter(g=>ensOff(e,g))}; }
  const quem=()=>(typeof window.quemSou==='function'?window.quemSou():'');
  const fmtQuando=(t)=>{ if(!t) return ''; const d=new Date(t); return d.toLocaleDateString('pt-BR')+' '+d.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'}); };
  /* quem registrou cada medição: e.medPor[campo] = {por, at} */
  const vazio=v=>v===undefined||v===null||String(v).trim()==='';
  const porCampo=(e,k)=>{ const p=(e.medPor||{})[k]; return p&&p.por&&!vazio((e.m||{})[k])?p:null; };
  const porGrupo=(e,g)=>{ const ps=g.f.map(f=>porCampo(e,f[0])).filter(Boolean); return {nomes:[...new Set(ps.map(p=>p.por))], at:ps.reduce((a,p)=>Math.max(a,p.at||0),0)}; };
  const porTxt=(e,g)=>{ const p=porGrupo(e,g); return p.nomes.length?`${p.nomes.join(', ')}${p.at?' · '+fmtQuando(p.at):''}`:''; };
  const porTxtCampo=(e,k)=>{ const p=porCampo(e,k); return p?`${p.por}${p.at?' · '+fmtQuando(p.at):''}`:''; };
  (function(){ if(document.getElementById('ens-css')) return; const st=document.createElement('style'); st.id='ens-css'; st.textContent=`
.ens{border:1px solid #D5DAE2;border-radius:9px;padding:8px 10px;margin:8px 0;background:#fff}
.ens .eh{display:flex;justify-content:space-between;align-items:center;gap:8px}
.ens .eh b{color:#0A1733}
.ens .tg{display:flex;align-items:center;gap:6px;margin:0;font-size:13px;font-weight:bold;color:#2E7D32;white-space:nowrap;cursor:pointer}
.ens .tg input{-webkit-appearance:checkbox;appearance:auto;width:20px;height:20px;min-width:20px;margin:0;padding:0;accent-color:#2E7D32;flex:none}
.ens.off{background:#F3F4F6}.ens.off .eh b{color:#8A93A6;text-decoration:line-through}.ens.off .tg{color:#8A93A6}
.ens.off .eb{display:none}.ens .em{display:none;margin-top:6px}.ens.off .em{display:block}
.ens .por{font-size:11.5px;color:#6B7385;margin-top:4px}`; document.head.appendChild(st); })();
  const hTit=(h)=>(cfg.hTitulo&&h[cfg.hTitulo])||'';

  function novoItem(tipo,base){
    const T=TIPOS[tipo]; const d={tag:'',local:'',fab:'',modelo:'',serie:'',ano:''};
    (T.campos||[]).forEach(c=>{ d[c[0]]=c[3]||(Array.isArray(c[2])?c[2][0]:''); });
    if(base){ Object.assign(d, JSON.parse(JSON.stringify(base.d))); d.tag=''; d.serie=''; }
    const it={id:uid('eq'), tipo, d, items:{}, m:{}, pantes:[], pdepois:[], photos:[], diag:'', rec:'', manual:'', just:''};
    if(T.ext&&T.ext.novo) T.ext.novo(it,base);
    return it;
  }
  /* v5.1 – manutenção anterior importada (e.ant) e subestação de cada equipamento (e.se) */
  const temSE=()=>(CUR.items||[]).some(e=>e.se);
  const ordemSE=(eqs)=>{ const o=[]; eqs.forEach(e=>{ const s=e.se||''; if(!o.includes(s)) o.push(s); }); return o; };
  const refAnt=(e,k)=>(e.ant&&e.ant.refs&&e.ant.refs[k])||'';
  const confStatus=(e)=>{ if(!e.ant||!(e.ant.placa||[]).length) return null; const c=e.conf||{}; const tot=e.ant.placa.length;
    const ok=e.ant.placa.filter(([k])=>(c[k]||{}).s==='C').length, dv=e.ant.placa.filter(([k])=>(c[k]||{}).s==='D').length; return {tot,ok,dv,feitos:ok+dv}; };
  function antHTML(e){
    if(!e.ant) return '';
    const a=e.ant, c=e.conf||{};
    const placa=(a.placa||[]).map(([k,v])=>{ const r=c[k]||{}; return `<div class="pc ${r.s==='D'?'dv':''}" data-pk="${esc(k)}"><div class="pl"><span>${esc(k)}</span><b>${esc(v)}</b></div>
      <div class="seg">${[['C','Confere'],['D','Divergente']].map(([s,l])=>`<button type="button" data-ps="${s}" class="${r.s===s?'on s-'+(s==='C'?'C':'NC'):''}">${l}</button>`).join('')}</div>
      <input data-pv placeholder="Valor encontrado na placa" value="${esc(r.v||'')}"></div>`; }).join('');
    const ens=(a.ensaios||[]).filter(x=>(x.valores||[]).length||x.resultado).map(x=>`<div class="ae"><b>${esc(x.ensaio)}</b>${x.resultado?` · <span class="note">${esc(x.resultado)}</span>`:''}
      ${(x.valores||[]).length?`<div class="av">${x.valores.map(v=>`<span>${esc(v.ponto)}: <b>${esc(v.valor)}</b></span>`).join('')}</div>`:''}</div>`).join('');
    return `<div class="sec">Manutenção anterior – ${esc(a.fonte||'')}</div>
    <div class="card ant" id="antc">
      ${(a.conferir||[]).length?`<div class="aviso">⚠️ ${a.conferir.map(esc).join('<br>⚠️ ')}</div>`:''}
      ${placa?`<div class="note" style="margin:2px 0 6px">Confira os dados de placa trazidos do relatório anterior. Em <b>Divergente</b>, anote o valor encontrado – ele substitui o anterior no relatório.</div>
      <div class="row" style="margin-bottom:6px"><button type="button" class="sm" id="pall">✔ Marcar todos como Confere</button></div>${placa}`:''}
      ${ens?`<details style="margin-top:8px"><summary><b>Valores dos ensaios anteriores</b> (referência)</summary>${ens}</details>`:''}
    </div>`;
  }
  function antBind(e,after){
    const box=document.getElementById('antc'); if(!box) return; e.conf=e.conf||{};
    const set=(k,s)=>{ const r=e.conf[k]||(e.conf[k]={}); r.s=s; };
    box.querySelectorAll('[data-pk]').forEach(row=>{ const k=row.dataset.pk;
      row.querySelectorAll('[data-ps]').forEach(b=>b.onclick=()=>{ const r=e.conf[k]||{}; set(k, r.s===b.dataset.ps?'':b.dataset.ps);
        row.querySelectorAll('[data-ps]').forEach(x=>x.className=(x.dataset.ps===e.conf[k].s)?'on s-'+(x.dataset.ps==='C'?'C':'NC'):''); row.classList.toggle('dv',e.conf[k].s==='D'); saveCur(); after&&after(); });
      row.querySelector('[data-pv]').oninput=(ev)=>{ const r=e.conf[k]||(e.conf[k]={}); r.v=ev.target.value; if(r.v&&!r.s){ r.s='D'; row.classList.add('dv'); row.querySelectorAll('[data-ps]').forEach(x=>x.className=x.dataset.ps==='D'?'on s-NC':''); } saveCur(); };
    });
    const pa=document.getElementById('pall'); if(pa) pa.onclick=()=>{ (e.ant.placa||[]).forEach(([k])=>{ if(!(e.conf[k]||{}).s) set(k,'C'); }); saveCur(); const y=window.scrollY; render(); window.scrollTo(0,y); };
  }
  (function(){ if(document.getElementById('ant-css')) return; const st=document.createElement('style'); st.id='ant-css'; st.textContent=`
.ant .aviso{background:#FFF6D6;border:1px solid #F4B400;border-radius:8px;padding:8px 10px;font-size:13px;margin-bottom:8px}
.ant .pc{border-top:1px solid #E6E9EF;padding:7px 0}.ant .pc .pl{display:flex;justify-content:space-between;gap:8px;font-size:13px}.ant .pc .pl span{color:#6B7385}
.ant .pc .seg{margin:5px 0 0}.ant .pc input{display:none;margin-top:5px}.ant .pc.dv input{display:block}.ant .pc.dv .pl b{color:#C62828;text-decoration:line-through}
.ant .ae{border-top:1px solid #E6E9EF;padding:6px 0;font-size:13px}.ant .av{display:flex;flex-wrap:wrap;gap:4px 12px;margin-top:3px}.ant .av span{color:#6B7385}
.ant summary{cursor:pointer;color:#0A1733;padding:4px 0}.sehd{display:flex;justify-content:space-between;align-items:center;margin:12px 2px 4px;font-weight:bold;color:#0A1733}`; document.head.appendChild(st); })();
  function photoIds(e){ const X=(TIPOS[e.tipo]||{}).ext; return [...(e.pantes||[]),...(e.pdepois||[]),...(e.photos||[]),...Object.values(e.items||{}).flatMap(it=>it.photos||[]),...((X&&X.slots)||[]).flatMap(s=>e[s]||[])]; }
  function eqTitle(e){ const T=TIPOS[e.tipo]; return (e.d.tag||T.nome); }
  /* v4.7 – utilidades do PDF */
  const limpa=v=>String(v==null?'':v).replace(/\r/g,'').replace(/[ \t]+\n/g,'\n').replace(/\n{2,}/g,'\n').trim(); // tira linhas vazias / quebras sobrando
  const umTipo=TIPOS_ORD.length===1;
  const eqNomePdf=(e,i)=>`${i+1}. ${(e.d.tag||'').trim()||'Sem TAG'}`;                     // no PDF: nº + TAG (sem repetir o tipo)
  const plural=(n,s,p)=>`${n} ${n===1?s:p}`;

  function equipResult(e,h){
    h=h||(CUR&&CUR.h)||{}; const T=TIPOS[e.tipo]; let auto=null, n={C:0,A:0,NC:0,NA:0}, ncs=[];
    for(const it of T.items){ const r=(e.items||{})[it[0]]; if(!r||!r.s) continue; n[r.s]=(n[r.s]||0)+1;
      if(r.s==='A') auto=worst(auto,'att');
      if(r.s==='NC'){ const sev=r.sev||it[3]; auto=worst(auto, sev==='A'?'crit':sev==='B'?'nc':'att'); ncs.push({item:it, sev, obs:r.obs||''}); } }
    const meds=comMeds?avaliar(mFilt(e,T),h,T):[]; const medBad=meds.filter(x=>x.st&&x.st!=='ok');
    for(const x of meds){ if(x.st==='ok') auto=worst(auto,'ok'); if(x.st==='att') auto=worst(auto,'att'); if(x.st==='nc') auto=worst(auto,'nc'); }
    if((n.C||n.NA)&&!auto) auto='ok';
    const total=T.items.length, done=n.C+n.A+n.NC+n.NA;
    const k=e.manual||auto||'pend';
    return {k,label:RES[k].label,curto:RES[k].curto,auto,n,done,total,ncs,meds,medBad,manual:!!e.manual,ens:ensStatus(e,T)};
  }

  /* ---------- telas ---------- */
  function vJob(){
    const h=CUR.h; CUR.items=CUR.items||[];
    const grupos=cfg.grupos||[['',''] ];
    const lista=(eqs)=>`<div class="list">${eqs.map(e=>{ const r=equipResult(e); const i=CUR.items.indexOf(e)+1; const T=TIPOS[e.tipo];
      return `<div class="it" data-e="${e.id}"><div style="font-size:20px">${T.icone}</div><div style="flex:1"><div class="t">${i}. ${esc(eqTitle(e))}</div>
      <div class="s">${e.d.tag?esc(T.nome)+' · ':''}${e.d.local&&!e.se?esc(e.d.local)+' · ':''}${r.done}/${r.total} itens${(()=>{ const c=confStatus(e); return c?' · placa '+c.feitos+'/'+c.tot+(c.dv?' ('+c.dv+' diverg.)':''):''; })()}${r.ens.prev?' · ensaios '+r.ens.feitos+'/'+r.ens.prev:''}${r.ncs.length?' · '+r.ncs.length+' NC':''}</div></div><span class="pill p-${r.k}">${r.curto}</span></div>`;}).join('')}</div>`;
    const porSE=()=>ordemSE(CUR.items).map(se=>{ const eqs=CUR.items.filter(e=>(e.se||'')===se); const rs=eqs.map(e=>equipResult(e));
      const ok=rs.filter(r=>r.done===r.total&&(!r.ens.prev||r.ens.feitos===r.ens.prev)).length;
      return `<div class="sehd"><span>🏭 ${esc(se||'Sem subestação')}</span><span class="note">${ok}/${eqs.length} concluídos</span></div>`+lista(eqs); }).join('');
    const porGrupo=temSE()?porSE():cfg.grupos?grupos.map(([g,gn])=>{ const eqs=CUR.items.filter(e=>TIPOS[e.tipo].grupo===g); if(!eqs.length) return ''; return `<div class="note" style="margin:6px 2px 4px;font-weight:bold">${gn}</div>`+lista(eqs); }).join(''):lista(CUR.items);
    $('#app').innerHTML = storageBanner() + `<div class="row" style="margin-bottom:8px"><button id="back">‹ Trabalhos</button></div>
    ${cfg.jobFields(h)}
    <div class="sec">${INPcap} (${CUR.items.length})</div>
    ${cfg.importar&&window.importarAnterior?`<div class="row" style="margin-bottom:8px"><button class="btn ghost" id="impant">📥 Importar manutenção anterior</button>${CUR.items.length&&window.exportarAnterior?`<button class="btn ghost" id="expant">📤 Exportar para a próxima manutenção</button>`:''}</div>`:''}
    ${porGrupo || `<div class="empty">Nenhum ${IN} cadastrado.</div>`}
    `+jobFooter();
    document.querySelectorAll('.hdr').forEach(el=>bindFields(el,h));
    bindJobFooter();
    if($('#impant')) $('#impant').onclick=()=>window.importarAnterior({novoItem,TIPOS,IN,INP});
    if($('#expant')) $('#expant').onclick=()=>window.exportarAnterior({TIPOS,medsDe,ensOff,equipResult,comMeds,ordemSE});
    document.querySelectorAll('[data-e]').forEach(el=>el.onclick=()=>{ ITEM=CUR.items.find(e=>e.id===el.dataset.e); go('item'); });
    setBar(`<button class="btn" id="adde">+ Adicionar ${IN}</button><button class="btn gold" id="pdf">Gerar relatório</button>`);
    $('#adde').onclick=()=>{ if(TIPOS_ORD.length===1){ ITEM=novoItem(TIPOS_ORD[0]); CUR.items.push(ITEM); saveCur(); go('item'); } else escolherTipo(); };
    $('#pdf').onclick=escolherRelatorio;
  }
  function escolherTipo(){
    $('#mbox').innerHTML=`<p style="margin-top:0;font-weight:bold;color:var(--navy)">Tipo de ${IN}</p>
    <div style="display:grid;gap:6px;max-height:60vh;overflow:auto">${TIPOS_ORD.map(k=>`<button class="tp" data-t="${k}" style="text-align:left">${TIPOS[k].icone} ${esc(TIPOS[k].nome)} ${TIPOS[k].grupo?`<span class="note">· ${esc(TIPOS[k].grupo)}</span>`:''}</button>`).join('')}</div>
    <div class="row" style="justify-content:flex-end;margin-top:8px"><button id="mn">Cancelar</button></div>`;
    $('#modal').classList.add('show');
    $('#mn').onclick=()=>$('#modal').classList.remove('show');
    document.querySelectorAll('.tp').forEach(b=>b.onclick=()=>{ $('#modal').classList.remove('show'); ITEM=novoItem(b.dataset.t); CUR.items.push(ITEM); saveCur(); go('item'); });
  }

  function vItem(){
    const e=ITEM, d=e.d, T=TIPOS[e.tipo]; e.items=e.items||{}; e.m=e.m||{}; e.pantes=e.pantes||[]; e.pdepois=e.pdepois||[]; e.photos=e.photos||[];
    const idx=CUR.items.indexOf(e)+1;
    const campo=(c)=>c[2]&&Array.isArray(c[2])?sel(c[0],c[1],d,c[2]):field(c[0],c[1],d,'text',c[3]?'Padrão: '+c[3]:'',/\(k?V|kVA|kW|\(A\)|\(ms\)|\(h\)|Ω|mA|kA|Vcc|rpm|Hz|°C|elementos|\(%\)/.test(c[1])?DEC:'');
    const meds=comMeds?medsDe(e,T):[];
    $('#app').innerHTML = `<div class="row" style="margin-bottom:8px"><button id="back">‹ ${esc(hTit(CUR.h)||CUR.h.cliente||'Trabalho')}</button></div>
    <div class="card"><div class="result"><div><div style="font-weight:bold;color:var(--navy)" id="rtag">${T.icone} ${idx}. ${esc(eqTitle(e))}</div><div class="note" id="rcalc"></div></div><span class="pill" id="rpill"></span></div>
    <div class="note" id="racao" style="margin-top:6px"></div><div class="prog"><div id="rprog" style="width:0"></div></div></div>
    <div class="sec">Identificação – ${esc(T.nome)}</div>
    <div class="card" id="ef">${window.lerPlacaBtns&&!cfg.semPlaca?lerPlacaBtns():''}<div class="grid">
      ${field('tag',cfg.lblTag||'TAG / identificação',d)}${field('local',cfg.lblLocal||'Localização',d)}
      ${cfg.semPlaca?'':`${field('fab','Fabricante',d)}${field('modelo','Modelo / tipo',d)}
      ${field('serie','Nº de série',d)}${field('ano','Ano de fabricação',d)}`}
      ${(T.campos||[]).map(campo).join('')}
    </div>${e.se?`<div class="note" style="margin-top:6px">🏭 Subestação: <b>${esc(e.se)}</b></div>`:''}</div>
    ${antHTML(e)}
    <div class="sec">Checklist de inspeção</div>
    <div class="grp" style="border:none;background:none">${T.items.map(it=>{ const r=e.items[it[0]]||{}; const show=r.s==='A'||r.s==='NC';
      return `<div class="item card" style="margin-bottom:8px" data-it="${it[0]}"><div class="q">${esc(it[1])}</div><div class="ref">Ref.: ${esc(it[2])} · severidade padrão ${it[3]}</div>
      ${it[4]&&it[4].nota?`<div class="note" style="margin-top:4px">ℹ️ ${esc(it[4].nota)}</div>`:''}
      ${it[4]&&it[4].rapidas?`<div class="chips" style="margin:6px 0 0">${it[4].rapidas.map((q,qi)=>`<button type="button" class="chip qobs" data-q="${qi}" title="${esc(q[1])}">${esc(q[0])}</button>`).join('')}</div>`:''}
      <div class="seg">${['C','A','NC','NA'].map(s=>`<button data-s="${s}" class="${r.s===s?'on s-'+s:''}">${s==='C'?'Conforme':s==='A'?'Atenção':s==='NC'?'Não conf.':'N/A'}</button>`).join('')}</div>
      <div class="extra ${show?'show':''}">${sel('sev','Severidade',{sev:r.sev||it[3]},[['A',SEV.A.label],['B',SEV.B.label],['C',SEV.C.label]])}
        <label>Observação / evidência</label><textarea data-k="obs" placeholder="Descreva o que foi encontrado">${esc(r.obs||'')}</textarea>
        <label>Fotos do item</label><div class="row">${photoBtns(`data-slot="item:${it[0]}"`)}</div><div class="thumbs" id="th_item_${it[0]}"></div></div></div>`; }).join('')}</div>
    ${meds.length?`<div class="sec">Medições e ensaios</div>
    <div class="card" id="mm"><div class="note" style="margin-bottom:2px">Desmarque <b>Realizar</b> nos ensaios que não serão feitos neste ${IN}. Eles saem da avaliação e aparecem no relatório como "não realizados".</div>
    ${meds.map(g=>{ const gid=gidOf(g), off=ensOff(e,g), pt=porTxt(e,g);
      const mf=(f)=>Array.isArray(f[2])?sel(f[0],f[1],e.m,f[2].map(o=>[o,o||'—'])):field(f[0],f[1]+(refAnt(e,f[0])?` <span class="note">· anterior: ${esc(refAnt(e,f[0]))}</span>`:''),e.m,'text',refAnt(e,f[0])?'Anterior: '+esc(refAnt(e,f[0])):'',f[2]==='txt'?'':DEC);
      return `<div class="ens ${off?'off':''}" data-g="${gid}"><div class="eh"><b>${esc(g.g)}</b><label class="tg"><input type="checkbox" data-gon="${gid}" ${off?'':'checked'}> Realizar</label></div>
      <div class="eb">${g.esq&&window.esqHTML?esqHTML(g.esq):''}<div class="grid">${g.f.map(mf).join('')}</div><div class="note">${esc(g.note||'')}</div><div class="por" data-por="${gid}">${pt?'Registrado por '+esc(pt):''}</div></div>
      <div class="em"><input data-gmot="${gid}" value="${esc(off?((e.ensOff||{})[gid]||''):'')}" placeholder="${esc(naAuto(e,g)?(g.naMotivo||'Não se aplica')+' (automático)':'Motivo (opcional) – ex.: não contratado, equipamento energizado')}"></div></div>`; }).join('')}
    <div id="medres" style="margin-top:10px"></div></div>`:''}
    ${T.ext&&comMeds?T.ext.html(e):''}
    <div class="sec">Fotos</div>
    <div class="card">
      <label>${esc(tx.antes)}</label><div class="row">${photoBtns('data-slot="pantes"')}</div><div class="thumbs" id="th_pantes"></div>
      <label>${esc(tx.depois)}</label><div class="row">${photoBtns('data-slot="pdepois"')}</div><div class="thumbs" id="th_pdepois"></div>
      <label>${esc(tx.outras)}</label><div class="row">${photoBtns('data-slot="photos"')}</div><div class="thumbs" id="th_photos"></div>
    </div>
    <div class="sec">Parecer e classificação</div>
    <div class="card" id="df">
      ${field('diag',cfg.lblDiag||'Diagnóstico / serviços executados',e,'textarea',cfg.phDiag||'')}
      ${field('rec','Recomendações',e,'textarea',cfg.phRec||'')}
      ${sel('manual','Classificação',e,[['','Automática (checklist'+(meds.length?' + medições':'')+')'],['ok',RES.ok.label],['att',RES.att.label],['nc',RES.nc.label],['crit',RES.crit.label]])}
      <div id="jwrap">${field('just','Justificativa da classificação manual',e,'textarea')}</div>
    </div>
    <div class="row"><button class="btn ghost" id="dup">Duplicar ${IN}</button><button class="btn danger" id="dele">Excluir ${IN}</button></div>`;
    const upd=()=>{ $('#rtag').textContent=`${T.icone} ${idx}. ${eqTitle(e)}`; refreshCalc(); };
    bindFields($('#ef'),d,upd); if($('#mm')){ bindFields($('#mm'),e.m,upd);
      const stamp=el=>{ const box=el.closest('[data-g]'); if(!box) return; const q=quem(); if(!q) return;
        e.medPor=e.medPor||{}; e.medPor[el.dataset.k]={por:q, at:Date.now()}; const g=meds.find(x=>gidOf(x)===box.dataset.g); const pe=box.querySelector('[data-por]'); if(pe&&g){ const t=porTxt(e,g); pe.textContent=t?'Registrado por '+t:''; } };
      $('#mm').querySelectorAll('[data-k]').forEach(el=>{ el.addEventListener('input',()=>stamp(el)); if(el.tagName==='SELECT') el.addEventListener('change',()=>stamp(el)); });
      $('#mm').querySelectorAll('[data-gon]').forEach(cb=>cb.onchange=()=>{ const gid=cb.dataset.gon; e.ensOff=e.ensOff||{}; e.ensOn=e.ensOn||{};
        if(cb.checked){ delete e.ensOff[gid]; e.ensOn[gid]=true; } else { delete e.ensOn[gid]; e.ensOff[gid]=(cb.closest('[data-g]').querySelector('[data-gmot]').value||''); }
        cb.closest('[data-g]').classList.toggle('off',!cb.checked); saveCur(); upd(); });
      $('#mm').querySelectorAll('[data-gmot]').forEach(el=>el.oninput=()=>{ const gid=el.dataset.gmot; e.ensOff=e.ensOff||{}; e.ensOff[gid]=el.value; if(e.ensOn) delete e.ensOn[gid]; saveCur(); });
      if(meds.some(g=>g.quando)) $('#ef').querySelectorAll('select').forEach(sl=>sl.addEventListener('change',()=>{ const y=window.scrollY; render(); window.scrollTo(0,y); })); } bindFields($('#df'),e,upd);
    document.querySelectorAll('[data-it]').forEach(box=>{
      const id=box.dataset.it; const it=T.items.find(x=>x[0]===id);
      const get=()=>e.items[id]||(e.items[id]={s:'',sev:it[3],obs:'',photos:[]});
      box.querySelectorAll('.seg button').forEach(b=>b.onclick=()=>{ const r=get(); r.s=(r.s===b.dataset.s)?'':b.dataset.s; if(!r.sev) r.sev=it[3];
        box.querySelectorAll('.seg button').forEach(x=>x.className=(x.dataset.s===r.s)?'on s-'+r.s:''); box.querySelector('.extra').classList.toggle('show',r.s==='A'||r.s==='NC'); saveCur(); refreshCalc(); });
      box.querySelector('select[data-k=sev]').onchange=(ev)=>{ get().sev=ev.target.value; saveCur(); refreshCalc(); };
      box.querySelector('textarea[data-k=obs]').oninput=(ev)=>{ get().obs=ev.target.value; saveCur(); };
      /* observações rápidas (it[4].rapidas = [[rótulo, texto, status sugerido]]) */
      box.querySelectorAll('button.qobs').forEach(b=>b.onclick=()=>{ const q=it[4].rapidas[+b.dataset.q]; const r=get(); const ta=box.querySelector('textarea[data-k=obs]');
        if(!(r.obs||'').includes(q[1])) r.obs=(r.obs?r.obs.trimEnd()+'\n':'')+q[1];
        if(q[2]&&!r.s){ r.s=q[2]; if(!r.sev) r.sev=it[3]; box.querySelectorAll('.seg button').forEach(x=>x.className=(x.dataset.s===r.s)?'on s-'+r.s:''); }
        ta.value=r.obs; box.querySelector('.extra').classList.add('show'); saveCur(); refreshCalc(); });
    });
    $('#back').onclick=()=>go('job');
    $('#dup').onclick=()=>{ const n=novoItem(e.tipo,e); const i=CUR.items.indexOf(e); CUR.items.splice(i+1,0,n); ITEM=n; saveCur(); go('item'); toast(`${INcap} duplicado: informe a TAG e o nº de série.`); };
    $('#dele').onclick=()=>confirmBox(`Excluir este ${IN}?`, async()=>{
      for(const p of photoIds(e)) await delDoc(p);
      CUR.items=CUR.items.filter(x=>x!==e); saveCur(); go('job');
    });
    const slotArr=(slot)=>{ if(slot.startsWith('item:')){ const id=slot.slice(5); const r=e.items[id]||(e.items[id]={s:'',sev:'',obs:'',photos:[]}); r.photos=r.photos||[]; return r.photos; } return e[slot]; };
    const slotEl=(slot)=>slot.startsWith('item:')?'th_item_'+slot.slice(5):'th_'+slot;
    document.querySelectorAll('.pbtn').forEach(btn=>btn.onclick=()=>openPicker(btn.nextElementSibling));
    document.querySelectorAll('input[type=file][data-slot]').forEach(inp=>inp.onchange=async()=>{
      const files=[...inp.files]; inp.value=''; const slot=inp.dataset.slot; const arr=slotArr(slot);
      for(const f of files){
        try{
          const ph=await compress(f); const id=uid('ph');
          const body={kind:'photo', id, insp:CUR.id, equip:e.id, item:slot, data:ph.data, w:ph.w, h:ph.h, at:Date.now()};
          photoCache[id]=body; await writeDoc(id, body);
          arr.push(id); saveCur();
        }catch(err){ photoError(f,err); break; }
      }
      drawSlot(slot);
    });
    const drawSlot=(slot)=>{ const arr=slotArr(slot); drawThumbs(slotEl(slot), arr, id=>{ const a=slotArr(slot); a.splice(a.indexOf(id),1); }); };
    ['pantes','pdepois','photos'].concat(T.ext&&comMeds?(T.ext.slots||[]):[]).forEach(s=>{ if(!e[s]) e[s]=[]; drawSlot(s); });
    if(window.lerPlacaBind) lerPlacaBind(e,T,()=>drawSlot('photos'));
    if(T.ext&&comMeds) T.ext.bind(e,refreshCalc);
    antBind(e,refreshCalc);
    T.items.forEach(it=>{ if((e.items[it[0]]||{}).photos?.length) drawSlot('item:'+it[0]); });
    refreshCalc();
    setBar(`<button class="btn" id="nx">Próximo ${IN}</button><button class="btn gold" id="pdf2">Gerar relatório</button>`);
    $('#nx').onclick=()=>{ const i=CUR.items.indexOf(e); if(i<CUR.items.length-1){ ITEM=CUR.items[i+1]; go('item'); } else go('job'); };
    $('#pdf2').onclick=escolherRelatorio;
  }
  function refreshCalc(){
    const e=ITEM, r=equipResult(e);
    $('#rpill').className='pill p-'+r.k; $('#rpill').textContent=r.curto;
    $('#rcalc').textContent=`Checklist ${r.done}/${r.total} · C ${r.n.C||0} · Atenção ${r.n.A||0} · NC ${r.n.NC||0} · N/A ${r.n.NA||0}${r.ens.total?` · ensaios ${r.ens.feitos}/${r.ens.prev}${r.ens.off.length?' ('+r.ens.off.length+' não realizado'+(r.ens.off.length>1?'s':'')+')':''}`:''}${r.meds.length?' · medições fora do limite: '+r.medBad.length:''}`;
    $('#racao').textContent = r.k==='pend' ? 'Avalie os itens do checklist'+(comMeds?' e registre as medições.':'.') : (RES[r.k].acao + (r.manual?' (classificação manual)':''));
    $('#rprog').style.width=(r.total?Math.round(r.done/r.total*100):0)+'%';
    $('#jwrap').style.display = e.manual?'block':'none';
    const mr=$('#medres'); if(mr){ mr.innerHTML = r.meds.length? `<table style="width:100%;border-collapse:collapse;font-size:12px">${r.meds.map(x=>`<tr style="border-top:1px solid var(--line)"><td style="padding:4px 2px">${esc(x.label)}</td><td style="padding:4px 2px;text-align:right;white-space:nowrap">${esc(x.val)}</td><td style="padding:4px 2px;color:var(--muted);white-space:nowrap">${esc(x.lim)}</td><td style="padding:4px 2px;text-align:right">${x.st?`<span class="pill p-${x.st}">${x.st==='ok'?'OK':x.st==='att'?'Atenção':'NC'}</span>`:''}</td></tr>`).join('')}</table>` : '<div class="note">Informe as medições para a avaliação automática.</div>'; }
  }

  /* ---------- plano de ação ---------- */
  function montarPlano(eqs,res){
    const eqName=(e,i)=>`${i+1}. ${eqTitle(e)}`; const plano=[];
    eqs.forEach((e,i)=>{ const T=TIPOS[e.tipo]; const temTag=!!(e.d.tag||'').trim();
      for(const it of T.items){ const r=(e.items||{})[it[0]]; if(!r||(r.s!=='NC'&&r.s!=='A')) continue; plano.push({eq:eqName(e,i),eqPdf:eqNomePdf(e,i),temTag,tipo:T.nome,item:it[1],st:r.s,sev:r.s==='NC'?(r.sev||it[3]):'C',obs:limpa(r.obs),tag:(e.d.tag||'').trim(),norma:it[2]||'',fotos:(r.photos||[]).slice()}); }
      for(const x of res[i].medBad) plano.push({eq:eqName(e,i),eqPdf:eqNomePdf(e,i),temTag,tipo:T.nome,item:`${x.label}: ${x.val} (limite ${x.lim})`,st:x.st==='nc'?'NC':'A',sev:x.st==='nc'?'B':'C',obs:'Medição fora do limite de referência.',tag:(e.d.tag||'').trim(),norma:'',fotos:[]});
    });
    const sevRank={A:0,B:1,C:2}; plano.sort((a,b)=>sevRank[a.sev]-sevRank[b.sev]); return plano;
  }

  /* ---------- PDF ---------- */
  async function gerarPDF(){
    if(!pdfPronto()) return;
    if(!CUR.items.length){ toast(`Adicione ao menos um ${IN}.`); return; }
    toast('Gerando relatório...');
    const h=CUR.h; const K=pdfKit(h); const {doc,W,H,M,INK,band,sec,para,bul,ensure,TOC}=K;
    /* v4.7: nenhuma linha de tabela é partida entre duas páginas */
    const tbl=o=>K.tbl(Object.assign({rowPageBreak:'avoid'},o));
    const eqs=temSE()?ordemSE(CUR.items).flatMap(se=>CUR.items.filter(e=>(e.se||'')===se)):CUR.items, res=eqs.map(e=>equipResult(e,h));
    const cnt=k=>res.filter(r=>r.k===k).length;
    const eqName=eqNomePdf;
    const plano=montarPlano(eqs,res);
    let y=K.capa(tx.capa1,tx.capa2,cfg.capaRows(h,eqs.length));

    y=sec('Identificação',y);
    y=tbl({startY:y, columnStyles:{0:{fontStyle:'bold',fillColor:C_BG,textColor:C_NAVY,cellWidth:52}}, body:cfg.identRows(h,eqs.length).map(([k,v])=>[k,v||'-'])});
    y=sec('Objetivo e escopo',y);
    for(const p of tx.objetivo) y=para(p,y);
    if(tx.normas.length){ y=ensure(y,40); y=sec('Normas e documentos de referência',y);
      y=tbl({startY:y, head:[['Referência','Aplicação']], body:tx.normas, columnStyles:{0:{fontStyle:'bold',cellWidth:46,textColor:C_NAVY}}});
      y=para('As normas são aplicadas em suas edições vigentes. Havendo critério específico do fabricante ou do projeto da instalação, ele prevalece sobre os valores de referência deste relatório.',y,{italic:true,size:8,color:C_MUT}); }
    y=ensure(y,60); y=sec('Critérios de avaliação',y);
    y=tbl({startY:y, head:[[`Classificação do ${IN}`,'Significado','Ação']], body:CRIT_GERAL, columnStyles:{0:{cellWidth:42,fontStyle:'bold'},1:{cellWidth:62}},
      didParseCell:c=>{ if(c.section==='body'&&c.column.index===0) c.cell.styles.textColor=C_RES[['ok','att','nc','crit'][c.row.index]]; }});
    y=tbl({startY:y, head:[['Severidade','Significado']], body:['A','B','C'].map(k=>[SEV[k].label,SEV[k].desc]), columnStyles:{0:{cellWidth:42,fontStyle:'bold'}},
      didParseCell:c=>{ if(c.section==='body'&&c.column.index===0) c.cell.styles.textColor=[C_RES.crit,C_RES.nc,C_RES.att][c.row.index]; }});
    if(tx.criterios.length) y=tbl({startY:y, head:[['Grandeza','Limite de referência adotado']], body:tx.criterios, columnStyles:{0:{cellWidth:46,fontStyle:'bold',textColor:C_NAVY}}});
    y=bul('O engenheiro responsável pode ajustar a classificação automática com justificativa técnica registrada na ficha.',y);
    const cond=cfg.condRows?cfg.condRows(h):[];
    if(cond.length){ y=ensure(y,40); y=sec(tx.condSec,y);
      y=tbl({startY:y, columnStyles:{0:{fontStyle:'bold',fillColor:C_BG,textColor:C_NAVY,cellWidth:52}}, body:cond.map(([k,v])=>[k,v||'-'])}); }
    if(tx.metodologia.length){ y=ensure(y,40); y=sec('Metodologia e segurança',y); for(const b of tx.metodologia) y=bul(b,y); }
    if(tx.limitacoes){ y=ensure(y,30); y=sec('Limitações',y); y=para(tx.limitacoes,y); }

    /* resumo */
    /* v4.7: o resumo continua na mesma página quando houver espaço (antes sempre abria página nova) */
    y=ensure(y+4,90);
    y=sec('Resumo dos resultados',y);
    const kp=[[INPcap,eqs.length,C_NAVY],['Conformes',cnt('ok'),C_RES.ok],['Atenção',cnt('att'),C_RES.att],['NC – programar',cnt('nc'),C_RES.nc],['NC – urgente',cnt('crit'),C_RES.crit]];
    if(cnt('pend')) kp.push(['Sem avaliação',cnt('pend'),C_RES.pend]);   // os cartões passam a fechar com o total
    const kw=(W-2*M-(kp.length-1)*3)/kp.length;
    kp.forEach(([l,v,c],i)=>{ const x=M+i*(kw+3); doc.setFillColor(...C_BG); doc.rect(x,y,kw,20,'F'); doc.setFillColor(...c); doc.rect(x,y,kw,1.4,'F');
      doc.setFont('helvetica','bold'); doc.setFontSize(17); doc.setTextColor(...c); doc.text(String(v),x+kw/2,y+11,{align:'center'});
      doc.setFont('helvetica','normal'); doc.setFontSize(7); doc.setTextColor(...C_MUT); doc.text(doc.splitTextToSize(l,kw-2)[0],x+kw/2,y+17,{align:'center'}); });
    y+=26; doc.setTextColor(...INK);
    if(cnt('pend')){ const np=cnt('pend'); y=para(`Atenção: ${plural(np,IN,INP)} sem avaliação completa (${np===1?'consta':'constam'} como "Sem avaliação").`,y,{italic:true,size:8.5,color:C_RES.crit}); }
    /* v4.7: coluna "Tipo" só aparece quando o módulo tem mais de um tipo; "Classificação" larga o bastante para não quebrar */
    const colsRes=[[INcap,(e,i)=>eqName(e,i),{}]]
      .concat(umTipo?[]:[['Tipo',e=>TIPOS[e.tipo].nome,{}]])
      .concat([['Checklist',(e,i)=>`${res[i].done}/${res[i].total}`,{halign:'center',cellWidth:20}],['NC',(e,i)=>String(res[i].ncs.length),{halign:'center',cellWidth:12}]])
      .concat(comMeds?[['Medições fora',(e,i)=>String(res[i].medBad.length),{halign:'center',cellWidth:22}]]:[])
      .concat([['Classificação',(e,i)=>res[i].label,{fontStyle:'bold',cellWidth:46}]]);
    const ci=colsRes.length-1;
    y=tbl({startY:y, head:[colsRes.map(c=>c[0])],
      body:eqs.map((e,i)=>colsRes.map(c=>c[1](e,i))),
      styles:{fontSize:8,cellPadding:1.6,lineColor:C_LINE,lineWidth:.2,textColor:INK,valign:'middle'},
      columnStyles:Object.fromEntries(colsRes.map((c,k)=>[k,c[2]])),
      didParseCell:c=>{ if(c.section==='body'&&c.column.index===ci) c.cell.styles.textColor=C_RES[res[c.row.index].k]; }});
    if(plano.length){
      y=ensure(y,30); y=sec('Plano de ação – não conformidades e observações',y);
      y=para('Ordenado por severidade: A – urgente, B – programar na próxima parada, C – observação.',y,{size:8,color:C_MUT,italic:true});
      y=tbl({startY:y, head:[['Sev.',INcap,'Item / constatação','Observação']],
        body:plano.map(p=>[p.sev, p.eqPdf+((!umTipo&&p.temTag)?'\n'+p.tipo:''), p.item, p.obs||'-']),
        styles:{fontSize:8,cellPadding:1.6,lineColor:C_LINE,lineWidth:.2,textColor:INK,valign:'top'},
        columnStyles:{0:{cellWidth:12,halign:'center',fontStyle:'bold'},1:{cellWidth:40},2:{cellWidth:66}},
        didParseCell:c=>{ if(c.section==='body'&&c.column.index===0) c.cell.styles.textColor=plano[c.row.index].sev==='A'?C_RES.crit:plano[c.row.index].sev==='B'?C_RES.nc:C_RES.att; }});
    } else { y=ensure(y,20); y=sec('Plano de ação',y); y=para('Não foram registradas não conformidades ou observações.',y); }
    if(comMeds){ const tot=res.reduce((a,x)=>({prev:a.prev+x.ens.prev,feitos:a.feitos+x.ens.feitos,off:a.off+x.ens.off.length}),{prev:0,feitos:0,off:0});
      const tec={}; eqs.forEach((e,i)=>{ for(const g of medsDe(e,TIPOS[e.tipo])){ if(ensOff(e,g)||!temValor(e,g)) continue; const pg=porGrupo(e,g); (pg.nomes.length?pg.nomes:['Não identificado']).forEach(nm=>{ const t=tec[nm]||(tec[nm]={n:0,eq:new Set(),ult:0}); t.n++; t.eq.add(eqName(e,i));
            for(const f of g.f){ const p=porCampo(e,f[0]); if(p&&p.por===nm) t.ult=Math.max(t.ult,p.at||0); } }); } });
      if(tot.prev){ y=ensure(y,30); y=sec('Ensaios executados',y);
        y=para(`Ensaios previstos: ${tot.prev} · com resultado registrado: ${tot.feitos} · pendentes: ${tot.prev-tot.feitos}${tot.off?` · desmarcados como não realizados: ${tot.off}`:''}.`,y,{size:9});
        const tl=Object.entries(tec); if(tl.length&&!(tl.length===1&&tl[0][0]==='Não identificado')){
          y=tbl({startY:y, head:[['Técnico','Ensaios registrados',INPcap,'Último registro']], body:tl.sort((a,b)=>b[1].n-a[1].n).map(([nm,t])=>[nm,String(t.n),[...t.eq].join(', '),t.ult?fmtQuando(t.ult):'-']),
            styles:{fontSize:8,cellPadding:1.6,lineColor:C_LINE,lineWidth:.2,textColor:INK,valign:'top'}, columnStyles:{0:{cellWidth:46,fontStyle:'bold'},1:{cellWidth:22,halign:'center'},3:{cellWidth:28}}}); } } }
    if(limpa(h.obs)){ y=ensure(y,20); y=sec('Observações gerais',y); y=para(limpa(h.obs),y); }

    /* fichas */
    const fichaSec=K.nextSec(); let fichaTocDone=false, nf=0, seAtual=null, nse=0; const comSE=eqs.some(e=>e.se);
    for(let i=0;i<eqs.length;i++){
      const e=eqs[i], r=res[i], d=e.d, T=TIPOS[e.tipo];
      nf++; doc.addPage(); y=22;
      if(!fichaTocDone){ TOC.push({t:`${fichaSec}. Fichas – ${INP}`,p:doc.getNumberOfPages()}); fichaTocDone=true; }
      /* v5.1: uma seção por subestação (trabalho com várias subestações) */
      if(comSE&&(e.se||'')!==seAtual){ seAtual=e.se||''; nse++; nf=1; TOC.push({t:`${fichaSec}.${nse} ${seAtual||'Sem subestação'}`,p:doc.getNumberOfPages(),sub:true}); y=sec(`${fichaSec}.${nse} ${seAtual||'Sem subestação'}`,y); }
      /* v4.7: sem numeração dupla ("10.1 1. 1101A") nem tipo repetido quando o motor não tem TAG */
      const tagF=(d.tag||'').trim();
      const ft=`${fichaSec}.${comSE?nse+'.':''}${nf} ${tagF?tagF+' – '+T.nome:T.nome+' (sem TAG)'}`; if(!comSE) TOC.push({t:ft,p:doc.getNumberOfPages(),sub:true});
      y=band(ft,y);
      const ident=cfg.semPlaca?[[cfg.lblTag||'TAG',d.tag||'-',cfg.lblLocal||'Localização',d.local||'-']]   /* v4.9: módulos sem placa (ex.: poda do pátio) */
        :[['TAG',d.tag||'-',cfg.lblLocal||'Localização',d.local||'-'],['Fabricante',d.fab||'-','Modelo',d.modelo||'-'],['Nº de série',d.serie||'-','Ano',d.ano||'-']];
      if(e.se&&!cfg.semPlaca&&(d.local||'')!==e.se) ident.unshift(['Subestação',e.se,'','']);
      const ex=(T.campos||[]).map(c=>[c[1],d[c[0]]||'-']); for(let k=0;k<ex.length;k+=2){ ident.push([ex[k][0],ex[k][1],ex[k+1]?ex[k+1][0]:'',ex[k+1]?ex[k+1][1]:'']); }
      y=tbl({startY:y, columnStyles:{0:{fontStyle:'bold',fillColor:C_BG,textColor:C_NAVY,cellWidth:40},2:{fontStyle:'bold',fillColor:C_BG,textColor:C_NAVY,cellWidth:40}}, body:ident, styles:{fontSize:8,cellPadding:1.5,lineColor:C_LINE,lineWidth:.2,textColor:INK}})-1;
      /* v4.7: faixa de classificação sem cortar o texto (antes: .slice(0,105)) – reduz a fonte e, se preciso, quebra em 2 linhas */
      { const txt=`${r.label}${r.manual?' (manual)':''}  ·  ${RES[r.k].acao}`, wAv=W-2*M-6;
        doc.setFont('helvetica','bold'); let fs=10; doc.setFontSize(fs);
        while(fs>8.5&&doc.getTextWidth(txt)>wAv){ fs-=0.5; doc.setFontSize(fs); }
        const lns=doc.getTextWidth(txt)>wAv?doc.splitTextToSize(txt,wAv):[txt]; const lh=fs*0.42, bh=Math.max(9,lns.length*lh+4.6);
        doc.setFillColor(...C_RES[r.k]); doc.roundedRect(M,y,W-2*M,bh,1.5,1.5,'F'); doc.setTextColor(255);
        lns.forEach((l,k)=>doc.text(l,M+3,y+2.3+lh*0.82+k*lh+(bh-4.6-lns.length*lh)/2));
        doc.setTextColor(...INK); y+=bh+4; }
      if(r.manual&&e.just) y=para('Justificativa da classificação: '+e.just,y,{size:8.5});
      /* v5.1: conferência dos dados de placa com o relatório anterior */
      if(e.ant&&(e.ant.placa||[]).length){ const c=e.conf||{}; const dv=e.ant.placa.filter(([k])=>(c[k]||{}).s==='D'); const nao=e.ant.placa.filter(([k])=>!(c[k]||{}).s);
        y=ensure(y,14);
        if(dv.length){ y=tbl({startY:y, head:[['Dado de placa divergente','Relatório anterior','Encontrado em campo']], body:dv.map(([k,v])=>[k,v,(c[k]||{}).v||'Divergente (sem valor anotado)']),
            styles:{fontSize:7.6,cellPadding:1.3,lineColor:C_LINE,lineWidth:.2,textColor:INK}, columnStyles:{0:{cellWidth:60,fontStyle:'bold'},2:{textColor:C_RES.nc,fontStyle:'bold'}}}); }
        y=para(`Dados de placa conferidos com ${e.ant.fonte||'o relatório anterior'}: ${e.ant.placa.length-nao.length-dv.length} confere(m)${dv.length?', '+dv.length+' divergente(s)':''}${nao.length?', '+nao.length+' não conferido(s)':''}.`,y,{size:8,italic:true,color:C_MUT}); }
      y=ensure(y,30);
      const chk=T.items.map(it=>{ const x=(e.items||{})[it[0]]||{}; const st=x.s||''; return [it[1], it[2], st?STATUS[st].label:'—', st==='NC'?(x.sev||it[3]):(st==='A'?'C':'—'), limpa(x.obs)]; });
      y=tbl({startY:y, head:[['Item de inspeção','Ref.','Situação','Sev.','Observação']], body:chk,
        styles:{fontSize:7.6,cellPadding:1.3,lineColor:C_LINE,lineWidth:.2,textColor:INK,valign:'middle'},
        columnStyles:{0:{cellWidth:70},1:{cellWidth:28,textColor:C_MUT},2:{cellWidth:22,fontStyle:'bold',halign:'center'},3:{cellWidth:10,halign:'center',fontStyle:'bold'}},
        didParseCell:c=>{ if(c.section==='body'&&c.column.index===2){ const st=((e.items||{})[T.items[c.row.index][0]]||{}).s; if(st) c.cell.styles.textColor=C_ST[st]; } }});
      if(comMeds){
        const mrows=[], mpor=[]; for(const g of medsDe(e,T)){ if(ensOff(e,g)) continue; for(const f of g.f){ const v=(e.m||{})[f[0]]; if(v!==undefined&&v!==''){ mrows.push([g.g,f[1],String(v)]); mpor.push(porTxtCampo(e,f[0])); } } }
        const comPor=mpor.some(Boolean);
        if(mrows.length){ y=ensure(y,30); y=tbl({startY:y, head:[['Ensaio','Grandeza','Valor medido'].concat(comPor?['Executado por']:[])], body:comPor?mrows.map((r,k)=>r.concat([mpor[k]])):mrows, styles:{fontSize:7.6,cellPadding:1.3,lineColor:C_LINE,lineWidth:.2,textColor:INK}, columnStyles:Object.assign({0:{cellWidth:comPor?50:62,textColor:C_MUT},2:{cellWidth:comPor?24:30,halign:'right',fontStyle:'bold'}},comPor?{3:{cellWidth:38,textColor:C_MUT,fontSize:7}}:{})}); }
        const offs=r.ens.off; if(offs.length){ y=ensure(y,20); y=tbl({startY:y, head:[['Ensaio não realizado','Motivo']], body:offs.map(g=>[g.g,motivoOff(e,g)||'Não previsto para este equipamento']), styles:{fontSize:7.6,cellPadding:1.3,lineColor:C_LINE,lineWidth:.2,textColor:C_MUT}, columnStyles:{0:{cellWidth:80}}}); }
        if(r.ens.pend.length){ y=ensure(y,12); y=para('Ensaios previstos sem resultado registrado: '+r.ens.pend.map(g=>g.g).join('; ')+'.',y,{size:8,italic:true,color:C_RES.nc}); }
        if(r.meds.length){ y=ensure(y,25);
          y=tbl({startY:y, head:[['Avaliação','Valor','Limite de referência','Resultado']], body:r.meds.map(x=>[x.label,x.val,x.lim,x.st?(x.st==='ok'?'OK':x.st==='att'?'Atenção':'Não conforme'):'—']),
            styles:{fontSize:7.6,cellPadding:1.3,lineColor:C_LINE,lineWidth:.2,textColor:INK}, columnStyles:{1:{cellWidth:26,halign:'right'},2:{cellWidth:36},3:{cellWidth:24,fontStyle:'bold',halign:'center'}},
            didParseCell:c=>{ if(c.section==='body'&&c.column.index===3){ const st=r.meds[c.row.index].st; if(st) c.cell.styles.textColor=C_RES[st]; } }}); }
      }
      if(T.ext&&comMeds&&T.ext.pdf) y=await T.ext.pdf(K,e,y,h);
      /* v5.1: valores da manutenção anterior, para comparação */
      if(comMeds&&e.ant&&(e.ant.ensaios||[]).some(x=>(x.valores||[]).length)){ const rows=e.ant.ensaios.filter(x=>(x.valores||[]).length).map(x=>[x.ensaio,x.valores.map(v=>v.ponto+': '+v.valor).join('   '),x.resultado||'']);
        y=ensure(y,24); y=tbl({startY:y, head:[[`Manutenção anterior (${e.ant.fonte||''}) – ensaio`,'Valores','Resultado']], body:rows,
          styles:{fontSize:7.2,cellPadding:1.2,lineColor:C_LINE,lineWidth:.2,textColor:C_MUT}, columnStyles:{0:{cellWidth:62},2:{cellWidth:22,halign:'center'}}}); }
      const A=(e.pantes||[])[0], D=(e.pdepois||[])[0];
      /* v4.7: par lado a lado só quando há as duas fotos; com uma só, ela vai para a galeria (sem quadro "Sem imagem") */
      if(A&&D){ const cw=(W-2*M-6)/2, chh=64; y=ensure(y,chh+12); await K.foto(A,M,y,cw,chh,tx.antes); await K.foto(D,M+cw+6,y,cw,chh,tx.depois); y+=chh+9; }
      if(limpa(e.diag)){ y=ensure(y,16); y=para((cfg.lblDiag||'Diagnóstico / serviços executados')+': '+limpa(e.diag),y,{size:9}); }
      if(limpa(e.rec)){ y=ensure(y,16); y=para('Recomendações: '+limpa(e.rec),y,{size:9}); }
      const umaSo=(A&&!D)?[{id:A,cap:tx.antes}]:(D&&!A)?[{id:D,cap:tx.depois}]:[];
      const extra=[...umaSo,...(e.pantes||[]).slice(1).map(id=>({id,cap:tx.antes+' – adicional'})),...(e.pdepois||[]).slice(1).map(id=>({id,cap:tx.depois+' – adicional'})),...(e.photos||[]).map(id=>({id,cap:'Foto complementar'}))];
      for(const it of T.items){ const x=(e.items||{})[it[0]]; if(x&&x.photos) for(const id of x.photos) extra.push({id,cap:'Item: '+it[1].replace(/\s*\([^)]*\)/g,'').trim()}); } // v4.7: legenda sem o texto entre parênteses
      y=await K.galeria(extra,y);
    }

    /* considerações e assinatura */
    y=ensure(y,70); y+=4; y=sec('Considerações finais',y);
    const nUrg=plano.filter(p=>p.sev==='A').length, nProg=plano.filter(p=>p.sev==='B').length;
    const nPend=cnt('pend'), nC=plano.length-nUrg-nProg;
    y=para(`${eqs.length===1?'Foi inspecionado':'Foram inspecionados'} ${plural(eqs.length,IN,INP)}: ${cnt('ok')} em conformidade, ${cnt('att')} com observações, ${cnt('nc')} com não conformidade a programar e ${cnt('crit')} com não conformidade urgente${nPend?` (${plural(nPend,IN,INP)} sem avaliação)`:''}. O plano de ação relaciona ${plural(nUrg,'item','itens')} de severidade A, ${plural(nProg,'item','itens')} de severidade B e ${plural(nC,'item','itens')} de severidade C.`,y);
    y=para(tx.consideracoes||'Recomenda-se a execução das ações de severidade A de imediato, a programação das de severidade B para a próxima parada e a repetição desta inspeção em periodicidade anual, ou conforme o plano de manutenção da instalação e a criticidade do processo atendido.',y);
    K.assinatura(y, cfg.assinLinha?cfg.assinLinha(h):'');
    const fname=`${slug(tx.arquivo||tx.titulo)}_${(h.numero?slug(h.numero)+'_':'')}${slug(h.cliente||'cliente')}_${h.data||''}.pdf`;
    /* v4.9: pendências e serviço do painel da Área do Cliente (lidos pelo area-cliente.js ao publicar) */
    window.__XPA_PAINEL={modulo:cfg.k, pend:plano.map(p=>({tag:p.tag, equipamento:p.tipo, item:p.item, norma:p.norma, descricao:p.obs, sev:p.sev, fotos:p.fotos||[]})),
      /* índice de conformidade (itens C / avaliados) e resultado de cada equipamento – gráficos do painel */
      ind:{c:res.reduce((t,r)=>t+(r.n.C||0),0), a:res.reduce((t,r)=>t+(r.n.A||0),0), nc:res.reduce((t,r)=>t+(r.n.NC||0),0),
        equipamentos:eqs.map((e,i)=>({tag:(e.d.tag||'').trim()||eqNomePdf(e,i), tipo:(TIPOS[e.tipo]||{}).nome||'', res:res[i].k}))}};
    await K.finish(tx.titulo,fname);
  }

  /* ---------- EXCEL ---------- */
  async function gerarExcel(){
    if(!CUR.items.length){ toast(`Adicione ao menos um ${IN}.`); return; }
    toast('Gerando planilha...');
    if(!(await ensureExcelJS())){ toast('Gerador de Excel não carregou. Verifique a conexão e tente de novo.'); return; }
    const h=CUR.h, eqs=CUR.items, res=eqs.map(e=>equipResult(e,h));
    const wb=novoWb(); const X=xlsxKit(wb,h);
    const {NAVY,BAND,NAVY2,GOLD,LINE,BG,WHITE,INK,MUT,border,fill,font,head,tableHeader,secTitle,cellRow}=X;
    const PC={ok:'FF2E7D32',att:'FFB58600',nc:'FFD35400',crit:'FFC62828',pend:'FF8A93A6'};
    const PF={ok:'FFE3F2E7',att:'FFFFF1D6',nc:'FFFDE7DA',crit:'FFFBE3E1',pend:'FFF3F4F6'};
    const SC={C:'FF2E7D32',A:'FFB58600',NC:'FFC62828',NA:'FF8A93A6'};
    const cnt=k=>res.filter(r=>r.k===k).length;
    const eqName=(e,i)=>`${i+1}. ${eqTitle(e)}`;
    const SUB=`${h.cliente||''}${hTit(h)?' · '+hTit(h):''} · ${fmtDate(h.data)}${h.numero?' · Relatório Nº '+h.numero:''}`;
    X.capa(tx.capa1,tx.capa2,cfg.capaRows(h,eqs.length));

    const w1=wb.addWorksheet('Relatório',{views:[{showGridLines:false}]});
    w1.columns=[{width:32},{width:20},{width:16},{width:14},{width:14},{width:26}];
    let r=head(w1,tx.xlsTitulo,6,SUB);
    const kv=(rows)=>rows.forEach(([k,v])=>{ w1.mergeCells(`B${r}:F${r}`); const a=w1.getCell(`A${r}`), b=w1.getCell(`B${r}`); a.value=k; b.value=(v===''||v==null)?'-':v;
      a.fill=fill(BG); a.font=font({bold:true,color:{argb:NAVY}}); a.border=border; b.border=border; b.font=font(); b.alignment={horizontal:'left',wrapText:true,vertical:'top'}; r++; });
    secTitle(w1,r,'1. Identificação',6); r++; kv(cfg.identRows(h,eqs.length));
    const cond=cfg.condRows?cfg.condRows(h):[];
    if(cond.length){ r++; secTitle(w1,r,'2. '+tx.condSec,6); r++; kv(cond); }
    r++; secTitle(w1,r,(cond.length?'3':'2')+'. Resumo por classificação',6); r++;
    [[INPcap+' inspecionados',eqs.length,NAVY]].forEach(([l,v,c])=>{ const a=w1.getCell(`A${r}`), b=w1.getCell(`B${r}`); a.value=l; b.value=v; a.font=font({bold:true}); b.font=font({bold:true,size:12,color:{argb:c}}); a.border=border; b.border=border; b.alignment={horizontal:'center'}; r++; });
    ['ok','att','nc','crit','pend'].forEach(k=>{ const a=w1.getCell(`A${r}`), b=w1.getCell(`B${r}`); a.value=RES[k].label;
      b.value={formula:`COUNTIF('${INPcap}'!H:H,"${RES[k].label}")`, result:cnt(k)}; a.font=font({bold:true,color:{argb:PC[k]}}); b.font=font({bold:true,size:12,color:{argb:PC[k]}});
      a.border=border; b.border=border; b.alignment={horizontal:'center'}; r++; });
    if(h.obs){ r++; secTitle(w1,r,'Observações gerais',6); r++; w1.mergeCells(`A${r}:F${r}`); const c=w1.getCell(`A${r}`); c.value=h.obs; c.alignment={wrapText:true,vertical:'top'}; c.font=font(); w1.getRow(r).height=Math.min(120,Math.max(30,Math.ceil(h.obs.length/90)*14)); r++; }
    r+=2; w1.mergeCells(`C${r}:F${r}`); const sg=w1.getCell(`C${r}`); sg.value=h.resp||'Responsável técnico'; sg.font=font({bold:true}); sg.alignment={horizontal:'center'}; sg.border={top:{style:'thin',color:{argb:NAVY}}};
    r++; w1.mergeCells(`C${r}:F${r}`); const sg2=w1.getCell(`C${r}`); sg2.value=EMPRESA.nome; sg2.font=font({size:9,color:{argb:MUT}}); sg2.alignment={horizontal:'center'};

    const w2=wb.addWorksheet(INPcap,{views:[{state:'frozen',ySplit:5,showGridLines:false}]});
    w2.columns=[6,22,26,20,20,18,12,26,10,12,40,40].map(w=>({width:w}));
    r=head(w2,INPcap.toUpperCase()+' INSPECIONADOS',12,SUB); tableHeader(w2,r,['Nº','TAG','Tipo',cfg.lblLocal||'Localização','Fabricante / modelo','Nº de série','Checklist','Classificação','NC','Medições fora',cfg.lblDiag||'Diagnóstico / serviços','Recomendações']); r++;
    eqs.forEach((e,i)=>{ const x=res[i]; const row=cellRow(w2,r,[i+1,e.d.tag||'-',TIPOS[e.tipo].nome,e.d.local||'-',[e.d.fab,e.d.modelo].filter(Boolean).join(' / ')||'-',e.d.serie||'-',`${x.done}/${x.total}`,x.label,x.ncs.length,x.medBad.length,e.diag||'-',e.rec||'-'],{center:[0,6,8,9]});
      const c=row.getCell(8); c.font=font({bold:true,size:9,color:{argb:PC[x.k]}}); c.fill=fill(PF[x.k]); r++; });
    w2.autoFilter={from:{row:5,column:1},to:{row:r-1,column:12}};

    const w3=wb.addWorksheet('Checklist',{views:[{state:'frozen',ySplit:5,showGridLines:false}]});
    w3.columns=[6,22,26,56,22,14,8,48].map(w=>({width:w}));
    r=head(w3,'CHECKLIST DE INSPEÇÃO',8,SUB); tableHeader(w3,r,['Nº',INcap,'Tipo','Item de inspeção','Referência','Situação','Sev.','Observação']); r++;
    eqs.forEach((e,i)=>{ const T=TIPOS[e.tipo]; for(const it of T.items){ const x=(e.items||{})[it[0]]||{}; const st=x.s||'';
      const row=cellRow(w3,r,[i+1,eqTitle(e),T.nome,it[1],it[2],st?STATUS[st].label:'—',st==='NC'?(x.sev||it[3]):(st==='A'?'C':'—'),x.obs||''],{center:[0,5,6]});
      if(st){ const c=row.getCell(6); c.font=font({bold:true,size:9,color:{argb:SC[st]}}); } r++; } });
    w3.autoFilter={from:{row:5,column:1},to:{row:r-1,column:8}};

    if(comMeds){
      const w4=wb.addWorksheet('Medições',{views:[{state:'frozen',ySplit:5,showGridLines:false}]});
      w4.columns=[6,22,26,40,18,26,14,30].map(w=>({width:w}));
      r=head(w4,'MEDIÇÕES, ENSAIOS E AVALIAÇÃO',7,SUB); tableHeader(w4,r,['Nº',INcap,'Tipo','Grandeza','Valor','Limite de referência','Resultado','Executado por']); r++;
      eqs.forEach((e,i)=>{ const T=TIPOS[e.tipo];
        for(const g of medsDe(e,T)){ if(ensOff(e,g)){ cellRow(w4,r,[i+1,eqTitle(e),T.nome,g.g,'Não realizado',motivoOff(e,g)||'Não previsto','—',''],{center:[0,4,6]}); r++; continue; }
          for(const f of g.f){ const v=(e.m||{})[f[0]]; if(v===undefined||v==='') continue; cellRow(w4,r,[i+1,eqTitle(e),T.nome,`${g.g} – ${f[1]}`,v,'','',porTxtCampo(e,f[0])],{center:[0,4]}); r++; } }
        if(T.ext&&T.ext.excelRows) for(const x of T.ext.excelRows(e)){ const row=cellRow(w4,r,[i+1,eqTitle(e),T.nome,x[0],x[1],x[2],x[3]],{center:[0,4,6]});
          if(x[4]){ const c=row.getCell(7); c.font=font({bold:true,size:9,color:{argb:PC[x[4]]}}); c.fill=fill(PF[x[4]]); } r++; }
        for(const x of res[i].meds){ const row=cellRow(w4,r,[i+1,eqTitle(e),T.nome,'Avaliação: '+x.label,x.val,x.lim,x.st?(x.st==='ok'?'OK':x.st==='att'?'Atenção':'Não conforme'):'—'],{center:[0,4,6]});
          if(x.st){ const c=row.getCell(7); c.font=font({bold:true,size:9,color:{argb:PC[x.st]}}); c.fill=fill(PF[x.st]); } r++; } });
      w4.autoFilter={from:{row:5,column:1},to:{row:r-1,column:8}};
    }

    const w5=wb.addWorksheet('Plano de ação',{views:[{state:'frozen',ySplit:5,showGridLines:false}]});
    w5.columns=[8,24,26,52,14,40,20,14,16].map(w=>({width:w}));
    r=head(w5,'PLANO DE AÇÃO',9,SUB); tableHeader(w5,r,['Sev.',INcap,'Tipo','Item / constatação','Situação','Observação','Responsável','Prazo','Status']); r++;
    const plano=montarPlano(eqs,res);
    const SEVC={A:PC.crit,B:PC.nc,C:PC.att}, SEVF={A:PF.crit,B:PF.nc,C:PF.att};
    if(!plano.length){ cellRow(w5,r,['','Nenhuma não conformidade ou observação registrada.','','','','','','','']); r++; }
    plano.forEach(p=>{ const row=cellRow(w5,r,[p.sev,p.eq,p.tipo,p.item,STATUS[p.st].label,p.obs,'','','Pendente'],{center:[0,4,7,8]}); const c=row.getCell(1); c.font=font({bold:true,size:10,color:{argb:SEVC[p.sev]}}); c.fill=fill(SEVF[p.sev]); r++; });
    w5.dataValidations.add(`I6:I${Math.max(6,r-1)}`,{type:'list',allowBlank:true,formulae:['"Pendente,Em andamento,Concluído"']});
    w5.autoFilter={from:{row:5,column:1},to:{row:r-1,column:9}};

    const w6=wb.addWorksheet('Normas e critérios',{views:[{showGridLines:false}]});
    w6.columns=[{width:34},{width:90}];
    r=head(w6,'NORMAS E CRITÉRIOS DE AVALIAÇÃO',2,SUB);
    if(tx.normas.length){ secTitle(w6,r,'Normas e documentos de referência',2); r++; tableHeader(w6,r,['Referência','Aplicação']); r++;
      tx.normas.forEach(n=>{ cellRow(w6,r,n); w6.getCell(`A${r}`).font=font({bold:true,size:9,color:{argb:NAVY}}); r++; }); r++; }
    if(tx.criterios.length){ secTitle(w6,r,'Limites de referência adotados',2); r++; tableHeader(w6,r,['Grandeza','Limite']); r++;
      tx.criterios.forEach(n=>{ cellRow(w6,r,n); w6.getCell(`A${r}`).font=font({bold:true,size:9,color:{argb:NAVY}}); r++; }); r++; }
    secTitle(w6,r,'Classificação',2); r++; tableHeader(w6,r,['Classificação','Significado']); r++;
    CRIT_GERAL.forEach((n,i)=>{ cellRow(w6,r,[n[0],n[1]+' '+n[2]]); w6.getCell(`A${r}`).font=font({bold:true,size:9,color:{argb:PC[['ok','att','nc','crit'][i]]}}); r++; });
    r++; secTitle(w6,r,'Severidade das não conformidades',2); r++; tableHeader(w6,r,['Severidade','Descrição']); r++;
    ['A','B','C'].forEach(k=>{ cellRow(w6,r,[SEV[k].label,SEV[k].desc]); w6.getCell(`A${r}`).font=font({bold:true,size:9,color:{argb:SEVC[k]}}); r++; });

    X.contracapa();
    const fname=`${slug(tx.arquivo||tx.titulo)}_${(h.numero?slug(h.numero)+'_':'')}${slug(h.cliente||'cliente')}_${h.data||''}.xlsx`;
    await X.salvar(fname);
  }

  registrar({
    k:cfg.k, nome:cfg.nome, curto:cfg.curto, icone:cfg.icone, desc:cfg.desc, anexos:cfg.anexos,
    novoH:cfg.novoH, photoIds, vJob, vItem,
    resumo:(x)=>{ const eq=x.items||[]; const rs=eq.map(e=>equipResult(e,x.h)); const nc=rs.filter(r=>r.k==='nc'||r.k==='crit').length; const at=rs.filter(r=>r.k==='att').length;
      const w=rs.reduce((a,r)=>(r.k!=='pend'&&(a===null||RANK_RES[r.k]>RANK_RES[a]))?r.k:a,null);
      return {txt:`${hTit(x.h)?hTit(x.h)+' · ':''}${eq.length} ${eq.length===1?IN:INP}${nc?' · '+nc+' NC':''}${at?' · '+at+' atenção':''}`, pill:w?{k:w,t:RES[w].curto}:null}; },
    pdf:gerarPDF, excel:gerarExcel,
    pendencias:(x)=>{ const out=[]; (x.items||[]).forEach((e,i)=>{ const r=equipResult(e,x.h); const nm=`${i+1}. ${eqTitle(e)}`;
      if(r.done<r.total) out.push(`${nm}: checklist ${r.done}/${r.total}`);
      if(r.ens.pend.length) out.push(`${nm}: sem resultado – ${r.ens.pend.map(g=>g.g).join('; ')}`);
      const c=confStatus(e); if(c&&c.feitos<c.tot) out.push(`${nm}: dados de placa não conferidos (${c.feitos}/${c.tot})`); }); return out; },
  });
  return {TIPOS, equipResult};
}
