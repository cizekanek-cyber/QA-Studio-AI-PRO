(()=>{'use strict';if(document.getElementById('qaPlansPanel'))return;const cs=()=>localStorage.getItem('qa-studio-language')==='cs',t=(a,b)=>cs()?a:b;const nav=document.querySelector('.nav');if(!nav)return;const mount=(id,label)=>{const button=document.createElement('button');button.type='button';button.dataset.tab=id;button.textContent=label;nav.append(button);const sec=document.createElement('section');sec.className='tab';sec.id=id;sec.style.cssText='max-width:1000px;margin:auto;padding:16px;color:#fff';(document.querySelector('.tab')?.parentElement||nav.parentElement).append(sec);button.onclick=()=>{document.querySelectorAll('.tab').forEach(x=>x.classList.toggle('active',x===sec));nav.querySelectorAll('button').forEach(x=>x.classList.toggle('active',x===button));window.scrollTo(0,0)};return {button,sec}};
const {button,sec}=mount('qaPlansPanel','QA Studio VIP');const offers=[["editor_month",30,100]];let rights=null,requestNo=0;
sec.innerHTML='<h1 id="qapTitle"></h1><p id="qapIntro"></p><div id="qapCards" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,160px),1fr));gap:12px"></div><p id="qapBalance" role="status"></p><label id="qapLabel" for="qapPack"></label> <select id="qapPack"></select> <button id="qaEditorBuy" disabled></button> <button id="qaEditorTestBuy" hidden></button> <button id="qapBalanceRefresh"></button> <button id="qapManage" type="button" hidden></button><p id="qaEditorAccess" role="status"></p><a id="qaEditorTestLink" target="_top" rel="noopener" hidden></a><p id="qapNote"></p><a href="./licenses.html" target="_top" id="qapTerms"></a>';
const q=id=>sec.querySelector('#'+id);for(const [id,days,price] of offers)q('qapPack').add(new Option(price+' Kč / měsíc',id));q('qapPack').value='editor_month';
function render(){button.textContent=t('◈ QA Studio VIP – ceník','◈ QA Studio VIP – pricing');q('qapTitle').textContent='QA Studio VIP';q('qapIntro').textContent=t('Celé QA Studio za 100 Kč měsíčně: vlastní nástroje editoru a VIP fotošablony. Předplatné se automaticky obnovuje každý měsíc do zrušení. Externí AI není součástí ceny.','QA Studio editing tools and VIP photo templates for CZK 100 per month. Subscription renews monthly until cancelled. External AI is not included.');q('qapLabel').textContent=t('Měsíční předplatné','Monthly subscription');q('qaEditorBuy').textContent=t('Předplatit VIP','Subscribe to VIP');q('qaEditorTestBuy').textContent=t('Starý test jednorázové licence (správce)','Legacy one-time test (admin)');q('qapManage').textContent=t('Spravovat nebo zrušit předplatné','Manage or cancel subscription');q('qapBalanceRefresh').textContent=t('Ověřit licenci','Check access');q('qaEditorTestLink').textContent=t('Pokračovat na Stripe','Continue to Stripe');q('qapTerms').textContent=t('Informace o licencích','License information');q('qapNote').textContent=t('Automatická měsíční obnova do zrušení. Lokální úpravy bez dalších poplatků; externí AI není zahrnuta. Integrované placené generování zatím není aktivní.','Automatic monthly renewal until cancelled. No per-edit local charges. External AI is excluded; integrated paid generation is not active yet.');q('qapCards').replaceChildren();for(const [id,d,p] of offers){const b=document.createElement('button');b.type='button';b.style.cssText='padding:20px;border:1px solid #8270a6;border-radius:14px;background:#222341;color:white;text-align:left';b.textContent=p+' Kč / '+t('měsíc','month');b.onclick=()=>{q('qapPack').value=id;sync()};q('qapCards').append(b)}sync()}
function sync(){q('qaEditorBuy').disabled=!rights?.enabled_plans?.includes(q('qapPack').value);q('qaEditorTestBuy').hidden=!rights?.test_available;q('qapManage').hidden=!rights?.subscription_manageable;}
async function call(body){const s=(await window.QAAuthCore.createClient().auth.getSession()).data.session;if(!s)throw Error(t('Přihlas se do účtu.','Sign in first.'));const r=await fetch('https://naxotlqvimewbfowxwmw.supabase.co/functions/v1/qa-editor-checkout',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+s.access_token,apikey:'sb_publishable_F4L1g58JH7TtFbt9P8xQkg__C8g71oL'},body:JSON.stringify(body)});const data=await r.json();if(!r.ok)throw Error(data.error||'Server '+r.status);return data}
window.qaCheckEditorAccess=async()=>{try{const a=await call({action:'status'});return a.is_admin===true||a.editor_active===true}catch{return false}};
async function status(){const n=++requestNo;rights=null;sync();try{const a=await call({action:'status'});if(n!==requestNo)return;rights=a;q('qapBalance').textContent=a.is_admin?t('Majitel: neomezený přístup','Owner: unlimited access'):a.editor_active?t('Licence je aktivní','License active'):t('Licence zatím není aktivní','No active license');if(a.editor_until)q('qapBalance').textContent+=' · '+new Date(a.editor_until).toLocaleString();q('qaEditorAccess').textContent=a.checkout_live?t('Vyber balíček','Choose a pass'):t('Ostrý prodej zatím není aktivní.','Live checkout is not active yet.');if(a.test_until)q('qaEditorAccess').textContent+=' · TEST: '+new Date(a.test_until).toLocaleString();}catch(e){if(n===requestNo)q('qapBalance').textContent=e.message}finally{sync()}}
async function buy(test){q('qaEditorTestLink').hidden=true;q('qaEditorBuy').disabled=true;q('qaEditorTestBuy').disabled=true;try{const r=await call({action:test?'test':'buy',plan:q('qapPack').value});if(r.test_only!==test||!String(r.url).startsWith('https://checkout.stripe.com/'))throw Error('Unexpected checkout mode');q('qaEditorTestLink').href=r.url;q('qaEditorTestLink').hidden=false;q('qaEditorAccess').textContent=test?t('Test: žádná skutečná platba.','Test: no real charge.'):t('Pokračuj na zabezpečený Stripe.','Continue to secure Stripe checkout.');}catch(e){q('qaEditorAccess').textContent=e.message}finally{q('qaEditorTestBuy').disabled=false;sync()}}
q('qapManage').onclick=async()=>{
 const b=q('qapManage');b.disabled=true;q('qaEditorTestLink').hidden=true;
 try{
  const {url}=await call({action:'portal'});
  if(new URL(url).origin!=='https://billing.stripe.com')throw Error('Unexpected Stripe portal');
  const link=q('qaEditorTestLink');link.href=url;link.hidden=false;link.focus();
  q('qaEditorAccess').textContent=t('Otevři Stripe pro změnu nebo zrušení předplatného.','Open Stripe to manage or cancel your subscription.');
 }catch(e){q('qaEditorAccess').textContent=e.message}finally{b.disabled=false}
};
q('qapPack').onchange=sync;q('qaEditorBuy').onclick=()=>buy(false);q('qaEditorTestBuy').onclick=()=>buy(true);q('qapBalanceRefresh').onclick=status;const old=button.onclick;button.onclick=()=>{old();status()};window.addEventListener('qa:language',render);window.addEventListener('qa:auth-ready',status);try{window.QAAuthCore.createClient().auth.onAuthStateChange(()=>status())}catch{}render();
const qp=new URLSearchParams(location.search);const id=qp.get('session_id');if(qp.get('editor_payment')==='success'&&/^cs_test_[A-Za-z0-9]+$/.test(id||'')){window.addEventListener('qa:auth-ready',async()=>{button.click();try{const r=await call({action:'verify_test',session_id:id});q('qaEditorAccess').textContent=r.verified?t('Testovací nákup ověřen.','Test purchase verified.'):t('Testovací platba nepotvrzena.','Test payment not confirmed.');}catch(e){q('qaEditorAccess').textContent=e.message}},{once:true})}
// Only the signed server entitlement can confirm access after live checkout.
window.qaShowEditorCheckoutReturn=async()=>{
 if(qp.get('editor_payment')==='cancel'){old();q('qaEditorAccess').textContent=t('Platba byla zrušena.','Payment cancelled.');return;}
 if(qp.get('editor_payment')!=='success'||!/^cs_live_[A-Za-z0-9]+$/.test(id||''))return;
 old();
 q('qaEditorAccess').textContent=t('Čekám na potvrzení platby od Stripe…','Waiting for Stripe confirmation…');
 try{
  for(const wait of [0,1000,2000,3000,4000]){
   if(wait)await new Promise(r=>setTimeout(r,wait));
   const a=await call({action:'purchase_status',session_id:id});
   if(a.state==='revoked'||a.state==='expired'){
    q('qaEditorAccess').textContent=a.state==='revoked'?t('Přístup z této platby už není platný.','Access from this payment was revoked.'):t('Platnost tohoto přístupu už skončila.','This pass has expired.');
    return;
   }
   if(a.state==='active'&&a.expires_at){
    q('qapBalance').textContent=t('Přístup je aktivní do ','Access is active until ')+new Date(a.expires_at).toLocaleString();
    q('qaEditorAccess').textContent=t('Přístup je připravený. Vrať se do editoru.','Access is ready. Return to the editor.');
    return;
   }
  }
  q('qaEditorAccess').textContent=t('Přístup zatím není potvrzený. Za chvíli klikni na Ověřit licenci.','Access is not confirmed yet. Try Check access shortly.');
 }catch{q('qaEditorAccess').textContent=t('Stav přístupu se nepodařilo načíst. Přihlas se a klikni na Ověřit licenci.','Could not check access. Sign in, then select Check access.');}
};

})();
