/* Local-only timeline export. No project media leaves this browser. */
(()=>{
'use strict';
const abortError=()=>new DOMException('Export cancelled','AbortError');
function waitFor(el,event,signal,action){
 return new Promise((resolve,reject)=>{
  if(signal.aborted){reject(abortError());return;}
  const clean=()=>{clearTimeout(timer);el.removeEventListener(event,ok);el.removeEventListener('error',bad);signal.removeEventListener('abort',cancel)};
  const ok=()=>{clean();resolve()},bad=()=>{clean();reject(Error('Media unavailable'))},cancel=()=>{clean();reject(abortError())},timer=setTimeout(bad,9000);
  el.addEventListener(event,ok,{once:true});el.addEventListener('error',bad,{once:true});signal.addEventListener('abort',cancel,{once:true});
  try{action();}catch(e){clean();reject(e);}
 });
}
const order=['image','motion','video'];
function visualAt(entries,time){
 return entries.filter(x=>order.includes(x.track)&&time>=x.start&&time<x.start+x.len)
 .sort((a,b)=>order.indexOf(b.track)-order.indexOf(a.track)||b.id-a.id)[0];
}
function contain(ctx,image,x,y,w,h){
 const sw=image.videoWidth||image.naturalWidth||image.width,sh=image.videoHeight||image.naturalHeight||image.height;
 if(!sw||!sh||!(w>0)||!(h>0))return;
 const scale=Math.min(w/sw,h/sh),dw=sw*scale,dh=sh*scale;
 ctx.drawImage(image,x+(w-dw)/2,y+(h-dh)/2,dw,dh);
}
async function render({clips,overlays=[],background,signal,onProgress=()=>{},authorize=async()=>true}){
 const max=Math.max(0,...clips.map(c=>c.start+c.len));
 if(!(max>0&&max<=120)||!clips.some(c=>order.includes(c.track)))throw Error('timeline');
 if(!window.MediaRecorder||!window.AudioContext||!HTMLCanvasElement.prototype.captureStream)throw Error('format');
 const mobileApple=/iPhone|iPad|iPod/.test(navigator.userAgent)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1;
 const webm=['video/webm;codecs=vp8,opus','video/webm'];
 const mime=(mobileApple?['video/mp4',...webm]:[...webm,'video/mp4']).find(m=>MediaRecorder.isTypeSupported(m));
 if(!mime)throw Error('format');
 let stream,rec,raf,cancelRecorder;
 const assets=[],ac=new AudioContext(),urls=[];
 const close=()=>{
  if(raf)cancelAnimationFrame(raf);
  for(const a of assets){if(a.track==='image')continue;a.el.pause();a.el.removeAttribute('src');a.el.load();}
  stream?.getTracks().forEach(x=>x.stop());ac.close().catch(()=>{});
  for(const u of urls)URL.revokeObjectURL(u);
 };
 try{
  await ac.resume();
  if(await authorize()!==true)throw Error('access');
  if(signal.aborted)throw abortError();
  const mix=ac.createMediaStreamDestination();
  await Promise.all(clips.map(async clip=>{
   const url=URL.createObjectURL(clip.file);urls.push(url);
   if(clip.track==='image'){
    const el=new Image();assets.push({...clip,el});await waitFor(el,'load',signal,()=>{el.src=url;});return;
   }
   const el=document.createElement(order.includes(clip.track)?'video':'audio');
   el.playsInline=true;el.preload='auto';
   assets.push({...clip,el});
   await waitFor(el,'loadeddata',signal,()=>{el.src=url;});
   const offset=Math.min(Math.max(0,el.duration-.01),Math.max(0,clip.offset));
   if(offset>.018)await waitFor(el,'seeked',signal,()=>{el.currentTime=offset;});
   const gain=ac.createGain();gain.gain.value=clip.volume;
   ac.createMediaElementSource(el).connect(gain).connect(mix);
  }));
  if(signal.aborted)throw abortError();
  const canvas=document.createElement('canvas');canvas.width=1280;canvas.height=720;
  const ctx=canvas.getContext('2d',{alpha:false});
  const paint=(time)=>{
   ctx.fillStyle='#101014';ctx.fillRect(0,0,canvas.width,canvas.height);
   const v=visualAt(assets,time);
   if(v)contain(ctx,v.el,0,0,canvas.width,canvas.height);
   else if(background)contain(ctx,background,0,0,canvas.width,canvas.height);
   for(const a of overlays)contain(ctx,a.image,a.x*canvas.width,a.y*canvas.height,a.w*canvas.width,a.h*canvas.height);
   return v;
  };
  paint(0);
  stream=canvas.captureStream(25);
  for(const track of mix.stream.getAudioTracks())stream.addTrack(track);
  rec=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:4300000,audioBitsPerSecond:128000});
  return await new Promise((resolve,reject)=>{
   const chunks=[];let ended=false,failed=null,lastProgress=0;
   const finish=error=>{
    if(ended)return;ended=true;failed=error||null;cancelAnimationFrame(raf);
    signal.removeEventListener('abort',cancelRecorder);
    for(const a of assets)if(a.track!=='image')a.el.pause();
    if(rec.state==='inactive'){if(failed)reject(failed);else reject(Error('empty'));}else rec.stop();
   };
   cancelRecorder=()=>finish(abortError());signal.addEventListener('abort',cancelRecorder,{once:true});
   rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
   rec.onerror=()=>finish(Error('recorder'));
   rec.onstop=()=>{const blob=new Blob(chunks,{type:rec.mimeType||mime});if(failed)reject(failed);else if(!blob.size)reject(Error('empty'));else resolve(blob);};
   rec.start(300);
   const started=performance.now();
   const tick=now=>{
    if(ended)return;
    const time=(now-started)/1000;
    if(time>=max){finish();return;}
    try{
     const v=paint(time);
     for(const a of assets){
      if(a.track==='image')continue;
      const active=order.includes(a.track)?a===v:time>=a.start&&time<a.start+a.len;
      if(!active){if(!a.el.paused)a.el.pause();continue;}
      const target=Math.min(Math.max(0,a.el.duration-.01),Math.max(0,a.offset+time-a.start));
      if(Math.abs(a.el.currentTime-target)>.28&&!a.el.seeking)a.el.currentTime=target;
      if(a.el.paused&&!a.el.ended&&!a.started){
       a.started=true;
       a.el.play().catch(()=>finish(Error('playback'))).finally(()=>{a.started=false});
      }
     }
     if(now-lastProgress>450){lastProgress=now;onProgress(Math.min(.99,time/max));}
     raf=requestAnimationFrame(tick);
    }catch(error){finish(error);}
   };
   tick(started);
  });
 }finally{
  if(cancelRecorder)signal.removeEventListener('abort',cancelRecorder);
  if(rec?.state&&rec.state!=='inactive')rec.stop();
  close();
 }
}
window.QATimelineRender=Object.freeze({render});
})();
