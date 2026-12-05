/* ======================= MÓDULO: LEVANTAMENTO PARA DIAGRAMA UNIFILAR (v5.6 – 05/12/2026) =======================
   Levantamento em campo da instalação, da subestação de alta tensão até os painéis de baixa tensão.
   Cada equipamento é um "nó" ligado ao equipamento a montante (campo "Ligado a"): entrada, barramentos,
   disjuntores, chaves, fusíveis, TCs, TPs, relés, para-raios, transformadores, painéis, cargas…
   Com isso o app desenha sozinho um UNIFILAR PRELIMINAR (esboço), dividido em folhas quando fica largo,
   e gera o relatório PDF (diagrama + lista de equipamentos + fotos) e a planilha Excel.
   Toque num símbolo do desenho para abrir a ficha do equipamento. */
(function(){
const CW=200, RH=64, RD=60, BUSG=22, MAXC=5;
const V=(d,k,u)=>d&&String(d[k]||'').trim()?String(d[k]).trim()+(u?' '+u:''):'';
const J=(...a)=>a.filter(Boolean).join(' · ');
/* sim: serie (na linha), barra, deriv (derivação ao lado da linha), fonte (início), fim (carga no fim da linha) */
const TIPOS={
 ENT:{nome:'Entrada de energia / ponto de entrega', grupo:'Fontes', icone:'🏛️', sim:'fonte', pref:'ENT',
  campos:[['conc','Concessionária'],['un','Tensão de fornecimento (kV)','','138'],['icc3','Curto-circuito trifásico (kA)'],['icc1','Curto-circuito fase-terra (kA)'],
          ['med','Medição de faturamento',['Primária (AT/MT)','Secundária (BT)','Não identificada']],['dem','Demanda contratada (kW)'],['linha','Linha / ramal de entrada (cabo, circuito)']],
  res:d=>[J(V(d,'conc'),V(d,'un','kV')),d.icc3?'Icc3 '+d.icc3+' kA':'']},
 GER:{nome:'Gerador', grupo:'Fontes', icone:'⚡', sim:'fim', pref:'GER', placa:true,
  campos:[['pot','Potência (kVA)'],['un','Tensão (V ou kV)'],['func','Função',['Emergência','Paralelismo / horário de ponta','Base / cogeração','Usina (UTE/UFV)']]],
  res:d=>[J(V(d,'pot','kVA'),V(d,'un')),V(d,'func')]},
 BAR:{nome:'Barramento / painel', grupo:'Barramentos', icone:'▬', sim:'barra', pref:'B',
  campos:[['painel','Painel / cubículo / subestação','','Ex.: QGBT-01, Cubículo de entrada'],['un','Tensão (V ou kV)'],['in','Corrente nominal do barramento (A)'],
          ['tipo','Tipo',['Subestação AT (pátio)','Cubículo / painel MT','QGBT','CCM','Quadro de distribuição','Quadro de comando']]],
  res:d=>[J(V(d,'un'),V(d,'in','A'))]},
 DJ:{nome:'Disjuntor AT / MT', grupo:'Manobra e proteção', icone:'🔲', sim:'serie', pref:'DJ', placa:true,
  campos:[['un','Tensão nominal (kV)'],['in','Corrente nominal (A)'],['icc','Capacidade de interrupção (kA)'],['ext','Meio de extinção',['Vácuo','SF6','PVO (pequeno volume de óleo)','GVO (grande volume de óleo)','Ar']],
          ['acion','Acionamento',['Mola – motorizado','Mola – manual','Solenoide']],['carga','Alimenta (se não for levantar o que vem abaixo)']],
  res:d=>[J(V(d,'un','kV'),V(d,'in','A')),V(d,'ext')]},
 RLG:{nome:'Religador', grupo:'Manobra e proteção', icone:'🔁', sim:'serie', pref:'RL', placa:true,
  campos:[['un','Tensão nominal (kV)'],['in','Corrente nominal (A)'],['ctrl','Controle / relé (modelo)'],['carga','Alimenta']],
  res:d=>[J(V(d,'un','kV'),V(d,'in','A'))]},
 SEC:{nome:'Chave seccionadora', grupo:'Manobra e proteção', icone:'↗️', sim:'serie', pref:'SC', placa:true,
  campos:[['tipo','Tipo',['Tripolar sem carga','Tripolar sob carga','Faca unipolar','Rotativa / pátio AT','By-pass','Seccionadora com fusível','Chave de aterramento']],['un','Tensão nominal (kV)'],['in','Corrente nominal (A)'],
          ['acion','Acionamento',['Manual','Motorizado']],['estado','Estado encontrado',['Fechada (NF)','Aberta (NA)']],['carga','Alimenta']],
  res:d=>[J(V(d,'un','kV'),V(d,'in','A')),d.estado==='Aberta (NA)'?'NA':'']},
 FUS:{nome:'Chave fusível / fusível', grupo:'Manobra e proteção', icone:'▯', sim:'serie', pref:'F',
  campos:[['tipo','Tipo',['Chave fusível (elo)','Fusível HH (MT)','Fusível NH','Fusível diazed / cartucho']],['un','Tensão (kV ou V)'],['elo','Elo / fusível (A ou tipo, ex.: 10K)'],['carga','Alimenta']],
  res:d=>[J(V(d,'elo'),V(d,'un'))]},
 DJBT:{nome:'Disjuntor BT', grupo:'Manobra e proteção', icone:'⊠', sim:'serie', pref:'DJ', placa:true,
  campos:[['in','Corrente nominal (A)'],['polos','Polos',['3P','4P','2P','1P']],['tipo','Tipo',['Caixa moldada','Aberto (extraível)','Minidisjuntor','Disjuntor DR']],['icu','Capacidade de interrupção Icu (kA)'],
          ['aj','Ajustes do disparador (Ir / Isd / Ii)'],['carga','Alimenta (circuito / carga)']],
  res:d=>[J(V(d,'in','A'),V(d,'polos')),V(d,'aj')]},
 PART:{nome:'Partida de motor / inversor', grupo:'Manobra e proteção', icone:'🎛️', sim:'serie', pref:'PT', placa:true,
  campos:[['tipo','Tipo',['Direta','Estrela-triângulo','Soft-starter','Inversor de frequência','Compensadora']],['in','Corrente / potência'],['carga','Alimenta']],
  res:d=>[J(V(d,'tipo'),V(d,'in'))]},
 TRF:{nome:'Transformador de potência', grupo:'Transformação e medição', icone:'🔄', sim:'serie', pref:'TR', placa:true,
  campos:[['pot','Potência (kVA)'],['up','Tensão primária (kV)'],['us','Tensão secundária (V ou kV)'],['lig','Ligação (ex.: Dyn1)'],['z','Impedância (%)'],
          ['isol','Isolamento',['Óleo mineral','Óleo vegetal','Seco (resina)']],['tap','Tap encontrado']],
  res:d=>[J(V(d,'pot','kVA'),V(d,'lig')),[V(d,'up','kV'),V(d,'us')].filter(Boolean).join(' / '),d.z?'Z = '+d.z+' %':'']},
 TC:{nome:'TC (transformador de corrente)', grupo:'Transformação e medição', icone:'⭕', sim:'serie', pref:'TC', placa:true,
  campos:[['rel','Relação (A/A)'],['classe','Classe de exatidão'],['uso','Uso',['Proteção','Medição','Proteção + medição','Faturamento']]],
  res:d=>[J(V(d,'rel'),V(d,'classe'))]},
 TP:{nome:'TP (transformador de potencial)', grupo:'Transformação e medição', icone:'➰', sim:'deriv', pref:'TP', placa:true,
  campos:[['rel','Relação (V/V)'],['classe','Classe / potência'],['uso','Uso',['Proteção','Medição','Faturamento','Alimentação auxiliar']]],
  res:d=>[V(d,'rel')]},
 RELE:{nome:'Relé de proteção', grupo:'Transformação e medição', icone:'🧮', sim:'deriv', pref:'R', placa:true,
  campos:[['func','Funções ANSI habilitadas','','Ex.: 50/51, 50N/51N, 27, 59'],['comanda','Disjuntor comandado'],['aux','Alimentação auxiliar',['Nobreak','Banco de baterias','Capacitivo (trip)','Autoalimentado','Rede sem backup']]],
  res:d=>[V(d,'func')]},
 MED:{nome:'Medição / multimedidor', grupo:'Transformação e medição', icone:'📟', sim:'deriv', pref:'M', placa:true,
  campos:[['tipo','Tipo',['Medição da concessionária','Multimedidor','Analisador de energia','Amperímetro / voltímetro']]],
  res:d=>[V(d,'tipo')]},
 PR:{nome:'Para-raios', grupo:'Transformação e medição', icone:'⚡', sim:'deriv', pref:'PR', placa:true,
  campos:[['un','Tensão nominal (kV)'],['tipo','Tipo',['ZnO polimérico','ZnO porcelana','SiC (carboneto de silício)','DPS (BT)']]],
  res:d=>[J(V(d,'un','kV'),V(d,'tipo'))]},
 MOT:{nome:'Motor', grupo:'Cargas', icone:'🌀', sim:'fim', pref:'MT', placa:true,
  campos:[['pot','Potência (cv ou kW)'],['un','Tensão (V)'],['in','Corrente nominal (A)']], res:d=>[J(V(d,'pot'),V(d,'un'))]},
 CAP:{nome:'Banco de capacitores', grupo:'Cargas', icone:'⫴', sim:'fim', pref:'BC', placa:true,
  campos:[['kvar','Potência (kvar)'],['un','Tensão (V ou kV)'],['est','Estágios / controlador']], res:d=>[J(V(d,'kvar','kvar'),V(d,'un'))]},
 CARGA:{nome:'Carga / circuito', grupo:'Cargas', icone:'⬇️', sim:'fim', pref:'C',
  campos:[['pot','Potência / corrente'],['un','Tensão']], res:d=>[J(V(d,'pot'),V(d,'un'))]},
 OUT:{nome:'Outro equipamento (nobreak, QTA, retificador…)', grupo:'Cargas', icone:'📦', sim:'serie', pref:'EQ', placa:true,
  campos:[['sigla','Sigla no desenho (até 4 letras)','','Ex.: UPS, QTA'],['pot','Potência / corrente'],['un','Tensão'],['carga','Alimenta']],
  res:d=>[J(V(d,'pot'),V(d,'un'))]},
};
const GRUPOS=['Fontes','Barramentos','Manobra e proteção','Transformação e medição','Cargas'];
const NORMAS=[['ABNT NBR 5444','Símbolos gráficos para instalações elétricas prediais'],['IEC 60617','Símbolos gráficos para diagramas'],
  ['ABNT NBR 14039','Instalações elétricas de média tensão'],['ABNT NBR 5410','Instalações elétricas de baixa tensão'],['NR-10','Segurança em instalações e serviços em eletricidade – item 10.2.3 (diagramas unifilares atualizados)']];

(function(){ if(document.getElementById('du-css')) return; const st=document.createElement('style'); st.id='du-css'; st.textContent=`
.du-sheet{border:1px solid #D5DAE2;border-radius:8px;background:#fff;overflow:auto;margin-bottom:10px;-webkit-overflow-scrolling:touch}
.du-sheet .tt{position:sticky;left:0;font-size:12px;font-weight:bold;color:#0A1733;padding:6px 8px;background:#F3F4F6;border-bottom:1px solid #E6E9EF}
.du-sheet svg{display:block}
.du-sheet [data-n]{cursor:pointer}
.du-tree .it{padding:9px 10px;margin-bottom:6px}
.du-tree .it .s{font-size:11.5px}
.du-pick{display:grid;gap:6px;max-height:62vh;overflow:auto}
.du-pick .g{font-size:12px;font-weight:bold;color:#6B7385;margin:6px 0 0}
.du-pick button{text-align:left}
.du-zoom{display:flex;gap:6px;align-items:center;margin-bottom:6px}
.du-zoom button{padding:5px 11px}`; document.head.appendChild(st); })();

/* ---------- estrutura ---------- */
const NOS=()=>CUR.items||[];
const byId=(id)=>NOS().find(n=>n.id===id);
const filhos=(n)=>NOS().filter(x=>x.pai===n.id);
const ehDeriv=(x)=>TIPOS[x.t]&&TIPOS[x.t].sim==='deriv';
function raizes(){ const ids=new Set(NOS().map(n=>n.id)); return NOS().filter(n=>!n.pai||!ids.has(n.pai)||ciclo(n)); }
function ciclo(n){ const vis=new Set(); let x=n; while(x&&x.pai){ if(vis.has(x.id)) return true; vis.add(x.id); x=byId(x.pai); } return false; }
function desc(n){ const out=[]; const st=[n]; const vis=new Set(); while(st.length){ const x=st.pop(); if(vis.has(x.id)) continue; vis.add(x.id); filhos(x).forEach(f=>{ out.push(f); st.push(f); }); } return out; }
function ordem(){ const out=[]; const vis=new Set(); const rec=(n,dep)=>{ if(vis.has(n.id)) return; vis.add(n.id); out.push([n,dep]); filhos(n).forEach(f=>rec(f,dep+1)); }; raizes().forEach(r=>rec(r,0)); return out; }
function novoNo(t,pai){ const T=TIPOS[t]; const n={id:uid('du'), t, tag:'', pai:pai||'', d:{}, cabo:'', comp:'', obs:'', photos:[]};
  (T.campos||[]).forEach(c=>{ if(c[3]&&!/^Ex\.:/.test(c[3])) n.d[c[0]]=c[3]; else if(Array.isArray(c[2])&&c[2].length) n.d[c[0]]=c[2][0]; });
  const pais=pai?byId(pai):null; if(pais&&pais.d&&pais.d.un&&('un' in n.d||(T.campos||[]).some(c=>c[0]==='un'))&&t!=='TRF'&&!n.d.un) n.d.un=pais.d.un; /* herda a tensão */
  const k=NOS().filter(x=>TIPOS[x.t]&&TIPOS[x.t].pref===T.pref).length+1; n.tag=T.pref+'-'+String(k).padStart(2,'0');
  return n; }
const nomeNo=(n)=>n?`${n.tag||'(sem TAG)'} – ${TIPOS[n.t].nome.split(' (')[0].split(' / ')[0]}`:'';

/* ---------- desenho (SVG) ---------- */
function montarFolhas(){
  const folhas=[]; const fila=[{raizes:raizes(), raiz:null, num:1}]; let cont=1; const ref={};
  while(fila.length){ const f=fila.shift(); const ctx={cut:new Set(), raiz:f.raiz, ref, w:{}};
    const larg=()=>{ ctx.w={}; return f.raizes.reduce((s,r)=>s+width(r,ctx),0); };
    let L=larg(), guard=0;
    while(L>MAXC&&guard++<60){ const cand=[]; const rec=(n)=>{ if(ctx.cut.has(n.id)&&n!==ctx.raiz) return; if(f.raizes.indexOf(n)<0&&width(n,ctx)>1) cand.push(n); mains(n,ctx).forEach(rec); }; f.raizes.forEach(rec);
      if(!cand.length) break;
      const barAbaixo=(n)=>mains(n,ctx).some(k=>k.t==='BAR'&&!ctx.cut.has(k.id)||barAbaixo(k));
      const pr=(n)=>n.t!=='BAR'?0:(barAbaixo(n)?1:2); /* corta primeiro os barramentos mais baixos (QGBT, CCM), depois os de cima */
      cand.sort((a,b)=>(pr(b)-pr(a))||(width(b,ctx)-width(a,ctx)));
      const c=cand[0]; ctx.cut.add(c.id); ref[c.id]=++cont; fila.push({raizes:[c], raiz:c, num:cont}); L=larg(); }
    folhas.push(Object.assign(f,{ctx})); }
  folhas.sort((a,b)=>a.num-b.num);
  return folhas.map(f=>desenhar(f, folhas.length));
}
function mains(n,ctx){ if(ctx.cut.has(n.id)&&n!==ctx.raiz) return []; const k=filhos(n); return n.t==='BAR'?k:k.filter(x=>!ehDeriv(x)); }
function derivs(n,ctx){ return n.t==='BAR'?[]:filhos(n).filter(ehDeriv); }
const chunks=(a)=>{ const o=[]; for(let i=0;i<a.length;i+=MAXC) o.push(a.slice(i,i+MAXC)); return o; };
function width(n,ctx){ if(ctx.w[n.id]) return ctx.w[n.id]; ctx.w[n.id]=1; const m=mains(n,ctx); let w=1;
  if(m.length) w=n.t==='BAR'?Math.max(...chunks(m).map(c=>c.reduce((s,x)=>s+width(x,ctx),0))):m.reduce((s,x)=>s+width(x,ctx),0);
  return ctx.w[n.id]=Math.max(1,w); }
function desenhar(f,total){
  const ctx=f.ctx, pos={}, out=[]; let maxY=0, maxX=0;
  const ax=(n,xl)=>{ const m=mains(n,ctx); if(!m.length){ pos[n.id]=xl+CW/2; return; }
    if(n.t==='BAR'){ const ch=chunks(m); ch.forEach(c=>{ let x=xl+(ch.length>1?14:0); c.forEach(k=>{ ax(k,x); x+=width(k,ctx)*CW; }); }); pos[n.id]=(pos[ch[0][0].id]+pos[ch[0][ch[0].length-1].id])/2; return; }
    let x=xl; m.forEach(k=>{ ax(k,x); x+=width(k,ctx)*CW; }); pos[n.id]=m.length===1?pos[m[0].id]:(pos[m[0].id]+pos[m[m.length-1].id])/2; };
  let xl=10; f.raizes.forEach(r=>{ ax(r,xl); xl+=width(r,ctx)*CW+(f.raizes.length>1?10:0); });
  const L=(x1,y1,x2,y2,o='')=>out.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" ${o}/>`);
  let minX=0; const T=(x,y,t,o='')=>{ if(!t) return; out.push(`<text x="${x}" y="${y}" ${o}>${esc(t)}</text>`); const lw=String(t).length*(/class="c"/.test(o)?5:6);
    if(/text-anchor="end"/.test(o)) minX=Math.min(minX,x-lw); else if(/text-anchor="middle"/.test(o)) minX=Math.min(minX,x-lw/2); maxX=Math.max(maxX,x+lw); };
  const rot=(n,x,y,lin)=>{ const r=(TIPOS[n.t].res||(()=>[]))(n.d||{}).filter(Boolean); T(x,y,n.tag||'?','class="b"'); lin=[...(n.t==='BAR'&&n.d.painel?[n.d.painel]:[]),...r].slice(0,lin||3);
    lin.forEach((s,i)=>T(x,y+11*(i+1),s.length>22?s.slice(0,21)+'…':s,'class="s"')); };
  const cabo=(n,x,y)=>{ const c=[n.cabo,n.comp?n.comp+' m':''].filter(Boolean).join(' · '); if(c) T(x-6,y,c.length>22?c.slice(0,21)+'…':c,'class="c" text-anchor="end"'); };
  const g0=(n)=>out.push(`<g data-n="${n.id}">`), g1=()=>out.push('</g>');
  const seta=(x,y)=>out.push(`<path d="M${x-4},${y-6} L${x},${y} L${x+4},${y-6}" class="f"/>`);
  const terra=(x,y)=>{ L(x-7,y,x+7,y); L(x-4.5,y+3,x+4.5,y+3); L(x-2,y+6,x+2,y+6); };
  /* símbolo centrado em (x,yc); devolve meia altura (a linha entra e sai por cima e por baixo) */
  function simb(n,x,yc){ const t=n.t, d=n.d||{};
    if(t==='DJ'||t==='RLG'){ out.push(`<rect x="${x-9}" y="${yc-9}" width="18" height="18" class="w"/>`); if(t==='RLG') T(x,yc+4,'R','class="sy"'); return 9; }
    if(t==='DJBT'){ L(x,yc+10,x-8,yc-8); L(x-3,yc-13,x+3,yc-7); L(x-3,yc-7,x+3,yc-13); out.push(`<circle cx="${x}" cy="${yc+10}" r="1.6" class="k"/>`); return 10; }
    if(t==='SEC'){ const ab=d.estado==='Aberta (NA)'; L(x,yc+10,x-9,yc-(ab?6:9)); L(x-5,yc-10,x+5,yc-10); out.push(`<circle cx="${x}" cy="${yc+10}" r="1.6" class="k"/>`); if(/aterramento/i.test(d.tipo||'')) terra(x+12,yc+2); return 10; }
    if(t==='FUS'){ out.push(`<rect x="${x-5}" y="${yc-11}" width="10" height="22" class="w"/>`); L(x,yc-11,x,yc+11); return 11; }
    if(t==='PART'){ out.push(`<rect x="${x-11}" y="${yc-9}" width="22" height="18" class="w"/>`); T(x,yc+3.5,{'Inversor de frequência':'INV','Soft-starter':'SS','Estrela-triângulo':'Y-Δ'}[d.tipo]||'K','class="sy" font-size="8"'); return 9; }
    if(t==='TRF'){ out.push(`<circle cx="${x}" cy="${yc-7}" r="10" class="w"/><circle cx="${x}" cy="${yc+7}" r="10" class="w"/>`); return 17; }
    if(t==='TC'){ out.push(`<circle cx="${x}" cy="${yc}" r="7" class="w"/>`); L(x,yc-7,x,yc+7); return 7; }
    if(t==='OUT'){ out.push(`<rect x="${x-14}" y="${yc-10}" width="28" height="20" class="w"/>`); T(x,yc+3.5,(d.sigla||'EQ').slice(0,4).toUpperCase(),'class="sy" font-size="8"'); return 10; }
    if(t==='MOT'||t==='GER'){ out.push(`<circle cx="${x}" cy="${yc}" r="12" class="w"/>`); T(x,yc+4,t==='MOT'?'M':'G','class="sy"'); if(t==='GER') T(x,yc+11,'~','class="sy" font-size="8"'); return 12; }
    if(t==='CAP'){ L(x-9,yc-3,x+9,yc-3); out.push(`<path d="M${x-9},${yc+5} Q${x},${yc+1} ${x+9},${yc+5}" class="w"/>`); L(x,yc+4,x,yc+10); terra(x,yc+10); return 3; }
    if(t==='CARGA'){ out.push(`<path d="M${x-7},${yc-6} L${x+7},${yc-6} L${x},${yc+6} Z" class="k"/>`); return 6; }
    if(t==='TP'){ out.push(`<circle cx="${x}" cy="${yc-5}" r="6.5" class="w"/><circle cx="${x}" cy="${yc+5}" r="6.5" class="w"/>`); terra(x,yc+14); L(x,yc+11.5,x,yc+14); return 11.5; }
    if(t==='PR'){ out.push(`<rect x="${x-4}" y="${yc-8}" width="8" height="14" class="w"/><path d="M${x},${yc-6} L${x},${yc+2} M${x-2.5},${yc-1} L${x},${yc+2} L${x+2.5},${yc-1}" class="w"/>`); L(x,yc+6,x,yc+10); terra(x,yc+10); return 8; }
    if(t==='RELE'){ out.push(`<rect x="${x-11}" y="${yc-8}" width="22" height="16" class="w"/>`); T(x,yc+3.5,'R','class="sy" font-size="8"'); return 8; }
    if(t==='MED'){ out.push(`<rect x="${x-11}" y="${yc-8}" width="22" height="16" class="w"/>`); T(x,yc+3.5,/concession/i.test(d.tipo||'')?'kWh':'M','class="sy" font-size="7.5"'); return 8; }
    return 6; }
  const refTxt=(n,x,y)=>{ L(x,y,x,y+14); seta(x,y+14); T(x,y+26,`continua na Folha ${ctx.ref[n.id]}`,'class="rf" text-anchor="middle"'); return y+30; };
  function dr(n,y){ const t=TIPOS[n.t], x=pos[n.id]; let yb;
    if(n.t==='BAR'){ const m=mains(n,ctx); const top=f.raizes.indexOf(n)>=0; if(!top) L(x,y,x,y+30); y+=30; g0(n);
      if(!m.length||(ctx.cut.has(n.id)&&n!==ctx.raiz)){ out.push(`<line x1="${x-45}" y1="${y}" x2="${x+45}" y2="${y}" class="bus"/>`); rot(n,x+6,y-27,2); g1(); yb=ctx.cut.has(n.id)&&n!==ctx.raiz?refTxt(n,x,y+2):y+14; maxY=Math.max(maxY,yb); return yb; }
      const ch=chunks(m); let yy=y;
      ch.forEach((c,ci)=>{ const xs=c.map(k=>pos[k.id]); let xa=Math.min(...xs)-30, xb=Math.max(...xs)+30; if(ci===0){ xa=Math.min(xa,x-30); xb=Math.max(xb,x+30); }
        if(ch.length>1){ xa=Math.min(xa,pos[c[0].id]-CW/2+14); }
        out.push(`<line x1="${xa}" y1="${yy}" x2="${xb}" y2="${yy}" class="bus"/>`);
        if(ci===0) rot(n,x+6,yy-27,2); else T(xa+4,yy-5,`${n.tag} (continuação)`,'class="s"');
        g1(); let mb=yy;
        c.forEach(k=>{ L(pos[k.id],yy,pos[k.id],yy+BUSG); cabo(k,pos[k.id],yy+BUSG-4); mb=Math.max(mb,dr(k,yy+BUSG)); });
        if(ci<ch.length-1){ const ny=mb+34; out.push(`<line x1="${xa}" y1="${yy}" x2="${xa}" y2="${ny}" class="dsh"/>`); yy=ny; g0(n); }
      });
      return Math.max(maxY,yy); }
    g0(n);
    if(t.sim==='fonte'){ seta(x,y+12); L(x,y,x,y+12); T(x+10,y+8,n.tag,'class="b"'); const r=(t.res||(()=>[]))(n.d).filter(Boolean); r.forEach((s,i)=>T(x+10,y+19+11*i,s,'class="s"')); L(x,y+12,x,y+RH); yb=y+RH; }
    else { const yc=y+RH/2, hs=simb(n,x,yc); L(x,y,x,yc-hs);
      if(t.sim!=='fim') L(x,yc+hs,x,y+RH); rot(n,x+(n.t==='TRF'?16:15),yc-6); yb=y+RH; }
    g1();
    derivs(n,ctx).forEach(dv=>{ const yj=yb+12; L(x,yb,x,yb+RD); out.push(`<circle cx="${x}" cy="${yj}" r="2.2" class="k"/>`); L(x,yj,x+30,yj); g0(dv);
      const hs=simb(dv,x+30,yj+20); L(x+30,yj,x+30,yj+20-hs); rot(dv,x+46,yj+10,1); g1(); yb+=RD; });
    if(t.sim==='fim'){ maxY=Math.max(maxY,yb); return yb; }
    if(ctx.cut.has(n.id)&&n!==ctx.raiz){ yb=refTxt(n,x,yb); maxY=Math.max(maxY,yb); return yb; }
    const m=mains(n,ctx);
    if(!m.length){ L(x,yb,x,yb+10); seta(x,yb+10); if(n.d&&n.d.carga) T(x,yb+22,n.d.carga.length>24?n.d.carga.slice(0,23)+'…':n.d.carga,'class="c" text-anchor="middle"'); yb+=26; maxY=Math.max(maxY,yb); return yb; }
    if(m.length===1){ cabo(m[0],x,yb+10); return dr(m[0],yb); }
    const xs=m.map(k=>pos[k.id]); L(Math.min(...xs),yb+6,Math.max(...xs),yb+6); out.push(`<circle cx="${x}" cy="${yb+6}" r="2.2" class="k"/>`); L(x,yb,x,yb+6);
    let mb=yb; m.forEach(k=>{ L(pos[k.id],yb+6,pos[k.id],yb+18); cabo(k,pos[k.id],yb+16); mb=Math.max(mb,dr(k,yb+18)); }); return mb; }
  const y0=f.raiz?26:10; f.raizes.forEach(r=>dr(r,y0));
  if(f.raiz){ const p=f.raiz.pai?byId(f.raiz.pai):null; T(10,14,`Origem: ${p?(p.tag||'?'):'-'}${p?' – ver Folha de origem':''}`,'class="rf"'); }
  const dx=minX<4?Math.ceil(4-minX):0; const Wd=Math.max(maxX+10, xl+10, 300)+dx, Hd=maxY+20;
  const titulo=f.raiz?`${f.raiz.tag||''}${f.raiz.d&&f.raiz.d.painel?' – '+f.raiz.d.painel:''}`:'Geral';
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${Wd}" height="${Hd}" viewBox="0 0 ${Wd} ${Hd}" font-family="Arial, Helvetica, sans-serif">
<style>line,path,rect,circle{stroke:#0A1733;stroke-width:1.4;fill:none}.w{fill:#fff}.k{fill:#0A1733}.f{fill:none}.bus{stroke-width:4}.dsh{stroke-dasharray:4 3;stroke-width:1.2}
text{fill:#1B2333;stroke:none}.b{font-size:11px;font-weight:bold;fill:#0A1733}.s{font-size:10px;fill:#3D4658}.c{font-size:9px;font-style:italic;fill:#6B7385}.sy{font-size:10px;font-weight:bold;text-anchor:middle;fill:#0A1733}.rf{font-size:10px;font-weight:bold;fill:#B58600}</style>
<rect x="0" y="0" width="${Wd}" height="${Hd}" style="fill:#fff;stroke:none"/><g transform="translate(${dx},0)">${out.join('')}</g></svg>`;
  return {svg, w:Wd, h:Hd, num:f.num, total, titulo};
}

/* ---------- telas ---------- */
let ZOOM=null; /* null = ajustar à largura da tela */
function vJob(){
  const h=CUR.h, ord=ordem();
  const folhas=NOS().length?montarFolhas():[];
  $('#app').innerHTML=storageBanner()+`<div class="row" style="margin-bottom:8px"><button id="back">‹ Trabalhos</button></div>
  <div class="sec">Dados do levantamento</div>
  <div class="card hdr"><div class="grid">
    ${field('numero','Nº do relatório',h,'text','Ex.: RT-26090')}${field('data','Data do levantamento',h,'date')}
    ${field('cliente','Cliente',h)}${field('local','Unidade / planta',h)}
    ${field('os','Proposta / OS',h,'text','Ex.: 12_26106')}${field('equipe','Equipe executante',h)}
    ${field('acompanhante','Acompanhante do cliente',h)}${field('resp','Responsável técnico',h)}
  </div>
  ${sel('finalidade','Finalidade',h,['Elaboração do diagrama unifilar (não existe)','Atualização do unifilar existente (as built)','Conferência do unifilar existente'])}
  ${field('docs','Documentos recebidos / unifilar existente',h,'text','Ex.: DU-001 Rev. 3 (2019), sem os painéis novos')}
  ${field('pendentes','Pendências (locais não acessados, painéis energizados…)',h,'textarea')}
  ${field('obs','Observações gerais',h,'textarea')}</div>
  <div class="sec">Unifilar preliminar ${folhas.length?`(${folhas.length} folha${folhas.length>1?'s':''})`:''}</div>
  ${folhas.length?`<div class="du-zoom"><button id="zm">−</button><button id="zp">+</button><button id="zf">Ajustar</button><span class="note">Toque num símbolo para abrir o equipamento.</span></div>`+folhas.map(F=>`<div class="du-sheet"><div class="tt">Folha ${F.num}/${F.total} – ${esc(F.titulo)}</div>${F.svg.replace('<svg ',ZOOM===null?'<svg style="width:100%;height:auto" ':`<svg style="width:${Math.round(F.w*ZOOM)}px;height:${Math.round(F.h*ZOOM)}px" `)}</div>`).join('')
   :'<div class="card"><div class="empty" style="padding:14px">Comece pela entrada de energia (ou por um barramento) e vá ligando os equipamentos de cima para baixo. O desenho aparece aqui.</div></div>'}
  <div class="sec">Equipamentos (${NOS().length})</div>
  ${ord.length?`<div class="list du-tree">${ord.map(([n,dep])=>{ const T=TIPOS[n.t]; const r=(T.res||(()=>[]))(n.d||{}).filter(Boolean).join(' · ');
    return `<div class="it" data-i="${n.id}" style="margin-left:${Math.min(dep,8)*12}px"><div style="font-size:18px">${T.icone}</div><div style="flex:1;min-width:0"><div class="t">${esc(n.tag||'(sem TAG)')} <span class="note" style="font-weight:normal">${esc(T.nome)}</span></div>
      <div class="s">${esc([n.t==='BAR'?n.d.painel:'',r,n.cabo].filter(Boolean).join(' · ')||'—')}${(n.photos||[]).length?` · 📷 ${n.photos.length}`:''}</div></div></div>`; }).join('')}</div>`:''}
  <div class="row" style="margin-bottom:6px">${NOS().length?'':'<button class="btn gold" id="ini">🏛️ Começar pela entrada de energia</button>'}<button class="lbtn" id="raiz">+ Equipamento sem ligação (início de outro trecho)</button></div>`
  +jobFooter();
  document.querySelectorAll('.hdr').forEach(el=>bindFields(el,h));
  bindJobFooter();
  document.querySelectorAll('[data-i]').forEach(el=>el.onclick=()=>abrir(byId(el.dataset.i)));
  document.querySelectorAll('.du-sheet [data-n]').forEach(el=>el.onclick=(ev)=>{ ev.stopPropagation(); abrir(byId(el.dataset.n)); });
  if($('#zm')){ const base=()=>ZOOM===null?0.6:ZOOM; const y0=window.scrollY;
    $('#zm').onclick=()=>{ ZOOM=Math.max(0.3,base()-0.2); vJob(); window.scrollTo(0,y0); }; $('#zp').onclick=()=>{ ZOOM=Math.min(2,base()+0.2); vJob(); window.scrollTo(0,y0); };
    $('#zf').onclick=()=>{ ZOOM=null; vJob(); window.scrollTo(0,y0); }; }
  if($('#ini')) $('#ini').onclick=()=>criar('ENT','');
  $('#raiz').onclick=()=>escolherTipo('Novo equipamento (sem ligação a montante)',t=>criar(t,''));
  setBar(`<button class="btn gold" id="pdf">Gerar relatório</button>`);
  $('#pdf').onclick=escolherRelatorio;
}
function abrir(n){ if(!n) return; ITEM=n; go('item'); }
function criar(t,pai){ const n=novoNo(t,pai); CUR.items.push(n); saveCur(); abrir(n); }
function escolherTipo(titulo,cb,soDeriv){
  $('#mbox').innerHTML=`<p style="margin-top:0;font-weight:bold;color:var(--navy)">${esc(titulo)}</p><div class="du-pick">${GRUPOS.map(g=>{ const ks=Object.keys(TIPOS).filter(k=>TIPOS[k].grupo===g);
    return `<div class="g">${g}</div>`+ks.map(k=>`<button data-tp="${k}">${TIPOS[k].icone} ${esc(TIPOS[k].nome)}</button>`).join(''); }).join('')}</div>
  <div class="row" style="justify-content:flex-end;margin-top:8px"><button id="tpn">Cancelar</button></div>`;
  $('#modal').classList.add('show'); $('#tpn').onclick=()=>$('#modal').classList.remove('show');
  document.querySelectorAll('[data-tp]').forEach(b=>b.onclick=()=>{ $('#modal').classList.remove('show'); cb(b.dataset.tp); });
}
function vItem(){
  const n=ITEM; if(!n||NOS().indexOf(n)<0) return go('job'); const T=TIPOS[n.t]; n.d=n.d||{}; n.photos=n.photos||[];
  const proib=new Set([n.id,...desc(n).map(x=>x.id)]);
  const opPai=[['','— nenhum (início de trecho) —']].concat(ordem().filter(([x])=>!proib.has(x.id)).map(([x,dep])=>[x.id,' '.repeat(dep*2)+nomeNo(x)]));
  const irm=NOS().filter(x=>x.pai===n.pai), ii=irm.indexOf(n);
  const camp=(T.campos||[]).map(([k,l,o,ph])=>Array.isArray(o)&&o.length?sel(k,l,n.d,o):field(k,l,n.d,'text',ph&&/^Ex\.:/.test(ph)?ph:'')).join('');
  $('#app').innerHTML=`<div class="row" style="margin-bottom:8px"><button id="back">‹ Levantamento ${esc(CUR.h.numero||'')}</button></div>
  <div class="sec">${T.icone} ${esc(T.nome)}</div>
  <div class="card" id="fb"><div class="grid">${field('tag','TAG / identificação',n,'text',T.pref+'-01')}
    <div><label>Ligado a (equipamento a montante)</label><select id="pai">${opPai.map(([v,t])=>`<option value="${esc(v)}" ${n.pai===v?'selected':''}>${esc(t)}</option>`).join('')}</select></div></div>
    ${field('local','Localização (sala, pátio, painel)',n)}</div>
  <div class="card" id="fd">${T.placa&&window.lerPlacaBtns?lerPlacaBtns():''}<div class="grid">${camp}</div>
    ${T.placa?`<div class="grid">${field('fab','Fabricante',n.d)}${field('modelo','Modelo / tipo',n.d)}${field('serie','Nº de série',n.d)}${field('ano','Ano de fabricação',n.d)}</div>`:''}</div>
  ${T.sim!=='fonte'?`<div class="card" id="fc"><div class="grid">${field('cabo','Cabo / barra que chega',n,'text','Ex.: 3#95 mm² EPR 8,7/15 kV')}${field('comp','Comprimento (m)',n,'text','',DEC)}</div></div>`:''}
  <div class="card" id="fo">${field('obs','Observações (estado, divergência com o unifilar existente)',n,'textarea')}</div>
  <div class="sec">Fotos</div>
  <div class="card"><div class="row">${photoBtns('data-slot="photos"')}</div><div class="thumbs" id="th_photos"></div></div>
  <div class="sec">Ligações</div>
  <div class="card"><div style="display:grid;gap:8px">
    ${T.sim!=='fim'?'<button class="btn gold" id="abaixo">⬇️ Ligar equipamento abaixo (jusante)</button>':''}
    ${T.sim!=='fim'&&T.sim!=='deriv'?'<button class="lbtn" id="deriv">↘️ Derivação neste ponto (TP, para-raios, relé, medição)</button>':''}
    ${n.pai?'<button class="lbtn" id="lado">➡️ Outro equipamento no mesmo ponto (em paralelo)</button>':''}
    ${n.t==='BAR'?'<button class="lbtn" id="colar">📋 Colar lista de circuitos deste barramento</button>':''}
    ${irm.length>1?`<div class="row"><button id="esq" ${ii<=0?'disabled':''}>◀ Mover para a esquerda</button><button id="dir" ${ii>=irm.length-1?'disabled':''}>Mover para a direita ▶</button></div>`:''}
    ${n.pai?`<button id="sobe">⬆️ Ir para ${esc(nomeNo(byId(n.pai)))}</button>`:''}
  </div></div>
  <div class="row" style="margin-top:14px"><button class="btn danger" id="del">Excluir equipamento</button></div>`;
  bindFields($('#fb'),n); bindFields($('#fd'),n.d); if($('#fc')) bindFields($('#fc'),n); bindFields($('#fo'),n);
  if(T.placa&&window.lerPlacaBind) lerPlacaBind(n,T,()=>draw());
  $('#pai').onchange=e=>{ n.pai=e.target.value; saveCur(); vItem(); };
  $('#back').onclick=()=>go('job');
  const draw=()=>drawThumbs('th_photos',n.photos,id=>n.photos.splice(n.photos.indexOf(id),1));
  document.querySelectorAll('.pbtn').forEach(btn=>btn.onclick=()=>openPicker(btn.nextElementSibling));
  document.querySelectorAll('input[type=file][data-slot]').forEach(inp=>inp.onchange=async()=>{
    const files=[...inp.files]; inp.value='';
    for(const f of files){ try{ const ph=await compress(f); const id=uid('ph');
        const body={kind:'photo',id,insp:CUR.id,equip:n.id,item:'photos',data:ph.data,w:ph.w,h:ph.h,at:Date.now()};
        photoCache[id]=body; await writeDoc(id,body); n.photos.push(id); saveCur(); }catch(err){ photoError(f,err); break; } }
    draw(); });
  draw();
  if($('#abaixo')) $('#abaixo').onclick=()=>escolherTipo(`Abaixo de ${n.tag||'este equipamento'}`,t=>criar(t,n.id));
  if($('#deriv')) $('#deriv').onclick=()=>{ $('#mbox').innerHTML=`<p style="margin-top:0;font-weight:bold;color:var(--navy)">Derivação em ${esc(n.tag||'')}</p><div class="du-pick">${['TP','PR','RELE','MED'].map(k=>`<button data-tp="${k}">${TIPOS[k].icone} ${esc(TIPOS[k].nome)}</button>`).join('')}</div><div class="row" style="justify-content:flex-end;margin-top:8px"><button id="tpn">Cancelar</button></div>`;
    $('#modal').classList.add('show'); $('#tpn').onclick=()=>$('#modal').classList.remove('show'); document.querySelectorAll('[data-tp]').forEach(b=>b.onclick=()=>{ $('#modal').classList.remove('show'); criar(b.dataset.tp,n.id); }); };
  if($('#lado')) $('#lado').onclick=()=>escolherTipo(`No mesmo ponto (ligado a ${byId(n.pai)?byId(n.pai).tag:''})`,t=>criar(t,n.pai));
  if($('#colar')) $('#colar').onclick=()=>colarCircuitos(n);
  if($('#sobe')) $('#sobe').onclick=()=>abrir(byId(n.pai));
  const mover=(dlt)=>{ const a=CUR.items, j=irm[ii+dlt]; const ia=a.indexOf(n), ib=a.indexOf(j); a[ia]=j; a[ib]=n; saveCur(); vItem(); toast('Ordem alterada no desenho.'); };
  if($('#esq')) $('#esq').onclick=()=>mover(-1); if($('#dir')) $('#dir').onclick=()=>mover(1);
  $('#del').onclick=()=>{ const k=filhos(n).length; confirmBox(`Excluir ${n.tag||'este equipamento'} e as fotos?${k?` Os ${k} equipamento(s) ligados abaixo passam a ficar ligados em ${n.pai&&byId(n.pai)?byId(n.pai).tag:'nenhum (início de trecho)'}.`:''}`,async()=>{
    for(const p of n.photos) await delDoc(p); filhos(n).forEach(f=>f.pai=n.pai); CUR.items=CUR.items.filter(x=>x!==n); const p=n.pai?byId(n.pai):null; saveCur(); if(p) abrir(p); else go('job'); }); };
  setBar(`${T.sim!=='fim'?'<button class="btn" id="bab">+ Abaixo</button>':''}<button class="btn gold" id="ok">Ver desenho</button>`);
  if($('#bab')) $('#bab').onclick=()=>escolherTipo(`Abaixo de ${n.tag||'este equipamento'}`,t=>criar(t,n.id));
  $('#ok').onclick=()=>go('job');
}
/* lista de circuitos colada: "TAG ; Alimenta ; In (A) ; Cabo" – uma linha por circuito */
function colarCircuitos(bar){
  const bt=/V$|380|220|440|127|480|690/i.test(String(bar.d.un||''))&&!/kV/i.test(String(bar.d.un||''));
  $('#mbox').innerHTML=`<p style="margin-top:0;font-weight:bold;color:var(--navy)">Circuitos de ${esc(bar.tag)}</p>
  <p class="note" style="margin-top:0">Uma linha por circuito: <b>TAG ; Alimenta ; Corrente (A) ; Cabo</b>. Só a TAG é obrigatória.<br>Ex.: <i>DJ-01 ; CCM-02 ; 400 ; 2x(3#120 mm²)</i></p>
  ${sel('tipo','Tipo de equipamento de saída',{tipo:bt?'DJBT':'DJ'},[['DJBT','Disjuntor BT'],['DJ','Disjuntor AT / MT'],['FUS','Chave fusível / fusível'],['SEC','Chave seccionadora'],['PART','Partida de motor']])}
  <textarea id="cl" rows="8" style="width:100%" placeholder="DJ-01 ; Iluminação galpão ; 63 ; 3#16 mm²"></textarea>
  <div class="row" style="justify-content:flex-end;margin-top:8px"><button id="cn">Cancelar</button><button class="btn gold" id="cy">Incluir</button></div>`;
  $('#modal').classList.add('show'); $('#cn').onclick=()=>$('#modal').classList.remove('show');
  $('#cy').onclick=()=>{ const t=$('#mbox select').value; const ls=$('#cl').value.split(/\r?\n/).map(s=>s.trim()).filter(Boolean); let k=0;
    ls.forEach(l=>{ const p=l.split(/\s*[;\t]\s*/); const n=novoNo(t,bar.id); n.tag=p[0]||n.tag; if(p[1]) n.d.carga=p[1]; if(p[2]) n.d.in=p[2].replace(/\s*A$/i,''); if(p[3]) n.cabo=p[3]; CUR.items.push(n); k++; });
    $('#modal').classList.remove('show'); saveCur(); toast(`${k} circuito(s) incluído(s).`); go('job'); };
}

/* ---------- SVG -> imagem (para o PDF) ---------- */
function svgCanvas(F,esc2){ return new Promise((res,rej)=>{ const im=new Image(); const k=esc2||2;
  im.onload=()=>{ const c=document.createElement('canvas'); c.width=Math.ceil(F.w*k); c.height=Math.ceil(F.h*k); const g=c.getContext('2d'); g.fillStyle='#fff'; g.fillRect(0,0,c.width,c.height); g.drawImage(im,0,0,c.width,c.height); res(c); };
  im.onerror=()=>rej(new Error('svg')); im.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(F.svg); }); }
function linhasDados(n){ const T=TIPOS[n.t], d=n.d||{};
  return (T.campos||[]).filter(([k])=>k!=='carga'&&String(d[k]||'').trim()).map(([k,l])=>`${l.replace(/ \(.*\)$/,'')}: ${d[k]}`)
    .concat(d.carga?[`Alimenta: ${d.carga}`]:[]).concat([d.fab,d.modelo,d.serie?'Série '+d.serie:'',d.ano].filter(Boolean).length?[`Placa: ${[d.fab,d.modelo,d.serie?'série '+d.serie:'',d.ano].filter(Boolean).join(' · ')}`]:[]); }

/* ---------- PDF ---------- */
async function gerarPDF(){
  if(!pdfPronto()) return; const h=CUR.h; const ns=NOS(); if(!ns.length){ toast('Lance ao menos um equipamento.'); return; }
  toast('Gerando relatório...');
  const K=pdfKit(h); const {doc,W,M,para,tbl,ensure}=K;
  const folhas=montarFolhas();
  let y=K.capa('Levantamento para','Diagrama Unifilar',[['CLIENTE',h.cliente],['UNIDADE',h.local],['FINALIDADE',h.finalidade],['DATA',fmtDate(h.data)],['EQUIPAMENTOS',String(ns.length)],['EMISSÃO',fmtDate(today())]]);
  const kv={columnStyles:{0:{fontStyle:'bold',fillColor:C_BG,textColor:C_NAVY,cellWidth:48}}};
  y=K.sec('Identificação',y);
  y=tbl(Object.assign({startY:y,body:[['Relatório Nº',h.numero||'-'],['Cliente',h.cliente||'-'],['Unidade / planta',h.local||'-'],['Proposta / OS',h.os||'-'],['Finalidade',h.finalidade||'-'],
    ['Data do levantamento',fmtDate(h.data)],['Equipe executante',h.equipe||'-'],['Acompanhante do cliente',h.acompanhante||'-'],['Responsável técnico',h.resp||'-'],
    ['Documentos recebidos',h.docs||'-'],['Equipamentos levantados',String(ns.length)],['Folhas do unifilar preliminar',String(folhas.length)],['Data de emissão',fmtDate(today())]]},kv));
  y=ensure(y,60); y=K.sec('Objetivo e metodologia',y);
  y=para('Este relatório registra o levantamento em campo da instalação elétrica, da entrada de energia até os painéis de baixa tensão, para a elaboração ou atualização do diagrama unifilar. Para cada equipamento foram registrados a identificação (TAG), a ligação com o equipamento a montante, os dados de placa, o cabo de alimentação e as fotos.',y);
  ['Percurso da instalação de montante para jusante, equipamento por equipamento, com conferência do unifilar existente quando disponível.','Leitura dos dados de placa e registro fotográfico, sem manobra nem alteração de ajustes.',
   'Acesso a painéis energizados somente para inspeção visual externa, com as portas fechadas ou com EPI adequado; abertura de compartimentos apenas com o circuito desenergizado, bloqueado e etiquetado (NR-10).'].forEach(t=>{ y=K.bul(t,y); });
  y=para('O diagrama apresentado a seguir é um ESBOÇO PRELIMINAR gerado a partir dos dados de campo, para conferência. O diagrama unifilar definitivo é desenhado no padrão XPA a partir deste levantamento.',y,{italic:true,color:C_MUT});
  y=K.sec('Diagrama unifilar preliminar',y);
  for(const F of folhas){
    let c; try{ c=await svgCanvas(F,2); }catch(e){ y=para(`Folha ${F.num}: não foi possível desenhar nesta tela.`,y,{italic:true}); continue; }
    const k=Math.min((W-2*M)/F.w, 0.25); /* mm por px – 0,25 deixa o texto do desenho com ~7 pt */
    if(F.num>1||y>60){ doc.addPage(); y=22; }
    y=K.band(`Folha ${F.num}/${F.total} – ${F.titulo}`,y); K.TOC.push({t:`Folha ${F.num} – ${F.titulo}`,p:doc.getNumberOfPages(),sub:true});
    let py=0; const pxPag=()=>Math.floor((276-y)/k);
    while(py<F.h){ let alt=Math.min(F.h-py,pxPag()); if(alt<40){ doc.addPage(); y=22; continue; }
      const s=document.createElement('canvas'); s.width=c.width; s.height=Math.ceil(alt*2); s.getContext('2d').drawImage(c,0,py*2,c.width,alt*2,0,0,c.width,alt*2);
      const x0=M+((W-2*M)-F.w*k)/2; doc.addImage(s.toDataURL('image/png'),'PNG',x0,y,F.w*k,alt*k); doc.setDrawColor(...C_LINE); doc.rect(x0,y,F.w*k,alt*k);
      py+=alt; y+=alt*k+4; if(py<F.h){ doc.setFontSize(7.5); doc.setTextColor(...C_MUT); doc.text('continua na próxima página',W-M,y,{align:'right'}); doc.addPage(); y=22; } }
  }
  doc.addPage(); y=22; y=K.sec('Lista de equipamentos',y);
  const ord=ordem();
  y=tbl({startY:y,head:[['TAG','Equipamento','Ligado a','Dados levantados','Cabo que chega']],
    body:ord.map(([n,dep])=>[(dep?' '.repeat(Math.min(dep,6)*2):'')+(n.tag||'-'),TIPOS[n.t].nome+(n.t==='BAR'&&n.d.painel?'\n'+n.d.painel:''),n.pai&&byId(n.pai)?byId(n.pai).tag:'-',
      linhasDados(n).join('\n')+(n.local?'\nLocal: '+n.local:'')+(n.obs?'\nObs.: '+n.obs:''),[n.cabo,n.comp?n.comp+' m':''].filter(Boolean).join(' · ')||'-']),
    styles:{fontSize:7.5,cellPadding:1.5}, columnStyles:{0:{cellWidth:24,fontStyle:'bold',textColor:C_NAVY},1:{cellWidth:32},2:{cellWidth:20},4:{cellWidth:32}}});
  const pend=[['Pendências',h.pendentes],['Observações gerais',h.obs]].filter(b=>b[1]);
  if(pend.length){ y=ensure(y,30); y=K.sec('Pendências e observações',y); y=tbl(Object.assign({startY:y,body:pend},kv)); }
  const fotos=ord.flatMap(([n])=>(n.photos||[]).map((id,j)=>({id,cap:`${n.tag||'-'} – ${TIPOS[n.t].nome.split(' (')[0]}${n.photos.length>1?' ('+(j+1)+')':''}`})));
  if(fotos.length){ doc.addPage(); y=22; K.TOC.push({t:'Registro fotográfico',p:doc.getNumberOfPages()}); y=await K.galeria(fotos,y,'Registro fotográfico'); }
  y=ensure(y,40); y=K.sec('Referências',y); y=tbl({startY:y,head:[['Norma','Assunto']],body:NORMAS,columnStyles:{0:{cellWidth:40,fontStyle:'bold'}}});
  y=K.assinatura(y,h.equipe?`Equipe executante: ${h.equipe}`:'');
  window.__XPA_PAINEL=null;
  await K.finish('Levantamento para Diagrama Unifilar',`Levantamento_Unifilar_${slug(h.numero||'')}_${slug(h.cliente||'cliente')}_${h.data||''}.pdf`.replace(/__+/g,'_'));
}

/* ---------- Excel ---------- */
async function gerarExcel(){
  try{ await ensureExcelJS(); }catch(e){ toast('Gerador de Excel não carregou. Verifique a conexão.'); return; }
  const h=CUR.h, wb=novoWb(), X=xlsxKit(wb,h);
  X.capa('Levantamento para','Diagrama Unifilar',[['CLIENTE',h.cliente],['UNIDADE',h.local],['FINALIDADE',h.finalidade],['DATA',fmtDate(h.data)],['EQUIPAMENTOS',String(NOS().length)]]);
  const ws=wb.addWorksheet('Equipamentos',{views:[{showGridLines:false,state:'frozen',ySplit:5}]});
  const cols=['Nível','TAG','Equipamento','Ligado a','Painel / localização','Tensão','Corrente (A)','Potência','Demais dados','Fabricante','Modelo','Nº de série','Ano','Cabo que chega','Compr. (m)','Alimenta','Observações','Fotos'];
  ws.columns=[6,14,26,12,22,10,11,11,40,16,16,14,7,24,9,22,30,7].map(w=>({width:w}));
  let r=X.head(ws,'LEVANTAMENTO PARA DIAGRAMA UNIFILAR',cols.length); X.tableHeader(ws,r,cols); r++;
  ordem().forEach(([n,dep])=>{ const T=TIPOS[n.t], d=n.d||{}; const usados=['un','in','pot','kvar','carga','painel'];
    const demais=(T.campos||[]).filter(([k])=>!usados.includes(k)&&String(d[k]||'').trim()).map(([k,l])=>`${l.replace(/ \(.*\)$/,'')}: ${d[k]}`).join('; ');
    X.cellRow(ws,r,[dep+1,n.tag,T.nome,n.pai&&byId(n.pai)?byId(n.pai).tag:'',[d.painel,n.local].filter(Boolean).join(' · '),d.un||'',d.in||'',d.pot||d.kvar||'',demais,d.fab||'',d.modelo||'',d.serie||'',d.ano||'',n.cabo||'',n.comp||'',d.carga||'',n.obs||'',(n.photos||[]).length||''],{center:[0,5,6,12,14,17]});
    ws.getRow(r).getCell(2).font=X.font({bold:true,size:9,color:{argb:X.NAVY}}); ws.getRow(r).getCell(2).alignment={indent:Math.min(dep,6),vertical:'top'}; r++; });
  ws.autoFilter={from:{row:5,column:1},to:{row:Math.max(5,r-1),column:cols.length}};
  const wi=wb.addWorksheet('Dados do levantamento',{views:[{showGridLines:false}]}); wi.columns=[{width:30},{width:70}];
  let q=X.head(wi,'DADOS DO LEVANTAMENTO',2);
  [['Relatório Nº',h.numero],['Cliente',h.cliente],['Unidade / planta',h.local],['Proposta / OS',h.os],['Finalidade',h.finalidade],['Data',fmtDate(h.data)],['Equipe',h.equipe],['Acompanhante',h.acompanhante],['Responsável técnico',h.resp],['Documentos recebidos',h.docs],['Pendências',h.pendentes],['Observações',h.obs]]
    .forEach(v=>{ X.cellRow(wi,q,v); wi.getRow(q).getCell(1).font=X.font({bold:true,size:9,color:{argb:X.NAVY}}); q++; });
  X.contracapa();
  await X.salvar(`Levantamento_Unifilar_${slug(h.numero||'')}_${slug(h.cliente||'cliente')}_${h.data||''}.xlsx`.replace(/__+/g,'_'));
}

registrar({
  k:'unifilar', nome:'Levantamento para diagrama unifilar', curto:'Unifilar', icone:'🗺️', anexos:['anexArt'],
  desc:'Levantamento da subestação de alta tensão até os painéis de baixa: equipamentos ligados de montante a jusante, dados de placa, cabos e fotos. O app desenha um unifilar preliminar.',
  novoH:()=>({os:'', equipe:'', acompanhante:'', finalidade:'Elaboração do diagrama unifilar (não existe)', docs:'', pendentes:''}),
  photoIds:(it)=>it.photos||[], vJob, vItem,
  resumo:(x)=>{ const n=(x.items||[]).length, b=(x.items||[]).filter(i=>i.t==='BAR').length; return {txt:`${n} equipamento(s) · ${b} barramento(s)`, pill:null}; },
  pdf:gerarPDF, excel:gerarExcel,
  pendencias:(x)=>{ const out=[]; const it=x.items||[]; if(!it.length) out.push('Nenhum equipamento lançado');
    const st=it.filter(i=>!String(i.tag||'').trim()).length; if(st) out.push(`${st} equipamento(s) sem TAG`);
    const sb=it.filter(i=>i.t==='BAR'&&!String((i.d||{}).un||'').trim()).length; if(sb) out.push(`${sb} barramento(s) sem tensão`); return out; },
});
window.XPA_UNIFILAR={TIPOS, montarFolhas};
})();
