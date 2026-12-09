/* Free local inference. No provider API key, account data, or billing calls. */
'use strict';
const QA_VOICES=['af_heart','af_bella','af_nicole','am_michael','am_fenrir','am_puck','bf_emma','bf_isabella','bm_george','bm_fable'];
const QA_MODELS={'cs-en':'Xenova/opus-mt-cs-en','en-cs':'Xenova/opus-mt-en-cs'};
function qaValidateJob(j){
 if(!j||typeof j!=='object')throw Error('Invalid job');
 if(j.kind==='speech'){
  if(!QA_VOICES.includes(j.voice)||!Array.isArray(j.parts)||!j.parts.length||j.parts.length>100||j.parts.some(p=>typeof p.text!=='string'||p.text.length>220||!Number.isFinite(p.pause)||p.pause<0||p.pause>2000)||j.parts.reduce((n,p)=>n+p.text.length,0)>1500||!Number.isFinite(j.speed)||j.speed<.5||j.speed>2)throw Error('Invalid narration');
 }else if(j.kind==='translation'){
  if(!QA_MODELS[j.pair]||!Array.isArray(j.parts)||!j.parts.length||j.parts.length>100||j.parts.some(p=>typeof p.text!=='string'||p.text.length>220)||j.parts.reduce((n,p)=>n+p.text.length,0)>1500)throw Error('Invalid translation');
 }else if(j.kind==='transcription'){
  if(!(j.audio instanceof Float32Array)||!j.audio.length||j.audio.length>16000*60)throw Error('Invalid audio');
 }else if(j.kind==='portrait'||j.kind==='upscale'){
  const limit=j.kind==='portrait'?1024:256;
  if(!(j.pixels instanceof Uint8ClampedArray)||!Number.isInteger(j.width)||!Number.isInteger(j.height)||j.width<16||j.height<16||j.width>limit||j.height>limit||j.pixels.length!==j.width*j.height*4)throw Error('Invalid image');
 }else throw Error('Unsupported job');
}
function qaJoinAudio(chunks,rate=24000){
 const total=chunks.reduce((n,c)=>n+c.audio.length+Math.round(c.pause*rate/1000),0);
 if(total>rate*120||total<=0)throw Error('Narration exceeds 120 seconds or is empty');
 const out=new Float32Array(total);let at=0;
 for(const c of chunks){for(const x of c.audio)if(!Number.isFinite(x))throw Error('Invalid model output');out.set(c.audio,at);at+=c.audio.length+Math.round(c.pause*rate/1000)}
 if(!out.some(x=>Math.abs(x)>1e-5))throw Error('Model returned silent audio');
 return out;
}
function qaApplyMatte(pixels,mask){
 if(mask.length!==pixels.length/4)throw Error('Invalid alpha mask');
 const output=new Uint8ClampedArray(pixels);for(let i=0;i<mask.length;i++)output[i*4+3]=Math.round(output[i*4+3]*mask[i]/255);
 if(!output.some((x,i)=>i%4===3&&x>0))throw Error('No foreground detected');
 return output;
}
let busy=false;
self.onmessage=async({data:j})=>{
 if(busy)return;busy=true;
 const progress=(stage,percent)=>self.postMessage({type:'progress',stage,percent:Number.isFinite(percent)?Math.round(percent):null});
 const cb=x=>{if(x.status==='progress'&&Number.isFinite(x.progress))progress('download',x.progress)};
 try{
  qaValidateJob(j);progress('load');
  if(j.kind==='speech'){
   const {KokoroTTS}=await import('https://cdn.jsdelivr.net/npm/kokoro-js@1.2.1/dist/kokoro.web.js');
   const model=await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX',{dtype:'q8',device:'wasm',progress_callback:cb});
   const chunks=[];let samples=0;
   for(let i=0;i<j.parts.length;i++){
    progress('generate',i/j.parts.length*100);
    const p=j.parts[i],a=await model.generate(p.text,{voice:j.voice,speed:j.speed});
    if(!(a.audio instanceof Float32Array)||a.sampling_rate!==24000)throw Error('Unsupported audio output');
    samples+=a.audio.length+Math.round(p.pause*24);if(samples>24000*120)throw Error('Narration exceeds 120 seconds');
    chunks.push({audio:a.audio,pause:p.pause});
   }
   const audio=qaJoinAudio(chunks);self.postMessage({type:'result',kind:j.kind,audio,rate:24000},[audio.buffer]);
  }else{
   const {pipeline,env,RawImage,AutoModel,AutoProcessor}=await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.5.1');
   env.allowLocalModels=false;env.useBrowserCache=true;
   if(env.backends?.onnx?.wasm)env.backends.onnx.wasm.numThreads=1;
   if(j.kind==='portrait'||j.kind==='upscale'){
    const original=new RawImage(j.pixels,j.width,j.height,4);
    if(j.kind==='portrait'){
     const model=await AutoModel.from_pretrained('Xenova/modnet',{device:'wasm',dtype:'fp32',progress_callback:cb});
     const processor=await AutoProcessor.from_pretrained('Xenova/modnet',{progress_callback:cb});
     progress('generate');
     const {pixel_values}=await processor(original.rgb());
     const {output}=await model({input:pixel_values});
     const mask=await RawImage.fromTensor(output[0].mul(255).to('uint8')).resize(j.width,j.height);
     const pixels=qaApplyMatte(j.pixels,mask.data);
     self.postMessage({type:'result',kind:j.kind,pixels,width:j.width,height:j.height},[pixels.buffer]);
    }else{
     const upscale=await pipeline('image-to-image','Xenova/swin2SR-classical-sr-x2-64',{device:'wasm',dtype:'fp32',progress_callback:cb});
     progress('generate');const raw=await upscale(original.rgb());
     const result=(Array.isArray(raw)?raw[0]:raw).rgba();
     if(result.width!==j.width*2||result.height!==j.height*2)throw Error('Unexpected image dimensions');
     const pixels=new Uint8ClampedArray(result.data);
     // Keep the original alpha at the corresponding source pixel.
     for(let y=0;y<result.height;y++)for(let x=0;x<result.width;x++)pixels[(y*result.width+x)*4+3]=j.pixels[(Math.floor(y/2)*j.width+Math.floor(x/2))*4+3];
     self.postMessage({type:'result',kind:j.kind,pixels,width:result.width,height:result.height},[pixels.buffer]);
    }
   }else if(j.kind==='translation'){
    const model=await pipeline('translation',QA_MODELS[j.pair],{device:'wasm',dtype:'q8',progress_callback:cb});
    const result=[];
    for(let i=0;i<j.parts.length;i++){progress('generate',i/j.parts.length*100);const r=await model(j.parts[i].text,{max_new_tokens:384});const v=r?.[0]?.translation_text;if(typeof v!=='string'||!v.trim())throw Error('Empty translation');result.push(v.trim())}
    self.postMessage({type:'result',kind:j.kind,text:result.join(' ')});
   }else{
    const model=await pipeline('automatic-speech-recognition','Xenova/whisper-tiny',{device:'wasm',dtype:'q8',progress_callback:cb});
    progress('generate');
    const r=await model(j.audio,{chunk_length_s:25,stride_length_s:4,task:'transcribe'});
    if(typeof r?.text!=='string'||!r.text.trim())throw Error('No speech recognized');
    self.postMessage({type:'result',kind:j.kind,text:r.text.trim()});
   }
  }
 }catch(e){self.postMessage({type:'error',message:String(e?.message||e).slice(0,250)})}finally{busy=false}
};
