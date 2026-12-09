// Real browser smoke test for the detached voice controls and complete editor mount.
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {spawnSync}=require('node:child_process');
test('mobile editor fully mounts and voice controls are connected',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'qa-browser-'));
 try{
  for(const name of ['qa-prep-studio.js','qa-locale-core.js'])fs.copyFileSync(path.join(__dirname,'..',name),path.join(dir,name));
  fs.writeFileSync(path.join(dir,'index.html'),`<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><body><section id="qaSceneLib" data-qa-editor-mode="editor" class="active"><canvas id="qslCanvas" width="640" height="360"></canvas><div id="qaUnifiedDrawer"></div></section><output id="result">PENDING</output><script>
  window.addEventListener('error',e=>{document.getElementById('result').textContent='ERROR: '+e.message});
  localStorage.setItem('qa-studio-language','en');
  window.QAVoiceAccess={status:async()=>({allowed:true,unlimited:true,remaining:null,sales_active:false})};
  window.qaCheckEditorAccess=async()=>true;
  </script><script src="qa-locale-core.js"></script><script src="qa-prep-studio.js"></script><script>
  setTimeout(()=>{
   const root=document.getElementById('qaPrepStudio'),r=document.getElementById('result');
   if(r.textContent.startsWith('ERROR'))return;
   const scene=document.getElementById('qaSceneLib');
   scene.dataset.qaEditorMode='voice';window.dispatchEvent(new CustomEvent('qa:motion-mode',{detail:'voice'}));
   const stage=root?.querySelector('.qpStage'),mode=root?.querySelector('#qpSpeechLanguage'),style=root?.querySelector('#qpSpeechStyle'),voice=root?.querySelector('#qpVoiceChoice'),play=root?.querySelector('#qpPlay');
   play?.click();const emptyRejected=root?.querySelector('#qpStatus')?.textContent.includes('Add media to the timeline first');const ok=emptyRejected&&play?.getAttribute('aria-pressed')==='false'&&root?.dataset.qaReady==='true'&&!!stage&&!!mode&&!!style&&root.querySelector('#qaDubExport')?.onclick&&root.querySelector('#qaDubFit')?.checked&&root.querySelector('#qaPortraitRemove')?.onclick&&root.querySelector('#qaPhotoUpscale')?.onclick&&root.querySelector('#qaNeuralGenerate')?.onclick&&root.querySelector('#qaNeuralVoice')?.options.length===10&&root.querySelector('#qaLocalTranslate')?.onclick&&root.querySelector('#qaLocalTranscribe')?.onclick&&root.querySelector('#qaOpenProject')?.onclick&&root.querySelector('#qaImportMedia')?.onclick&&root.querySelector('#qaClearMedia')?.onclick&&root.querySelector('.qaBrandPlaceholder')?.hidden&&root.querySelector('.qaReplaceBackground')?.onclick&&root.querySelector('#qpSpeechEmotion')?.options.length===8&&!!voice&&!!play?.textContent.trim()&&!!play.onclick&&root.querySelector('#qpVoice').hidden===false&&voice.closest('.qpVoiceComposer')&&root.querySelectorAll('#qpVoiceChoice').length===1;
   r.textContent=ok?'QA_BROWSER_PASS':'QA_BROWSER_FAIL';
  },300);
  </script></body>`);
  const chrome=process.env.CHROME_BIN||'google-chrome';
  const run=spawnSync(chrome,['--headless','--no-sandbox','--disable-gpu','--disable-dev-shm-usage','--window-size=393,850','--virtual-time-budget=3000','--dump-dom','file://'+path.join(dir,'index.html')],{encoding:'utf8',timeout:45000,maxBuffer:10*1024*1024});
  assert.equal(run.status,0,run.error?.message||run.stderr);
  assert.match(run.stdout,/<output id="result">QA_BROWSER_PASS<\/output>/,run.stdout.match(/<output id="result">[^<]*/)?.[0]||run.stderr);
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
});

// Regression: short projects must stop at their actual end, not at a fixed 30 seconds.
test('timeline duration and Stop transport honor the project state',()=>{
 const s=fs.readFileSync(path.join(__dirname,'..','qa-prep-studio.js'),'utf8');
 const duration=s.match(/function duration\(\)\{[^\n]+\}/)[0];
 const get=new Function('clips','MAX',duration+';return duration()');
 assert.equal(get([],120),30);
 assert.equal(get([{start:0,len:5}],120),5);
 assert.equal(get([{start:0,len:5},{start:7,len:2.5}],120),9.5);
 assert.equal(get([{start:110,len:30}],120),120);
 const handler=s.match(/q\('qpPause'\)\.onclick=([^;]+;[^;]+;[^}]+\})/)[1];
 const result=new Function('let position=4,stopped=false,preview=null;const stop=()=>{stopped=true},sync=play=>{preview=[position,play]};('+handler+')();return {position,stopped,preview}')();
 assert.deepEqual(result,{position:0,stopped:true,preview:[0,false]});
});
