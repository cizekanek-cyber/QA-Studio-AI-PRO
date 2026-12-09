/* QA Studio AI PRO | One Editor UI: one scene canvas, inline asset libraries.
   Reuses existing rendering/exporting engines; unfinished AI generation remains disabled.
*/
(()=>{'use strict';
if(document.getElementById('qaUnifiedTools'))return;
function init(){
 const scene=document.getElementById('qaSceneLib');
 const nav=document.querySelector('.nav');
 const oldGallery=document.getElementById('qaGalleryPanel');
 const cutouts=document.getElementById('qaCutoutPanel');
 const funny=document.getElementById('qaFunnyPanel');
 const engineBtn=nav?.querySelector('[data-tab="qaSceneLib"]');
 const layout=scene?.querySelector('.qsl-layout');
 const gallery=scene?.querySelector('.qsl-gallery');
 const editor=scene?.querySelector('.qsl-editor');
 if(!scene||!nav||!layout||!gallery||!editor||!oldGallery||!cutouts||!funny||!engineBtn)return false;
 const oldEngineOpen=engineBtn.onclick;
 const style=document.createElement('style');style.textContent=`
 #qaSceneLib{max-width:1280px;margin:auto;padding:12px}
 #qaSceneLib .qsl-layout{display:flex!important;flex-direction:column!important;gap:12px!important}
 #qaSceneLib .qsl-editor{position:static!important;order:-1!important;width:100%!important}
 #qaSceneLib .qsl-gallery{order:2!important;min-width:0!important}
 #qaSceneLib #qaUnifiedTools{border:1px solid #665c9a;border-radius:18px;padding:15px;background:linear-gradient(125deg,#211b3b,#101c30);margin:4px 0 12px}
 #qaUnifiedTools h2{margin:0 0 7px;font-size:22px}
 #qaUnifiedTools p{margin:0 0 12px;color:#bfcbe0;font-size:13px}
 #qaUnifiedTools .quTabs{display:flex;gap:7px;flex-wrap:wrap}#qaUnifiedTools .qaPhotoVideoSwitch{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:0 0 12px}#qaUnifiedTools .qaPhotoVideoSwitch button{border:1px solid #8f75bc;border-radius:12px;padding:12px 8px;background:#23193e;color:#fff;font-weight:700;cursor:pointer}#qaUnifiedTools .qaPhotoVideoSwitch button[aria-pressed=true]{background:#6b3caa;border-color:#d6b8ff;box-shadow:0 0 0 1px #d6b8ff55}
 #qaUnifiedTools .quTabs button{border:1px solid #514f7c;border-radius:11px;padding:10px;background:#202b46;color:#fff;font:inherit;cursor:pointer}
 #qaUnifiedTools .quTabs button[aria-pressed="true"]{background:#62419b;border-color:#c09fff}
 #qaSceneLib [data-qu-drawer]{margin-top:12px}
 #qaSceneLib [data-qu-drawer][hidden]{display:none!important}
 #qaUnifiedTools .quHint{font-size:12px;color:#bfdbfe;background:#172e50;border:1px solid #416da5;border-radius:8px;padding:8px;margin-top:11px}
 #qaSceneLib .qsl-layout .qsl-editor>canvas{max-height:60vh;object-fit:contain}
 #qaSceneLib .qsl-editor .qsl-row{gap:7px}
 #qaSceneLib .qsl-gallery{display:none}
 #qaUnifiedTools .quTabs button[data-qa-editor-mode="funny"]{display:none}
 #qaUnifiedTools .quTabs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr))}
 #qaSceneLib:not(.qu-backgrounds) .qsl-toolbar{display:none!important}
 #qaSceneLib.qu-backgrounds .qsl-gallery{display:block}
 #qaSceneLib.qu-preparation .qsl-layout,#qaSceneLib.qu-preparation .qsl-toolbar{display:none!important}
 #qaSceneLib.qu-preparation #qaUnifiedDrawer{display:block!important}
 #qaSceneLib #qaCutoutPanel,#qaSceneLib #qaGalleryPanel,#qaSceneLib #qaFunnyPanel{max-width:100%!important;margin:0!important}
 #qaSceneLib #qaGalleryPanel .qagDetail{position:static}
 @media(max-width:600px){#qaSceneLib{padding:8px}#qaUnifiedTools .quTabs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr))}#qaUnifiedTools .quTabs button{font-size:11px;padding:8px 3px;min-width:0;overflow-wrap:anywhere}#qaSceneLib .qsl-layout .qsl-editor>canvas{max-height:42vh}}
 `;document.head.append(style);
 const wrap=document.createElement('div');wrap.id='qaUnifiedTools';wrap.innerHTML=`<h2>🎬 Jeden editor pro všechno</h2><p>Vyber pozadí, přidej samostatnou průhlednou postavu nebo zvíře, uprav vrstvy a exportuj ze stejného plátna.</p><div class="quTabs" role="group" aria-label="Knihovna hlavního editoru"></div><div class="quHint" id="quHint"></div>`;
 scene.insertBefore(wrap,layout);
 const bottom=editor.querySelector('.qsl-bottom');if(bottom){const rows=[...bottom.querySelectorAll(':scope > .qsl-row')];const uploads=document.createElement('div');uploads.id='qaSceneUploads';uploads.style.cssText='display:grid;gap:5px;margin:8px 0';for(const row of rows.slice(0,2))uploads.append(row);editor.querySelector('#qslCanvas')?.insertAdjacentElement('beforebegin',uploads);const details=document.createElement('details');const summary=document.createElement('summary');summary.textContent='Další úpravy / More controls';details.append(summary);for(const node of [...editor.querySelectorAll(':scope > .qsl-tools,:scope > .qsl-sub,:scope > #qslEffects')])details.append(node);bottom.before(details);}
 const groups=document.createElement('div');groups.className='qaSceneGroups';
 function section(label,nodes){if(!nodes.length)return;const d=document.createElement('details');d.className='qaSceneAccordion';const title=document.createElement('summary');title.textContent=label;d.append(title,...nodes);groups.append(d);d.addEventListener('toggle',()=>{if(d.open)for(const other of groups.children)if(other!==d)other.open=false;});}
 const uploadsNode=editor.querySelector('#qaSceneUploads');if(uploadsNode)section('Import médií / Media import',[uploadsNode]);
 const bottomNode=editor.querySelector('.qsl-bottom');const more=[...editor.children].filter(n=>n.tagName==='DETAILS');for(const d of more){const nodes=[...d.children].filter(n=>n.tagName!=='SUMMARY');section('Pohyb a efekty / Motion & effects',nodes);d.remove();}
 if(bottomNode){const nodes=[...bottomNode.children];let buckets=[[],[],[]];for(const n of nodes){const txt=n.textContent||'';const i=/export|webm|json|licenc/i.test(txt)?1:/zdarma|fotografie|PRO\/VIP/i.test(txt)?2:0;buckets[i].push(n);}section('Vrstvy a text / Layers & text',buckets[0]);section('Export a licence / Export & licence',buckets[1]);section('Informace / Information',buckets[2]);bottomNode.remove();}
 section('Další nastavení / Settings',[...editor.children].filter(n=>n.id!=='qslCanvas'&&!['H2','H3','CANVAS'].includes(n.tagName)));editor.append(groups);
 const compactCss=document.createElement('style');compactCss.textContent=`
 #qaSceneLib .qaSceneGroups{display:grid;gap:5px}
 #qaSceneLib .qaSceneAccordion{border:1px solid #38333c!important;border-radius:8px!important;padding:3px 7px!important;margin:0!important;background:#17161b!important;box-shadow:none!important}
 #qaSceneLib .qaSceneAccordion summary{cursor:pointer;padding:9px 4px;font-size:13px;color:#e5c995}
 #qaSceneLib .qaSceneAccordion button{min-height:32px!important;padding:5px 8px!important;font-size:12px!important;background:#242229!important;box-shadow:none!important;border:1px solid #51483b!important;border-radius:7px!important}
 #qaSceneLib .qaSceneAccordion input,#qaSceneLib .qaSceneAccordion select{font-size:12px!important;padding:5px!important}
 #qaSceneLib .qaSceneAccordion p{font-size:12px!important}
 #qaSceneLib .qaSceneAccordion .qsl-row{gap:4px!important}
 #qaSceneLib #qaUnderVideoTools,#qaSceneLib .qsl-editor{box-shadow:none!important;border:0!important;padding:5px!important;background:#111116!important}
 #qaSceneLib .qaSelectedToolFold,#qaSceneLib .qpTimelineFold{border:1px solid #38333c!important;box-shadow:none!important;background:#17161b!important}
 `;document.head.append(compactCss);
 const persistentStyle=document.createElement('style');persistentStyle.textContent='#qaSceneLib.qu-preparation .qsl-layout{display:flex!important}#qaSceneLib.qu-preparation .qsl-editor{display:block!important}#qaSceneLib.qu-preparation:not(.qu-backgrounds) .qsl-gallery{display:none!important}#qaSceneLib.qu-preparation .qsl-toolbar{display:none!important}#qaSceneLib.qu-preparation .qsl-editor{max-width:100%}';document.head.append(persistentStyle);const dock=document.createElement('div');dock.id='qaUnifiedDrawer';scene.insertBefore(dock,layout);
 const targets={living:oldGallery,funny:funny};
 for(const [k,element] of Object.entries(targets)){const box=document.createElement('div');box.dataset.quDrawer=k;box.hidden=true;dock.append(box);element.classList.remove('tab');element.classList.remove('active');box.append(element)}
 const modes=[
 ['backgrounds','🏞️ Pozadí / Background','Vyber čisté prostředí ze scén. U fotografických podkladů ověř, že neobsahují postavy.'],
 ['objects','🐾 Postavy / Characters','Skutečně průhledné PNG/WebP lze vložit jako samostatné vrstvy.'],
 ['living','🧑 Lidé a tvorové','Fotografické předlohy mohou mít vlastní původní pozadí. Nejde automaticky o vyříznuté PNG.'],
 ['funny','👽 Funny šablony','Vyber scénu a pomocí „Použít v editoru“ ji přenes na hlavní plátno. Import zatím spojuje motiv do jednoho obrázku.'],
 ['image','🖼️ Úprava fotografií / Photo editing','Local image preparation / Lokální příprava obrázků'],
 ['sound','🎧 Úprava zvuku / Audio editing','Local sound preparation / Lokální příprava zvuku'],
 ['voice','🎙️ Hlas a dabing / Voice and narration','Device speech preview and recording effects / Poslech hlasu a úprava nahrávek'],
 ['video','🎞️ Úprava videa / Video editing','Shared timeline / Společná časová osa'],
 ['motion','🎬 2D pohyb fotografie / 2D photo motion','Lokální pohyb kamery a 2D efekty. AI generování není připojeno. / Local camera motion and 2D effects. AI generation is not connected.'],
 ['editor','▶ Scéna / Scene','Uprav obsah na plátně, přidej text, počasí, vlastní PNG a exportuj.']
 ];
 const quickSwitch=document.createElement('div');quickSwitch.className='qaPhotoVideoSwitch';quickSwitch.setAttribute('role','group');quickSwitch.setAttribute('aria-label','Režim úprav / Editing mode');quickSwitch.innerHTML='<button type="button" data-quick-mode="image">🖼️ Foto úpravy</button><button type="button" data-quick-mode="video">🎞️ Video úpravy</button>';wrap.prepend(quickSwitch);const quickButtons=[...quickSwitch.querySelectorAll('button')];for(const b of quickButtons)b.onclick=()=>open(b.dataset.quickMode);
const tabs=wrap.querySelector('.quTabs');
 const quBtns={};
 for(const [key,text] of modes){const b=document.createElement('button');b.type='button';b.dataset.qaEditorMode=key;b.textContent=text;b.onclick=()=>open(key);b.setAttribute('aria-pressed','false');tabs.append(b);quBtns[key]=b;}
 function showEditor(){if(scene.classList.contains('qaEmbeddedHomeEditor')){const home=document.getElementById('qaWelcome');document.querySelectorAll('.tab').forEach(x=>x.classList.toggle('active',x===home));scene.classList.add('active');scene.hidden=false;nav.querySelectorAll('button[data-tab]').forEach(x=>x.classList.toggle('active',x.dataset.tab==='qaWelcome'));return;}if(typeof oldEngineOpen==='function')oldEngineOpen.call(engineBtn);else{document.querySelectorAll('.tab').forEach(x=>x.classList.toggle('active',x===scene));nav.querySelectorAll('button').forEach(x=>x.classList.toggle('active',x===engineBtn))}}
 let accessRequest=0;
 async function open(mode){const request=++accessRequest;if(!quBtns[mode])mode='editor';if(['editor','backgrounds','objects','image','sound','voice','video','motion','living','funny'].includes(mode)){wrap.querySelector('#quHint').textContent='Ověřuji přístup / Checking access…';let allowed=false,authNeeded=false;if(mode==='voice'){try{if(!window.QAVoiceAccess)throw Error('voice_access_unavailable');await window.QAVoiceAccess.status();allowed=true}catch(e){authNeeded=e?.code==='authentication_required';allowed=await window.qaCheckEditorAccess?.()===true}}else allowed=await window.qaCheckEditorAccess?.()===true;if(request!==accessRequest)return;if(!allowed){if(mode==='voice'&&!authNeeded){wrap.querySelector('#quHint').textContent='Ověření hlasového studia není dostupné. / Voice access is unavailable.';return}wrap.querySelector('#quHint').textContent=authNeeded?'Přihlas se pro hlasové studio / Sign in for voice studio':'Vyžaduje aktivní licenci / Active license required';nav.querySelector(authNeeded?'[data-tab="qaAccountPanel"]':'[data-tab="qaPlansPanel"]')?.click();return}}if(!scene.classList.contains('active'))showEditor();scene.dataset.qaEditorMode=mode;if(typeof document.querySelectorAll==='function'){for(const b of document.querySelectorAll('#qaUnifiedTools .qaPhotoVideoSwitch button'))b.setAttribute('aria-pressed',String(b.dataset.quickMode===mode));}scene.classList.remove('qaFullPhotoLibrary');scene.classList.add('qu-preparation');scene.classList.toggle('qu-backgrounds',mode==='backgrounds');const under=document.getElementById('qaUnderVideoTools');if(under){const three=under.querySelector('#qa3DPanel');if(three)three.hidden=true;if(layout.parentElement!==under)under.append(layout);layout.hidden=false;if(mode==='objects'){if(cutouts.parentElement!==under)under.append(cutouts);cutouts.classList.add('active');cutouts.hidden=false}else{cutouts.hidden=false;if(cutouts.parentElement===under){scene.parentElement.append(cutouts);cutouts.classList.remove('active')}}}for(const [k,d] of Object.entries(targets)){const panel=d.parentElement;panel.hidden=k!==mode;d.classList.toggle('active',k===mode)}for(const [k,b] of Object.entries(quBtns))b.setAttribute('aria-pressed',String(k===mode));wrap.querySelector('#quHint').textContent=modes.find(x=>x[0]===mode)[2];window.dispatchEvent(new CustomEvent('qa:motion-mode',{detail:mode}));if(mode==='objects'||mode==='backgrounds'){document.querySelector('#qaUnderVideoTools')?.scrollIntoView({block:'nearest'});}}
 window.qaOpenEditorMode=mode=>{if(!quBtns[mode])return false;open(mode);return true};
 window.qaOpenMotionStudio=()=>window.qaOpenEditorMode('motion');
 window.qaOpenPhotoLibrary=async()=>{await open('backgrounds');if(scene.dataset.qaEditorMode!=='backgrounds'||!scene.classList.contains('active'))return;scene.classList.add('qaFullPhotoLibrary');const first=scene.querySelector('#qslCategories button[data-cat="all"]');first?.click()};engineBtn.onclick=()=>open('editor');engineBtn.textContent='🎬 Editor';
 try{window.QAAuthCore?.createClient().auth.onAuthStateChange(event=>{if(event==='SIGNED_OUT'){accessRequest++;window.dispatchEvent(new CustomEvent('qa:motion-mode',{detail:'locked'}));if(scene.classList.contains('active'))nav.querySelector('[data-tab="qaAccountPanel"]')?.click()}})}catch{}
 const visibleTabs=new Set(['qaWelcome','qaSceneLib','saved','qaAccountPanel','qaPlansPanel','qaCutoutPanel','qaPromptPanel','qaExternalAi','qaSharedLibrary']);
 nav.querySelectorAll('button[data-tab]').forEach(b=>{if(!visibleTabs.has(b.dataset.tab)){b.hidden=true;b.style.display='none'}});
 const libraryButton=nav.querySelector('[data-tab="qaCutoutPanel"]');if(libraryButton){libraryButton.addEventListener('click',()=>{if(cutouts.parentElement===document.getElementById('qaUnderVideoTools'))scene.parentElement.append(cutouts)},true);libraryButton.hidden=false;libraryButton.style.display='';libraryButton.textContent='▦ Knihovna PNG'}
 const saved=nav.querySelector('[data-tab="saved"]');if(saved)saved.textContent='📁 Moje projekty';
 const profile=nav.querySelector('[data-tab="qaAccountPanel"]');if(profile)profile.textContent='👤 Účet / PRO / VIP';

 for(const [tabId,mode] of [['qaGalleryPanel','living'],['qaFunnyPanel','funny'],['qaPeopleTab','objects'],['qaAnimalsTab','objects'],['qaObjectsTab','objects']]){const b=nav.querySelector('[data-tab="'+tabId+'"]');if(b){b.onclick=()=>open(mode);b.hidden=true;b.style.display='none'}}
 for(const id of ['qaGalleryPanel','qaFunnyPanel','qaPeopleTab','qaAnimalsTab','qaObjectsTab']){const b=nav.querySelector('[data-tab="'+id+'"]');if(b){b.hidden=true;b.style.display='none'}}
 // Legacy landing-page buttons may target former tabs; their handlers still work by opening a drawer.
 window.addEventListener('qa:open-funny',()=>{open('funny')});
 window.addEventListener('qa:open-gallery',()=>{open('living')});
 // The primary editor remains the only active scene canvas. Inner galleries are selectors, not editors.
 const head=scene.querySelector('.qsl-head h2');if(head)head.textContent='Profesionální editor obrázků a videí';
 const notes=scene.querySelector('.qsl-head .qsl-sub');if(notes)notes.textContent='Jedno plátno pro pozadí, postavy, objekty, text, efekty a export. Ukázky v knihovně; neomezené lokální úpravy v době platnosti licence PRO / VIP.';
 // Do not override the landing screen when late-loaded modules initialize.
 if(scene.classList.contains('active')){open('editor')}else{quBtns.editor.setAttribute('aria-pressed','true')}
 return true;
}
let tries=0;function tick(){if(init())return;if(++tries<24)setTimeout(tick,350);}tick();
})();
