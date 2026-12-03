/* ======================= v5.3 – ESQUEMAS DE LIGAÇÃO DOS ENSAIOS =======================
   Desenhos simples (SVG) de como ligar o instrumento em cada ensaio, mostrados no app
   em "📐 Como ligar o ensaio". Use window.esqHTML('chave').
*/
(function(){
const NV='#13244A', GD='#F4B400', RD='#C62828', BL='#1565C0', GR='#2E7D32', MU='#6B7385';
const W=340, H=205;
const svg=(inner,h)=>`<svg viewBox="0 0 ${W} ${h||H}" xmlns="http://www.w3.org/2000/svg" font-family="Arial,Helvetica,sans-serif" style="width:100%;max-width:520px;height:auto;display:block;background:#fff;border:1px solid #E6E9EF;border-radius:8px">${inner}</svg>`;
const R=(x,y,w,h,t,f,fs)=>{ if(!fs&&t){ const cap=w/6.2; fs=t.length>cap?Math.max(7.5,10.5*cap/t.length):10.5; } return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="5" fill="${f||'#F3F4F6'}" stroke="${NV}" stroke-width="1.4"/>${t?`<text x="${x+w/2}" y="${y+h/2+4}" text-anchor="middle" font-size="${fs||10.5}" font-weight="bold" fill="${NV}">${t}</text>`:''}`; };
const I=(x,y,w,h,t,fs)=>R(x,y,w,h,t,'#FFF6D6',fs);              // instrumento
const L=(pts,c,dash)=>`<polyline points="${pts}" fill="none" stroke="${c||NV}" stroke-width="1.8" ${dash?'stroke-dasharray="4 3"':''} stroke-linejoin="round"/>`;
const T=(x,y,t,c,fs,anc,b)=>`<text x="${x}" y="${y}" font-size="${fs||9.5}" fill="${c||NV}" text-anchor="${anc||'middle'}" ${b?'font-weight="bold"':''}>${t}</text>`;
const D=(x,y,c)=>`<circle cx="${x}" cy="${y}" r="3.2" fill="${c||NV}"/>`;
const TERRA=(x,y)=>`<g stroke="${NV}" stroke-width="1.6"><line x1="${x}" y1="${y}" x2="${x}" y2="${y+8}"/><line x1="${x-9}" y1="${y+8}" x2="${x+9}" y2="${y+8}"/><line x1="${x-6}" y1="${y+12}" x2="${x+6}" y2="${y+12}"/><line x1="${x-3}" y1="${y+16}" x2="${x+3}" y2="${y+16}"/></g>`;
const BOB=(x,y,n,vert)=>{ let p=''; for(let i=0;i<n;i++) p+=vert?`<path d="M${x},${y+i*10} a5,5 0 0,1 0,10" fill="none" stroke="${NV}" stroke-width="1.6"/>`:`<path d="M${x+i*10},${y} a5,5 0 0,1 10,0" fill="none" stroke="${NV}" stroke-width="1.6"/>`; return p; };
const CH=(x,y,ab)=>`<line x1="${x}" y1="${y}" x2="${x+12}" y2="${y}" stroke="${NV}" stroke-width="1.8"/>${D(x+12,y)}<line x1="${x+12}" y1="${y}" x2="${x+34}" y2="${ab?y-10:y}" stroke="${NV}" stroke-width="2.2"/>${D(x+36,y)}<line x1="${x+36}" y1="${y}" x2="${x+48}" y2="${y}" stroke="${NV}" stroke-width="1.8"/>`;
const SEG=`${T(W-6,H-5,'Desenho orientativo – siga também o manual do instrumento.',MU,8,'end')}`;

/* megômetro genérico: lado + (LINE) em A, lado − (EARTH) em B, GUARD opcional */
function ri(a,b,opt){ opt=opt||{};
  return svg(`${I(100,10,140,46,'Megômetro')}${T(122,50,'LINE',RD,8.5)}${T(218,50,'EARTH',NV,8.5)}${opt.guard?T(170,50,'GUARD',GR,8.5):''}
  ${R(20,110,120,44,a)}${R(200,110,120,44,b)}
  ${L('122,56 122,90 80,90 80,110',RD)}${L('218,56 218,90 260,90 260,110',NV)}${opt.guard?L('170,56 170,80 '+(opt.gx||170)+',80 '+(opt.gx||170)+',110',GR,1):''}
  ${opt.terra?TERRA(260,154):''}${opt.nota?T(170,176,opt.nota,MU,9):''}${SEG}`); }

const ESQ={
 ri_tr:{t:'Resistência de isolamento do transformador', svg:ri('Enrol. AT (H1-H2-H3 em curto)','BT (X0…X3 em curto)',{guard:true,gx:170,nota:'AT×BT: massa no GUARD · AT×M: BT na massa · BT×M: AT na massa'}),
  passos:['Desligar, aterrar e desconectar os cabos AT e BT das buchas.','Curto-circuitar as buchas de cada enrolamento (H1-H2-H3 / X0-X1-X2-X3).','AT × BT: LINE no AT, EARTH no BT, GUARD na massa (tanque).','AT × massa: LINE no AT, EARTH no tanque; BT aterrado. BT × massa: inverter.','Aplicar 5 kVcc (AT) ou 0,5–1 kVcc (BT) por 1 min (IP: 10 min). Anotar a temperatura.','Descarregar o enrolamento ao final de cada medição.']},
 ri_dj:{t:'Resistência de isolamento – disjuntor aberto (entre terminais do polo)', svg:ri('Terminal superior do polo','Terminal inferior do polo',{nota:'Repetir em R, S e T com o disjuntor ABERTO'}),
  passos:['Disjuntor aberto, extraído ou isolado dos dois lados, e aterrado após cada medição.','LINE no terminal de entrada e EARTH no terminal de saída do mesmo polo.','Aplicar a tensão (ex.: 5 kVcc para 15 kV) por 1 min; repetir nos 3 polos.']},
 ri_djf:{t:'Resistência de isolamento – disjuntor fechado (fase × massa)', svg:ri('Polo (R, S ou T)','Massa / carcaça',{terra:true,guard:true,gx:110,nota:'Disjuntor FECHADO · os outros 2 polos aterrados'}),
  passos:['Disjuntor fechado, desconectado do circuito.','LINE no polo ensaiado, EARTH na carcaça aterrada; os outros polos aterrados.','Aplicar a tensão por 1 min e repetir em R, S e T.']},
 ri_sc:{t:'Resistência de isolamento da seccionadora', svg:ri('Fase (R, S ou T)','Massa / estrutura',{terra:true,nota:'Chave FECHADA: fase × massa · ABERTA: entre contatos'}),
  passos:['Chave desconectada dos dois lados.','Fechada: LINE na fase, EARTH na estrutura aterrada (outras fases aterradas).','Aberta (opcional): LINE no contato fixo, EARTH no contato móvel do mesmo polo.']},
 ri_cabo:{t:'Resistência de isolamento do cabo', svg:ri('Condutor (fase)','Blindagem / terra',{terra:true,guard:true,gx:110,nota:'GUARD na superfície da mufla para eliminar fuga superficial'}),
  passos:['Cabo desconectado nas duas pontas; pontas afastadas e limpas.','LINE no condutor, EARTH na blindagem aterrada; outras fases aterradas.','Aplicar 5 kVcc (cabo 8,7/15 kV) por 1 min (IP: 10 min).']},
 ri_ti:{t:'Resistência de isolamento do TC / TP', svg:ri('Primário (P1-P2 / H1-H2)','Secundário + massa',{terra:true,nota:'P×M: secundário aterrado · P×S: massa no GUARD · S×M: 500 Vcc'}),
  passos:['Desconectar a fiação secundária na régua e curto-circuitar os terminais de cada enrolamento.','Primário × massa (e secundário aterrado): até 5 kVcc conforme a classe.','Primário × secundário: GUARD na massa.','Secundário × massa: no máximo 500 Vcc.','Repetir para cada unidade (TC1, TC2, TC3 / TP1, TP2, TP3).']},
 ri_ra:{t:'Resistência de isolamento do resistor de aterramento', svg:ri('Bucha de alta (neutro)','Invólucro / terra',{terra:true,nota:'Desligar o cabo do neutro e a ligação à malha do lado de baixa'}),
  passos:['Desconectar o neutro do transformador e o terminal de terra do resistor.','LINE na bucha de alta, EARTH no invólucro aterrado.']},
 ri_db:{t:'Resistência de isolamento do disjuntor BT', svg:ri('Fase (R, S ou T)','Massa / carcaça',{terra:true,nota:'1.000 Vcc · disjuntor fechado, fora do circuito'}),
  passos:['Disjuntor extraído ou com cargas e alimentação desconectadas.','Fechado: cada fase × massa (outras aterradas). Aberto: entre terminais do polo.','Aplicar 1.000 Vcc por 1 min. Não ensaiar com o disparador eletrônico conectado ao circuito de medição.']},
 rc:{t:'Resistência de contato (micro-ohmímetro, 4 fios)', svg:svg(`${I(110,8,120,46,'Micro-ohmímetro')}${T(128,50,'I+',RD,8.5)}${T(152,50,'V+',BL,8.5)}${T(188,50,'V−',BL,8.5)}${T(212,50,'I−',NV,8.5)}
  ${R(30,110,60,40,'Entrada')}${R(250,110,60,40,'Saída')}${CH(146,130)}${L('90,130 146,130')}${L('194,130 250,130')}
  ${L('128,54 128,80 60,80 60,110',RD)}${L('152,54 152,92 100,92 100,122 90,122',BL)}${L('188,54 188,92 240,92 240,122 250,122',BL)}${L('212,54 212,80 280,80 280,110',NV)}
  ${T(170,172,'Corrente (I) por fora · tensão (V) por dentro, junto aos contatos',MU,9)}${SEG}`),
  passos:['Equipamento fechado, desenergizado e aterrado de um dos lados.','Corrente (I+ / I−) nos terminais externos; tensão (V+ / V−) mais perto dos contatos, por dentro dos cabos de corrente.','Injetar 100 A cc (ou a corrente do instrumento, mín. 10 A em BT) e anotar em µΩ.','Repetir em R, S e T. Desvio entre polos ≤ 50 % do menor valor.']},
 tempos:{t:'Tempos de operação (analisador de disjuntor)', svg:svg(`${I(100,8,140,40,'Analisador de disjuntor')}
  ${[0,1,2].map(i=>`${CH(40+i*95,110)}${T(64+i*95,128,'Polo '+'RST'[i],NV,9,'middle',true)}${L(`${120+i*20},48 ${120+i*20},${70+i*6} ${52+i*95},${70+i*6} ${52+i*95},110`,BL)}${L(`${88+i*95},110 ${88+i*95},140`,NV)}`).join('')}
  ${L('88,140 278,140',NV)}${TERRA(183,140)}${R(250,62,80,26,'Bobinas AB/FE',null,9)}${L('240,30 290,30 290,62',RD)}
  ${T(170,176,'Canais de contato nos polos · saída de comando nas bobinas',MU,9)}${SEG}`),
  passos:['Disjuntor desconectado e aterrado de um lado (lado comum).','Ligar um canal de contato em cada polo (entrada do polo) e o comum na outra extremidade aterrada.','Ligar a saída de comando do analisador nas bobinas de abertura e de fechamento, com a tensão nominal de comando.','Registrar abertura, fechamento e, se aplicável, O–C–O. Simultaneidade: ≤ 2,8 ms na abertura.']},
 vmin:{t:'Mínima tensão de operação das bobinas', svg:svg(`${I(30,40,110,50,'Fonte CC ajustável')}${I(200,10,90,34,'Voltímetro')}${R(200,110,110,50,'Bobina (AB ou FE)')}
  ${L('140,55 255,55 255,110',RD)}${L('140,75 170,75 170,150 200,150',NV)}${L('230,44 230,55',BL)}${L('280,44 280,60 320,60 320,150 310,150',BL)}
  ${T(170,178,'Subir a tensão a partir de zero até a bobina operar',MU,9)}${SEG}`),
  passos:['Desligar a alimentação de comando do painel; ligar a fonte ajustável direto na bobina.','Partir de 0 V e aplicar pulsos curtos, subindo a tensão até a bobina operar.','Abertura deve operar até 70 % e não operar abaixo de 30 % da nominal; fechamento até 85 %.']},
 ttr_tr:{t:'Relação de transformação (TTR) – transformador trifásico', svg:svg(`${I(110,8,120,42,'TTR')}${T(132,46,'H1',RD,8.5)}${T(156,46,'H2',RD,8.5)}${T(186,46,'X1',BL,8.5)}${T(210,46,'X2',BL,8.5)}
  ${R(20,100,130,64,'')}${T(85,116,'Enrolamento AT',NV,9.5,'middle',true)}${BOB(45,128,8)}${T(40,158,'H1',NV,9)}${T(130,158,'H3',NV,9)}
  ${R(190,100,130,64,'')}${T(255,116,'Enrolamento BT',NV,9.5,'middle',true)}${BOB(215,128,8)}${T(210,158,'X0',NV,9)}${T(300,158,'X1',NV,9)}
  ${L('132,50 132,80 45,80 45,128',RD)}${L('156,50 156,88 125,88 125,128',RD)}${L('186,50 186,88 215,88 215,128',BL)}${L('210,50 210,80 295,80 295,128',BL)}
  ${T(170,180,'Ex.: Dyn1 – H1-H3 × X0-X1 (as 3 posições aparecem na planilha)',MU,9)}`,190),
  passos:['Transformador desconectado das linhas AT e BT, comutador no tap a ensaiar.','H1/H2 do TTR nos terminais AT da posição (ex.: H1-H3); X1/X2 nos terminais BT correspondentes (ex.: X0-X1).','Medir as 3 posições da ligação; repetir em todos os taps (ou no tap de operação e nos extremos).','Erro ≤ ± 0,5 % da relação teórica (NBR 5356-1).']},
 ro_tr:{t:'Resistência ôhmica dos enrolamentos (4 fios, corrente contínua)', svg:svg(`${I(95,8,150,46,'Medidor de resist. de enrolamento')}${T(118,50,'I+',RD,8.5)}${T(146,50,'V+',BL,8.5)}${T(194,50,'V−',BL,8.5)}${T(222,50,'I−',NV,8.5)}
  ${R(60,110,220,54,'')}${BOB(130,126,8)}${T(118,156,'H1',NV,9)}${T(222,156,'H3',NV,9)}${T(170,143,'Enrolamento (posição medida)',NV,9)}
  ${L('118,54 118,90 100,90 100,126 130,126',RD)}${L('146,54 146,98 125,98 125,120 130,120',BL)}${L('194,54 194,98 215,98 215,120 210,120',BL)}${L('222,54 222,90 240,90 240,126 210,126',NV)}
  ${T(170,182,'Anotar a temperatura do óleo/enrolamento para corrigir a 75 °C',MU,9)}`,190),
  passos:['Desconectar AT e BT. Corrente (I) e tensão (V) separados, tensão por dentro.','Esperar a corrente estabilizar (enrolamento saturado) antes de ler.','Medir as 3 posições AT em cada tap e as 3 posições BT.','Anotar a temperatura; o app corrige a 75 °C e compara as fases (± 1 %).','Ao final, descarregar o enrolamento pelo próprio instrumento.']},
 exc_tr:{t:'Corrente de excitação', svg:svg(`${I(40,20,110,46,'Fonte CA + mA')}${R(190,20,130,60,'')}${T(255,36,'Enrolamento AT',NV,9,'middle',true)}${BOB(215,50,8)}
  ${L('150,35 215,35 215,50',RD)}${L('150,55 170,55 170,90 295,90 295,50',NV)}${R(190,110,130,34,'BT em aberto')}
  ${T(170,172,'Aplicar a mesma tensão em cada fase e comparar as correntes',MU,9)}${SEG}`),
  passos:['Ensaiar antes da resistência ôhmica (ou desmagnetizar o núcleo).','Aplicar tensão CA (ex.: 10 kV) em cada fase do AT com o BT em aberto.','Padrão esperado: duas fases externas semelhantes e a central menor.']},
 fp_tr:{t:'Fator de potência (tan δ) do isolamento', svg:svg(`${I(120,8,100,42,'Tan δ')}${T(140,46,'AT',RD,8.5)}${T(200,46,'LV',BL,8.5)}
  ${R(20,100,130,48,'AT em curto')}${R(190,100,130,48,'BT em curto')}${L('140,50 140,80 85,80 85,100',RD)}${L('200,50 200,80 255,80 255,100',BL)}${TERRA(170,148)}${T(170,140,'tanque',MU,8.5)}
  ${T(170,180,'CH: GST com BT no guarda · CHL: UST · CL: inverter',MU,9)}`,190),
  passos:['Curto-circuitar AT e BT separadamente; tanque aterrado.','CH (AT × massa): GSTg com BT no guarda. CHL (AT × BT): UST. CL: alimentar o BT.','Anotar a temperatura do óleo para corrigir a 20 °C.']},
 ttr_tp:{t:'Relação de transformação do TP (TTR)', svg:svg(`${I(110,8,120,42,'TTR')}${T(132,46,'H1',RD,8.5)}${T(156,46,'H2',RD,8.5)}${T(186,46,'X1',BL,8.5)}${T(210,46,'X2',BL,8.5)}
  ${R(20,100,130,60,'')}${T(85,116,'Primário (H1-H2)',NV,9,'middle',true)}${BOB(45,128,8)}
  ${R(190,100,130,60,'')}${T(255,116,'Secundário (X1-X2)',NV,9,'middle',true)}${BOB(215,128,8)}
  ${L('132,50 132,80 45,80 45,128',RD)}${L('156,50 156,88 125,88 125,128',RD)}${L('186,50 186,88 215,88 215,128',BL)}${L('210,50 210,80 295,80 295,128',BL)}
  ${T(170,180,'Repetir em cada TP (TP1, TP2, TP3) – o app calcula o erro',MU,9)}`,190),
  passos:['TP desconectado do primário e da fiação secundária (remover fusíveis).','H1/H2 do TTR no primário; X1/X2 no secundário, respeitando a polaridade.','Anotar a relação medida de cada TP; o app compara com a relação nominal da placa.','Polaridade: o TTR indica polaridade invertida se os terminais estiverem trocados.']},
 rel_tc:{t:'Relação e polaridade do TC (injeção de corrente)', svg:svg(`${I(20,10,120,44,'Fonte de corrente')}${I(220,10,100,44,'Amperímetro')}
  ${R(110,100,120,60,'')}${T(170,116,'TC (P1 → S1)',NV,9,'middle',true)}${L('140,132 200,132',NV)}${BOB(140,138,6)}
  ${L('50,54 50,132 140,132',RD)}${L('110,54 110,80 245,80 245,132 200,132',NV)}${T(125,128,'P1',RD,8.5)}${T(215,128,'P2',NV,8.5)}
  ${L('140,148 120,148 120,175 300,175 300,54',BL)}${L('200,148 260,148 260,54',BL)}${T(140,160,'S1',BL,8.5)}${T(200,160,'S2',BL,8.5)}
  ${T(330,186,'Injetar no primário, medir no secundário (S1-S2 fechado pelo amperímetro)',MU,8,'end')}`,190),
  passos:['Nunca deixar o secundário aberto com corrente no primário: feche S1-S2 pelo amperímetro (ou curto).','Injetar no primário P1-P2 uma corrente conhecida (ex.: 20 a 100 % da nominal, conforme a fonte).','Relação medida = corrente primária ÷ corrente secundária. O app calcula o erro pela relação da placa.','Polaridade: com P1 e S1 do mesmo lado, as correntes ficam em fase (subtrativa).','Alternativa: TTR para TC (tensão no secundário, leitura no primário).']},
 rs_tc:{t:'Resistência ôhmica do enrolamento (secundário do TC / enrolamentos do TP)', svg:svg(`${I(95,8,150,44,'Micro-ohmímetro / ohmímetro',9)}${R(100,100,140,50,'')}${T(170,116,'Enrolamento (S1-S2)',NV,9,'middle',true)}${BOB(140,128,6)}
  ${L('140,52 140,80 120,80 120,128 140,128',RD)}${L('200,52 200,80 220,80 220,128 200,128',NV)}
  ${T(170,178,'Medir com a fiação desconectada · comparar entre as unidades (≤ 5 %)',MU,9)}${SEG}`),
  passos:['Desconectar a fiação do enrolamento na régua.','Medir com corrente contínua baixa (4 fios quando possível).','Comparar TC1, TC2 e TC3 (mesmo modelo): desvio ≤ 5 % bom; até 10 % atenção.']},
 exc_tc:{t:'Curva de excitação (saturação) do TC', svg:svg(`${I(20,20,120,46,'Fonte CA variável + V/A',9)}${R(200,30,120,60,'')}${T(260,46,'Secundário S1-S2',NV,9,'middle',true)}${BOB(230,62,6)}
  ${L('140,35 230,35 230,62',RD)}${L('140,55 170,55 170,100 290,100 290,62',NV)}${R(200,120,120,30,'Primário em ABERTO')}
  ${T(170,176,'Subir a tensão no secundário até a saturação e descer a zero (desmagnetiza)',MU,8.5)}${SEG}`),
  passos:['Primário em aberto; aplicar tensão CA no secundário S1-S2.','Subir aos poucos anotando V × I até passar do joelho; voltar devagar a zero para desmagnetizar.','Joelho dentro de ± 10 % da curva do fabricante.']},
 ro_ra:{t:'Resistência ôhmica do resistor de aterramento', svg:svg(`${I(110,8,120,44,'Ohmímetro (4 fios)')}${R(90,100,160,46,'Resistor (alta × terra)')}
  ${L('130,52 130,80 100,80 100,100',RD)}${L('210,52 210,80 240,80 240,100',NV)}${T(170,174,'Comparar com a resistência de placa (± 10 %)',MU,9)}${SEG}`),
  passos:['Neutro e terra desconectados do resistor.','Medir entre o terminal de alta e o terminal de terra; anotar a temperatura.']},
 bat:{t:'Tensão do banco de baterias', svg:svg(`${I(130,8,90,36,'Voltímetro')}${[0,1,2,3,4].map(i=>`${R(20+i*62,100,50,36,'E'+(i+1),'#E8F0FE',9)}`).join('')}${[0,1,2,3].map(i=>L(`${70+i*62},118 ${82+i*62},118`)).join('')}
  ${L('150,44 150,80 20,80 20,100',RD)}${L('200,44 200,80 70,80 70,100',NV)}${T(170,160,'Medir cada elemento (+ e − do mesmo elemento) e o total do banco',MU,9)}${SEG}`),
  passos:['Com o carregador em flutuação, medir a tensão total do banco.','Medir cada elemento e anotar o menor e o maior valor.','Dispersão > 0,10 V entre elementos: atenção.']},
 malha:{t:'Resistência de aterramento (queda de potencial)', svg:svg(`${I(130,8,90,40,'Terrômetro')}${T(140,44,'E',NV,8.5)}${T(175,44,'P',BL,8.5)}${T(210,44,'C',RD,8.5)}
  ${L('0,120 340,120',MU)}${R(20,110,40,20,'Malha',null,8)}${L('140,48 140,80 40,80 40,110',NV)}${L('175,48 175,88 200,88 200,135',BL)}${L('210,48 210,72 310,72 310,135',RD)}
  <line x1="200" y1="120" x2="200" y2="140" stroke="${BL}" stroke-width="3"/><line x1="310" y1="120" x2="310" y2="140" stroke="${RD}" stroke-width="3"/>
  ${T(200,156,'P a 62 %',BL,9)}${T(310,156,'C (≥ 5× diagonal)',RD,9)}${T(170,182,'Desconectar a descida/ligação em ensaio quando necessário',MU,9)}`,190),
  passos:['E na malha (ou na haste), C afastado (≥ 5× a maior diagonal da malha), P a 62 % da distância E–C.','Medir também com P a 52 % e 72 %: as leituras devem ser próximas.']},
};
window.ESQ=ESQ;
window.esqHTML=function(k){ const e=ESQ[k]; if(!e) return '';
  return `<details class="esq"><summary>📐 Como ligar o ensaio</summary><div class="esqb"><div class="note" style="font-weight:bold;color:#0A1733;margin:4px 0">${e.t}</div>${e.svg}${(e.passos||[]).length?`<ol>${e.passos.map(p=>`<li>${p}</li>`).join('')}</ol>`:''}</div></details>`; };
(function(){ if(document.getElementById('esq-css')) return; const st=document.createElement('style'); st.id='esq-css'; st.textContent=`
.esq{margin:6px 0 4px}.esq summary{cursor:pointer;font-weight:bold;color:#1565C0;font-size:13px;padding:4px 0}
.esq .esqb{padding:4px 0}.esq ol{margin:6px 0 2px 18px;padding:0;font-size:12.5px;color:#333}.esq li{margin:2px 0}`; document.head.appendChild(st); })();
})();
