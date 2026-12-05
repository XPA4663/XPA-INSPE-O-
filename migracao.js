/* ======================= v5.8 (05/12/2026) – MUDANÇA DE ENDEREÇO DO APP =======================
   O app passa do GitHub Pages para o site da XPA: https://www.xpaengenharia.com.br/app/
   - No endereço antigo (github.io): aparece uma faixa "O app mudou de endereço". O botão só libera
     quando não há nada pendente de sincronizar com a nuvem; ele leva as configurações deste aparelho
     (chave do app, nome no relatório, modelos de escopo, clientes cadastrados, conta do Drive) para o
     endereço novo, pela parte "#" do link, que não é enviada a nenhum servidor.
   - No endereço novo: lê essas configurações, grava neste aparelho e apaga o "#" da barra de endereço.
   Os trabalhos e fotos voltam sozinhos pela conta (nuvem) ao entrar com o mesmo e-mail. */
(function(){
const NOVO='https://www.xpaengenharia.com.br/app/';
const CHAVES=['xpa_area_cliente','xpa_meu_nome','xpa_last_email','xpa-fsc-drive-auto','xpa-drive-conta','xpa-fsc-modelos','xpa-clientes-extras'];
const b64e=(s)=>btoa(unescape(encodeURIComponent(s))), b64d=(s)=>decodeURIComponent(escape(atob(s)));

/* ---- endereço novo: importa as configurações ---- */
try{ const m=/^#migrar=([A-Za-z0-9+/=_-]+)$/.exec(location.hash||'');
  if(m){ const o=JSON.parse(b64d(m[1].replace(/-/g,'+').replace(/_/g,'/'))); let n=0;
    for(const k of CHAVES){ if(typeof o[k]==='string'&&!localStorage.getItem(k)){ localStorage.setItem(k,o[k]); n++; } }
    history.replaceState(null,'',location.pathname+location.search);
    window.__XPA_MIGROU=n; setTimeout(()=>{ try{ toast(`Configurações trazidas do endereço antigo (${n}). Entre com o seu e-mail e senha.`); }catch(e){} },1500); }
}catch(e){ try{ history.replaceState(null,'',location.pathname+location.search); }catch(_){} }

/* ---- endereço antigo: faixa de aviso ---- */
if(!/github\.io$/i.test(location.hostname)) return;
const st=document.createElement('style'); st.textContent=`#xpa-mig{position:fixed;left:8px;right:8px;bottom:84px;z-index:50;background:#0A1733;color:#fff;border-top:3px solid #F4B400;border-radius:10px;padding:10px 12px;box-shadow:0 4px 18px rgba(0,0,0,.3);font-size:13.5px}
#xpa-mig b{color:#F4B400}#xpa-mig button{margin-top:8px;width:100%;background:#F4B400;color:#0A1733;border:0;border-radius:8px;padding:10px;font-weight:bold;font-size:14px}#xpa-mig button:disabled{opacity:.55}`;
document.head.appendChild(st);
const el=document.createElement('div'); el.id='xpa-mig'; document.body.appendChild(el);
function pacote(){ const o={}; for(const k of CHAVES){ try{ const v=localStorage.getItem(k); if(v!==null) o[k]=v; }catch(e){} } return b64e(JSON.stringify(o)).replace(/\+/g,'-').replace(/\//g,'_'); }
function atualizar(){
  const pend=(typeof PENDING!=='undefined')?PENDING:0, on=navigator.onLine!==false;
  const ok=on&&!pend;
  el.innerHTML=`📍 <b>O app mudou de endereço.</b> A partir de agora use <b>www.xpaengenharia.com.br/app</b> e instale o atalho novo.
    ${pend?`<br>⏳ Aguarde: ${pend} item(ns) ainda sincronizando com a nuvem…`:(!on?'<br>📴 Conecte-se à internet para mudar.':'<br>✓ Tudo sincronizado.')}
    <button id="xpa-mig-go" ${ok?'':'disabled'}>Abrir o app no endereço novo</button>`;
  const b=document.getElementById('xpa-mig-go'); if(b) b.onclick=()=>{ location.href=NOVO+'#migrar='+pacote(); };
}
atualizar(); setInterval(atualizar,2000);
})();
