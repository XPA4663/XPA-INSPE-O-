/* ======================= MÓDULO: PODA E CONSERVAÇÃO DO PÁTIO DA SUBESTAÇÃO (v4.9) =======================
   Cada setor do pátio (ou cerca / árvore) tem fotos ANTES (estado encontrado) e DEPOIS (após a retirada da
   vegetação e a limpeza), o serviço executado e a verificação final (brita, drenagem, cerca, sinalização…).
   O PDF mostra antes × depois lado a lado. Itens não conformes vão para o painel da Área do Cliente. */
(function(){
const SERV_PATIO=['Roçada','Capina manual','Roçada + capina manual','Capina química (herbicida)','Remoção de entulho / resíduos','Limpeza geral','Recomposição de brita'];
const VEG=['Rasteira (até 20 cm)','Média (20 a 50 cm)','Alta (acima de 50 cm)','Arbustos / trepadeiras','Sem vegetação'];
const TIPOS={
 SETOR:{nome:'Setor do pátio', grupo:'', icone:'🌿',
  campos:[['veg','Vegetação encontrada',VEG],['servico','Serviço executado',SERV_PATIO],['area','Área aproximada (m²)']],
  items:[
   ['limpo','Vegetação removida e setor limpo após o serviço','Conservação do pátio','B'],
   ['brita','Camada de brita uniforme, sem falhas e sem contaminação por terra ou vegetação','Camada superficial isolante do pátio (tensões de passo e toque)','B'],
   ['drenagem','Canaletas, caixas de passagem e drenagem desobstruídas','Conservação do pátio','C'],
   ['piso','Ausência de erosão, buracos ou afundamentos no piso','Conservação do pátio','B'],
   ['animais','Ausência de ninhos, formigueiros, cupinzeiros ou animais','Conservação do pátio','B'],
   ['residuos','Resíduos e materiais estranhos retirados do pátio','Organização e limpeza (NR-10)','C'],
  ]},
 CERCA:{nome:'Cerca, portões e acesso', grupo:'', icone:'🚧',
  campos:[['servico','Serviço executado',['Roçada no entorno da cerca','Capina ao longo da cerca','Remoção de trepadeiras da tela','Limpeza do acesso','Nenhum']]],
  items:[
   ['tela','Cerca / tela íntegra, sem aberturas ou trechos danificados','Acesso restrito a pessoas autorizadas (NR-10)','A'],
   ['portao','Portões e cadeados / travas em bom estado','Acesso restrito a pessoas autorizadas (NR-10)','A'],
   ['placas','Placas de advertência ("Perigo – alta tensão") presentes e legíveis','Sinalização de segurança (NR-10)','A'],
   ['aterr','Conexões de aterramento da cerca visíveis e íntegras','Aterramento da cerca','B'],
   ['externa','Vegetação externa afastada da cerca (sem contato com a tela)','Conservação do pátio','C'],
  ]},
 ARVORE:{nome:'Árvore / vegetação de grande porte', grupo:'', icone:'🌳',
  campos:[['especie','Espécie / descrição'],['servico','Serviço executado',['Poda de galhos','Poda de afastamento (rede / estruturas)','Supressão (corte)','Remoção de galhos caídos','Nenhum – só registro']],['altura','Altura aproximada (m)']],
  items:[
   ['afast','Galhos afastados de barramentos, linhas e estruturas energizadas','Distâncias de segurança (NR-10)','A'],
   ['queda','Sem risco de queda de árvore ou galhos sobre a subestação','Conservação do pátio','A'],
   ['resid','Galhos e resíduos da poda retirados','Organização e limpeza','C'],
   ['autoriz','Autorização ambiental obtida (quando houver supressão)','Legislação ambiental municipal','B'],
  ]},
};
const NORMAS_P=[
  ['NR-10', 'Segurança em instalações e serviços em eletricidade – trabalho nas proximidades de partes energizadas, sinalização e acesso'],
  ['NR-12 / manual do fabricante', 'Uso seguro de roçadeiras, motosserras e demais máquinas portáteis'],
  ['ABNT NBR 14039', 'Instalações elétricas de média tensão – subestações'],
  ['Legislação ambiental municipal', 'Poda e supressão de árvores; destinação de resíduos verdes'],
];
function jobFields(h){
  return `<div class="sec">Dados do serviço</div>
  <div class="card hdr"><div class="grid">
    ${field('numero','Nº do relatório',h,'text','Ex.: RT-26090')}
    ${field('data','Data do serviço',h,'date')}
    ${field('cliente','Cliente',h)}
    ${field('local','Subestação / unidade',h)}
    ${field('os','OS / proposta / contrato',h,'text','Ex.: 11_26092')}
    ${field('equipe','Equipe executante',h)}
    ${field('resp','Responsável técnico',h)}
    ${field('acompanhante','Acompanhante do cliente',h)}
    ${field('horario','Horário (início – término)',h,'text','Ex.: 07:30 – 16:00')}
    ${sel('condSE','Condição da subestação',h,['Energizada – serviço fora da zona controlada','Desenergizada e aterrada','Parcialmente desenergizada'])}
    ${sel('apr','APR / análise de risco',h,['Sim','Não'])}
    ${sel('ptrab','Permissão de trabalho (PT)',h,['Sim','Não','Não aplicável'])}
  </div>
  ${field('equip','Equipamentos utilizados',h,'text','Ex.: roçadeira, motosserra, sopradores, ferramentas manuais')}
  <div class="grid">
    ${field('residuo','Volume de resíduos',h,'text','Ex.: 3 m³ / 25 sacos')}
    ${sel('destino','Destinação dos resíduos',h,['Caçamba / aterro licenciado','Coleta pública','Destinação pelo cliente','Compostagem','Outro'])}
    ${sel('periodo','Periodicidade recomendada',h,['30 dias','60 dias','90 dias','4 meses','6 meses'])}
  </div>
  ${field('resumo','Resumo do serviço',h,'textarea','Situação encontrada, o que foi feito e condição final do pátio (aparece no início do relatório)')}
  ${field('obs','Observações gerais',h,'textarea')}</div>`;
}
criarModuloChecklist({
  k:'poda', nome:'Poda e conservação do pátio', curto:'Poda / pátio', icone:'🌿',
  desc:'Roçada, capina e poda no pátio da subestação: fotos ANTES e DEPOIS de cada setor, verificação da brita, drenagem, cerca e sinalização.',
  TIPOS, TIPOS_ORD:['SETOR','CERCA','ARVORE'], comMeds:false, semPlaca:true, lblTag:'Setor / identificação', lblLocal:'Localização no pátio',
  itemNome:'setor', itemNomePl:'setores', hTitulo:'local',
  novoH:()=>({os:'', equipe:'', acompanhante:'', horario:'', condSE:'Energizada – serviço fora da zona controlada', apr:'Sim', ptrab:'Sim', equip:'', residuo:'', destino:'Caçamba / aterro licenciado', periodo:'90 dias', resumo:''}),
  jobFields,
  capaRows:(h,n)=>[['CLIENTE',h.cliente],['SUBESTAÇÃO',h.local],['DATA DO SERVIÇO',fmtDate(h.data)],['SETORES',String(n)],['OS / CONTRATO',h.os],['EMISSÃO',fmtDate(today())]],
  identRows:(h,n)=>[['Relatório Nº',h.numero],['Cliente',h.cliente],['Subestação / unidade',h.local],['OS / contrato',h.os],['Data / horário',fmtDate(h.data)+(h.horario?' · '+h.horario:'')],
    ['Equipe executante',h.equipe],['Acompanhante do cliente',h.acompanhante],['Responsável técnico',h.resp],['Condição da subestação',h.condSE],
    ['APR / PT',`${h.apr||'-'} / ${h.ptrab||'-'}`],['Setores registrados',String(n)],['Data de emissão',fmtDate(today())]],
  condRows:(h)=>[['Resumo do serviço',h.resumo],['Equipamentos utilizados',h.equip],['Resíduos',[h.residuo,h.destino].filter(Boolean).join(' – ')],['Periodicidade recomendada',h.periodo]],
  lblDiag:'Serviços executados', phDiag:'Descreva o que foi feito neste setor (ex.: roçada e capina manual, retirada de 4 sacos de resíduos)',
  phRec:'Recomendação (ex.: recompor brita no trecho norte; aplicar herbicida na próxima visita)',
  assinLinha:(h)=>h.equipe?`Equipe: ${h.equipe}`:'',
  tx:{ dadosSec:'Dados do serviço', antes:'ANTES – estado encontrado', depois:'DEPOIS – após a limpeza', outras:'Outras fotos',
    titulo:'Relatório de Poda e Conservação do Pátio', arquivo:'Relatorio_Poda_Conservacao_Patio', capa1:'Poda e Conservação', capa2:'do Pátio da Subestação', xlsTitulo:'PODA E CONSERVAÇÃO DO PÁTIO DA SUBESTAÇÃO',
    condSec:'Resumo, equipamentos e resíduos', normas:NORMAS_P, criterios:[],
    objetivo:['Este relatório registra o serviço de poda, roçada, capina e limpeza do pátio da subestação, com o registro fotográfico do estado encontrado (antes) e da condição final (depois) de cada setor.',
      'Ao final do serviço, cada setor foi verificado quanto à limpeza, à camada de brita, à drenagem, ao piso, à cerca, aos portões e à sinalização de segurança, com indicação das não conformidades e recomendações.'],
    metodologia:['Registro fotográfico de cada setor antes do início do serviço.','Retirada da vegetação (roçada, capina e poda) e dos resíduos, respeitando as distâncias de segurança da NR-10 em relação às partes energizadas.',
      'Limpeza das canaletas, caixas de passagem e do piso de brita.','Novo registro fotográfico de cada setor após a limpeza e verificação das condições finais.','Destinação dos resíduos conforme indicado neste relatório.'],
    limitacoes:'O serviço não inclui intervenção em equipamentos elétricos nem medições. A verificação da cerca, do aterramento e da sinalização é visual. A supressão de árvores depende de autorização ambiental, quando exigida.',
    consideracoes:'Recomenda-se manter a periodicidade indicada para evitar o crescimento da vegetação sobre a brita e próximo a partes energizadas, e corrigir as não conformidades de severidade A com prioridade.',
  },
});
})();
