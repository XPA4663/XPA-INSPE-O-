/* ======================= v5.1 – IMPORTAR MANUTENÇÃO ANTERIOR =======================
   Lê o arquivo JSON "xpa-manutencao-anterior" (gerado a partir de um RT de manutenção, ex.: RT-25001 da Libbs)
   e cria os equipamentos no trabalho aberto, com:
   - dados de placa pré-preenchidos (o técnico confere: Confere / Divergente);
   - ensaios em branco, com o valor anterior como referência ao lado de cada campo;
   - a subestação de cada equipamento (o app agrupa a lista e o relatório por subestação).
*/
(function(){
const nb=v=>{ if(v===undefined||v===null) return null; const m=String(v).replace(/\s/g,'').match(/-?\d+(?:[.,]\d+)*/); if(!m) return null;
  let s=m[0]; if(s.includes(',')) s=s.replace(/\./g,'').replace(',','.'); else if(/^\d{1,3}(\.\d{3})+$/.test(s)) s=s.replace(/\./g,''); const x=parseFloat(s); return isNaN(x)?null:x; };
const br=x=>x===null||x===undefined?'':String(Math.round(x*1000)/1000).replace('.',',');
/* tensão em kV a partir de textos como "13800V", "17,5 kV", "92000/76000V", "220 - 127 V", "8,7/15 kV" */
function kv(t,ultimo){ if(!t) return ''; const s=String(t); const nums=(s.match(/\d+(?:[.,]\d+)?/g)||[]).map(x=>parseFloat(x.replace(',','.')));
  if(!nums.length) return ''; let x=ultimo?nums[nums.length-1]:nums[0]; if(/kv/i.test(s)) return br(x); return br(x>=100?x/1000:x); }
const pick=(p,...ks)=>{ for(const k of ks){ if(p[k]) return p[k]; } return ''; };

/* categoria do arquivo → tipo do módulo de subestação */
const MAPA={'Transformador':'TR','Disjuntor MT/AT':'DJ','Seccionadora':'SC','TP':'TI','TC':'TI','Cabos de potência':'BM',
  'Resistor de aterramento':'RA','Relé de proteção':'RP','Banco de baterias':'PC','Disjuntor BT':'DB'};

/* valores do ensaio anterior por ponto */
const ensDe=(eq,re)=>(eq.ensaios_anteriores||[]).filter(x=>re.test(x.ensaio));
const val=(x,ponto)=>{ const v=(x&&x.valores||[]).find(v=>v.ponto.replace(/\s/g,'').toUpperCase()===ponto); return v?v.valor:''; };
const ordem=(x,i)=>((x&&x.valores)||[])[i]?x.valores[i].valor:'';

function montarApp(eq,se,novoItem,TIPOS){
  const tipo=eq.app.tipo; if(!TIPOS[tipo]) return null;
  const it=novoItem(tipo); Object.assign(it.d, JSON.parse(JSON.stringify(eq.app.d||{}))); it.d.local=it.d.local||se;
  const refs={}; for(const [k,v] of Object.entries(eq.app.m||{})) if(v!==undefined&&v!==null&&String(v).trim()!=='') refs[k]=String(v);
  it.se=se;
  it.ant={fonte:'', placa:(eq.placa_lista||[]).filter(([k,v])=>v), insp:eq.inspecao_anterior||{}, ensaios:eq.ensaios_anteriores||[], conferir:eq.conferir||[], refs, origem:{id:eq.id}};
  return it;
}
function montar(eq,se,novoItem,TIPOS){
  if(eq.app&&eq.app.tipo) return montarApp(eq,se,novoItem,TIPOS);
  const tipo=MAPA[eq.categoria]; if(!tipo||!TIPOS[tipo]) return null;
  const it=novoItem(tipo); const d=it.d, p=eq.placa||{}, refs={};
  d.tag=eq.identificacao&&eq.identificacao!=='–'?eq.identificacao:'';
  d.local=se;
  d.fab=pick(p,'Fabricante'); d.modelo=pick(p,'Modelo','Modelo/Tipo','Tipo'); d.ano=pick(p,'Ano de Fabricação');
  d.serie=pick(p,'Nº de Série');
  if(!d.serie){ const tcs=Object.keys(p).filter(k=>/N° de Série T[CP]\d/.test(k)).map(k=>k.slice(-3)+': '+p[k]); if(tcs.length) d.serie=tcs.join(' · '); }
  const insp=eq.inspecao_anterior||{};
  if(tipo==='TR'){
    const pot=pick(p,'Potência Nominal'); const pn=nb(pot); d.pot=pn===null?'':br(/mva/i.test(pot)?pn*1000:pn);
    d.un=kv(pick(p,'Tensão no Primário')); d.ub=kv(pick(p,'Tensão no Secundário'));
    d.isol=/seco|epoxi|epóxi/i.test(pick(p,'Tipo de Isolante'))?'Seco':'Óleo';
    d.grupo=pick(p,'Grupo de Ligação'); const z=pick(p,'Impedância a 75°C','Impedância a 115°C'); d.z=z?String(z).replace('%','').trim():'';
    d.massa=br(nb(pick(p,'Peso Total','Massa Total','Massa Total (kg)','MassaTota'))); const ov=nb(pick(p,'Volume de Óleo','Volume do óleo')); d.oleo_vol=ov===null?'':br(ov);
    const ri=ensDe(eq,/isola/i)[0]; if(ri){ refs.ri_atbt=val(ri,'ATXBT'); refs.ri_atm=val(ri,'ATXM'); refs.ri_btm=val(ri,'BTXM'); }
  }
  if(tipo==='DJ'||tipo==='SC'||tipo==='DB'){
    d.un=kv(pick(p,'Tensão Nominal')); d.in=br(nb(pick(p,'Corrente Nominal')));
    const cont=ensDe(eq,/contato/i)[0]||ensDe(eq,/[ôÔ]hmica/).find(x=>!/isola/i.test(x.ensaio));
    if(cont){ refs.rc_r=val(cont,'RXR'); refs.rc_s=val(cont,'SXS'); refs.rc_t=val(cont,'TXT'); }
  }
  if(tipo==='DJ'){
    const mdl=(d.modelo||'').toUpperCase(); if(/SF6|SF1|SF2|GL3/.test(mdl)) d.meio='SF6'; else if(/VMAX|VD4|VAA|EVOLIS|HVX/.test(mdl)) d.meio='Vácuo';
    const vb=Object.keys(insp).map(k=>k.match(/\((\d+)\s*Vcc\)/i)).find(Boolean); if(vb) d.vaux=vb[1];
    const fe=ensDe(eq,/isola.*fechado/i)[0], ab=ensDe(eq,/isola.*aberto/i)[0];
    if(fe){ refs.rim_r=ordem(fe,0); refs.rim_s=ordem(fe,1); refs.rim_t=ordem(fe,2); }
    if(ab){ refs.ri_r=ordem(ab,0); refs.ri_s=ordem(ab,1); refs.ri_t=ordem(ab,2); }
  }
  if(tipo==='SC'){
    d.tipo='Seccionadora tripolar';
    const ri=ensDe(eq,/isola/i)[0]; if(ri){ refs.ri_r=ordem(ri,0); refs.ri_s=ordem(ri,1); refs.ri_t=ordem(ri,2); }
  }
  if(tipo==='DB'){
    d.icc=br(nb(pick(p,'Corrente de Curto Circuito')));
    const rl=(eq.ensaios_anteriores||[]).find(x=>/Dados do relé/i.test(x.ensaio));
    if(rl){ const g=k=>{ const v=(rl.valores||[]).find(v=>v.ponto.startsWith(k)); return v?v.valor:''; };
      const all=rl.valores||[]; const tA=all.filter(v=>/Tempo de Atraso/.test(v.ponto)).map(v=>v.valor);
      d.rele=g('Tipo'); d.aj_l=String(g('Tempo Longo')).replace(/x\s*In/i,'').trim(); d.aj_s=String(g('Tempo Curto')).replace(/x\s*In/i,'').trim();
      d.aj_i=String(g('Instantâneo')).replace(/x\s*In/i,'').trim(); const gg=g('Neutro'); d.aj_g=gg&&gg!=='-'?String(gg).replace(/x\s*In/i,'').trim():'';
      d.aj_tl=String(tA[0]||'').replace(/\s*s$/,''); d.aj_ts=String(tA[1]||'').replace(/\s*s$/,''); }
    d.un=d.un||'0,69';
  }
  if(tipo==='TI'){
    d.tipo=eq.categoria==='TP'?'TP':'TC'; d.un=kv(pick(p,'Tensão Máxima')); d.rel=pick(p,'Relação'); d.classe=pick(p,'Exatidão');
    /* v5.3: planilha por unidade (TC1…TC3 / TP1…TP3) com os valores anteriores em cinza */
    const pre=d.tipo, ri=ensDe(eq,/isola/i)[0], rl=ensDe(eq,/Relação/i)[0], ro=ensDe(eq,/Enrolamentos/i)[0];
    const ser=Object.keys(p).filter(k=>/N° de Série T[CP]\d/.test(k)).map(k=>p[k]);
    const n=Math.max(ser.length, ((ri||{}).valores||[]).length, ((rl||{}).valores||[]).length, ((ro||{}).valores||[]).length, pre==='TP'?2:3);
    it.ti={vri:'', relnom:'', un:[]};
    for(let i=0;i<n;i++){ const ant={}; if(ordem(ri,i)) ant.ri_pm=ordem(ri,i); if(ordem(rl,i)) ant.med=ordem(rl,i); if(ordem(ro,i)) ant[pre==='TP'?'rp':'rs']=ordem(ro,i);
      it.ti.un.push({id:pre+(i+1), serie:ser[i]||'', ant}); }
    if(ri&&(ri.valores||[]).length) refs.ri_pm=ri.valores.map(v=>v.valor).join(' / ');
  }
  if(tipo==='BM'){
    d.un=kv(pick(p,'Tensão Máxima'),true); d.desc=['Cabos',pick(p,'Modelo/Tipo'),pick(p,'Seção Transversal')].filter(Boolean).join(' ');
    const ri=ensDe(eq,/isola/i)[0]; if(ri){ refs.ri_r=ordem(ri,0); refs.ri_s=ordem(ri,1); refs.ri_t=ordem(ri,2); }
  }
  if(tipo==='RA'){ d.un=kv(pick(p,'Tensão Nominal')); d.in=br(nb(pick(p,'Corrente Nominal'))); d.rn=br(nb(pick(p,'Resistência (Ω)'))); }
  if(tipo==='RP'){
    d.rtc=pick(p,"Relação de TC's"); d.rtcn=pick(p,'Relação de TCN'); d.rtp=pick(p,"Relação de TP's");
  }
  if(tipo==='PC'){
    d.desc='Banco de baterias – '+(d.tag||''); d.bat='VRLA / estacionária'; d.vnom=br(nb(pick(p,'Tensão Nominal'))); d.nel=pick(p,'N° de Elementos');
    const bt=ensDe(eq,/Medição/i)[0]; if(bt&&(bt.valores||[]).length){ const vs=bt.valores.map(v=>nb(v.valor)).filter(x=>x!==null);
      if(vs.length){ refs.v_banco=br(vs.reduce((a,b)=>a+b,0)); refs.v_elmin=br(Math.min(...vs)); refs.v_elmax=br(Math.max(...vs)); } }
  }
  for(const k of Object.keys(refs)) if(!refs[k]) delete refs[k];
  /* dados de placa a conferir (o que veio do relatório anterior) */
  const placa=Object.entries(p).filter(([k,v])=>v&&!/^Data/.test(k)).map(([k,v])=>[k,String(v)]);
  it.se=se;
  it.ant={fonte:'', placa, insp, ensaios:eq.ensaios_anteriores||[], conferir:eq.conferir||[], refs, origem:{id:eq.id, paginas:eq.paginas_rt, item:eq.item_relatorio, titulo:eq.titulo_relatorio}};
  return it;
}

/* v5.2 – exportar o trabalho atual como "manutenção anterior" para a próxima parada (sem passar por PDF) */
window.exportarAnterior=async function(ctx){
  if(window.flushSave) await flushSave();
  const h=CUR.h, eqs=CUR.items||[];
  const nomeSE=e=>e.se||(e.d&&e.d.local)||h.subestacao||'Subestação';
  const ordem=[]; eqs.forEach(e=>{ const n=nomeSE(e); if(!ordem.includes(n)) ordem.push(n); });
  const ST={C:'Conforme',A:'Atenção',NC:'Não conforme',NA:'N/A'};
  const fonte=(h.numero?h.numero+' – ':'')+'manutenção de '+(h.data?fmtDate(h.data):'');
  const sub=ordem.map((nome,j)=>({id:'se'+String(j+1).padStart(2,'0'), nome, equipamentos:eqs.filter(e=>nomeSE(e)===nome).map((e,i)=>{
    const T=ctx.TIPOS[e.tipo]||{}, d=e.d||{}, r=ctx.equipResult(e,h);
    const placa=[['Fabricante',d.fab],['Modelo',d.modelo],['Nº de série',d.serie],['Ano de fabricação',d.ano]].concat((T.campos||[]).map(c=>[c[1],d[c[0]]])).filter(([k,v])=>v!==undefined&&v!==null&&String(v).trim()!=='').map(([k,v])=>[k,String(v)]);
    const ensaios=ctx.comMeds?ctx.medsDe(e,T).filter(g=>!ctx.ensOff(e,g)).map(g=>({ensaio:g.g, valores:g.f.filter(f=>{ const v=(e.m||{})[f[0]]; return v!==undefined&&v!==null&&String(v).trim()!==''; }).map(f=>({ponto:f[1],valor:String(e.m[f[0]])})), resultado:''})).filter(x=>x.valores.length):[];
    if(ensaios.length) ensaios[ensaios.length-1].resultado=r.label;
    const conferir=[];
    (T.items||[]).forEach(it=>{ const x=(e.items||{})[it[0]]; if(x&&(x.s==='NC'||x.s==='A')) conferir.push(`${ST[x.s]} na manutenção anterior: ${it[1]}${x.obs?' – '+String(x.obs).trim():''}`); });
    if(e.rec&&String(e.rec).trim()) conferir.push('Recomendação anterior: '+String(e.rec).trim());
    const insp={}; (T.items||[]).forEach(it=>{ const x=(e.items||{})[it[0]]; if(x&&x.s) insp[it[1]]=x.s; });
    return {id:`eq${String(j+1).padStart(2,'0')}${String(i+1).padStart(3,'0')}`, categoria:T.nome||e.tipo, identificacao:d.tag||'', placa_lista:placa, inspecao_anterior:insp, ensaios_anteriores:ensaios, conferir,
      resultado_anterior:r.label, app:{tipo:e.tipo, d:JSON.parse(JSON.stringify(d)), m:JSON.parse(JSON.stringify(e.m||{}))}};
  })}));
  const out={formato:'xpa-manutencao-anterior', versao:2, gerado_em:new Date().toISOString(),
    origem:{relatorio:fonte.trim(), data_execucao:h.data?fmtDate(h.data):'', modulo:CUR.mod},
    cliente:{nome:h.cliente||'', local:h.local||''}, subestacoes:sub};
  const name=`Manutencao_anterior_${slug(h.cliente||'cliente')}_${h.data||''}.json`;
  saveFile(name, JSON.stringify(out,null,1));
  toast(`Arquivo para a próxima manutenção gerado (${eqs.length} equipamentos).`);
};

window.importarAnterior=function(ctx){
  const inp=document.createElement('input'); inp.type='file'; inp.accept='.json,application/json';
  inp.onchange=async()=>{
    const f=inp.files[0]; if(!f) return; let doc;
    try{ doc=JSON.parse(await f.text()); }catch(err){ toast('Arquivo inválido: não é um JSON.'); return; }
    if(doc.formato!=='xpa-manutencao-anterior'||!Array.isArray(doc.subestacoes)){ toast('Este arquivo não é uma manutenção anterior do XPA Inspeções.'); return; }
    const fonte=(doc.origem&&doc.origem.relatorio)||'relatório anterior';
    const ses=doc.subestacoes;
    $('#mbox').innerHTML=`<p style="margin-top:0;font-weight:bold;color:var(--navy)">Importar manutenção anterior</p>
      <div class="note">${esc((doc.cliente||{}).nome||'')} · ${esc(fonte)}${doc.origem&&doc.origem.data_execucao?' · '+esc(doc.origem.data_execucao):''}</div>
      <div class="note" style="margin:6px 0">Escolha as subestações desta manutenção:</div>
      <div style="display:grid;gap:4px;max-height:50vh;overflow:auto">${ses.map((s,i)=>`<label style="display:flex;gap:8px;align-items:center;margin:0;font-weight:normal"><input type="checkbox" data-si="${i}" checked style="width:20px;height:20px;appearance:auto;-webkit-appearance:checkbox;flex:none"> ${esc(s.nome)} <span class="note">(${s.equipamentos.length})</span></label>`).join('')}</div>
      <div class="row" style="justify-content:space-between;margin-top:8px"><button id="mx">Desmarcar todas</button><span><button id="mn">Cancelar</button> <button class="gold" id="mo">Importar</button></span></div>`;
    $('#modal').classList.add('show');
    $('#mn').onclick=()=>$('#modal').classList.remove('show');
    $('#mx').onclick=()=>{ const cbs=[...document.querySelectorAll('[data-si]')]; const on=cbs.some(c=>c.checked); cbs.forEach(c=>c.checked=!on); $('#mx').textContent=on?'Marcar todas':'Desmarcar todas'; };
    $('#mo').onclick=()=>{
      const escolhidas=[...document.querySelectorAll('[data-si]')].filter(c=>c.checked).map(c=>ses[+c.dataset.si]);
      if(!escolhidas.length){ toast('Escolha ao menos uma subestação.'); return; }
      const fazer=()=>{
        let n=0, sem=0;
        for(const s of escolhidas) for(const eq of s.equipamentos){ const it=montar(eq,s.nome,ctx.novoItem,ctx.TIPOS); if(!it){ sem++; continue; } it.ant.fonte=fonte; CUR.items.push(it); n++; }
        const h=CUR.h; const cl=doc.cliente||{};
        if(!h.cliente) h.cliente=cl.nome||''; if(!h.local) h.local=cl.local||'';
        if(!h.subestacao) h.subestacao=escolhidas.length===1?escolhidas[0].nome:`${escolhidas.length} subestações`;
        h.ref_anterior=fonte;
        saveCur(); $('#modal').classList.remove('show'); go('job');
        toast(`${n} ${n===1?ctx.IN:ctx.INP} importado(s) de ${fonte}${sem?` · ${sem} sem tipo correspondente`:''}.`);
      };
      if(CUR.items.length) confirmBox(`Este trabalho já tem ${CUR.items.length} ${ctx.INP}. Adicionar os importados à lista?`, fazer); else fazer();
    };
  };
  inp.click();
};
})();
