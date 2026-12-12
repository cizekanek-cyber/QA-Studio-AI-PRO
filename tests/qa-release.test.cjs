'use strict';
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {test}=require('node:test');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const file=name=>fs.readFileSync(path.join(root,name),'utf8');

test('Every first-party JS module parses',()=>{
  const list=['qa-auth-core.js','qa-login.js','qa-account.js','qa-landing.js','qa-start.js','qa-plans.js','qa-animals.js','qa-cutouts.js','qa-funny.js','qa-gallery.js','qa-help.js','qa-i18n.js','qa-one-editor.js','qa-motion.js','qa-prep-studio.js','qa-pricing-fix.js','qa-social.js','qa-external-ai.js','qa-shared-library.js','sw.js'];
  for(const name of list)assert.doesNotThrow(()=>new vm.Script(file(name),{filename:name}),name);
});

test('All browser files use one active publishable key, not a secret key',()=>{
  const auth=file('qa-auth-core.js'),account=file('qa-account.js'),plans=file('qa-plans.js');
  const extract=s=>[...s.matchAll(/sb_publishable_[A-Za-z0-9_]+/g)].map(m=>m[0]);
  const keys=[...extract(auth),...extract(account),...extract(plans)];
  assert(keys.length>=3);
  assert.equal(new Set(keys).size,1,'Conflicting publishable keys will break login');
  for(const s of [auth,account,plans,file('qa-login.js')]){
    assert.doesNotMatch(s,/sk_live_[A-Za-z0-9]{10}|sb_secret_[A-Za-z0-9]+|service_role\s*[:=]\s*['"][A-Za-z0-9]/);
  }
});

test('Landing, login, account, worker and manifest are linked',()=>{
  const paths=['index.html','login.html','sw.js','manifest.webmanifest'];
  for(const p of paths)assert(fs.existsSync(path.join(root,p)),p);
  assert.match(file('qa-landing.js'),/login\.html/);
  assert.match(file('login.html'),/qa-auth-core\.js/);
  assert.match(file('login.html'),/qa-login\.js/);
  assert.match(file('index.html'),/qa-auth-core\.js/);
  assert.match(file('sw.js'),/'\.\/qa-auth-core\.js'/);
  assert.match(file('qa-plans.js'),/test_only|Testovací|testovací/i);
  assert.match(file('qa-login.js'),/SERVER_LIMIT_PAUSE/);
  const manifest=JSON.parse(file('manifest.webmanifest'));
  assert(manifest.name||manifest.short_name);
});

function clientWithMock(responder,hash=''){
  const calls=[],memory=new Map();
  const loc=new URL('https://cizekanek-cyber.github.io/QA-Studio-AI-PRO/login.html');
  const location={href:loc.href,origin:loc.origin,pathname:loc.pathname,search:'',hash};
  const store={getItem:k=>memory.get(k)||null,setItem:(k,v)=>memory.set(k,String(v)),removeItem:k=>memory.delete(k)};
  const fetch=async(url,opts={})=>{
    calls.push({url:String(url),method:opts.method||'GET',headers:opts.headers||{},body:opts.body||''});
    const {status=200,body={},headers={}}=await responder(new URL(url),opts);
    return new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json',...headers}});
  };
  const replaced=[];
  const scope={window:{},location,localStorage:store,history:{replaceState(...args){replaced.push(args)}},fetch,URL,URLSearchParams,AbortController,setTimeout,clearTimeout,Date,console};
  vm.runInNewContext(file('qa-auth-core.js'),scope,{timeout:3000});
  return {auth:scope.window.QAAuthCore.createClient().auth,calls,memory,replaced,scope};
}
const user={id:'test-customer',email:'customer@example.org'};
const session={access_token:'access-test-12345',refresh_token:'refresh-test-12345',expires_in:3600,user};
const ok=(body={})=>({status:200,body});

test('Password login persists server-issued session and validates /user',async()=>{
  const t=clientWithMock(async(url)=>{
    if(url.pathname.endsWith('/token'))return ok(session);
    if(url.pathname.endsWith('/user'))return ok(user);
    throw Error('Unexpected auth request '+url.pathname);
  });
  const login=await t.auth.signInWithPassword({email:user.email,password:'example-only-password'});
  assert.equal(login.error,null);
  assert.equal(login.data.session.access_token,session.access_token);
  const check=await t.auth.getUser();
  assert.equal(check.data.user.id,user.id);
  assert(t.calls.some(c=>c.url.includes('/auth/v1/token?grant_type=password')));
  assert(t.calls.some(c=>c.url.includes('/auth/v1/user')&&c.headers.Authorization==='Bearer '+session.access_token));
  assert(t.memory.has('sb-naxotlqvimewbfowxwmw-auth-token'));
});

test('Invalid password is rejected; no session granted',async()=>{
  const t=clientWithMock(async()=>({status:400,body:{code:'invalid_credentials',msg:'Invalid login credentials'}}));
  const result=await t.auth.signInWithPassword({email:user.email,password:'not-the-password'});
  assert.equal(result.error.code,'invalid_credentials');
  assert.equal(result.data.session,null);
  assert.equal(t.memory.has('sb-naxotlqvimewbfowxwmw-auth-token'),false);
});

test('Email rate limit is surfaced, not bypassed',async()=>{
  const t=clientWithMock(async()=>({status:429,body:{code:'over_email_send_rate_limit',msg:'email rate limit exceeded'},headers:{'retry-after':'60'}}));
  const result=await t.auth.resetPasswordForEmail(user.email,{redirectTo:'https://cizekanek-cyber.github.io/QA-Studio-AI-PRO/login.html'});
  assert.equal(result.error.status,429);
  assert.equal(result.error.code,'over_email_send_rate_limit');
});

test('Unsafe OAuth redirect is blocked',async()=>{
  const t=clientWithMock(async()=>ok());
  const result=await t.auth.signInWithOAuth({provider:'google',options:{redirectTo:'https://malicious.invalid/login',skipBrowserRedirect:true}});
  assert.equal(result.error.code,'unsafe_redirect');
  assert.equal(t.calls.length,0);
});

test('Recovery tokens become a session only after Supabase verification',async()=>{
  const t=clientWithMock(async(url,opts)=>{
    if(url.pathname.endsWith('/verify')){assert.equal(opts.method,'POST');return ok(session)}
    if(url.pathname.endsWith('/user')){if(opts.method==='PUT')return ok(user);return ok(user)}
    throw Error('Unexpected auth request '+url.pathname);
  });
  const verified=await t.auth.verifyOtp({token_hash:'example-test-token-hash',type:'recovery'});
  assert.equal(verified.error,null);
  const changed=await t.auth.updateUser({password:'example-stronger-password'});
  assert.equal(changed.error,null);
  assert.equal(changed.data.user.id,user.id);
  assert(t.calls.some(c=>c.url.endsWith('/auth/v1/user')&&c.method==='PUT'));
});


test('Email sign-in accurately distinguishes code email from Sign in link',()=>{
 const html=file('login.html'),login=file('qa-login.js');
 assert.match(html,/registerHint/);
 assert.match(login,/by\('codeType'\)\.value='signup'/);
 assert.match(login,/Sign in.*neobsahuje kód/);
 for(const fileName of ['supabase/email-templates/confirm-signup.html','supabase/email-templates/magic-link.html','supabase/email-templates/reset-password.html']){
  const template=file(fileName);
  assert.match(template,/\{\{ \.Token \}\}/);
  assert.doesNotMatch(template,/\{\{ \.ConfirmationURL \}\}/);
 }
});

test('PNG library has dedicated collection navigation and measured dimensions',()=>{const lib=file('qa-cutouts.js');assert.match(lib,/visible=70/);assert.match(lib,/qaOpenAssetLibrary/);assert.match(lib,/img.naturalWidth/);assert.match(lib,/img.naturalHeight/);assert.match(lib,/scifi/);assert.match(lib,/vanoce/);assert.match(lib,/efekty/);assert.match(file('qa-one-editor.js'),/targets=\{living:oldGallery,funny:funny\}/);assert.match(file('qa-design.css'),/qac-sidebar/)});

test('Full library exposes import actions and transitions to photos',()=>{const lib=file('qa-cutouts.js');assert.match(lib,/qacAdd/);assert.match(lib,/qacOwn/);assert.match(lib,/allAssets\(\)\.catch/);assert.match(file('qa-one-editor.js'),/window\.qaOpenPhotoLibrary/);assert.match(file('qa-landing.js'),/qaOpenTemplateCategory/)});

test('Reference dashboard contains responsive sidebar, tools and plan rail',()=>{const s=file('qa-landing.js');for(const token of ['qaHomeSidebar','qaHomeRail','qaHomeTool','qaHomeCollectionSearch','qaHomeFeatured'])assert(s.includes(token));assert.match(file('qa-design.css'),/qaHomeShell/);assert.match(s,/window\.qaOpenExternalAi\?\.\(kind\)/);const ai=file('qa-external-ai.js');assert.match(ai,/mount\('qaExternalAi','AI'\)/);assert.match(ai,/window\.qaOpenExternalAi=/);assert.match(ai,/noopener noreferrer/);assert.match(file('index.html'),/await loadModule\(ext\)/)});

test('Dashboard boot is ordered and beta redirects to the same release',()=>{const html=file('index.html');assert.match(html,/await loadModule\(landing\)/);assert.match(html,/await loadModule\(uni\)/);assert.match(html,/qaHomeShell/);assert.match(file('beta/index.html'),/location.replace\(target.href\)/);assert.match(file('sw.js'),/fetch\(req,\{cache:'no-cache'\}\)/)});

test('Modern shell removes legacy chrome and mobile menu is accessible',()=>{assert.match(file('qa-landing.js'),/qaModernShell/);assert.match(file('qa-landing.js'),/qaMobileMenu/);assert.match(file('qa-design.css'),/body\.qaModernShell>\.wrap>\.hero/);assert.match(file('qa-design.css'),/qaMenuExpanded/)});


test('Reference artwork, current cache and mobile dock ship together',()=>{const s=file('qa-landing.js');assert.match(s,/reference-fantasy\.webp/);assert(fs.existsSync(path.join(root,'assets/reference-fantasy.webp')));assert.match(s,/document\.body\.append\(mobile\)/);assert.match(file('qa-design.css'),/body>\.qaMobileDock/);const html=file('index.html'),beta=file('beta/index.html'),worker=file('sw.js');const css=html.match(/qa-design\.css\?v=([\w-]+)/);assert(css);assert(beta.includes('qa-design.css?v='+css[1]));const shared=html.match(/qa-shared-library\.js\?v=([\w-]+)/);assert(shared);assert(worker.includes("const VERSION='qa-shell-"+shared[1]+"'"));assert.match(worker,/'\.\/qa-shared-library\.js'/);assert.match(worker,/'\.\/qa-external-ai\.js'/);assert.match(worker,/key!==VERSION\)await caches\.delete\(key\)/)});


test('Home routes collections to the shared library and preserves separate background and PNG filters',()=>{const s=file('qa-landing.js'),lib=file('qa-shared-library.js'),html=file('index.html');assert.match(s,/window\.qaOpenTemplateCategory=id=>/);assert.match(s,/id==='backgrounds'\)\{window\.qaOpenSharedLibrary\?\.\('all','photos'\)/);assert.match(s,/window\.qaOpenSharedLibrary\?\.\(categoryMap\[id\]\|\|id\)/);assert.match(s,/qaOpenAssetLibrary/);assert.match(lib,/window\.qaOpenSharedLibrary=/);assert.match(lib,/\['cutouts','Průhledné objekty'/);assert.match(lib,/\['photos','Scény a pozadí'/);assert.match(lib,/kind:q\('qsKind'\)\.value/);assert.match(lib,/x\.kind==='cutouts'/);assert.match(lib,/qa:insert-template/);assert.match(lib,/qa:insert-cutout/);assert.match(html,/await loadModule\(lib\)/);assert(html.indexOf('await loadModule(lib)')<html.indexOf('await loadModule(landing)'));assert.match(file('qa-gallery.js'),/qaPortraitCatalog=\(\)=>\[\]/);assert.match(file('qa-animals.js'),/window\.qaPhotoCatalog/)});


test('Old category artwork is removed',()=>{for(const p of ['assets/gallery-animals.webp','assets/gallery-fantasy.webp','assets/qa-reference-covers.webp'])assert(!fs.existsSync(path.join(root,p)));assert.doesNotMatch(file('qa-landing.js'),/qaExactCategoryCover/)});


test('4K catalogue checks both source dimensions and offers full image preview',()=>{const a=file('qa-animals.js');assert.match(a,/Math\.max\(Number\(w\)\|\|0,Number\(h\)\|\|0\)>=3840/);assert.match(a,/!is4K\(img.width,img.height\)/);assert.match(a,/count4K\(cat.id\)>=50/);assert.match(a,/img.naturalWidth/);assert.match(a,/t.photoFull\|\|photoUrl/);assert.match(a,/Math\.min\(Number\(w\)\|\|0,Number\(h\)\|\|0\)>=2160/);assert.match(file('qa-one-editor.js'),/window\.qaOpenPhotoLibrary=/);assert.match(file('qa-cutouts.js'),/Original preview/);const lib=file('qa-shared-library.js');assert.match(lib,/resized\(img,3840,/);assert.match(lib,/original_width:img\.width,original_height:img\.height/);assert.match(lib,/x\.original_width/);assert.match(lib,/Upscaled files/)});

test('Motion Studio is mounted in the editor and uses honest local preview and manual AI handoff',()=>{const s=file('qa-motion.js'),u=file('qa-one-editor.js'),html=file('index.html');assert.match(u,/window\.qaOpenMotionStudio=/);assert.match(u,/qa:motion-mode/);assert.match(s,/captureStream\(30\)/);assert.match(s,/createObjectURL\(file\)/);assert.match(s,/direct AI generation is not connected yet/);assert.match(s,/noopener noreferrer/);assert.doesNotMatch(s,/\bfetch\s*\(/);assert(html.indexOf('await loadModule(uni)')<html.indexOf('await loadModule(motion)'));assert.match(file('sw.js'),/'\.\/qa-motion\.js'/)});

test('Free preparation tools share a local timeline and do not call paid APIs',()=>{const s=file('qa-prep-studio.js'),h=file('index.html'),m=file('qa-motion.js');assert.match(s,/shared timeline/i);assert.match(s,/decodeAudioData/);assert.match(s,/SpeechSynthesisUtterance/);assert.match(s,/qa:motion-import/);assert.match(m,/qa:motion-import/);assert.match(s,/api\.mymemory\.translated\.net/);assert.doesNotMatch(s,/supabase\.functions\.invoke\(['\"](?:generate|billing)/);assert(h.indexOf('await loadModule(motion)')<h.indexOf('await loadModule(prep)'));assert.match(file('sw.js'),/'\.\/qa-prep-studio\.js'/)});

test('Dashboard opens named local preparation tools instead of obsolete indexes or external AI',()=>{const landing=file('qa-landing.js'),unified=file('qa-one-editor.js');const route=landing.match(/function go\(mode\)\{[^\n]+/)[0];const opened=[];const sandbox={editorTab:x=>opened.push(x),openAi:x=>opened.push('external:'+x)};vm.runInNewContext(route+';for(const m of ["animation","image","voice","video","music","editor","living","funny","ai"])go(m)',sandbox);assert.deepEqual(opened,['editor','image','voice','video','sound','editor','living','funny','external:ai']);assert.match(unified,/window\.qaOpenEditorMode=mode=>/);assert.match(unified,/dataset\.qaEditorMode=mode/);assert.match(file('index.html'),/get\('studio'\)/)});

test('Scene motion updates transforms, offers articulated demo and shares export renderer',()=>{const src=file('qa-animals.js');assert.match(src,/function drawDemo/);assert.match(src,/motionPose\(item,ms\)/);assert.match(src,/qaPlayScene/);assert.match(src,/limit=sceneDuration\*1000/);const fn=src.slice(src.indexOf('function motionPose('),src.indexOf('function drawDemo('));const p=vm.runInNewContext(fn+';[motionPose({motion:"still"},500),motionPose({motion:"jump"},500),motionPose({motion:"walk"},500)]');assert.equal(p[0].dy,0);assert(p[1].dy<0);assert.notEqual(p[2].dx,0)});

test('Library import has a direct entry and owner sign-in fallback',()=>{assert.match(file('index.html'),/requested==='library'/);assert.match(file('qa-shared-library.js'),/qsSignIn/);assert.match(file('qa-shared-library.js'),/page\.is_admin/)});
test('Installable PWA includes sized PNG icons and install prompt',()=>{const m=JSON.parse(file('manifest.webmanifest'));assert.equal(m.display,'standalone');for(const n of [192,512])assert(m.icons.some(x=>x.sizes===n+'x'+n&&x.type==='image/png'));assert.match(file('qa-install.js'),/beforeinstallprompt/);assert.match(file('index.html'),/qa-install\.js/);assert.match(file('sw.js'),/qa-install\.js/)});
test('Owner upload can recover retained ZIP and skip confirmed assets',()=>{const s=file('qa-shared-library.js');assert.match(s,/indexedDB\.open\('qa-library-import'/);assert.match(s,/pendingAction\('readwrite',uid,file\)/);assert.match(s,/known\.has\(x\.id\)/);assert.match(s,/currentOwner\(\)!==uid/);assert.match(s,/qsResume/)});

test('Voice DSP processes recording pitch and tempo and exports effects locally',()=>{const s=file('qa-prep-studio.js');const fn=s.slice(s.indexOf('function voiceDSP('),s.indexOf('let tries=0;'));const out=vm.runInNewContext('const clamp=(v,a,b)=>Math.min(b,Math.max(a,Number(v)||0));'+fn+';const input=Float32Array.from({length:3200},(_,i)=>.3*Math.sin(2*Math.PI*200*i/32000));[voiceDSP(input,32000,0,1,"none",0,1),voiceDSP(input,32000,7,1,"robot",1,1),voiceDSP(input,32000,0,.8,"none",0,1)]');assert.equal(out[0].data.length,3200);assert.equal(out[1].data.length,3200);assert.equal(out[2].data.length,4000);assert(out[1].data.every(Number.isFinite));assert(out[1].data.some((v,i)=>Math.abs(v-out[0].data[i])>.03));assert.match(s,/qa-edited-voice\.wav/);assert.match(s,/addFile\('voice',wav\(s\)/)});

test('Editor entry checks server license and microphone is explicitly requested',()=>{assert.match(file('qa-one-editor.js'),/await window\.qaCheckEditorAccess/);assert.match(file('qa-plans.js'),/a\.editor_active===true/);assert.match(file('qa-prep-studio.js'),/getUserMedia\(\{audio:true\}\)/);assert.match(file('index.html'),/allow="web-share; microphone(?:;[^"]*)?"/)});
require('node:test')('native branding works before any asset downloads and falls back on error',()=>{
 const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
 const window={},document={createElement(tag){return {tag,style:{},children:[],append(...items){this.children.push(...items)},addEventListener(type,fn){this[type]=fn},classList:{add(){}}}}};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'..','qa-branding-art.js'),'utf8'),{window,document,localStorage:{getItem:()=>null},navigator:{language:'en'},Promise});
 for(const lang of ['cs','en','de','fr','es','it','ru','xx']){
  const art=window.qaBrandingElement('hero',lang),[img,caption]=art.children;
  assert.equal(img.src,'./assets/branding/hero.webp');assert.ok(caption.children[0].textContent);assert.equal(caption.hidden,lang==='cs');
  img.error();assert.equal(caption.hidden,false);
 }
 assert.equal(window.qaBrandingElement('unknown','en'),null);
 assert.ok(window.qaBrandingElement('plazi','cs'));
});

test('Homepage keeps all category cards in one collapsed library',()=>{
  const landing=file('qa-landing.js');
  assert.match(landing,/libraryFold=document\.createElement\('details'\)/);
  assert.match(landing,/libraryFold\.append\(librarySummary,coll\)/);
  assert.match(landing,/coll\.querySelectorAll\('\.qaShowcase \[data-collection\]'\)\.forEach\(card=>\{card\.hidden=false/);
  assert.match(landing,/showAll\.hidden=true/);
  assert.match(landing,/belowFold=document\.createElement\('details'\)/);
});
test('Editor provides blank empty stage and local media recovery',()=>{
  const prep=file('qa-prep-studio.js');
  assert.match(prep,/qaBrandPlaceholder\.innerHTML=/);
  assert.match(prep,/qaBrandPlaceholder\.hidden=true; \/\/ No advertising/);
  assert.match(prep,/qaClearMedia\.onclick/);
  assert.doesNotMatch(prep,/store\.delete\('background'\)|store\.delete\('timeline'\)/);
  assert.match(file('qa-animals.js'),/let effects=\[\]/);
  assert.doesNotMatch(file('qa-animals.js'),/syncEffects\(\);renderCards\(\);loadBg\(selected\)/);
  assert.doesNotMatch(prep,/qaBrandPlaceholder\.src='\.\/assets\/branding\/hero\.webp'/);
  assert(fs.existsSync(path.join(root,'assets/branding/hero.webp')));
  assert.match(prep,/await qaRestoreBackground\(\);await qaRestoreClips\(\)/);
  assert.doesNotMatch(prep,/function qaSaveClips\(|function qaSaveBackground\(/);
  assert.doesNotMatch(prep,/qaScheduleClipsSave\(\)|transaction\('media','readwrite'\)/);
  assert.match(prep,/qaDownloadBackground\.onclick/);
});

test('Motion studio includes local 2D arm movement and controls',()=>{
 const motion=file('qa-motion.js');
 assert.match(motion,/value="arms"/);
 assert.match(motion,/s\.object==='arms'/);
 assert.match(motion,/qmStrength/);
 assert.match(motion,/qmSpeed/);
 assert.match(motion,/qmExport/);
 assert.match(motion,/id="qmNatural"/);
 assert.match(motion,/id="qmNaturalValue"/);
 assert.match(motion,/natural:Number\(q\('qmNatural'\)\.value\)\/100/);
 assert.match(motion,/qmStrength','qmSpeed','qmNatural'/);
 assert.match(motion,/s\.strength\*\(1-\.7\*s\.natural\)/);
});

test('Library template insertion targets the embedded editor without legacy tab navigation',()=>{
 const lib=file('qa-shared-library.js');
 assert.match(lib,/qa:insert-template/);
 assert.match(lib,/qa:insert-cutout/);
 const prep=file('qa-prep-studio.js');
 assert.match(prep,/addEventListener\('qa:insert-template'/);
 assert.match(prep,/addEventListener\('qa:insert-cutout'/);
 assert.match(lib,/qaSceneLib'\)\?\.scrollIntoView/);
});
test('Editor exposes direct photo and video editing switches',()=>{
 const ui=file('qa-one-editor.js');
 assert.match(ui,/qaPhotoVideoSwitch/);
 assert.match(ui,/data-quick-mode="image"/);
 assert.match(ui,/data-quick-mode="video"/);
 assert.match(ui,/quickButtons\)b\.onclick=\(\)=>open\(b\.dataset\.quickMode\)/);
});

test('Creator tools keep the free path local and require a server decision for VIP designs',()=>{
 const ui=file('qa-creator-tools.js'),html=file('index.html'),sw=file('sw.js'),editor=file('qa-prep-studio.js');
 assert.match(ui,/function paint\(canvas,format,recipe,image,title\)/);
 assert.match(ui,/\['9:16','1:1','16:9'\]|tag:'9:16'[\s\S]*tag:'1:1'[\s\S]*tag:'16:9'/);
 assert.match(ui,/firefly\.adobe\.com\/generate\/video/);
 assert.match(ui,/target:'_blank',rel:'noopener noreferrer'/);
 assert.match(ui,/qa-photo-template-access/);
 assert.match(ui,/Authorization:'Bearer '\+data\.session\.access_token/);
 assert.match(editor,/addFile\('video',file,file\.name,undefined,start\)/);
 assert.match(html,/await loadModule\(creator\)/);
 assert.match(sw,/'\.\/qa-creator-tools\.js'/);
});

test('VIP launch previews one recurring 100 CZK offer and routes checkout through the server',()=>{
 const plans=file('qa-plans.js'),landing=file('qa-landing.js'),terms=file('licenses.html');
 assert.match(plans,/const offers=\[\["editor_month",30,100\]\]/);
 assert.match(plans,/automaticky obnovuje každý měsíc do zrušení/);
 assert.match(plans,/enabled_plans\?\.includes/);
 assert.match(landing,/const pricing=\[\{"key":"d30","days":30,"price":"100","id":"editor_month"\}\]/);
 assert.match(terms,/<td>QA Studio VIP<\/td><td>1 měsíc \/ month<\/td><td>100 Kč<\/td>/);
});


test('Returning from a live payment checks that specific server-verified purchase',()=>{
 const plans=file('qa-plans.js');
 const checkout=plans.slice(plans.indexOf('window.qaShowEditorCheckoutReturn='));
 assert.match(checkout,/action:'purchase_status',session_id:id/);
 assert.match(checkout,/a.state==='active'&&a.expires_at/);
 assert.doesNotMatch(checkout,/action:'status'/);
 assert.match(checkout,/a.state==='revoked'\|\|a.state==='expired'/);
});

test('A local preview background is shared with the scene exporter',()=>{
 const prep=file('qa-prep-studio.js'),scene=file('qa-animals.js');
 assert.match(prep,/new CustomEvent\('qa:scene-background',\{detail:file\}\)/);
 assert.match(scene,/addEventListener\('qa:scene-background'/);
 assert.match(scene,/photo=img;customBackground=true/);
 assert.match(prep,/\.qpStage:has\(>#qslCanvas\).*\.qaPreviewCutout/);
});


test('Direct editor fallback only advertises a single disabled legacy offer until fallback copy is migrated',()=>{
 const fallback=file('index-1.html'),entry=file('index.html');
 const pricing=fallback.match(/<section id="pricing"[\s\S]*?<\/section>/)?.[0];
 assert.ok(pricing);
 assert.match(pricing,/99 Kč <small>\/ 30 dní<\/small>/);
 assert.match(pricing,/Bez automatického prodlužování/);
 assert.match(pricing,/Veřejný prodej zatím není spuštěný/);
 assert.doesNotMatch(fallback,/(?:129|79|1 190) Kč|VÁNOČNÍ BALÍČEK/);
 assert.match(entry,/index-1\.html\?v=20261209-vip-monthly/);
});

test('Cutout translation preserves the distinct original-preview button',()=>{
 const cutouts=file('qa-cutouts.js'),i18n=file('qa-i18n.js');
 assert.match(cutouts,/button\.dataset\.qaCutoutInsert='true'/);
 assert.match(i18n,/\.qac-card button\[data-qa-cutout-insert\]/);
 assert.doesNotMatch(i18n,/\.qac-card button',t\.insert/);
});

test('Unified transport supports pause, scene playback and accessible effect toggles',()=>{const p=file('qa-prep-studio.js'),a=file('qa-animals.js');assert.match(p,/if\(running\)\{stop\(\);return\}/);assert.match(p,/qa:scene-transport/);assert.match(p,/qaModernControls/);assert.match(a,/function pausePreview\(/);assert.match(a,/qa:scene-state/);assert.doesNotMatch(a,/if\(effects.length>1\)effects=effects.filter/);assert.match(a,/setAttribute\('aria-pressed',String\(active\)\)/)});

test('Video frame actions are permanent Studio controls with safe browser fallbacks',()=>{
 const editor=file('qa-prep-studio.js'),html=file('index.html');
 assert.match(editor,/stage\.prepend\(qaVideoBar\)/);
 for(const id of ['qaVideoDownload','qaFrameCopy','qaFrameDownload','qaVideoPip']){
  assert.match(editor,new RegExp("q\\('"+id+"'\\)\\.onclick="));
 }
 assert.match(editor,/canvas\.getContext\('2d'\)\.drawImage\(player,0,0\)/);
 assert.match(editor,/await navigator\.clipboard\.write\(/);
 assert.match(editor,/document\.pictureInPictureEnabled/);
 assert.match(html,/clipboard-write; picture-in-picture/);
});

test('Approved editor layout ships responsively without deleting project content',()=>{
 const css=file('qa-final-layout.css'),index=file('index.html'),editor=file('qa-prep-studio.js'),library=file('qa-shared-library.js'),creator=file('qa-creator-tools.js');
 assert.match(index,/qa-final-layout\.css/);
 assert.match(css,/grid-template-columns:repeat\(4,minmax\(0,1fr\)\)/);
 assert.match(css,/@media\(min-width:950px\)/);
 assert.match(library,/createElement\('details'\);inline.id='qaInlineLibrary'/);
 assert.match(editor,/qaTimelinePreview\(d\)/);assert.match(editor,/media\.currentTime=frameTime/);
 assert.match(creator,/controls\.append\(importVideo,importPhoto,firefly/);
 assert.match(creator,/qa:creator-photo/);
 assert.match(editor,/toolFold\.append\(qaImportRow,qaReplace,qaReplaceInput,qaDownloadBackground,panel\)/);
});

test('Real timeline editing splits source offsets and exports locally with an optional PNG layer',()=>{
 const editor=file('qa-prep-studio.js'),renderer=file('qa-timeline-render.js'),html=file('index.html');
 // Load just the calculation; browser-only event bindings may follow it.
 const cutStart=editor.indexOf('function qaAtCut('),cutEnd=editor.indexOf('\n}',cutStart);
 assert.ok(cutStart>=0&&cutEnd>cutStart,'qaAtCut helper must be present');
 const split=editor.slice(cutStart,cutEnd+2);
 const cut=new Function('const qaMinCut=.2;'+split+';return qaAtCut')();
 assert.deepEqual(cut({ready:true,track:'video',start:2,len:5,offset:1},4),{first:2,second:3,start:4,offset:3});
 assert.deepEqual(cut({ready:true,track:'image',start:2,len:5,offset:1},4),{first:2,second:3,start:4,offset:0});
 assert.equal(cut({ready:false},4),null);
 assert.equal(cut({ready:true,track:'video',start:0,len:5,offset:0},.1),null);
 assert.match(html,/qa-timeline-render\.js/);
 assert.match(renderer,/canvas\.captureStream\(25\)/);
 assert.match(renderer,/createMediaElementSource/);
 assert.match(renderer,/for\(const a of overlays\)drawMotion\(ctx,a\.image,a\.x\*canvas\.width,a\.y\*canvas\.height,a\.w\*canvas\.width,a\.h\*canvas\.height,a\.motion,time,max\)/);
 assert.match(renderer,/await authorize\(\)!==true/);
 assert.doesNotMatch(renderer,/fetch\(/);
});

test('Quick mobile editing is reversible in memory and only the final video is offered for saving',()=>{
 const editor=file('qa-prep-studio.js'),renderer=file('qa-timeline-render.js');
 for(const id of ['qaCutOpen','qaTrimStart','qaTrimEnd','qaCutDelete','qaCutUndo','qaObjectDelete'])assert.match(editor,new RegExp("q\\('"+id+"'\\)\\.onclick="));
 assert.match(editor,/qaUndoStack\.pop\(\)/);
 assert.match(editor,/qaRippleClip\(clip,clip\.len/);
 assert.match(editor,/qaFinalDownload/);
 assert.doesNotMatch(editor,/Uložit projekt s médii|transaction\('media','readwrite'\)/);
 assert.match(renderer,/const formats=\['video\/mp4;codecs=avc1/);
});

test('Timeline recording prefers compatible MP4, falls back to WebM, and rejects unavailable encoding',()=>{
 const source=file('qa-timeline-render.js');
 const factory=new Function(source.slice(source.indexOf('const formats='),source.indexOf('async function render('))+';return createRecorder')();
 const calls=[];
 class Recorder{
  static isTypeSupported(type){return !type.includes('42001f');}
  constructor(_,options){calls.push(options.mimeType);if(options.mimeType.includes('avc1'))throw Error('Unsupported tracks');this.mimeType=options.mimeType;}
 }
 assert.equal(factory({},Recorder).mimeType,'video/webm;codecs=vp8,opus');
 assert.deepEqual(calls,['video/mp4;codecs=avc1,mp4a.40.2','video/webm;codecs=vp8,opus']);
 assert.throws(()=>factory({},class{static isTypeSupported(){return false;}}),{message:'format'});
 const editor=file('qa-prep-studio.js');
 assert.match(editor,/if\(exportKey!==qaMediaKey\(\)\)/);
 assert.match(editor,/if\(qaFinalExportUrl&&qaFinalExportKey!==qaMediaKey\(\)\)qaClearFinalDownload\(\)/);
});


test('Timeline PNG motion preserves static geometry and restores canvas transforms',()=>{
 const sandbox={window:{}};
 const source=file('qa-timeline-render.js');
 vm.runInNewContext(source.replace('window.QATimelineRender=Object.freeze({render,pose});','window.QATimelineRender=Object.freeze({render,pose,drawMotion});'),sandbox);
 const {drawMotion,pose}=sandbox.window.QATimelineRender;
 const calls=[],ctx={drawImage:(...a)=>calls.push(['drawImage',...a]),save:()=>calls.push(['save']),restore:()=>calls.push(['restore']),translate:(...a)=>calls.push(['translate',...a]),scale:(...a)=>calls.push(['scale',...a])};
 const png={naturalWidth:100,naturalHeight:50};
 drawMotion(ctx,png,10,20,200,200,'none',0,2);
 assert.deepEqual(calls,[['drawImage',png,10,70,200,100]]);
 calls.length=0;
 drawMotion(ctx,png,10,20,200,200,'zoom',2,2);
 assert.deepEqual(calls,[['save'],['translate',110,120],['scale',1.18,1.18],['drawImage',png,-100,-50,200,100],['restore']]);
 assert.equal(pose('left',0,2).x,.058);
 assert.equal(pose('left',2,2).x,-.058);
});
