/* ======================= v5.5 (05/12/2026) – CADASTRO DE CLIENTES =======================
   Lista de clientes para escolher no campo "Cliente" de todos os módulos.
   - CLIENTES_FIXOS: lista da XPA (edite aqui e suba no GitHub para valer em todos os celulares).
   - Clientes novos cadastrados no aparelho ficam guardados neste celular.
   - Ao sair do campo Cliente, o app confere o nome: se parecer erro de digitação de um cliente
     cadastrado (ex.: "Libbs Famacêutica"), pergunta "Você quis dizer Libbs Farmacêutica?".
     Se for cliente novo, pergunta se quer cadastrar.
   - A folha de serviço de campo confere o cliente de novo antes de gerar o PDF / salvar no Drive. */
(function(){
const CLIENTES_FIXOS=[
  'ADM do Brasil','Albioma','Aura Minerals','BRG Suplementos (Integralmédica)','Gerdau',
  'Hospital Beneficência Portuguesa de Santo André (HBPSA)','Heineken Brasil','Hutchinson','ICL Group',
  'Inpasa','InterCement','Integral Engenharia','Jalles – Usina Santa Vitória','Lesaffre','Libbs Farmacêutica',
  'Mercado Livre','MID Infraestrutura','Olfar','Partners','Rizoma Partners','RMG','Tronox','Usina Maity','Verquímica'
];
const LS='xpa-clientes-extras';
const extras=()=>{ try{ return JSON.parse(localStorage.getItem(LS)||'[]'); }catch(e){ return []; } };
const gravar=(l)=>{ try{ localStorage.setItem(LS,JSON.stringify(l)); }catch(e){} };
const norm=(s)=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
function lista(){ const v=new Map(); CLIENTES_FIXOS.concat(extras()).forEach(n=>{ const k=norm(n); if(k&&!v.has(k)) v.set(k,n); }); return [...v.values()].sort((a,b)=>a.localeCompare(b,'pt-BR')); }
function cadastrar(nome){ nome=String(nome||'').trim(); if(!nome||lista().some(n=>norm(n)===norm(nome))) return; const l=extras(); l.push(nome); gravar(l); }
function remover(nome){ gravar(extras().filter(n=>norm(n)!==norm(nome))); }
function lev(a,b){ const m=a.length,n=b.length; if(!m) return n; if(!n) return m; let p=Array.from({length:n+1},(_,j)=>j);
  for(let i=1;i<=m;i++){ const c=[i]; for(let j=1;j<=n;j++) c[j]=Math.min(p[j]+1,c[j-1]+1,p[j-1]+(a[i-1]===b[j-1]?0:1)); p=c; } return p[n]; }
/* nomes cadastrados parecidos (erro de digitação ou nome incompleto), do mais parecido ao menos */
function parecidos(nome){ const k=norm(nome); if(k.length<3) return [];
  return lista().map(n=>{ const c=norm(n); const d=lev(k,c); const lim=Math.max(2,Math.round(Math.max(k.length,c.length)*0.2));
      const contem=k.length>=4&&(c.startsWith(k)||c.includes(' '+k)||k.startsWith(c)); return {n,d,ok:d<=lim||contem}; })
    .filter(x=>x.ok).sort((a,b)=>a.d-b.d).slice(0,3).map(x=>x.n); }
const exato=(nome)=>lista().find(n=>norm(n)===norm(nome));

let aberto=false;
/* devolve o nome a usar, ou null se o usuário escolheu voltar e corrigir */
function conferir(nome){
  nome=String(nome||'').trim(); if(!nome) return Promise.resolve(nome);
  const e=exato(nome); if(e) return Promise.resolve(e); /* só maiúscula/acento diferente: usa a grafia do cadastro */
  if(aberto) return Promise.resolve(nome);
  const sug=parecidos(nome); const ex=(s)=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  return new Promise(res=>{ aberto=true;
    $('#mbox').innerHTML=`<p style="margin-top:0;font-weight:bold;color:var(--navy)">${sug.length?'Você quis dizer…?':'Cliente novo'}</p>
    <p class="note" style="margin-top:0">"<b>${ex(nome)}</b>" não está na lista de clientes.${sug.length?' Escolha o nome certo para não criar pasta duplicada no Drive:':' Confira a grafia antes de cadastrar (o nome vira a pasta do cliente no Drive).'}</p>
    <div style="display:grid;gap:8px">${sug.map((s,i)=>`<button class="btn gold" data-sug="${i}">✓ ${ex(s)}</button>`).join('')}
      <button id="cl_novo">${sug.length?'Não, cadastrar':'Cadastrar'} "${ex(nome)}"</button>
      <button id="cl_volta">Voltar e corrigir</button></div>`;
    $('#modal').classList.add('show');
    const fim=(v)=>{ aberto=false; $('#modal').classList.remove('show'); res(v); };
    document.querySelectorAll('#mbox [data-sug]').forEach(b=>b.onclick=()=>fim(sug[+b.dataset.sug]));
    $('#cl_novo').onclick=()=>{ cadastrar(nome); fim(nome); };
    $('#cl_volta').onclick=()=>fim(null);
  });
}

/* confere ao sair do campo Cliente, em qualquer módulo */
document.addEventListener('change',async(ev)=>{
  const el=ev.target; if(!el||!el.matches||!el.matches('input[data-k="cliente"]')) return;
  const r=await conferir(el.value);
  if(r===null){ el.focus(); el.select&&el.select(); return; }
  if(r!==el.value){ el.value=r; el.oninput&&el.oninput(); }
});

window.CLIENTES={lista,cadastrar,remover,conferir,parecidos,norm};
})();
