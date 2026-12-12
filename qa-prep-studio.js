/* Local preparation studio — no network requests, AI credits, billing or cloud upload. */
(()=>{'use strict';
const t=(cz,en)=>window.QALocale?.text(cz,en)??(localStorage.getItem('qa-studio-language')==='cs'?cz:en);
const tracks=['image','motion','voice','sound','effects','video'];
const names={image:['Obrázky','Images'],motion:['Animace','Motion'],voice:['Hlas','Voice'],sound:['Hudba a zvuk','Music & sound'],effects:['Efekty','Effects'],video:['Video','Video']};
const label=k=>t(...names[k]);
const MAX=120;
const clamp=(v,a,b)=>Math.min(b,Math.max(a,Number(v)||0));
// Narration timing is independent of the selected real system voice.
const qaEmotions=Object.freeze({
 neutral:[1,1,1,1],happy:[1.07,1.10,1,0.82],sad:[0.86,0.92,0.85,1.25],
 angry:[1.08,1.03,1,0.75],calm:[0.88,0.97,0.9,1.3],
 excited:[1.13,1.12,1,0.72],serious:[0.94,0.95,1,1.12],surprised:[1.04,1.12,1,1.08]
});
function qaNarrationSegments(text,lang,emotion='neutral'){
 const profile=qaEmotions[emotion]||qaEmotions.neutral,parts=[];
 for(const paragraph of String(text).replace(/\r\n?/g,'\n').split(/\n+/)){
  const content=paragraph.trim();if(!content)continue;
  let sentences;
  try{sentences=Array.from(new Intl.Segmenter(lang,{granularity:'sentence'}).segment(content),x=>x.segment.trim()).filter(Boolean)}
  catch{sentences=content.match(/[^.!?。！？]+[.!?。！？]*|[.!?。！？]+/gu)||[content]}
  for(const sentence of sentences){
   // Keep the original punctuation for the engine; split only long passages.
   let rest=sentence.trim();
   while(rest.length>220){
    let cut=rest.lastIndexOf(' ',220);
    if(cut<80)cut=rest.search(/[,;:、，；：]/u)>=80&&rest.search(/[,;:、，；：]/u)<220?rest.search(/[,;:、，；：]/u)+1:220;
    const piece=rest.slice(0,cut).trim();if(piece)parts.push({text:piece,pause:Math.round(120*profile[3])});rest=rest.slice(cut).trim();
   }
   if(rest)parts.push({text:rest,pause:Math.round((/[!?！？][”"’']?$/u.test(rest)?320:250)*profile[3])});
  }
  if(parts.length)parts[parts.length-1].pause=Math.round(440*profile[3]);
 }
 if(parts.length)parts[parts.length-1].pause=0;
 return parts;
}
function qaNarrationProsody(rate,pitch,emotion){
 const v=qaEmotions[emotion]||qaEmotions.neutral;
 return {rate:Math.max(.5,Math.min(2,rate*v[0])),pitch:Math.max(.5,Math.min(2,pitch*v[1])),volume:v[2]};
}

// Some Android file pickers omit the MIME type. Infer only known extensions.
function qaImportMime(type,name){
 const value=String(type||'').toLowerCase();
 if(value&&value!=='application/octet-stream')return value;
 const ext=String(name||'').toLowerCase().split('.').pop();
 return ({mp4:'video/mp4',webm:'video/webm',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp',wav:'audio/wav',mp3:'audio/mpeg',m4a:'audio/mp4',aac:'audio/aac',ogg:'audio/ogg',flac:'audio/flac'})[ext]||'';
}
function qaNormalizeImport(file){
 const type=qaImportMime(file.type,file.name);
 return type&&type!==file.type?new File([file],file.name,{type,lastModified:file.lastModified}):file;
}

// Project archives are local, bounded and contain embedded media only.
function qaProjectClipLength(track,duration,start=0,offset=0,requested=null){
 const available=Math.min(MAX-start,track==='image'?MAX:duration-offset);
 return Math.max(0,Math.min(available,requested===null?(track==='image'?5:available):requested));
}
function qaDecodeProject(data){
 if(!data||data.version!==2||!Array.isArray(data.clips)||data.clips.length>24)throw Error('Invalid project archive');
 let bytes=0;
 const items=data.clips.map(c=>{
  if(!c||!tracks.includes(c.track)||typeof c.source!=='string'||typeof c.name!=='string'||c.name.length>512)throw Error('Invalid project clip');
  const match=c.source.match(/^data:((?:image\/(?:png|jpeg|webp)|video\/(?:mp4|webm)|audio\/(?:wav|wave|x-wav|mpeg|mp4|webm|ogg|aac|flac|x-m4a))(?:;codecs=[a-zA-Z0-9.,-]+)?);base64,([A-Za-z0-9+/=]+)$/i);
  if(!match)throw Error('Unsupported embedded media');
  const mime=match[1].toLowerCase(),family=c.track==='image'?'image':(['video','motion'].includes(c.track)?'video':'audio');
  if(!mime.startsWith(family+'/'))throw Error('Media type mismatch');
  const len=match[2].length;
  if(bytes+len*.75>60*1024*1024+72)throw Error('Project exceeds media limit');
  const raw=atob(match[2]);bytes+=raw.length;if(bytes>60*1024*1024)throw Error('Project exceeds media limit');
  const payload=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)payload[i]=raw.charCodeAt(i);
  if(!payload.length)throw Error('Empty media');
  if(![c.start,c.offset,c.len,c.volume].every(Number.isFinite)||c.start<0||c.start>=MAX||c.offset<0||c.len<=0||c.start+c.len>MAX+.001||c.volume<0||c.volume>1)throw Error('Invalid timeline positions');
  return {track:c.track,name:c.name,file:new Blob([payload],{type:mime}),start:c.start,offset:c.offset,len:c.len,volume:c.volume};
 });
 return {items,text:typeof data.voice?.text==='string'?data.voice.text.slice(0,1500):'',prompt:typeof data.prompt==='string'?data.prompt.slice(0,2000):''};
}

// Single-video narration export timing. Do not silently crop narration.
function qaDubTiming(videoSeconds,voiceSeconds,fit){
 if(!Number.isFinite(videoSeconds)||!Number.isFinite(voiceSeconds)||videoSeconds<=0||videoSeconds>120||voiceSeconds<=0||voiceSeconds>120)throw Error('duration');
 const rate=fit?voiceSeconds/videoSeconds:1;
 if(rate<.5||rate>2||voiceSeconds/rate>videoSeconds+.1)throw Error('fit');
 return {duration:videoSeconds,rate};
}
function qaDubSize(width,height){
 if(!Number.isFinite(width)||!Number.isFinite(height)||width<2||height<2)throw Error('dimensions');
 const scale=Math.min(1,1280/Math.max(width,height));
 return [Math.max(2,Math.floor(width*scale/2)*2),Math.max(2,Math.floor(height*scale/2)*2)];
}

// Local pitch/tempo processing. Align overlapping speech segments to reduce
// phase cancellation and avoid the metallic sound of unaligned grains.
function voiceDSP(input,sourceRate,semitones,tempo,effect,amount,volume,extra={}){
 const rate=32000,pitch=2**(clamp(semitones,-12,12)/12),speed=clamp(tempo,.65,1.5),mix=clamp(amount,0,1),gain=clamp(volume,0,1.5);
 const n=Math.max(1,Math.min(rate*120,Math.ceil(input.length/sourceRate/speed*rate))),data=new Float32Array(n);
 function sample(at){const i=Math.floor(at);if(i<0||i>=input.length)return 0;return input[i]+((input[i+1]||0)-input[i])*(at-i)}
 if(Math.abs(pitch-speed)<.0001){for(let i=0;i<n;i++)data[i]=sample(i*speed*sourceRate/rate)}
 else{
  const sourceStep=sourceRate/rate*pitch,shiftedLength=Math.max(1,Math.ceil(input.length/sourceStep)),shifted=new Float32Array(shiftedLength);
  for(let i=0;i<shiftedLength;i++)shifted[i]=sample(i*sourceStep);
  const grain=1024,hop=256,radius=160,searchStep=8,weights=new Float32Array(n),window=new Float32Array(grain);
  for(let j=0;j<grain;j++)window[j]=.5-.5*Math.cos(2*Math.PI*(j+.5)/grain);
  const analysisHop=hop*speed/pitch;let previous=-1;
  for(let start=0,frame=0;start<n;start+=hop,frame++){
   let pos=Math.min(shiftedLength-1,Math.max(0,Math.round(frame*analysisHop)));
   if(previous>=0&&pos<shiftedLength-grain){
    let refEnergy=0;for(let j=0;j<grain-hop;j+=8){const x=shifted[previous+hop+j]||0;refEnergy+=x*x}
    if(refEnergy>1e-7){
     let best=-Infinity,bestPos=pos;
     const low=Math.max(0,previous+1,pos-radius),high=Math.min(shiftedLength-grain,pos+radius);
     for(let c=low;c<=high;c+=searchStep){
      let cross=0,power=0;for(let j=0;j<grain-hop;j+=8){const a=shifted[previous+hop+j]||0,b=shifted[c+j]||0;cross+=a*b;power+=b*b}
      const score=cross/Math.sqrt(refEnergy*power+1e-18)-.002*Math.abs(c-pos)/radius;
      if(score>best){best=score;bestPos=c}
     }
     const center=bestPos;
     for(let c=Math.max(low,center-searchStep+1);c<=Math.min(high,center+searchStep-1);c++){
      let cross=0,power=0;for(let j=0;j<grain-hop;j+=8){const a=shifted[previous+hop+j]||0,b=shifted[c+j]||0;cross+=a*b;power+=b*b}
      const score=cross/Math.sqrt(refEnergy*power+1e-18)-.002*Math.abs(c-pos)/radius;
      if(score>best){best=score;bestPos=c}
     }
     pos=bestPos;
    }
   }
   previous=pos;
   for(let j=0;j<grain&&start+j<n&&pos+j<shiftedLength;j++){const w=window[j];data[start+j]+=shifted[pos+j]*w;weights[start+j]+=w}
  }
  for(let i=0;i<n;i++)data[i]/=Math.max(weights[i],1e-9);
 }
 let lp=0,slow=0,bassState=0,trebleState=0,gate=1;const rev=Math.round(rate*.071);const delay=Math.round(rate*.18),long=Math.round(rate*.31),hist=new Float32Array(long+1);
 for(let i=0;i<n;i++){const x=data[i],t=i/rate;let y=x;lp+=.17*(x-lp);slow+=.015*(x-slow);
 switch(effect){
 case 'ghost':y=x*.65+(i>=delay?hist[(i-delay)%hist.length]*.5:0);break;
 case 'witch':y=x*(.78+.22*Math.sin(2*Math.PI*7*t));break;
 case 'robot':y=x*(.15+.85*Math.cos(2*Math.PI*75*t));break;
 case 'monster':y=Math.tanh(3*(.55*x+.85*slow));break;
 case 'radio':y=Math.tanh(2.8*(lp-slow))*.9;break;
 case 'distort':y=Math.tanh(5*x);break;
 case 'alien':y=x*(.4+.6*Math.sin(2*Math.PI*(32*t+2*Math.sin(2*Math.PI*3*t))));break;
 case 'echo':y=x*.75+(i>=delay?hist[(i-delay)%hist.length]*.45:0)+(i>=long?hist[(i-long)%hist.length]*.25:0);break;
 case 'space':y=x*.65+(i>=delay?hist[(i-delay)%hist.length]*.35*Math.cos(2*Math.PI*2*t):0)+(i>=long?hist[(i-long)%hist.length]*.28:0);break;
 case 'double':{const d=Math.round(rate*.028);y=.62*x+(i>=d?hist[(i-d)%hist.length]*.38:0);break}
 case 'fairy':{const d=Math.round(rate*(.022+.006*Math.sin(2*Math.PI*1.7*t)));y=.8*x+(i>=d?hist[(i-d)%hist.length]*.25:0);break}
 case 'flutter':y=x*(.62+.38*Math.sin(2*Math.PI*5.5*t));break;
 case 'bubbly':{const d=Math.round(rate*.018);y=x*(.76+.18*Math.sin(2*Math.PI*6*t))+(i>=d?hist[(i-d)%hist.length]*.18:0);break}
 case 'softrobot':y=x*(.72+.28*Math.cos(2*Math.PI*24*t));break;
 case 'gentle':y=.94*x+.06*lp;break;
 case 'warm':y=.90*x+.10*lp;break;
 case 'bright':y=x+.10*(x-lp);break;
 }
 let z=x*(1-mix)+y*mix;z+=clamp(extra.echo,0,1)*(i>=delay?hist[(i-delay)%hist.length]*.5:0)+clamp(extra.reverb,0,1)*(i>=rev?hist[(i-rev)%hist.length]*.35:0);bassState+=.025*(z-bassState);trebleState+=.4*(z-trebleState);z+=clamp(extra.bass,-1,1)*bassState+clamp(extra.treble,-1,1)*(z-trebleState);const threshold=clamp(extra.noise,0,1)*.025;gate+=.02*((Math.abs(z)<threshold?.12:1)-gate);z*=gate;const d=clamp(extra.drive,0,1);z=z*(1-d)+Math.tanh(4*z)*d;hist[i%hist.length]=x;data[i]=clamp(z*gain,-1,1)}
 return {data,rate,len:n/rate};
}

let tries=0;
function mount(){
 const dock=document.getElementById('qaUnifiedDrawer');if(!dock)return false;if(document.getElementById('qaPrepStudio'))return true;
 const root=document.createElement('section');root.id='qaPrepStudio';root.classList.add('qaRefinedEditor');root.hidden=false;root.dataset.quDrawer='prep';
 const style=document.createElement('style');style.textContent='#qaPrepStudio{background:#121b30;border:1px solid #665c9a;border-radius:16px;padding:14px;color:#fff}#qaPrepStudio [hidden]{display:none!important}#qaPrepStudio h2,#qaPrepStudio h3{margin:8px 0}#qaPrepStudio p{font-size:13px;color:#c7d0e4;line-height:1.5}#qaPrepStudio label{display:grid;gap:4px;margin:8px 0;font-size:13px}#qaPrepStudio input,#qaPrepStudio select,#qaPrepStudio textarea{width:100%;min-width:0;box-sizing:border-box;background:#202b46;color:#fff;border:1px solid #6b7194;border-radius:8px;padding:8px;font:inherit}#qaPrepStudio textarea{min-height:70px}#qaPrepStudio input[type=range]{padding:0;accent-color:#aa8aff}#qaPrepStudio button{color:#fff;background:#352653;border:1px solid #8573ad;padding:9px 12px;border-radius:9px;font:inherit;cursor:pointer}#qaPrepStudio button:disabled{opacity:.4}#qaPrepStudio canvas,#qaPrepStudio video{display:block;width:100%;max-height:40vh;object-fit:contain;background:#080c15;border-radius:10px}#qaPrepStudio .qpGrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,170px),1fr));gap:8px}#qaPrepStudio .qpActions{display:flex;gap:7px;flex-wrap:wrap;margin:8px 0}#qaPrepStudio .qpLane{display:grid;grid-template-columns:92px 1fr;gap:5px;align-items:center;margin:4px 0;font-size:11px}#qaPrepStudio .qpRail{height:30px;background:#202b46;position:relative;border-radius:5px;overflow:hidden}#qaPrepStudio .qpBlock{position:absolute;top:3px;height:24px;border-radius:4px;color:white;font-size:10px;overflow:hidden;white-space:nowrap;padding:4px;box-sizing:border-box}#qaPrepStudio .qpClip{border:1px solid #465374;border-radius:10px;padding:8px;margin:6px 0}';
 document.head.append(style);dock.append(root);
 const tr=(a,b)=>' data-cs="'+a+'" data-en="'+b+'"';
 const span=(a,b)=>'<span'+tr(a,b)+'></span>';
 const btn=(id,a,b)=>'<button type="button" id="'+id+'"'+tr(a,b)+'></button>';
 const field=(a,b,html)=>'<label>'+span(a,b)+html+'</label>';
 const opts=xs=>xs.map(([v,a,b])=>'<option value="'+v+'"'+tr(a,b)+'></option>').join('');
 root.innerHTML='<h2 id="qpTitle"></h2><p'+tr('Lokální úpravy v ceně aktivní licence. Bez dalších AI kreditů.','Local editing included in your active license. No additional AI credits.')+'></p>'+
 '<section id="qpImage" hidden>'+field('Vlastní obrázek','Your image','<input id="qpImageFile" type="file" accept="image/png,image/jpeg,image/webp">')+
 '<canvas id="qpImageCanvas" width="640" height="360"></canvas><div class="qpGrid">'+
 field('Jas','Brightness','<input id="qpBright" type="range" min="40" max="160" value="100">')+field('Kontrast','Contrast','<input id="qpContrast" type="range" min="40" max="160" value="100">')+field('Sytost','Saturation','<input id="qpSat" type="range" min="0" max="200" value="100">')+
 field('Otočení','Rotation','<select id="qpRotate"><option>0</option><option>90</option><option>180</option><option>270</option></select>')+
 field('Formát','Aspect ratio','<select id="qpRatio">'+opts([['original','Originál','Original'],['16:9','16:9','16:9'],['9:16','9:16','9:16'],['1:1','1:1','1:1']])+'</select>')+'</div><div class="qpActions">'+btn('qpScene','Převzít plátno editoru','Use editor canvas')+btn('qpSaveImage','Uložit PNG','Save PNG')+btn('qpImageClip','Přidat obrázek na osu','Add image to timeline')+'</div></section>'+
 '<section id="qpSound" hidden>'+field('Vlastní zvuk nebo hudba','Your audio or music','<input id="qpAudioFile" type="file" accept="audio/*">')+
 '<div class="qpGrid">'+field('Lokální zvukový efekt','Local sound effect','<select id="qpTone">'+opts([['sine','Jemný tón','Soft tone'],['triangle','Trojúhelníkový tón','Triangle tone'],['noise','Šum','Noise']])+'</select>')+
 field('Frekvence (Hz)','Frequency (Hz)','<input id="qpHz" type="number" min="60" max="2000" value="440">')+
 field('Hlasitost (%)','Volume (%)','<input id="qpGain" type="range" min="0" max="100" value="50">')+
 field('Začátek zdroje (s)','Source offset (s)','<input id="qpOffset" type="number" min="0" max="120" step=".1" value="0">')+
 field('Délka (s)','Duration (s)','<input id="qpSoundLen" type="number" min=".2" max="30" step=".1" value="5">')+'</div><p id="qpAudioInfo"></p><div class="qpActions">'+btn('qpSoundPlay','Poslechnout zvuk','Preview sound')+btn('qpSoundStop','Zastavit zvuk','Stop sound')+btn('qpSoundSave','Uložit WAV','Save WAV')+btn('qpSoundClip','Přidat na osu','Add to timeline')+'</div></section>'+
 '<section id="qpVoice" hidden>'+field('Text pro dabing','Voiceover text','<textarea id="qpSpeech" maxlength="1500"></textarea>')+
 '<div class="qpGrid">'+field('Hlas zařízení','Device voice','<select id="qpVoiceChoice"></select>')+field('Tempo','Rate','<input id="qpRate" type="range" min=".5" max="2" step=".1" value="1">')+
 field('Výška hlasu','Pitch','<input id="qpPitch" type="range" min=".5" max="2" step=".1" value="1">')+field('Emoce a styl AI hlasu','AI voice emotion and style','<input id="qpEmotion" maxlength="200">')+'</div>'+
 '<p'+tr('Náhled používá hlas zařízení, nikoli AI klon nebo výsledný dabing. Vlastní namluvenou stopu lze vložit na časovou osu.','Preview uses a device voice, not an AI clone or final dubbing. Import your recorded voice onto the timeline.')+'></p><div class="qpActions">'+btn('qpSpeak','Poslechnout text','Preview speech')+btn('qpSpeechStop','Zastavit hlas','Stop speech')+'</div>'+
 field('Vlastní nahrávka hlasu','Your voice recording','<input id="qpVoiceFile" type="file" accept="audio/*">')+
 '<div class="qpActions">'+btn('qpVoiceRecord','● Nahrát mikrofon','● Record microphone')+btn('qpVoiceRecordStop','■ Ukončit nahrávku','■ Finish recording')+'</div><p id="qpRecordState" role="status"></p><h3'+tr('Změna hlasu a zábavné efekty','Voice changer and funny effects')+'></h3><p'+tr('Nahraj zvuk a vyber efekt. Výška a tempo mají samostatné ovladače. Úpravy jsou lokální a bez AI kreditů.','Import audio and choose an effect. Pitch and tempo have separate controls. Local editing uses no AI credits.')+'></p><p id="qpVoiceInfo"></p><div class="qpGrid">'+
 '<div id="qpVoiceTiles" class="qpGrid" style="grid-column:1/-1"></div><strong style="grid-column:1/-1"'+tr('Roztomilé a vtipné hlasy · posuň do strany','Cute and funny voices · swipe sideways')+'></strong><div id="qpVoiceMoreTiles" class="qpGrid" style="grid-column:1/-1"></div>'+field('Předvolba','Preset','<select id="qpVoicePreset">'+opts([['normal','Přirozený','Natural'],['cat','Kočičí','Cat'],['child','Dětský','Child'],['cute','Roztomilý vysoký','Cute high'],['chip','Veverka','Chipmunk'],['comic','Komický','Comic'],['kitten','Koťátko','Kitten'],['puppy','Štěňátko','Puppy'],['bunny','Zajíček','Bunny'],['hamster','Křeček','Hamster'],['duckling','Káčátko','Duckling'],['frog','Žabáček','Little frog'],['fairy','Víla','Fairy'],['goblin','Skřítek','Goblin'],['teddy','Plyšáček','Teddy bear'],['baby_dragon','Malý dráček','Baby dragon'],['cute_robot','Roztomilý robůtek','Cute robot'],['baby_alien','Mimozemské miminko','Baby alien']])+'</select>')+
 field('Výška nahrávky (půltóny)','Recording pitch (semitones)','<input id="qpVoiceShift" type="range" min="-12" max="12" step="1" value="0"><output id="qpVoiceShiftValue">0</output>')+
 field('Rychlost nahrávky','Recording tempo','<input id="qpVoiceTempo" type="range" min=".65" max="1.5" step=".05" value="1"><output id="qpVoiceTempoValue">1×</output>')+
 field('Intenzita efektu','Effect intensity','<input id="qpVoiceMix" type="range" min="0" max="100" value="70"><output id="qpVoiceMixValue">70%</output>')+
 field('Hlasitost nahrávky','Recording volume','<input id="qpVoiceVolume" type="range" min="0" max="150" value="100"><output id="qpVoiceVolumeValue">100%</output>')+
 '</div><details><summary'+tr('Další zvukové efekty','Additional audio effects')+'></summary><div class="qpGrid">'+[['Echo','Ozvěna','Echo',0],['Reverb','Dozvuk','Reverb',0],['Bass','Basy','Bass',-100],['Treble','Výšky','Treble',-100],['Noise','Potlačení tichého šumu','Noise gate',0],['Drive','Zkreslení','Distortion',0]].map(([id,a,b,min])=>field(a,b,'<input id="qpFx'+id+'" type="range" min="'+min+'" max="100" value="0"><output id="qpFx'+id+'Value">0%</output>')).join('')+'</div></details><p id="qpVoiceAllowance" role="status" aria-live="polite"></p><div class="qpActions">'+btn('qpVoiceOriginal','▶ Originál','▶ Original')+btn('qpVoicePreview','▶ Upravený hlas','▶ Edited voice')+btn('qpVoiceStop','■ Stop','■ Stop')+btn('qpVoiceReset','Obnovit','Reset')+btn('qpVoiceSave','Uložit WAV','Save WAV')+btn('qpVoiceClip','Přidat hlas na osu','Add voice to timeline')+'<button id="qpVoiceUpgrade" type="button" hidden'+tr('Zobrazit PRO / VIP','View PRO / VIP')+'></button></div></section>'+
 '<section id="qpVideo" hidden>'+field('Přidat vlastní video','Add your video','<input id="qpVideoFile" type="file" accept="video/mp4,video/webm">')+
 '<p'+tr('Na ose upravíš začátky, délky a hlasitost. Obrazová stopa nahoře má při překryvu přednost; audio stopy hrají společně.','Edit starts, lengths and volume on the timeline. The upper-priority visual clip wins overlaps; audio tracks play together.')+'></p></section>'+
 field('Zadání pro finální AI – styl, scéna a požadavky','Final AI instructions — style, scene and requirements','<textarea id="qpPrompt" maxlength="1500"></textarea>')+
 '<div class="qpActions">'+btn('qpCopy','Kopírovat AI zadání','Copy AI instructions')+'</div>'+
 '<h3'+tr('Společná časová osa','Shared timeline')+'></h3><p'+tr('Lokální náhled a střih; soubory zůstávají v tomto otevřeném editoru. JSON obsahuje plán, ne samotná média.','Local preview and trim; media stays in this open editor. JSON contains the plan, not the media.')+'></p>'+
 '<canvas id="qpPreview" width="640" height="360"></canvas><video id="qpPlayer" playsinline hidden></video>'+
 '<div class="qpActions">'+btn('qpPlay','▶ Přehrát osu','▶ Play timeline')+btn('qpPause','■ Zastavit','■ Stop')+'</div>'+
 '<label><span id="qpTime">0.0 / 0.0 s</span><input id="qpSeek" type="range" min="0" max="0" step=".1" value="0" disabled></label><div id="qpLanes"></div><div id="qpClips"></div><p id="qpStatus" role="status" aria-live="polite"></p>';
 const q=id=>root.querySelector('#'+id);
 // Compact workspace: shared preview and timeline stay mounted while tools switch.
 const workspace=document.createElement('div');workspace.className='qpWorkspace';
 const stage=document.createElement('div');stage.className='qpStage';
 const tools=document.createElement('nav');tools.className='qpToolNav';
 const panel=document.createElement('div');panel.className='qpToolPanel';
 const timeline=document.createElement('div');timeline.className='qpTimeline';
 const prompt=document.createElement('details');prompt.className='qpProjectDetails';
 const summary=document.createElement('summary');summary.dataset.cs='AI zadání a plán';summary.dataset.en='AI instructions and plan';prompt.append(summary);
 const help=document.createElement('details');help.className='qpProjectDetails';const helpSummary=document.createElement('summary');helpSummary.dataset.cs='Nápověda';helpSummary.dataset.en='Help';help.append(helpSummary);
 for(const section of ['qpVoice','qpVideo'])for(const p of q(section).querySelectorAll('p[data-cs][data-en]'))help.append(p);
 const presetLabel=q('qpVoicePreset').parentElement;presetLabel.hidden=true;
 const voiceComposer=document.createElement('div');voiceComposer.className='qpVoiceComposer';
 const voiceComposerHeading=document.createElement('strong');voiceComposerHeading.dataset.cs='Dabing a hlas';voiceComposerHeading.dataset.en='Voiceover and voice';
 const voiceComposerRow=document.createElement('div');voiceComposerRow.className='qpVoiceComposerRow';
 const speechInput=q('qpSpeech');speechInput.rows=1;speechInput.placeholder='Napiš text pro dabing / Enter voiceover text';
 speechInput.style.cssText='width:100%;min-height:42px;height:42px;resize:vertical;box-sizing:border-box';
 const voiceControls=document.createElement('details');voiceControls.className='qpVoiceAdvanced';
 const voiceControlsSummary=document.createElement('summary');voiceControlsSummary.dataset.cs='Nastavení hlasu';voiceControlsSummary.dataset.en='Voice settings';
 voiceControls.append(voiceControlsSummary,q('qpVoiceChoice').parentElement.parentElement);
 const speechField=speechInput.parentElement;
 voiceComposerRow.append(speechField);
 const voiceActions=document.createElement('div');voiceActions.className='qpVoiceComposerActions';
 voiceActions.append(q('qpSpeak').parentElement,q('qpVoiceFile').parentElement,q('qpVoiceRecord').parentElement);
 voiceComposer.append(voiceComposerHeading,voiceComposerRow,voiceActions,voiceControls);
 const translateRow=document.createElement('div');translateRow.className='qpVoiceComposerActions';
 const sourceLang=document.createElement('select'),targetLang=document.createElement('select');
 for(const [code,label] of [['cs','Čeština'],['en','English'],['de','Deutsch'],['es','Español'],['fr','Français'],['it','Italiano'],['pl','Polski'],['uk','Українська'],['ru','Русский']]){for(const select of [sourceLang,targetLang]){const opt=document.createElement('option');opt.value=code;opt.textContent=label;select.append(opt)}}
 sourceLang.value='cs';targetLang.value='en';sourceLang.setAttribute('aria-label','Jazyk textu / Source language');targetLang.setAttribute('aria-label','Jazyk překladu / Target language');
 const translateButton=document.createElement('button');translateButton.type='button';translateButton.dataset.cs='Přeložit';translateButton.dataset.en='Translate';
 const translateStatus=document.createElement('span');translateStatus.setAttribute('role','status');
 const translatedPreview=document.createElement('div');translatedPreview.hidden=true;translatedPreview.style.cssText='padding:8px;border-radius:8px;border:1px solid #9995;white-space:pre-wrap';
 const useTranslation=document.createElement('button');useTranslation.type='button';useTranslation.dataset.cs='Použít překlad';useTranslation.dataset.en='Use translation';useTranslation.hidden=true;
 translateButton.onclick=async()=>{const input=speechInput.value.trim();if(!input){translateStatus.textContent='Nejdřív napiš text.';return}if(new TextEncoder().encode(input).length>480){translateStatus.textContent='Překlad podporuje najednou nejvýše 480 bajtů textu.';return}if(sourceLang.value===targetLang.value){translateStatus.textContent='Vyber dva různé jazyky.';return}translateButton.disabled=true;translateStatus.textContent='Překládám…';translatedPreview.hidden=true;useTranslation.hidden=true;try{const url='https://api.mymemory.translated.net/get?q='+encodeURIComponent(input)+'&langpair='+encodeURIComponent(sourceLang.value+'|'+targetLang.value);const response=await fetch(url);if(!response.ok)throw Error('HTTP '+response.status);const data=await response.json();if(data.responseStatus!==200||data.quotaFinished||!data.responseData?.translatedText)throw Error(data.responseDetails||'Překlad není dostupný');const result=data.responseData.translatedText;translatedPreview.textContent=result;translatedPreview.hidden=false;useTranslation.hidden=false;useTranslation.onclick=()=>{speechInput.value=result;speechInput.dispatchEvent(new Event('input',{bubbles:true}));const voices=Array.from(q('qpVoiceChoice').options);if(voiceLanguages.includes(targetLang.value)){speechLanguage.value=targetLang.value;document.getElementById('qpSpeechLanguage').dispatchEvent(new Event('change'));}translateStatus.textContent='Překlad připraven pro hlas.'};translateStatus.textContent='Překlad hotový.'}catch(error){translateStatus.textContent='Překlad selhal: '+error.message}finally{translateButton.disabled=false}};
 translateRow.append(sourceLang,targetLang,translateButton,translateStatus);
 voiceComposer.append(translateRow,translatedPreview,useTranslation);

 const voiceLanguages=['en','cs','de','fr','es','it','pl','pt','ru','uk','nl','ro','ja','zh','hi'];
 const voiceStyles=[['documentary','Dokumentární vypravěč','Documentary narrator',.88,1],['calm','Klidný a uklidňující','Calm and soothing',.82,.97],['natural','Přirozený konverzační','Natural conversation',1,1],['warm','Hřejivý empatický','Warm and empathetic',.92,1.02],['commercial','Profesionální reklama','Professional commercial',1.04,1],['fairytale','Pohádkový vypravěč','Fairytale narrator',.88,1.05],['social','Energický pro sociální sítě','Energetic social media',1.08,1.04]];
 const voiceSelectors=document.createElement('div');voiceSelectors.className='qpGrid';voiceSelectors.style.cssText='width:100%;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px';
 function voiceField(id,cs,en,select){const l=document.createElement('label'),s=document.createElement('span');s.dataset.cs=cs;s.dataset.en=en;s.textContent=t(cs,en);l.append(s,select);select.id=id;voiceSelectors.append(l);}
 const speechLanguage=document.createElement('select'),speechGender=document.createElement('select'),speechStyle=document.createElement('select'),speechEmotion=document.createElement('select');
 for(const code of voiceLanguages){let title=code;try{title=new Intl.DisplayNames([code],{type:'language'}).of(code)}catch{}speechLanguage.add(new Option(title,code))}
 speechLanguage.value=voiceLanguages.includes(localStorage.getItem('qa-studio-language'))?localStorage.getItem('qa-studio-language'):'en';
 for(const [id,cs,en] of [['any','Všechny dostupné hlasy','All available voices'],['female','Ženský hlas','Female voice'],['male','Mužský hlas','Male voice'],['unknown','Neurčený typ hlasu','Unspecified voice type']]){const o=new Option(t(cs,en),id);o.dataset.cs=cs;o.dataset.en=en;speechGender.add(o)}
 for(const [id,cs,en] of voiceStyles){const o=new Option(t(cs,en),id);o.dataset.cs=cs;o.dataset.en=en;speechStyle.add(o)}
 voiceField('qpSpeechLanguage','Jazyk dabingu','Narration language',speechLanguage);
 voiceField('qpSpeechGender','Typ hlasu','Voice type',speechGender);
 voiceField('qpSpeechStyle','Styl vyprávění','Narration style',speechStyle);
 for(const [id,cs,en] of [['neutral','Normální','Neutral'],['happy','Veselý','Happy'],['sad','Smutný','Sad'],['angry','Naštvaný','Angry'],['calm','Uklidňující','Soothing'],['excited','Nadšený','Excited'],['serious','Vážný','Serious'],['surprised','Překvapený','Surprised']]){const o=new Option(t(cs,en),id);o.dataset.cs=cs;o.dataset.en=en;speechEmotion.add(o)}
 voiceField('qpSpeechEmotion','Emoce hlasu','Voice emotion',speechEmotion);
 const deviceVoice=voiceControls.querySelector('#qpVoiceChoice');const deviceLabel=deviceVoice.parentElement;voiceSelectors.append(deviceLabel);voiceComposerRow.after(voiceSelectors);
 const voiceNotice=document.createElement('p');voiceNotice.id='qpSpeechAvailability';voiceNotice.setAttribute('role','status');voiceSelectors.after(voiceNotice);
 const styleNote=document.createElement('p');styleNote.dataset.cs='Styly a emoce upravují tempo, výšku a pauzy hlasu zařízení. Jde o přibližný výraz, nikoli hlasy herců nebo neuronový emocionální dabing. Poslech není zvuková stopa ke stažení.';styleNote.dataset.en='Styles and emotions adjust the pace, pitch and pauses of a device voice. These are approximate expressions, not actor voices or neural emotional speech. Preview is not a downloadable audio track.';voiceNotice.after(styleNote);


 q('qpVoice').prepend(voiceComposer);
 const voiceComposerStyle=document.createElement('style');voiceComposerStyle.textContent='.qpVoiceComposer{display:grid;gap:8px;padding:12px;border:1px solid rgba(160,110,220,.45);border-radius:14px;background:rgba(110,65,170,.07)}.qpVoiceComposerRow label{display:block;width:100%}.qpVoiceComposerActions{display:flex;align-items:end;gap:8px;flex-wrap:wrap}.qpVoiceComposerActions>.qpActions{display:flex;flex-wrap:wrap;gap:6px}.qpVoiceComposerActions>label{min-width:170px;flex:1}.qpVoiceComposerActions button{min-height:38px}.qpVoiceAdvanced{margin-top:4px}@media(max-width:600px){.qpVoiceComposer{padding:9px}.qpVoiceComposerActions{display:grid;grid-template-columns:1fr 1fr}.qpVoiceComposerActions>label{grid-column:1/-1}.qpVoiceComposerActions>.qpActions{grid-column:1/-1}}';root.append(voiceComposerStyle);
 const nodes=Array.from(root.children);const previewNode=q('qpPreview'),videoNode=q('qpPlayer');
 stage.append(previewNode,videoNode,q('qpPlay').parentElement,q('qpSeek').parentElement);
 for(const id of ['qpImage','qpSound','qpVoice','qpVideo'])panel.append(q(id));
 prompt.append(q('qpPrompt').parentElement,q('qpCopy').parentElement);
 const lanes=q('qpLanes'),clipList=q('qpClips');timeline.append(lanes);
 const clipDetails=document.createElement('details');const clipSummary=document.createElement('summary');clipSummary.dataset.cs='Střih a nastavení klipů';clipSummary.dataset.en='Trim and clip settings';clipDetails.append(clipSummary,clipList);timeline.append(clipDetails);
 const tabs=[['image','▧','Obrázky','Images'],['video','▶','Video','Video'],['voice','🎙','Hlas','Voice'],['sound','♫','Zvuk','Sound'],['motion','✦','Animace','Motion']];
 for(const [key,icon,cs,en] of tabs){const b=document.createElement('button');b.type='button';b.dataset.tool=key;b.dataset.cs=icon+' '+cs;b.dataset.en=icon+' '+en;b.onclick=()=>window.qaOpenEditorMode?.(key);tools.append(b)}
 const banner=document.createElement('div');banner.className='qpMobileHero';banner.innerHTML='<strong>Vytvořte svůj příběh</strong><small>QA Studio AI PRO</small>';const heading=document.createElement('h3');heading.className='qpMobileTitle';heading.textContent='Multimediální editor';const fold=document.createElement('details');fold.className='qpTimelineFold';const fs=document.createElement('summary');fs.textContent='Projekt · časová osa';fold.append(fs,timeline);workspace.append(banner,heading,stage,tools,fold,prompt,help,q('qpStatus'),panel);panel.id='qaUnderVideoTools';panel.setAttribute('role','region');panel.setAttribute('aria-label','Ovládání vybraného nástroje / Selected tool controls');root.replaceChildren(workspace);const upper=document.getElementById('qaUnifiedTools');if(upper){const old=upper.querySelector('.quTabs');if(old){const existing=new Set(['image','video','voice','sound','motion']);for(const b of [...old.querySelectorAll('button')]){if(existing.has(b.dataset.qaEditorMode))continue;const copy=b.cloneNode(true);copy.textContent=({'backgrounds':'▧ Pozadí','living':'♧ Postavy','editor':'▣ Scéna','funny':'✦ AI nástroje'})[b.dataset.qaEditorMode]||b.textContent;copy.onclick=()=>b.click();tools.append(copy)}}}const unifiedStyle=document.createElement('style');unifiedStyle.textContent='#qaSceneLib.qu-preparation #qaUnifiedTools{display:none!important}#qaPrepStudio .qpToolNav{grid-template-columns:repeat(3,minmax(0,1fr))!important}';document.head.append(unifiedStyle);const luxury=document.createElement('style');luxury.textContent=`@media(max-width:700px){#qaPrepStudio,#qaUnifiedTools{font-family:system-ui,-apple-system,Arial,sans-serif!important;color:#f3e5c8!important;background:radial-gradient(ellipse at top,#35240d55,transparent 45%),#090909!important;border-color:#a17a38!important;box-shadow:inset 0 0 14px #b8893020!important}#qaPrepStudio button,#qaUnifiedTools button{background:radial-gradient(ellipse at 50% 0%,#ad782b66,transparent 65%),linear-gradient(160deg,#302316,#100e0b 65%)!important;border:1px solid #b78c46!important;color:#ffe8b8!important;box-shadow:inset 0 1px 4px #e9b95755,0 0 6px #c18b2925!important;font-weight:600!important;letter-spacing:.05px!important}#qaUnifiedTools .quTabs{grid-template-columns:repeat(3,minmax(0,1fr))!important;gap:5px!important}#qaUnifiedTools .quTabs button{min-height:42px!important;padding:6px 3px!important;font-size:11px!important}#qaUnifiedTools h2{font-size:17px!important;color:#f2ce85!important}#qaUnifiedTools p{font-size:12px!important;color:#d7c7a8!important}#qaPrepStudio .qpToolNav button{font-size:11px!important;min-height:44px!important}#qaPrepStudio .qpStage{border-color:#b78c46!important;background:#090909!important}#qaPrepStudio .qpMobileHero{min-height:140px!important;box-shadow:inset 0 0 12px #e5ae4655,0 0 8px #c08c3633!important}#qaPrepStudio .qpMobileTitle{color:#f4d99f!important;font-weight:650!important}#qaPrepStudio label,#qaPrepStudio summary,#qaUnifiedTools summary{color:#e8d4ac!important;font-size:12px!important}#qaPrepStudio input,#qaPrepStudio select{accent-color:#e8b74e!important;background-color:#18130d!important;color:#f3dfb8!important;border-color:#8d6b38!important}#qaPrepStudio .qpToolPanel,#qaPrepStudio .qpTimelineFold{background:linear-gradient(145deg,#251b10,#0b0a08)!important}#qaUnifiedTools details,#qaUnifiedTools [class*=step]{background:#1c160e!important;border-color:#92703b!important;color:#ead6ad!important}}`;document.head.append(luxury);
 style.textContent+=` 
 #qaPrepStudio .qpStage canvas.qaEmptyPreview{background:#101010!important;background-image:none!important} 
 
 @media(max-width:700px){#qaPrepStudio .qpMobileHero{min-height:108px;border:1px solid #b88a38;border-radius:12px;background:linear-gradient(90deg,#08080822,#080808bb),url('./assets/branding/hero.webp') center/cover;display:flex;flex-direction:column;align-items:flex-end;justify-content:center;padding:12px;color:#ffe0a0;text-shadow:0 2px 4px #000}#qaPrepStudio .qpMobileHero strong{font:italic bold 22px Georgia;max-width:150px;text-align:right}#qaPrepStudio .qpMobileTitle{font-size:17px}#qaPrepStudio .qpWorkspace{gap:6px}#qaPrepStudio .qpStage canvas,#qaPrepStudio .qpStage video{max-height:24vh;width:100%;object-fit:contain}#qaPrepStudio .qpToolNav{position:static!important;grid-template-columns:repeat(3,minmax(0,1fr))!important}#qaPrepStudio .qpToolNav button{min-height:48px;background:radial-gradient(ellipse at top,#72501c,#15100a 70%)!important;border:1px solid #b58a43!important;border-radius:9px;font-size:12px!important}#qaPrepStudio .qpTimelineFold{border:1px solid #806336;border-radius:9px;padding:8px}#qaPrepStudio .qpStage .qpActions button{font-size:12px;padding:5px}#qaPrepStudio .qpToolPanel{background:#100e0b}#qa3DPanel [data-controls]{display:grid;grid-template-columns:1fr 1fr;gap:4px}#qa3DPanel input{max-width:100%}} 
 @media(min-width:701px){#qaPrepStudio .qpMobileTitle{display:none}}
 #qaPrepStudio{background:#0e1016;border-color:#806336;padding:8px;border-radius:12px}
 #qaPrepStudio .qpWorkspace{display:grid;gap:8px;min-width:0}
 #qaPrepStudio .qpStage{background:#08090c;border:1px solid #59472b;border-radius:10px;padding:6px}
 #qaPrepStudio .qpStage canvas,#qaPrepStudio .qpStage video{max-height:30vh;aspect-ratio:16/9}
 #qaPrepStudio .qpStage label{margin:2px 0}
 #qaPrepStudio .qpToolNav{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:4px;position:sticky;bottom:0;z-index:5;background:#111217;padding:5px 0}
 #qaPrepStudio .qpToolNav button{padding:8px 2px;font-size:11px;background:#1c1d24;border-color:#59472b}
 #qaPrepStudio .qpToolNav button[aria-pressed=true]{background:#49391f;color:#ffe0a0;border-color:#d1a85e}
 #qaPrepStudio .qpToolPanel{min-width:0;background:#15171e;border-radius:10px;padding:8px}
 #qaPrepStudio .qpToolPanel .qpGrid{grid-template-columns:repeat(2,minmax(0,1fr));gap:5px}
 #qaPrepStudio #qpVoiceTiles,#qaPrepStudio #qpVoiceMoreTiles{display:flex!important;overflow-x:auto;gap:5px;scroll-snap-type:x proximity;padding:3px 0} #qaPrepStudio #qpVoiceTiles button,#qaPrepStudio #qpVoiceMoreTiles button{font-size:12px;padding:8px;flex:0 0 auto;scroll-snap-align:start;white-space:nowrap}
 #qaPrepStudio .qpTimeline{background:#14151b;padding:6px;border-radius:8px}
 #qaPrepStudio .qpLane{grid-template-columns:76px 1fr}
 #qaPrepStudio .qpRail{height:24px}
 #qaPrepStudio .qpBlock{height:18px;padding:2px}
 #qaPrepStudio button{background:#252119;border-color:#8b7045;padding:7px 9px}
 #qaPrepStudio input,#qaPrepStudio select,#qaPrepStudio textarea{background:#202127;border-color:#635438;padding:6px}
 #qaPrepStudio details summary{cursor:pointer;color:#e8c88d;font-size:13px;padding:6px}
 #qaPrepStudio .qpActions{margin:4px 0;gap:5px}
 #qaPrepStudio label{margin:4px 0}
 #qaPrepStudio p{margin:4px 0}
 `;
const status=(a,b)=>{q('qpStatus').textContent=t(a,b)};
 let sceneRunning=false;let mode='image',image=null,sourceAudio=null,audioContext=null,soundNode=null,soundSeq=0,clips=[],nextId=1,frame=0,running=false,position=0,started=0,visualId=null,voiceList=[];
 const colors={image:'#7c3aed',motion:'#2563eb',voice:'#be185d',sound:'#047857',effects:'#b45309',video:'#0e7490'};
 const qaApprovedStyle=document.createElement('style');qaApprovedStyle.textContent=`
#qaPrepStudio{background:#080808!important;border:0!important;padding:5px!important}
#qaPrepStudio .qpMobileHero{display:flex!important;min-height:108px;flex-direction:column;align-items:flex-end;justify-content:center;padding:12px;border:1px solid #b88a38;border-radius:12px;background:linear-gradient(90deg,#08080822,#080808bb),url('./assets/branding/hero.webp') center/cover;color:#ffe0a0;box-sizing:border-box}
#qaPrepStudio .qpWorkspace{gap:8px!important}
#qaPrepStudio .qpStage{position:relative;border:1px solid #c79a48!important;border-radius:14px!important;padding:5px!important;box-shadow:0 0 10px #d4a23c25}
#qaPrepStudio .qpStage canvas,#qaPrepStudio .qpStage video{width:100%;max-height:35vh!important;aspect-ratio:16/9;object-fit:contain;border-radius:10px}
#qaPrepStudio .qpToolNav{display:grid!important;grid-template-columns:repeat(5,minmax(0,1fr))!important;gap:5px!important;position:static!important;background:transparent!important}
#qaPrepStudio .qpToolNav button{min-width:0;min-height:58px!important;padding:5px 1px!important;font-size:10px!important;line-height:1.15;white-space:normal;border-radius:10px!important;background:radial-gradient(ellipse at top,#a978344d,transparent 65%),#100e0a!important}
#qaPrepStudio .qpToolNav button[aria-pressed=true]{border-color:#ffe0a0!important;box-shadow:0 0 8px #d9a43e88!important}
#qaPrepStudio .qpToolNav button::before{display:block;font-size:22px;color:#efc875;margin-bottom:4px;content:'◇'}
#qaPrepStudio .qpToolNav button[data-tool=image]::before{content:'▧'}
#qaPrepStudio .qpToolNav button[data-tool=video]::before{content:'▶'}
#qaPrepStudio .qpToolNav button[data-tool=voice]::before{content:'♩'}
#qaPrepStudio .qpToolNav button[data-tool=sound]::before{content:'♫'}
#qaPrepStudio .qpToolNav button[data-tool=motion]::before{content:'✦'}
#qaPrepStudio .qpToolPanel{border:0!important;padding:5px!important}
#qaPrepStudio .qaProjectActions{display:grid;grid-template-columns:1fr 1fr;gap:6px}
#qaPrepStudio .qaProjectActions button{background:linear-gradient(155deg,#ffdf8b,#b77a24)!important;color:#171006!important;font-weight:700!important}
#qaInlineLibrary h2{font-size:23px!important;letter-spacing:-.4px}
#qaInlineLibrary [data-categories] button{border-radius:10px!important;border:1px solid #d5a04c!important;box-shadow:0 0 5px #c38a3633!important}
`;document.head.append(qaApprovedStyle);
const qaApprovedActions=document.createElement('div');qaApprovedActions.className='qaProjectActions';const qaExportScene=document.createElement('button');qaExportScene.type='button';qaExportScene.dataset.cs='Otevřít scénový editor';qaExportScene.dataset.en='Open scene editor';qaExportScene.textContent=t(qaExportScene.dataset.cs,qaExportScene.dataset.en);qaExportScene.onclick=()=>window.qaOpenEditorMode?.('editor');const qaOpenProject=document.createElement('button');qaOpenProject.type='button';qaOpenProject.id='qaOpenProject';qaOpenProject.dataset.cs='Načíst projekt';qaOpenProject.dataset.en='Open project';qaOpenProject.textContent=t(qaOpenProject.dataset.cs,qaOpenProject.dataset.en);
const qaProjectInput=document.createElement('input');qaProjectInput.id='qaProjectInput';qaProjectInput.type='file';qaProjectInput.accept='.json,application/json';qaProjectInput.hidden=true;qaOpenProject.onclick=()=>qaProjectInput.click();
qaProjectInput.onchange=async()=>{const file=qaProjectInput.files?.[0];qaProjectInput.value='';if(!file)return;if(file.size>84*1024*1024){status('Projekt je příliš velký.','Project is too large.');return}qaOpenProject.disabled=true;try{
 const data=qaDecodeProject(JSON.parse(await file.text()));if(qaRestoreClipsRunning){status('Původní projekt se ještě načítá.','Existing project is still loading.');return}
 if(clips.length&&!window.confirm(t('Nahradit aktuální časovou osu uloženým projektem?','Replace the current timeline with the saved project?')))return;
 if(await window.qaCheckEditorAccess?.()!==true)return;
 qaResetUndo();stop();stopSound();cancelVoice();for(const c of clips){c.el.pause?.();URL.revokeObjectURL(c.url)}clips=[];position=0;visualId=null;
 for(const c of data.items){const item=addFile(c.track,c.file,c.name,undefined,c.start);if(item){item.offset=c.offset;item.volume=c.volume;item.qaSavedLen=c.len;}}
 q('qpSpeech').value=data.text;q('qpPrompt').value=data.prompt;fold.open=true;toolFold.open=true;render();status('Projekt načten. Média se připravují.','Project loaded. Preparing media.');
 }catch(err){console.warn('Project import failed',err);status('Neplatný nebo nepodporovaný projekt.','Invalid or unsupported project.')}finally{qaOpenProject.disabled=false}};
qaApprovedActions.append(qaOpenProject,qaProjectInput,qaExportScene);fold.after(qaApprovedActions);const saveFold=document.createElement('details');saveFold.className='qpTimelineFold';const saveSummary=document.createElement('summary');saveSummary.dataset.cs='Otevřít starší projekt';saveSummary.dataset.en='Open older project';saveFold.append(saveSummary);qaApprovedActions.before(saveFold);saveFold.append(qaApprovedActions);const compactStyle=document.createElement('style');compactStyle.textContent='#qaPrepStudio .qpTimelineFold{padding:5px!important;margin:3px 0!important}#qaPrepStudio details>summary{cursor:pointer;padding:5px!important;font-size:13px!important}#qaPrepStudio .qaProjectActions button{min-height:32px!important;padding:5px!important;font-size:12px!important}#qaUnderVideoTools button{padding:6px 8px!important;font-size:13px!important;min-height:34px!important}#qaUnderVideoTools{gap:5px!important}';document.head.append(compactStyle);

const qaActualSideRow=document.createElement('div');qaActualSideRow.className='qaActualSideRow';
const qaLeftRail=document.createElement('div'),qaRightRail=document.createElement('div');qaLeftRail.className=qaRightRail.className='qaActualRail';qaLeftRail.classList.add('qaLeftRail');qaRightRail.classList.add('qaRightRail');
stage.before(qaActualSideRow);qaActualSideRow.append(qaLeftRail,stage,qaRightRail);
function qaRails(){for(const button of [...tools.querySelectorAll('button')]){if((button.dataset.tool||button.dataset.qaEditorMode)==='living'){button.hidden=true;button.style.display='none';continue;}button.dataset.qaRail='true';button.type='button';button.setAttribute('aria-controls','qaUnderVideoTools');if(!button.hasAttribute('aria-pressed'))button.setAttribute('aria-pressed','false');(qaLeftRail.children.length<=qaRightRail.children.length?qaLeftRail:qaRightRail).append(button)}}
new MutationObserver(qaRails).observe(tools,{childList:true});qaRails();

 // Compact mobile layout: tool tabs above the canvas, playback and timeline below.
 heading.remove();
 const qaPlaybackBar=document.createElement('div');qaPlaybackBar.className='qaPlaybackBar';
 const playActions=q('qpPlay').parentElement,seekControl=q('qpSeek').parentElement;
 qaPlaybackBar.append(playActions,seekControl);
 qaActualSideRow.after(qaPlaybackBar);

// Keep both tool groups together above the preview, with playback below it.
const qaTopTools=document.createElement('div');qaTopTools.className='qaTopTools';
qaActualSideRow.before(qaTopTools);
qaTopTools.append(qaLeftRail,qaRightRail);

 // Preview first: photo/video workspace immediately under the homepage banner.
 const qaMediaMode=document.createElement('div');qaMediaMode.className='qaMediaMode qaUnifiedModeBar';
 const qaModeOptions=[
 ['image','▧ Foto'],['video','▶ Video'],['voice','🎙 Hlas'],['sound','♫ Zvuk'],
 ['backgrounds','▧ Pozadí'],['objects','♙ Objekty'],['motion','✧ Pohyb'],
 ['living','♧ Postavy'],['editor','▤ Vrstvy'],['funny','✦ Efekty']
 ];
 for(const [mode,label] of qaModeOptions){
  const button=document.createElement('button');button.type='button';button.textContent=label;button.dataset.cs=label;button.dataset.en=({image:'▧ Photo',video:'▶ Video',voice:'🎙 Voice',sound:'♫ Sound',backgrounds:'▧ Backgrounds',objects:'♙ Objects',motion:'✧ Motion',living:'♧ Characters',editor:'▤ Layers',funny:'✦ Effects'})[mode];button.dataset.mediaMode=mode;
  button.setAttribute('aria-pressed',String(mode==='image'));
  button.onclick=()=>{
   // Keep the user in the same editor; existing access checks remain in force.
   if(typeof window.qaOpenEditorMode==='function')window.qaOpenEditorMode(mode);
   else window.dispatchEvent(new CustomEvent('qa:motion-mode',{detail:mode}));
  };
  qaMediaMode.append(button);
 }
 const qaSyncModeButtons=mode=>{for(const button of qaMediaMode.querySelectorAll('button'))button.setAttribute('aria-pressed',String(button.dataset.mediaMode===mode));};
 window.addEventListener('qa:motion-mode',event=>{if(qaModeOptions.some(([mode])=>mode===event.detail))qaSyncModeButtons(event.detail)});
 qaActualSideRow.before(qaMediaMode);
 qaActualSideRow.after(qaTopTools);
 qaTopTools.after(qaPlaybackBar);

qaActualSideRow.after(qaPlaybackBar);

 const qaMobileToolLayout=document.createElement('style');qaMobileToolLayout.textContent=`
 @media(max-width:700px){
 #qaPrepStudio .qpMobileTitle{display:none!important}
 #qaPrepStudio .qaActualSideRow{display:flex!important;flex-direction:column!important;gap:6px!important}
 #qaPrepStudio .qaActualSideRow .qaActualRail{display:flex!important;flex-direction:row!important;flex-wrap:nowrap!important;width:100%!important;gap:5px!important;overflow-x:auto!important;scrollbar-width:thin}
 #qaPrepStudio .qaActualSideRow .qaActualRail button{flex:0 0 52px!important;min-height:44px!important;height:44px!important;padding:4px!important;font-size:12px!important;background-size:cover!important}
 #qaPrepStudio .qaActualSideRow .qpStage{order:3!important;width:100%!important;margin:0!important}
 #qaPrepStudio .qaActualSideRow .qaLeftRail{order:1!important}
 #qaPrepStudio .qaActualSideRow .qaRightRail{order:2!important}
 #qaPrepStudio .qaPlaybackBar{display:flex!important;flex-direction:column!important;align-items:center!important;gap:4px!important;padding:2px 6px!important}
 #qaPrepStudio .qaPlaybackBar .qpActions{display:flex!important;justify-content:center!important;gap:8px!important;margin:0!important}
 #qaPrepStudio .qaPlaybackBar label{width:100%!important;display:flex!important;flex-direction:column!important;gap:4px!important;margin:0!important}
 #qaPrepStudio .qaPlaybackBar input[type=range]{width:100%!important;margin:0!important}
 #qaPrepStudio .qpStage{padding:4px!important}
 #qaPrepStudio .qpStage canvas,#qaPrepStudio .qpStage video{max-height:42vh!important;width:100%!important}
 }
 `;document.head.append(qaMobileToolLayout);

const qaRailCSS=document.createElement('style');qaRailCSS.textContent=`
#qaPrepStudio .qpWorkspace{display:flex!important;flex-direction:column!important;gap:8px!important}
#qaPrepStudio .qaActualSideRow{display:grid!important;grid-template-columns:clamp(46px,13vw,88px) minmax(0,1fr) clamp(46px,13vw,88px);gap:5px;width:100%;align-items:start}
#qaPrepStudio .qaActualRail{display:flex;flex-direction:column;gap:5px;min-width:0}
#qaPrepStudio .qaActualRail button{min-height:44px;padding:5px 2px!important;font-size:clamp(9px,2.5vw,13px);white-space:normal;overflow-wrap:anywhere;line-height:1.2;border:1px solid #b68b45!important;border-radius:9px;background:linear-gradient(150deg,#47321e,#100d09)!important;color:#ffe2a5!important}
#qaPrepStudio .qaActualRail button[aria-pressed=true]{border-color:#ffe0a0!important;box-shadow:0 0 8px #d9a43e88!important}
#qaPrepStudio .qaActualSideRow .qpStage{min-width:0;width:100%;box-sizing:border-box}
#qaPrepStudio .qpToolNav{display:none!important}
#qaPrepStudio #qaUnderVideoTools{width:100%;box-sizing:border-box;min-width:0;position:static!important}
#qaSceneLib #qaUnderVideoTools [hidden]{display:none!important}
#qaSceneLib #qaUnderVideoTools .qsl-layout[hidden]{display:none!important}
#qaPrepStudio .qaActualRail button:focus-visible{outline:2px solid #ffe0a0;outline-offset:2px}
`;document.head.append(qaRailCSS);
const fantasyStyle=document.createElement('style');fantasyStyle.textContent=`
#qaPrepStudio{background:radial-gradient(ellipse at 50% 0%,#32204488,transparent 60%),#09080e!important}
#qaPrepStudio .qaActualSideRow .qpStage{position:relative;border:2px solid #bfa16a!important;border-radius:14px!important;background:linear-gradient(145deg,#21152d,#09090f 65%)!important;box-shadow:0 0 18px #9766cf30,inset 0 0 12px #d7b16b25!important}
#qaPrepStudio .qaActualSideRow .qpStage::before,#qaPrepStudio .qaActualSideRow .qpStage::after{content:'✦';position:absolute;top:-8px;color:#ffe0a0;font-size:14px;line-height:14px;pointer-events:none;text-shadow:0 0 8px #d7aaff;z-index:2}
#qaPrepStudio .qaActualSideRow .qpStage::before{left:7px}#qaPrepStudio .qaActualSideRow .qpStage::after{right:7px}
#qaPrepStudio .qaActualRail button{background:radial-gradient(ellipse at top,#67478066,transparent 70%),linear-gradient(145deg,#30243d,#100e18)!important;border:1px solid #a68a59!important;color:#f6dfb5!important;box-shadow:inset 0 1px 0 #e8c88d33,0 2px 5px #0005!important;transition:box-shadow .18s,border-color .18s}
#qaPrepStudio .qaActualRail button[aria-pressed=true]{background:radial-gradient(ellipse at top,#8d62bc88,transparent 85%),#261a37!important;border-color:#ffe2a2!important;box-shadow:0 0 12px #bc8aff77,inset 0 0 8px #f1cf7655!important}
#qaPrepStudio #qaUnderVideoTools{background:linear-gradient(145deg,#20172c,#100e17 75%)!important;border:1px solid #92774e!important;border-radius:12px!important;padding:10px!important;box-shadow:inset 0 1px 0 #e9c68122}
#qaPrepStudio .qpTimelineFold{background:linear-gradient(135deg,#21182e,#100e17)!important;border:1px solid #806b50!important}
#qaPrepStudio .qpToolPanel h3,#qaPrepStudio summary{color:#f0d49e!important}
@media(prefers-reduced-motion:reduce){#qaPrepStudio .qaActualRail button{transition:none}}
`;document.head.append(fantasyStyle);
const artStyle=document.createElement('style');artStyle.textContent=`
#qaPrepStudio{background:linear-gradient(180deg,#100e16ed,#0b090df5),url('./assets/branding/hero.webp') center top/cover!important}
#qaPrepStudio .qaActualSideRow .qpStage{border:1px solid #d0ad70!important;border-radius:14px!important;box-shadow:0 0 0 3px #18131b,0 0 0 4px #94734366,0 8px 24px #0008!important}
#qaPrepStudio .qaActualRail button{position:relative;isolation:isolate;overflow:hidden;min-height:58px!important;background:linear-gradient(180deg,#17121c55,#0b090ef5),var(--qa-art, url('./assets/branding/hero.webp')) center/cover!important;color:#fff0d2!important;border:1px solid #b18d57!important;border-radius:10px!important;text-shadow:0 1px 4px #000,0 1px 8px #000;font-weight:700!important;box-shadow:inset 0 0 8px #d6ae5630,0 3px 8px #0007!important}
#qaPrepStudio .qaActualRail button[aria-pressed=true]{border-color:#ffe1a0!important;box-shadow:0 0 10px #e9b65d77,inset 0 0 8px #e9b65d44!important}
#qaPrepStudio #qaUnderVideoTools{background:linear-gradient(145deg,#211a22,#100d12)!important;border:1px solid #92734c!important}
`;document.head.append(artStyle);
const approvedStyle=document.createElement('style');approvedStyle.textContent=`
#qaPrepStudio{background:radial-gradient(ellipse at top,#36203b66,transparent 60%),#100d13!important;border:1px solid #b18b49!important;border-radius:18px!important}
#qaPrepStudio .qaActualSideRow{grid-template-columns:minmax(120px,19%) minmax(0,1fr) minmax(120px,19%);gap:12px}
#qaPrepStudio .qaActualRail button{min-height:54px!important;border-radius:11px!important;background-color:#17100e!important;box-shadow:inset 0 0 0 1px #f3c46b33,0 3px 8px #0009!important}
#qaPrepStudio .qaActualRail button[aria-pressed=true]{background-image:linear-gradient(110deg,#6923b8b8,#27103b88),var(--qa-art)!important;border-color:#f0b6ff!important;box-shadow:0 0 12px #d35bff88,inset 0 0 10px #ad50ff55!important}
#qaPrepStudio .qaActualSideRow .qpStage{border:2px solid #e2b866!important;box-shadow:0 0 0 3px #332211,0 0 0 4px #d1a052,0 0 18px #e8a74244!important}
#qaPrepStudio #qaUnderVideoTools{border:1px solid #d6a857!important;border-radius:14px!important;background:linear-gradient(155deg,#241b29,#100c12)!important}
#qaPrepStudio input[type=range]{accent-color:#b65aef}
#qaPrepStudio .qpTimelineFold{border:1px solid #b28a4a!important;border-radius:12px!important}
@media(max-width:700px){
#qaPrepStudio .qaActualSideRow{display:grid!important;grid-template-columns:minmax(48px,17%) minmax(0,1fr) minmax(48px,17%)!important;gap:6px!important}
#qaPrepStudio .qaActualSideRow .qpStage{grid-column:2;grid-row:1;width:100%!important;margin-bottom:6px}
#qaPrepStudio .qaActualRail{display:flex!important;flex-direction:column;gap:4px!important;grid-row:1}
#qaPrepStudio .qaActualRail button{min-height:54px!important;font-size:10px!important;padding:5px 2px!important}
#qaPrepStudio #qaUnderVideoTools{padding:8px!important;overflow-wrap:anywhere}
#qaPrepStudio #qaUnderVideoTools img{max-width:100%}
}
`;document.head.append(approvedStyle);
const finalFrame=document.createElement('style');finalFrame.textContent=`
#qaPrepStudio .qaActualSideRow .qpStage{overflow:visible!important}
#qaPrepStudio .qaActualSideRow .qpStage::before,#qaPrepStudio .qaActualSideRow .qpStage::after{content:'◆';color:#ffdb91;text-shadow:0 0 7px #ffb84a;top:-9px}
#qaPrepStudio .qaActualRail button{background-color:#21150e!important;border-color:#bd9458!important;min-width:0}
#qaPrepStudio .qaActualRail button:active{filter:brightness(1.18)}
#qaPrepStudio #qaUnderVideoTools{scroll-margin-top:12px}
#qaPrepStudio #qaUnderVideoTools [hidden]{display:none!important}
#qaPrepStudio .qpTimelineFold>summary{color:#f0ce92!important;padding:8px;cursor:pointer}
#qaPrepStudio .qpStage canvas,#qaPrepStudio .qpStage video{max-width:100%;object-fit:contain}
@media(max-width:700px){#qaPrepStudio .qpStage canvas,#qaPrepStudio .qpStage video{max-height:45vh!important}#qaPrepStudio .qaActualRail button{min-height:48px!important}#qaPrepStudio .qaActualSideRow{gap:5px!important}}
#qaPrepStudio{background:linear-gradient(180deg,#100d13bb 0%,#100d13f5 360px),url('./assets/branding/hero.webp') center top/100% auto no-repeat,#100d13!important;box-shadow:inset 0 0 0 3px #211721,inset 0 0 0 4px #9c774955!important;padding:clamp(8px,1.5vw,20px)!important}
#qaPrepStudio .qaActualRail button{background-image:linear-gradient(0deg,#09060de8 0%,#100b1744 65%,#100b1722),var(--qa-art)!important;min-height:76px!important;background-position:center!important;background-size:cover!important;border:1px solid #d4ae68!important}
#qaPrepStudio .qaActualRail button[aria-pressed=true]{background-image:linear-gradient(0deg,#391050e8,#752ac944),var(--qa-art)!important}
#qaPrepStudio .qaActualRail button:focus-visible{outline:2px solid #ffe1a0;outline-offset:2px}
#qaPrepStudio .qaActualSideRow .qpStage{position:relative}
#qaPrepStudio .qaActualSideRow .qpStage::before{position:absolute;left:12px;z-index:2;pointer-events:none}
#qaPrepStudio .qaActualSideRow .qpStage::after{position:absolute;right:12px;z-index:2;pointer-events:none}
@media(max-width:700px){#qaPrepStudio .qaActualRail button{min-height:60px!important}#qaPrepStudio .qaActualSideRow .qpStage{margin:4px 0 8px}}
`;document.head.append(finalFrame);fold.open=true;
 // Last mobile override: older rail styles were appended after the first layout fix.
 const qaLayoutPlacement=document.createElement('style');qaLayoutPlacement.textContent=`
@media(max-width:700px){
 #qaPrepStudio .qpWorkspace>.qaTopTools{display:flex!important;flex-wrap:wrap!important;gap:5px!important;width:100%!important;order:0!important}
 #qaPrepStudio .qpWorkspace>.qaTopTools>.qaActualRail{display:contents!important}
 #qaPrepStudio .qpWorkspace>.qaTopTools button{flex:1 0 52px!important;max-width:90px!important;min-height:44px!important;height:44px!important;padding:4px!important}
 #qaPrepStudio .qpWorkspace>.qaActualSideRow{order:1!important;display:block!important;width:100%!important}
 #qaPrepStudio .qpWorkspace>.qaActualSideRow>.qpStage{display:block!important;width:100%!important}
 #qaPrepStudio .qpWorkspace>.qaPlaybackBar{order:2!important;display:flex!important;flex-direction:column!important;width:100%!important}
 #qaPrepStudio .qpWorkspace>.qaDirectImport{order:3!important}
 #qaPrepStudio .qpWorkspace>#qaUnderVideoTools{order:4!important}
 #qaPrepStudio .qpWorkspace>.qpTimelineFold{order:5!important}
 #qaPrepStudio .qpWorkspace>.qpMobileTitle{display:none!important}
 #qaPrepStudio .qpStage>.qpActions,#qaPrepStudio .qpStage>label:has(#qpSeek){display:none!important}
}`;document.head.append(qaLayoutPlacement);
 const qaMobileFinal=document.createElement('style');qaMobileFinal.textContent=`
 @media(max-width:700px){
 #qaPrepStudio .qpWorkspace>.qaActualSideRow{display:flex!important;flex-direction:column!important;grid-template-columns:none!important;align-items:stretch!important;gap:6px!important}
 #qaPrepStudio .qpWorkspace>.qaActualSideRow>.qaActualRail{display:flex!important;flex-direction:row!important;flex-wrap:nowrap!important;width:100%!important;max-width:100%!important;overflow-x:auto!important;gap:5px!important;min-height:44px!important}
 #qaPrepStudio .qpWorkspace>.qaActualSideRow>.qaLeftRail{order:0!important}
 #qaPrepStudio .qpWorkspace>.qaActualSideRow>.qaRightRail{order:1!important}
 #qaPrepStudio .qpWorkspace>.qaActualSideRow>.qpStage{order:2!important;width:100%!important;max-width:100%!important;margin:0!important}
 #qaPrepStudio .qpWorkspace>.qaActualSideRow>.qaActualRail>button{flex:0 0 52px!important;min-height:44px!important;height:44px!important;padding:4px!important;background-size:cover!important}
 #qaPrepStudio .qpWorkspace>.qaPlaybackBar{display:flex!important;flex-direction:column!important;align-items:center!important;width:100%!important;gap:5px!important}
 #qaPrepStudio .qpWorkspace>.qaPlaybackBar>.qpActions{display:flex!important;justify-content:center!important;gap:8px!important;margin:0!important}
 #qaPrepStudio .qpWorkspace>.qaPlaybackBar>label{display:flex!important;flex-direction:column!important;width:100%!important;margin:0!important}
 #qaPrepStudio .qpWorkspace>.qaPlaybackBar input[type=range]{width:100%!important}
 #qaPrepStudio .qpMobileTitle{display:none!important}
 }
 #qaPrepStudio{width:calc(100vw - 12px)!important;max-width:none!important;margin-left:calc(50% - 50vw + 6px)!important;margin-right:0!important;padding:6px!important;box-sizing:border-box!important;overflow-x:clip!important}
 #qaPrepStudio .qpWorkspace{width:100%!important;max-width:none!important;min-width:0!important}
 #qaPrepStudio .qpWorkspace>.qaActualSideRow{width:100%!important;max-width:none!important}
 #qaPrepStudio .qpWorkspace>.qaActualSideRow>.qpStage{width:100%!important;max-width:none!important;padding:2px!important;box-sizing:border-box!important}
 #qaPrepStudio .qpWorkspace>.qaActualSideRow>.qpStage canvas,#qaPrepStudio .qpWorkspace>.qaActualSideRow>.qpStage video,#qaPrepStudio .qpWorkspace>.qaActualSideRow>.qpStage #qslCanvas{display:block;max-width:100%!important;width:100%!important;max-height:62vh!important;aspect-ratio:16/9!important;object-fit:contain!important}
 #qaPrepStudio .qpWorkspace>.qaActualSideRow>.qpStage #qslCanvas{height:auto!important}
 #qaPrepStudio .qpWorkspace>.qaActualSideRow>.qaActualRail{padding:0 2px!important;box-sizing:border-box!important}
`;document.head.append(qaMobileFinal);


// Compact application-style controls instead of large web accordion rows.
const qaAppTabsStyle=document.createElement('style');qaAppTabsStyle.textContent=`
@media(max-width:700px){
 #qaPrepStudio #qaUnderVideoTools{display:block!important;padding:7px!important;border-radius:12px!important}
 #qaPrepStudio #qaUnderVideoTools :is(details,section){min-width:0!important}
 #qaPrepStudio #qaUnderVideoTools summary,
 #qaPrepStudio .qpTimelineFold>summary,
 #qaPrepStudio .qpProjectDetails>summary,
 #qaPrepStudio .qpWorkspace>details>summary{
 display:flex!important;align-items:center!important;justify-content:center!important;text-align:center!important;
 min-height:42px!important;max-width:100%!important;padding:6px 9px!important;box-sizing:border-box!important;
 border:1px solid #aa874e!important;border-radius:9px!important;
 background:linear-gradient(160deg,#33233f,#15121e)!important;color:#f5dcad!important;
 font-size:12px!important;font-weight:650!important;line-height:1.2!important;
 box-shadow:inset 0 1px 0 #f7e2a025,0 2px 6px #0005!important;
 cursor:pointer!important;list-style:none!important;
 }
 #qaPrepStudio #qaUnderVideoTools summary::-webkit-details-marker,
 #qaPrepStudio .qpWorkspace details>summary::-webkit-details-marker{display:none!important}
 #qaPrepStudio #qaUnderVideoTools summary::before,
 #qaPrepStudio .qpWorkspace details>summary::before{content:'▸';font-size:11px;color:#e3b969;margin-right:5px}
 #qaPrepStudio #qaUnderVideoTools details[open]>summary,
 #qaPrepStudio .qpWorkspace details[open]>summary{background:linear-gradient(160deg,#654184,#281b37)!important;border-color:#e1ba76!important}
 #qaPrepStudio #qaUnderVideoTools details[open]>summary::before,
 #qaPrepStudio .qpWorkspace details[open]>summary::before{content:'▾'}
 #qaPrepStudio #qaUnderVideoTools :is(button,select),
 #qaPrepStudio .qpWorkspace .qaDirectImport button{border-radius:9px!important;min-height:38px!important;font-size:12px!important}
 #qaPrepStudio #qaUnderVideoTools>details,
 #qaPrepStudio #qaUnderVideoTools .qaAccPanel>details{margin:3px 0!important}
 #qaPrepStudio #qaUnderVideoTools details:not([open]){padding-bottom:0!important}
 #qaPrepStudio .qpTimelineFold{padding:4px!important}
}
`;document.head.append(qaAppTabsStyle);
const qaUniformPurpleTabs=document.createElement('style');qaUniformPurpleTabs.textContent=`
@media(max-width:700px){
 #qaPrepStudio .qpWorkspace :is(.qaTopTools button,.qaActualRail button,#qaUnderVideoTools summary,.qpTimelineFold>summary,.qpProjectDetails>summary,.qaDirectImport button,.qpWorkspace>details>summary){
 background:linear-gradient(145deg,#704b91 0%,#4a2d68 55%,#281b3e 100%)!important;
 color:#fbe8c7!important;border:1px solid #c8a46d!important;border-radius:9px!important;
 box-shadow:inset 0 1px 0 #ffffff35,0 2px 6px #0006!important;
 font-size:11px!important;font-weight:650!important;line-height:1.15!important;
 min-height:40px!important;height:auto!important;padding:7px 8px!important;
 text-align:center!important;white-space:normal!important;letter-spacing:0!important;
 }
 #qaPrepStudio .qpWorkspace>.qaTopTools{display:grid!important;grid-template-columns:repeat(4,minmax(0,1fr))!important;gap:5px!important}
 #qaPrepStudio .qpWorkspace>.qaTopTools>.qaActualRail{display:contents!important}
 #qaPrepStudio .qpWorkspace>.qaTopTools button{width:100%!important;max-width:none!important;min-width:0!important;min-height:44px!important}
 #qaPrepStudio #qaUnderVideoTools{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:6px!important}
 #qaPrepStudio #qaUnderVideoTools>details,#qaPrepStudio #qaUnderVideoTools>.qaAccPanel{min-width:0!important;width:100%!important;margin:0!important}
 #qaPrepStudio #qaUnderVideoTools details>summary{min-height:42px!important}
 #qaPrepStudio #qaUnderVideoTools details[open]{grid-column:1/-1!important}
 #qaPrepStudio #qaUnderVideoTools details[open]>summary,
 #qaPrepStudio .qpWorkspace details[open]>summary{background:linear-gradient(145deg,#9368b6,#543078)!important;border-color:#f0c983!important}
 #qaPrepStudio .qpTimelineFold>summary,#qaPrepStudio .qpProjectDetails>summary{width:100%!important}
 #qaPrepStudio .qpWorkspace :is(button,summary){-webkit-tap-highlight-color:transparent}
}
`;document.head.append(qaUniformPurpleTabs);
const qaPreviewFirstStyle=document.createElement('style');qaPreviewFirstStyle.textContent=`
@media(max-width:700px){
 #qaPrepStudio .qpWorkspace{display:flex!important;flex-direction:column!important;gap:5px!important}
 #qaPrepStudio .qpWorkspace>.qaMediaMode{order:0!important;display:flex!important;gap:5px!important;width:100%!important}
 #qaPrepStudio .qaMediaMode button{flex:1!important;min-height:32px!important;padding:4px 8px!important;border-radius:6px!important;background:linear-gradient(145deg,#704b91,#281b3e)!important;color:#f9e3bc!important;border:1px solid #c8a46d!important;font-size:11px!important}
 #qaPrepStudio .qaMediaMode button[aria-pressed=true]{background:linear-gradient(145deg,#9b6fc1,#573478)!important}
 #qaPrepStudio .qpWorkspace>.qaActualSideRow{order:1!important;width:100%!important;display:block!important}
 #qaPrepStudio .qpWorkspace>.qaActualSideRow>.qpStage{display:block!important;width:100%!important;max-width:none!important;margin:0!important;padding:0!important}
 #qaPrepStudio .qpWorkspace>.qaActualSideRow>.qpStage #qpPreview,#qaPrepStudio .qpWorkspace>.qaActualSideRow>.qpStage #qpPlayer{width:100%!important;height:auto!important;aspect-ratio:16/9!important;max-height:none!important;object-fit:contain!important}
 #qaPrepStudio .qpWorkspace>.qaPlaybackBar{order:2!important}
 #qaPrepStudio .qpWorkspace>.qaTopTools{order:3!important}
 #qaPrepStudio .qpWorkspace>.qaDirectImport{order:4!important}
 #qaPrepStudio .qpWorkspace>#qaUnderVideoTools{order:5!important}
 #qaPrepStudio .qpWorkspace>.qpTimelineFold{order:6!important}
}
`;document.head.append(qaPreviewFirstStyle);
const qaTinyControls=document.createElement('style');qaTinyControls.textContent=`
@media(max-width:700px){
 #qaPrepStudio .qpWorkspace>.qaTopTools{display:grid!important;grid-template-columns:repeat(5,minmax(0,1fr))!important;gap:3px!important;padding:0!important}
 #qaPrepStudio .qpWorkspace>.qaTopTools>.qaActualRail{display:contents!important}
 #qaPrepStudio .qpWorkspace>.qaTopTools button{min-width:0!important;width:100%!important;max-width:none!important;min-height:29px!important;height:32px!important;padding:2px 3px!important;font-size:9px!important;line-height:1!important;border-radius:5px!important}
 #qaPrepStudio #qaUnderVideoTools{display:grid!important;grid-template-columns:repeat(3,minmax(0,1fr))!important;gap:3px!important;padding:4px!important}
 #qaPrepStudio #qaUnderVideoTools>details,#qaPrepStudio #qaUnderVideoTools>.qaAccPanel{margin:0!important;padding:0!important;min-width:0!important;width:100%!important}
 #qaPrepStudio #qaUnderVideoTools details>summary,#qaPrepStudio .qpTimelineFold>summary,#qaPrepStudio .qpProjectDetails>summary,#qaPrepStudio .qpWorkspace>details>summary{min-width:0!important;min-height:30px!important;height:auto!important;padding:4px 3px!important;font-size:9px!important;line-height:1.1!important;border-radius:5px!important;overflow-wrap:anywhere!important}
 #qaPrepStudio #qaUnderVideoTools details[open]{grid-column:1/-1!important}
 #qaPrepStudio #qaUnderVideoTools summary::before,#qaPrepStudio .qpWorkspace details>summary::before{font-size:9px!important;margin-right:2px!important}
 #qaPrepStudio .qaDirectImport button,#qaPrepStudio .qpWorkspace .qaPlaybackBar button{min-height:30px!important;padding:3px 6px!important;font-size:10px!important;border-radius:5px!important}
 #qaPrepStudio .qpTimelineFold,#qaPrepStudio #qaUnderVideoTools{margin:3px 0!important}
}
`;document.head.append(qaTinyControls);
// Group every collapsed setting into one compact three-column tab strip.
const qaCompactSettings=document.createElement('div');qaCompactSettings.className='qaCompactSettings';
const qaSettingsHelp=help;qaSettingsHelp.classList.add('qaCreatorHelp');
for(const item of [fold,prompt])qaCompactSettings.append(item);
const qaSettingsMoved=document.createElement('div');qaSettingsMoved.className='qaSettingsMoved';
for(const item of [...panel.children])qaSettingsMoved.append(item);
qaCompactSettings.append(qaSettingsMoved);
qaCompactSettings.append(qaSettingsHelp);
panel.replaceChildren(qaCompactSettings);
const qaCompactSettingsStyle=document.createElement('style');qaCompactSettingsStyle.textContent=`
@media(max-width:700px){
 #qaPrepStudio .qpWorkspace>.qpTimelineFold,#qaPrepStudio .qpWorkspace>.qpProjectDetails{display:none!important}
 #qaPrepStudio #qaUnderVideoTools{display:block!important;width:100%!important;padding:4px!important;box-sizing:border-box!important}
 #qaPrepStudio .qaCompactSettings{display:grid!important;grid-template-columns:repeat(3,minmax(0,1fr))!important;align-items:start!important;gap:4px!important;width:100%!important}
 #qaPrepStudio .qaCompactSettings>.qaSettingsMoved{display:contents!important}
 #qaPrepStudio .qaCompactSettings>.qaSettingsMoved>details,
 #qaPrepStudio .qaCompactSettings>.qaSettingsMoved>section{min-width:0!important;width:100%!important;margin:0!important;padding:0!important}
 #qaPrepStudio .qaCompactSettings>.qaSettingsMoved>div{min-width:0!important;max-width:100%!important}
 #qaPrepStudio .qaCompactSettings summary{display:flex!important;align-items:center!important;justify-content:center!important;min-height:32px!important;max-height:none!important;height:auto!important;padding:4px 3px!important;font-size:9px!important;line-height:1.15!important;border-radius:6px!important;overflow-wrap:anywhere!important;word-break:normal!important;text-align:center!important;box-sizing:border-box!important}
 #qaPrepStudio .qaCompactSettings>details{min-width:0!important;width:100%!important;margin:0!important}
 #qaPrepStudio .qaCompactSettings>.qpProjectDetails:last-child{grid-column:1/-1!important;max-width:33%!important;justify-self:start!important}
 #qaPrepStudio .qaCompactSettings details[open]{grid-column:1/-1!important}
 #qaPrepStudio .qaCompactSettings details[open]>summary{max-width:33%!important}
 #qaPrepStudio .qaCompactSettings .qaSettingsMoved :is(details,section){float:none!important}
}
`;document.head.append(qaCompactSettingsStyle);
const qaTriangleLogoStyle=document.createElement('style');qaTriangleLogoStyle.textContent='#qaPrepStudio .qaBrandPlaceholder .qaBrandMark{border:0!important;border-radius:0!important;box-shadow:none!important;width:clamp(54px,13vw,100px)!important;height:clamp(54px,13vw,100px)!important;display:grid!important;place-items:center!important}#qaPrepStudio .qaBrandPlaceholder .qaBrandMark svg{display:block;width:100%;height:100%;filter:drop-shadow(0 0 10px #d5a75055)}';document.head.append(qaTriangleLogoStyle);
const qaUnifiedModeStyle=document.createElement('style');qaUnifiedModeStyle.textContent=`
@media(max-width:700px){
 #qaPrepStudio .qpWorkspace>.qaUnifiedModeBar{display:grid!important;grid-template-columns:repeat(5,minmax(0,1fr))!important;gap:4px!important;align-items:stretch!important}
 #qaPrepStudio .qpWorkspace>.qaUnifiedModeBar>button{width:100%!important;min-width:0!important;min-height:34px!important;padding:4px 2px!important;font-size:10px!important;line-height:1.15!important;border-radius:6px!important}
 #qaPrepStudio .qpWorkspace>.qaUnifiedModeBar>button[aria-pressed=true]{background:linear-gradient(145deg,#9b6fc1,#573478)!important;border-color:#f0c983!important}
 #qaWelcome .qaEmbeddedHomeEditor #qaPrepStudio .qpWorkspace>.qaActualSideRow{width:100%!important}
 #qaWelcome .qaEmbeddedHomeEditor #qaPrepStudio .qpWorkspace>.qaPlaybackBar{width:100%!important}
}
`;document.head.append(qaUnifiedModeStyle);
function qaArtIcons(){const art={image:'hero',backgrounds:'fantasypozadi',objects:'zvirata',living:'postavy',funny:'fantasytvorove',motion:'fantasytvorove',video:'hero',editor:'fantasypozadi',voice:'lide',sound:'hero'};for(const button of workspace.querySelectorAll('[data-qa-rail]')){const k=button.dataset.tool||button.dataset.qaEditorMode;button.style.setProperty('--qa-art',"url('./assets/branding/"+(art[k]||'hero')+".webp')")}}
new MutationObserver(qaArtIcons).observe(qaLeftRail,{childList:true});new MutationObserver(qaArtIcons).observe(qaRightRail,{childList:true});qaArtIcons();
function qaPlaceTools(){const sceneCanvas=document.getElementById('qslCanvas');const mode=document.getElementById('qaSceneLib')?.dataset.qaEditorMode;const sceneMode=!stage.classList.contains('qaLocalVideoPreview')&&['editor','backgrounds','objects','living','funny'].includes(mode);stage.dataset.qaSurface=sceneMode?'scene':'media';if(sceneCanvas){if(!sceneCanvas.qaOriginalSlot){const slot=document.createComment('Original scene canvas position');sceneCanvas.before(slot);sceneCanvas.qaOriginalSlot=slot;}if(sceneMode){if(sceneCanvas.parentElement!==stage)stage.insertBefore(sceneCanvas,previewNode);if(!stage.qaSceneVisibility){stage.qaSceneVisibility=[previewNode.style.display,videoNode.style.display];}previewNode.style.display='none';videoNode.style.display='none';}else{if(sceneCanvas.parentElement===stage)sceneCanvas.qaOriginalSlot.after(sceneCanvas);if(stage.qaSceneVisibility){[previewNode.style.display,videoNode.style.display]=stage.qaSceneVisibility;delete stage.qaSceneVisibility;}}}for(const control of [fold,saveFold,prompt,help]){if(control&&control.parentElement!==qaCompactSettings)qaCompactSettings.append(control)}const scene=document.getElementById('qaSceneLib');const selected=scene?.dataset.qaEditorMode||'image';for(const button of workspace.querySelectorAll('[data-qa-rail]')){const key=button.dataset.tool||button.dataset.qaEditorMode;if(key)button.setAttribute('aria-pressed',String(key===selected));}for(const node of [...dock.children]){if(node===root)continue;if(node.matches('[data-qu-drawer],#qaMotionStudio'))panel.append(node)}const motion=document.getElementById('qaMotionStudio');if(motion&&motion!==root&&!panel.contains(motion))panel.append(motion);const three=document.getElementById('qa3DPanel');if(three&&!panel.contains(three))panel.append(three);}
// Keep direct media import within the shared editor and use existing access checks.
const qaImportRow=document.createElement('div');
qaImportRow.className='qpActions qaDirectImport';
const qaImportInput=document.createElement('input');
qaImportInput.type='file';qaImportInput.accept='video/mp4,video/webm,image/png,image/jpeg,image/webp,audio/*,.mp4,.webm,.png,.jpg,.jpeg,.webp,.wav,.mp3,.m4a,.aac,.ogg,.flac';qaImportInput.multiple=true;qaImportInput.hidden=true;
const qaImportButton=document.createElement('button');qaImportButton.type='button';qaImportButton.id='qaImportMedia';qaImportButton.dataset.cs='+ Vložit soubor';qaImportButton.dataset.en='+ Import media';qaImportButton.textContent=t(qaImportButton.dataset.cs,qaImportButton.dataset.en);
qaImportButton.onclick=()=>qaImportInput.click();
qaImportInput.onchange=async()=>{const files=Array.from(qaImportInput.files||[],qaNormalizeImport);qaImportInput.value='';if(!files.length)return;if(await window.qaCheckEditorAccess?.()!==true)return;for(const file of files){const track=file.type.startsWith('video/')?'video':file.type.startsWith('image/')?'image':file.type.startsWith('audio/')?'sound':null;if(!track||!tracks.includes(track)){status('Nepodporovaný typ souboru.','Unsupported media type.');continue}const clip=addFile(track,file,file.name);if(clip&&track==='image')clip.el.addEventListener('load',()=>{if(clips.includes(clip))qaSetBackground(file)},{once:true});}if(files.some(f=>f.type.startsWith('video/')))window.qaOpenEditorMode?.('video');fold.open=true;};
qaImportRow.append(qaImportButton,qaImportInput);qaActualSideRow.after(qaImportRow);qaImportRow.after(panel);
// Uploaded artwork is a persistent stage background, not a temporary tab preview.
const qaBrandPlaceholder=document.createElement('div');
qaBrandPlaceholder.className='qaBrandPlaceholder';
qaBrandPlaceholder.setAttribute('role','img');
qaBrandPlaceholder.setAttribute('aria-label','QA Studio AI PRO – logo editoru');
qaBrandPlaceholder.innerHTML='<span class="qaBrandMark" aria-hidden="true"><svg viewBox="0 0 100 100" width="72" height="72" role="presentation"><path d="M50 8 L92 90 H72 L50 46 L28 90 H8 Z" fill="#eac77f"/><path d="M50 61 L64 90 H36 Z" fill="#eac77f"/></svg></span><strong>QA STUDIO <em>AI PRO</em></strong><small>CREATE · EDIT · ANIMATE</small>';
qaBrandPlaceholder.hidden=true; // No advertising or sample media inside an empty player.
stage.prepend(qaBrandPlaceholder);
const qaVideoBar=document.createElement('div');qaVideoBar.id='qaVideoActions';
qaVideoBar.setAttribute('role','group');
qaVideoBar.innerHTML=
 btn('qaVideoDownload','Stáhnout video','Download video')+
 btn('qaFrameCopy','Zkopírovat snímek','Copy frame')+
 btn('qaFrameDownload','Stáhnout snímek','Download frame')+
 btn('qaVideoPip','Obraz v obraze','Picture in picture');
qaVideoBar.querySelectorAll('button').forEach((button,i)=>{button.disabled=true;button.dataset.qaMark=['↓','▢','▧','▣'][i]});

const qaBackground=document.createElement('img');qaBackground.className='qaPersistentBackground';qaBackground.alt='Vložené pozadí';qaBackground.hidden=true;stage.prepend(qaBackground);stage.prepend(qaVideoBar);
const qaTrackToolbar=()=>stage.style.setProperty('--qa-toolbar-height',(qaVideoBar.offsetHeight+8)+'px');
if(typeof ResizeObserver==='function')new ResizeObserver(qaTrackToolbar).observe(qaVideoBar);
qaTrackToolbar();
const qaReplace=document.createElement('button');qaReplace.type='button';qaReplace.className='qaReplaceBackground';qaReplace.dataset.cs='Změnit pozadí';qaReplace.dataset.en='Change background';qaReplace.textContent=t(qaReplace.dataset.cs,qaReplace.dataset.en);qaReplace.hidden=true;const qaReplaceInput=document.createElement('input');qaReplaceInput.type='file';qaReplaceInput.accept='image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp';qaReplaceInput.hidden=true;qaReplace.onclick=()=>qaReplaceInput.click();qaReplaceInput.onchange=async()=>{const selected=qaReplaceInput.files?.[0];qaReplaceInput.value='';if(!selected||await window.qaCheckEditorAccess?.()!==true)return;const file=qaNormalizeImport(selected);if(!/^image\/(png|jpeg|webp)$/.test(file.type)||file.size>20*1024*1024){status('Použij PNG, JPG nebo WebP do 20 MB.','Use PNG, JPG or WebP up to 20 MB.');return}const url=URL.createObjectURL(file),img=new Image();img.onload=()=>{URL.revokeObjectURL(url);qaSetBackground(file)};img.onerror=()=>{URL.revokeObjectURL(url);status('Obrázek nelze otevřít.','Cannot open image.')};img.src=url;};qaImportRow.after(qaReplace,qaReplaceInput);
let qaBackgroundUrl=null,qaCurrentBackground=null,qaClearedLocally=false;
const qaUndoStack=[];let qaSelectedObject=null;
const qaProjectDB=()=>new Promise((resolve,reject)=>{if(!window.indexedDB){reject(new Error('IndexedDB unavailable'));return;}const req=indexedDB.open('qa-studio-local-project',1);req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains('media'))req.result.createObjectStore('media');};req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});

async function qaRestoreBackground(){try{const db=await qaProjectDB();let file;try{file=await new Promise((resolve,reject)=>{const tx=db.transaction('media','readonly');const req=tx.objectStore('media').get('background');req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});}finally{db.close();}if(file instanceof Blob&&!qaCurrentBackground&&!qaClearedLocally)qaSetBackground(file,false);}catch(err){console.warn('QA project restoration unavailable',err);}}
function qaSetBackground(file){if(!file||!file.type.startsWith('image/'))return;qaCurrentBackground=file;if(qaBackgroundUrl)URL.revokeObjectURL(qaBackgroundUrl);qaBackgroundUrl=URL.createObjectURL(file);qaBackground.src=qaBackgroundUrl;qaBackground.hidden=false;qaBrandPlaceholder.hidden=true;qaImportRow.hidden=false;qaReplace.hidden=false;stage.classList.add('qaHasUploadedBackground');}

// Shared library assets must enter the visible workspace, not a hidden legacy tab.
window.addEventListener('qa:insert-template',event=>{
 const detail=event.detail||{},blob=detail.blob;
 if(!(blob instanceof Blob)||!blob.type.startsWith('image/'))return;
 const file=new File([blob],detail.name||'template.png',{type:blob.type});
 stage.classList.remove('qaLocalVideoPreview');stop();videoNode.hidden=true;qaSyncModeButtons('image');qaPlaceTools();qaSetBackground(file);
 status('Šablona vložena do editoru.','Template inserted into editor.');
});
window.addEventListener('qa:insert-cutout',event=>{
 const detail=event.detail||{},blob=detail.blob;
 if(!(blob instanceof Blob)||!blob.type.startsWith('image/')||stage.querySelectorAll('.qaPreviewCutout').length>=20)return;
 const image=document.createElement('img'),url=URL.createObjectURL(blob);
 image.src=url;image.alt=detail.name||'PNG objekt';image.draggable=false;image.className='qaPreviewCutout';
 image.style.cssText='position:absolute;left:30%;top:calc(var(--qa-toolbar-height,70px) + 10%);width:40%;height:46%;object-fit:contain;z-index:8;touch-action:none;cursor:move;pointer-events:auto';
 stage.append(image);qaSelectedObject=image;
 qaKeepUndo(()=>{image.remove();URL.revokeObjectURL(url);qaSelectedObject=null;});
 let pointer=null;
 image.addEventListener('pointerdown',e=>{qaSelectedObject=image;qaCutState();pointer={id:e.pointerId,x:e.clientX,y:e.clientY,left:image.offsetLeft,top:image.offsetTop,old:image.style.cssText};image.setPointerCapture(e.pointerId);e.preventDefault()});
 image.addEventListener('pointermove',e=>{if(!pointer||pointer.id!==e.pointerId)return;image.style.left=Math.max(0,Math.min(stage.clientWidth-image.offsetWidth,pointer.left+e.clientX-pointer.x))+'px';image.style.top=Math.max(qaVideoBar.offsetHeight+8,Math.min(stage.clientHeight-image.offsetHeight,pointer.top+e.clientY-pointer.y))+'px'});
 image.addEventListener('pointerup',()=>{const old=pointer?.old;pointer=null;if(old&&old!==image.style.cssText)qaKeepUndo(()=>{image.style.cssText=old;qaSelectedObject=image;});});
 image.addEventListener('pointercancel',()=>{pointer=null});
 image.addEventListener('dblclick',()=>qaRemoveObject(image));
 status('PNG vloženo. Tažením jej přemístíš; dvojklik odstraní.','PNG inserted. Drag to move; double-click to remove.');
});
const qaDownloadBackground=document.createElement('button');qaDownloadBackground.type='button';qaDownloadBackground.className='qaReplaceBackground';qaDownloadBackground.dataset.cs='Stáhnout obrázek';qaDownloadBackground.dataset.en='Download image';qaDownloadBackground.textContent=t(qaDownloadBackground.dataset.cs,qaDownloadBackground.dataset.en);qaDownloadBackground.hidden=true;qaDownloadBackground.onclick=()=>{if(!qaCurrentBackground)return;const url=URL.createObjectURL(qaCurrentBackground);const link=document.createElement('a');link.href=url;link.download='QA-Studio-pozadi.'+(qaCurrentBackground.type==='image/png'?'png':qaCurrentBackground.type==='image/webp'?'webp':'jpg');document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);};
qaReplace.after(qaDownloadBackground);
const qaOriginalSetBackground=qaSetBackground;
qaSetBackground=function(file){
 if(!file?.type?.startsWith('image/'))return;
 qaOriginalSetBackground(file);qaDownloadBackground.hidden=false;if(q('qaCutMotion'))qaCutState();
 window.dispatchEvent(new CustomEvent('qa:scene-background',{detail:file}));
};
const qaReadOldDraft=document.createElement('button');qaReadOldDraft.type='button';
qaReadOldDraft.dataset.cs='Načíst dřívější koncept';qaReadOldDraft.dataset.en='Open earlier local draft';qaApprovedActions.append(qaReadOldDraft);
qaReadOldDraft.onclick=async()=>{
 if(qaRestoreClipsRunning||clips.length||qaCurrentBackground||stage.querySelector('.qaPreviewCutout')){
  status('Dřívější koncept lze otevřít jen v prázdném editoru.','Open an earlier draft in an empty editor.');return;
 }
 if(await window.qaCheckEditorAccess?.()!==true)return;
 qaClearedLocally=false;qaRestoreClipsRunning=true;qaReadOldDraft.disabled=true;
 try{
  await qaRestoreBackground();await qaRestoreClips();
  status(clips.length||qaCurrentBackground?'Dřívější koncept otevřen.':'Žádný dřívější koncept tu není.',clips.length||qaCurrentBackground?'Earlier draft opened.':'No earlier local draft found.');
 }finally{qaRestoreClipsRunning=false;qaReadOldDraft.disabled=false;}
};

const qaClearMedia=document.createElement('button');qaClearMedia.type='button';qaClearMedia.id='qaClearMedia';qaClearMedia.dataset.cs='Vymazat přehrávač';qaClearMedia.dataset.en='Clear player';qaClearMedia.textContent=t(qaClearMedia.dataset.cs,qaClearMedia.dataset.en);qaImportRow.append(qaClearMedia);
qaClearMedia.onclick=async()=>{
 if(!window.confirm(t('Vymazat vložené obrázky, videa a všechny klipy z tohoto rozepracovaného projektu? Knihovna a stažené soubory zůstanou.','Clear images, videos and all clips from this draft? The library and downloaded files are kept.')))return;
 qaClearedLocally=true;qaClearMedia.disabled=true;stop();stopSound();cancelVoice();qaResetUndo();
 for(const c of clips){c.el.pause?.();URL.revokeObjectURL(c.url);}clips=[];position=0;visualId=null;
 player.pause();player.removeAttribute('src');player.load();player.hidden=true;preview.hidden=false;paintImage(null);
 image=null;imgSeq++;cv.getContext('2d').clearRect(0,0,cv.width,cv.height);
 if(qaBackgroundUrl)URL.revokeObjectURL(qaBackgroundUrl);qaBackgroundUrl=null;qaCurrentBackground=null;qaBackground.removeAttribute('src');qaBackground.hidden=true;qaBrandPlaceholder.hidden=true;
 for(const node of stage.querySelectorAll('.qaPreviewCutout')){URL.revokeObjectURL(node.src);node.remove();}
 qaReplace.hidden=true;qaDownloadBackground.hidden=true;qaImportRow.hidden=false;stage.classList.remove('qaHasUploadedBackground','qaLocalVideoPreview','qaImageEditing');
 window.dispatchEvent(new CustomEvent('qa:clear-player'));qaPlaceTools();render();
 qaSelectedObject=null;qaCutState();qaClearMedia.disabled=false;
 status('Přehrávač vymazán. Knihovna a starší koncepty zůstaly.','Player cleared. The library and older drafts are retained.');
};

const transport=q('qpPlay').parentElement;transport.classList.add('qaCompactTransport');const scrub=q('qpSeek').parentElement;stage.after(transport);qaActualSideRow.append(scrub);scrub.classList.add('qaCompactScrub');
const qaFilmstrip=document.createElement('div');qaFilmstrip.className='qaFilmstrip';qaFilmstrip.hidden=true;qaFilmstrip.setAttribute('aria-hidden','true');scrub.append(qaFilmstrip);
let qaFilmstripKey='',qaFilmstripRun=null;
const qaCutTools=document.createElement('div');qaCutTools.className='qaCutTools';
qaCutTools.innerHTML=btn('qaCutOpen','Střih','Edit')+
 btn('qaCutObject','Vložit objekt','Add object')+
 btn('qaCutMotion','Pohyb','Motion')+
 btn('qaCutUndo','Zpět','Undo')+
 btn('qaCutSave','Uložit video','Save video')+
 btn('qaCutCancel','Zrušit export','Cancel export')+
 '<a id="qaFinalDownload" download hidden'+tr('Stáhnout hotové video','Download final video')+'></a>'+
 '<div id="qaEditCommands" hidden><label>'+span('Vybraný klip','Selected clip')+'<select id="qaClipPicker"></select></label>'+
 '<div>'+btn('qaCutSplit','Rozdělit','Split')+btn('qaTrimStart','Zkrátit začátek','Trim start')+
 btn('qaTrimEnd','Zkrátit konec','Trim end')+btn('qaCutDelete','Smazat klip','Delete clip')+'</div></div>'+
 '<div id="qaMotionCommands" hidden><label>'+span('Co se má pohybovat?','Animate which layer?')+'<select id="qaMotionTarget"></select></label>'+
 '<label>'+span('Pohyb','Motion')+'<select id="qaMotionPreset"></select></label>'+btn('qaMotionUseBackground','Přidat pozadí na osu','Add background to timeline')+
 '<small id="qaMotionHint" role="status"></small></div>'+
 '<div id="qaObjectCommands" hidden><label>'+span('Velikost objektu','Object size')+'<input id="qaObjectSize" type="range" min="15" max="90" value="40"></label>'+
 btn('qaObjectDelete','Odebrat objekt','Remove object')+'</div>';
scrub.after(qaCutTools);qaCutTools.append(q('qpStatus'));
q('qaCutOpen').setAttribute('aria-controls','qaEditCommands');q('qaCutOpen').setAttribute('aria-expanded','false');
function qaToggleEditPanel(panel,button){
 const show=q(panel).hidden;
 for(const [p,b] of [['qaEditCommands','qaCutOpen'],['qaMotionCommands','qaCutMotion']]){
  q(p).hidden=!show||p!==panel;q(b).setAttribute('aria-expanded',String(show&&b===button));
 }
}
q('qaCutOpen').onclick=()=>qaToggleEditPanel('qaEditCommands','qaCutOpen');
q('qaCutMotion').setAttribute('aria-controls','qaMotionCommands');q('qaCutMotion').setAttribute('aria-expanded','false');
q('qaCutMotion').onclick=()=>{qaToggleEditPanel('qaMotionCommands','qaCutMotion');qaMotionInputs(true);};
const qaOverlayInput=document.createElement('input');qaOverlayInput.type='file';qaOverlayInput.accept='image/png,image/webp,.png,.webp';qaOverlayInput.hidden=true;qaCutTools.append(qaOverlayInput);
q('qaCutObject').onclick=()=>qaOverlayInput.click();
qaOverlayInput.onchange=async()=>{
 const selected=qaOverlayInput.files?.[0];qaOverlayInput.value='';
 if(!selected||await window.qaCheckEditorAccess?.()!==true)return;
 const file=qaNormalizeImport(selected);
 if(!/^image\/(?:png|webp)$/.test(file.type)||file.size>14e6){status('Použij PNG nebo WebP do 14 MB.','Use PNG or WebP up to 14 MB.');return;}
 const hasTimeline=clips.some(c=>c.ready&&['image','motion','video'].includes(c.track));
 if(hasTimeline){
  stage.classList.remove('qaImageEditing');stage.classList.add('qaLocalVideoPreview');qaPlaceTools();sync(false);
 }
 window.dispatchEvent(new CustomEvent('qa:insert-cutout',{detail:{blob:file,name:file.name,timelineOnly:hasTimeline}}));
};
let qaSelectedClip=null,qaExportJob=null,qaFinalExportUrl='',qaFinalExportKey='';
function qaMediaKey(){
 return JSON.stringify([clips.map(c=>[c.id,c.track,c.ready,c.url,c.start,c.len,c.offset,c.volume,c.motion]),qaBackground.getAttribute('src'),[...stage.querySelectorAll('.qaPreviewCutout')].map(img=>[img.getAttribute('src'),img.dataset.qaMotion,img.style.left,img.style.top,img.style.width,img.style.height,img.style.maxHeight])]);
}
function qaClearFinalDownload(){
 if(qaFinalExportUrl)URL.revokeObjectURL(qaFinalExportUrl);
 qaFinalExportUrl='';qaFinalExportKey='';
 const link=q('qaFinalDownload');link.hidden=true;link.removeAttribute('href');
}
q('qaFinalDownload').addEventListener('click',event=>{
 if(qaFinalExportKey!==qaMediaKey()){event.preventDefault();qaClearFinalDownload();status('Sestřih se změnil. Ulož video znovu.','The edit changed. Save the video again.');}
});
const qaMinCut=.2;
function qaSplitTarget(){return clips.find(c=>c.id===qaSelectedClip&&c.ready)||clips.filter(c=>c.ready&&position>=c.start&&position<c.start+c.len).sort((a,b)=>tracks.indexOf(b.track)-tracks.indexOf(a.track)||b.id-a.id)[0];}
function qaAtCut(c,at){
 if(!c||!c.ready)return null;
 const first=Math.round((at-c.start)*1000)/1000,second=Math.round((c.len-first)*1000)/1000;
 return first>=qaMinCut&&second>=qaMinCut?{first,second,start:Math.round((c.start+first)*1000)/1000,offset:c.track==='image'?0:Math.round((c.offset+first)*1000)/1000}:null;
}
const qaMotionPresets=[['none','Bez pohybu','None'],['zoom','Přiblížení','Zoom in'],['left','Posun vlevo','Pan left'],['right','Posun vpravo','Pan right'],['float','Jemné houpání','Gentle float']];
const qaVisualTracks=['image','motion','video'];
function qaMotionLayers(){
 const v=clips.filter(c=>c.ready&&qaVisualTracks.includes(c.track)).map(c=>({id:'c'+c.id,clip:c,label:c.name}));
 return v.concat([...stage.querySelectorAll('.qaPreviewCutout')].map((image,i)=>({id:'o'+i,image,label:t('Objekt','Object')+' '+(i+1)+' · '+image.alt})));
}
function qaMotionInputs(preferCurrent=false){
 const target=q('qaMotionTarget'),preset=q('qaMotionPreset'),layers=qaMotionLayers(),lang=t('cs','en');
 const old=target.value,wanted=qaSelectedObject?.isConnected?layers.find(x=>x.image===qaSelectedObject)?.id:(qaSplitTarget()?'c'+qaSplitTarget().id:null);
 target.replaceChildren(...layers.map(l=>new Option(l.label,l.id)));
 target.value=preferCurrent&&layers.some(l=>l.id===wanted)?wanted:layers.some(l=>l.id===old)?old:layers.find(l=>l.id===wanted)?.id||layers[0]?.id||'';
 preset.replaceChildren(...qaMotionPresets.map(([id,cs,en])=>new Option(lang==='cs'?cs:en,id)));
 qaMotionSelected();target.disabled=Boolean(qaExportJob);
}
function qaMotionSelected(){
 const layer=qaMotionLayers().find(l=>l.id===q('qaMotionTarget').value),select=q('qaMotionPreset');
 const ready=clips.some(c=>c.ready&&qaVisualTracks.includes(c.track));
 select.disabled=!ready||!layer||Boolean(qaExportJob);select.value=layer?.clip?.motion||layer?.image?.dataset.qaMotion||'none';
 q('qaMotionUseBackground').hidden=ready||!qaCurrentBackground;
 q('qaMotionUseBackground').disabled=Boolean(qaExportJob)||clips.some(c=>!c.ready&&c.track==='image');
 const hint=ready?t('Náhled spustíš tlačítkem Přehrát. Pohyb zůstane i ve videu.','Press Play to preview. Motion is included in the exported video.'):t('Nejdřív přidej na osu fotku nebo video.','First add a photo or video to the timeline.');
 if(q('qaMotionHint').textContent!==hint)q('qaMotionHint').textContent=hint;
 return layer;
}
q('qaMotionTarget').onchange=qaMotionSelected;
q('qaMotionUseBackground').onclick=async()=>{
 if(!qaCurrentBackground||qaExportJob||await window.qaCheckEditorAccess?.()!==true)return;
 if(!qaCurrentBackground||clips.some(c=>qaVisualTracks.includes(c.track)))return;
 const clip=addFile('image',qaCurrentBackground,t('Pozadí','Background'));
 if(clip){qaKeepUndo(()=>{clips=clips.filter(c=>c!==clip);URL.revokeObjectURL(clip.url);});status('Pozadí přidáno na časovou osu.','Background added to the timeline.');}
};
q('qaMotionPreset').onchange=()=>{
 const preset=q('qaMotionPreset').value,layer=qaMotionLayers().find(l=>l.id===q('qaMotionTarget').value);
 if(!layer||qaExportJob||!qaMotionPresets.some(x=>x[0]===preset))return;
 const prev=layer.clip?.motion||layer.image?.dataset.qaMotion||'none';
 if(prev===preset)return;
 const set=id=>{if(layer.clip)layer.clip.motion=id;else layer.image.dataset.qaMotion=id;};
 const before=position;
 set(preset);if(layer.clip)position=layer.clip.start;
 qaKeepUndo(()=>{set(prev);position=before;qaMotionSelected();});stop();sync(false);
 status('Pohyb nastaven. Klepni na Přehrát.','Motion set. Press Play to preview.');
};
function qaPaintMotion(el,mode,seconds,length,clip=false){
 const p=window.QATimelineRender?.pose(mode,seconds,length);
 const moving=Boolean(p&&mode&&mode!=='none');
 el.style.translate=moving?(p.x*100)+'% '+(p.y*100)+'%':'';
 el.style.scale=moving?String(p.scale):'';
 if(!clip)return;
 const inset=(v)=>Math.max(0,100*v/p.scale)+'%',radius=moving?(p.scale-1)/2:0;
 el.style.clipPath=moving?'inset('+[radius-p.y,radius+p.x,radius+p.y,radius-p.x].map(inset).join(' ')+' round 10px)':'';
}
function qaMotionPreview(clip){
 const el=player.hidden?preview:player;
 for(const image of stage.querySelectorAll('.qaPreviewCutout'))qaPaintMotion(image,image.dataset.qaMotion,position,duration());
 qaPaintMotion(el,clip?.motion,clip?position-clip.start:0,clip?.len||0,true);
}
function qaCutState(){
 if(qaFinalExportUrl&&qaFinalExportKey!==qaMediaKey())qaClearFinalDownload();
 const selected=qaSplitTarget(),part=qaAtCut(selected,position),dragging=q('qaObjectSize').matches(':active');
 const lock=Boolean(qaExportJob),min=.2,relative=selected?position-selected.start:0;
 q('qaCutSplit').disabled=lock||clips.length>=24||!part;
 q('qaTrimStart').disabled=lock||!selected||relative<.001||selected.len-relative<min-.001;
 q('qaTrimEnd').disabled=lock||!selected||relative<min-.001||relative>=selected.len-.001;
 q('qaCutDelete').disabled=lock||!selected;
 q('qaCutUndo').disabled=lock||!qaUndoStack.length;
 q('qaCutMotion').disabled=lock||!window.QATimelineRender?.pose;
 if(!q('qaMotionCommands').hidden){q('qaMotionTarget').disabled=lock;qaMotionSelected();}
 q('qaCutSave').disabled=lock||!clips.some(c=>c.ready&&['image','motion','video'].includes(c.track));
 q('qaCutCancel').hidden=!qaExportJob;
 q('qaObjectCommands').hidden=!qaSelectedObject?.isConnected;
 if(qaSelectedObject?.isConnected&&!dragging)q('qaObjectSize').value=parseFloat(qaSelectedObject.style.width)||40;
}
function qaResetUndo(){for(const item of qaUndoStack.splice(0))item.discard?.();}
function qaKeepUndo(run,discard){
 qaUndoStack.push({run,discard});
 if(qaUndoStack.length>12)qaUndoStack.shift()?.discard?.();
 if(!q('qaMotionCommands').hidden)qaMotionInputs();
 qaCutState();
}
q('qaCutUndo').onclick=()=>{
 const item=qaUndoStack.pop();if(!item)return;stop();item.run();render();if(stage.dataset.qaSurface==='media')sync(false);
 status('Poslední úprava vrácena.','Undid the last edit.');
};
function qaSelectClip(id){
 qaSelectedClip=id;
 for(const b of lanes.querySelectorAll('.qpBlock'))b.setAttribute('aria-pressed',String(Number(b.dataset.clipId)===id));
 q('qaClipPicker').value=id===null?'':String(id);qaCutState();
}
q('qaClipPicker').onchange=()=>qaSelectClip(Number(q('qaClipPicker').value)||null);
function qaUpdateClipPicker(){
 const picker=q('qaClipPicker'),valid=clips.filter(c=>c.ready);
 if(!valid.some(c=>c.id===qaSelectedClip))qaSelectedClip=null;
 picker.replaceChildren(new Option(t('Klip pod kurzorem','Clip under playhead'),''));
 for(const c of valid)picker.add(new Option(c.name+' · '+c.start.toFixed(1)+'–'+(c.start+c.len).toFixed(1)+' s',String(c.id)));
 picker.value=qaSelectedClip===null?'':String(qaSelectedClip);
}
function qaRippleClip(clip,by,oldEnd){
 const overlap=clips.some(c=>c!==clip&&c.track===clip.track&&c.start<oldEnd-.001&&c.start+c.len>clip.start+.001);
 if(overlap||!by)return [];
 return clips.filter(c=>c!==clip&&c.track===clip.track&&c.start>=oldEnd-.001).map(c=>{
  const start=c.start;c.start=Math.round(Math.max(0,c.start-by)*1000)/1000;return [c,start];
 });
}
function qaTrimClip(side){
 const clip=qaSplitTarget();if(!clip||q(side==='start'?'qaTrimStart':'qaTrimEnd').disabled)return;
 const start=clip.start,len=clip.len,offset=clip.offset,at=position,prev=qaSelectedClip;
 const before=Math.round((at-start)*1000)/1000,removed=side==='start'?before:Math.round((len-before)*1000)/1000;
 stop();const moved=qaRippleClip(clip,removed,start+len);
 clip.len=Math.round((len-removed)*1000)/1000;
 if(side==='start'&&clip.track!=='image')clip.offset=Math.round((offset+removed)*1000)/1000;
 if(side==='start')position=start;
 qaKeepUndo(()=>{clip.len=len;clip.offset=offset;for(const [c,x] of moved)c.start=x;position=at;qaSelectedClip=prev;});
 render();sync(false);status('Klip zkrácen.','Clip trimmed.');
}
q('qaTrimStart').onclick=()=>qaTrimClip('start');q('qaTrimEnd').onclick=()=>qaTrimClip('end');
q('qaCutDelete').onclick=()=>{
 const clip=qaSplitTarget();if(!clip||qaExportJob)return;
 stop();const positionBefore=position,prev=qaSelectedClip,index=clips.indexOf(clip);
 const moved=qaRippleClip(clip,clip.len,clip.start+clip.len);
 clips=clips.filter(c=>c!==clip);qaSelectedClip=null;position=Math.min(position,clip.start);
 qaKeepUndo(()=>{clips.splice(Math.min(index,clips.length),0,clip);for(const [c,x] of moved)c.start=x;position=positionBefore;qaSelectedClip=prev;},
  ()=>{if(!clips.includes(clip))URL.revokeObjectURL(clip.url);});
 render();sync(false);status('Klip odebrán ze sestřihu.','Clip removed from the edit.');
};
q('qaCutSplit').onclick=()=>{
 const clip=qaSplitTarget(),part=qaAtCut(clip,position);if(!part||clips.length>=24)return;
 stop();const len=clip.len,at=position,prev=qaSelectedClip;
 const right=addFile(clip.track,clip.file,clip.name,clip.source,part.start);
 if(!right)return;
 clip.len=part.first;right.offset=part.offset;right.len=part.second;right.volume=clip.volume;right.motion=clip.motion;right.qaSavedLen=part.second;
 qaSelectedClip=right.id;qaKeepUndo(()=>{clips=clips.filter(c=>c!==right);right.el.pause?.();URL.revokeObjectURL(right.url);clip.len=len;position=at;qaSelectedClip=prev;});
 render();sync(false);
 status('Klip rozdělen na dvě samostatné části.','Clip split into two separate parts.');
};
function qaRemoveObject(image){
 if(!image?.isConnected)return;image.remove();qaSelectedObject=null;
 qaKeepUndo(()=>{stage.append(image);qaSelectedObject=image;},()=>{if(!image.isConnected)URL.revokeObjectURL(image.src);});
 status('Objekt odebrán.','Object removed.');
}
q('qaObjectDelete').onclick=()=>qaRemoveObject(qaSelectedObject);
let qaSizeBefore=null;
q('qaObjectSize').addEventListener('focus',()=>{qaSizeBefore=qaSelectedObject?.style.cssText||null;});
q('qaObjectSize').oninput=e=>{if(qaSelectedObject){qaSelectedObject.style.width=e.target.value+'%';qaSelectedObject.style.height='auto';qaSelectedObject.style.maxHeight='60%';}};
q('qaObjectSize').onchange=()=>{const el=qaSelectedObject,before=qaSizeBefore;if(el&&before){qaKeepUndo(()=>{el.style.cssText=before;qaSelectedObject=el;});qaSizeBefore=el.style.cssText;}};
function qaTimelineOverlays(){
 function baseBox(el){
  const before=[el.style.translate,el.style.scale];el.style.translate='';el.style.scale='';
  const box=el.getBoundingClientRect();[el.style.translate,el.style.scale]=before;return box;
 }
 const viewport=baseBox(player.hidden?preview:player);
 return [...stage.querySelectorAll('.qaPreviewCutout')].filter(el=>el.complete&&el.naturalWidth).map(image=>{
  const box=baseBox(image);
  return {image,motion:image.dataset.qaMotion,x:(box.left-viewport.left)/viewport.width,y:(box.top-viewport.top)/viewport.height,w:box.width/viewport.width,h:box.height/viewport.height};
 }).filter(x=>[x.x,x.y,x.w,x.h].every(Number.isFinite));
}
q('qaCutSave').onclick=async()=>{
 if(qaExportJob)return;
 const loaded=clips.filter(c=>c.ready);
 if(loaded.length!==clips.length){status('Počkej, až se klipy načtou.','Wait for the clips to load.');return;}
 if([...stage.querySelectorAll('.qaPreviewCutout')].some(image=>!image.complete||!image.naturalWidth)){status('Některý vložený objekt ještě není připravený.','An inserted object is not yet ready.');return;}
 if(!window.QATimelineRender?.render){status('Export sestřihu není v tomto prohlížeči dostupný.','Timeline export is unavailable.');return;}
 qaClearFinalDownload();
 const controller=new AbortController();qaExportJob=controller;qaCutState();stop();stopSound();cancelVoice();
 stage.classList.remove('qaImageEditing');stage.classList.add('qaLocalVideoPreview');qaPlaceTools();sync(false);
 try{
  status('Připravuji sestřih…','Preparing edited video…');
  const exportKey=qaMediaKey();
  const blob=await window.QATimelineRender.render({clips:loaded.map(c=>({...c})),overlays:qaTimelineOverlays(),background:qaBackground.hidden?null:qaBackground,signal:controller.signal,
   authorize:()=>window.qaCheckEditorAccess?.(),onProgress:p=>status('Ukládám sestřih… '+Math.round(p*100)+' %','Saving edited video… '+Math.round(p*100)+' %')});
  if(controller.signal.aborted)return;
  if(exportKey!==qaMediaKey()){status('Sestřih se během exportu změnil. Ulož video znovu.','The edit changed during export. Save the video again.');return;}
  qaFinalExportKey=exportKey;qaFinalExportUrl=URL.createObjectURL(blob);
  const link=q('qaFinalDownload');link.href=qaFinalExportUrl;link.download='QA-Studio-sestrih.'+(blob.type.includes('mp4')?'mp4':'webm');link.hidden=false;link.focus();
  status('Video je připravené. Klepni na Stáhnout hotové video.','Video is ready. Tap Download final video.');
 }catch(e){
  if(!controller.signal.aborted){
   if(e?.message==='format')status('Tenhle prohlížeč neumí vytvořit soubor videa. Pro export zkus aktuální Chrome na počítači.','This browser cannot create a video file. For exporting, try an up-to-date desktop Chrome.');
   else if(e?.message==='hidden')status('Export se zastavil, protože stránka nebyla vidět. Zkus to znovu a nech Studio otevřené.','Export stopped because the page was hidden. Try again and keep Studio visible.');
   else status('Sestřih se nepodařilo uložit. Zkontroluj formát klipů a nech stránku otevřenou.','Could not save edited video. Check formats and keep this page open.');
  }
 }
 finally{qaExportJob=null;qaCutState();}
};
q('qaCutCancel').onclick=()=>{qaExportJob?.abort();status('Export zrušen.','Export cancelled.');};
window.addEventListener('pagehide',()=>{qaExportJob?.abort();if(qaFinalExportUrl)URL.revokeObjectURL(qaFinalExportUrl);});

function qaTimelinePreview(end){
 const visuals=clips.filter(c=>c.ready&&['image','motion','video'].includes(c.track));
 const key=visuals.map(c=>[c.id,c.start,c.len,c.offset].join(':')).join('|')+'/'+end;
 if(key===qaFilmstripKey)return;
 qaFilmstripKey=key;qaFilmstripRun?.abort();qaFilmstrip.replaceChildren();qaFilmstrip.hidden=!visuals.length;
 if(!visuals.length||!(end>0))return;
 const controller=new AbortController();qaFilmstripRun=controller;
 const awaitMedia=(el,name,action)=>new Promise(resolve=>{
  if(controller.signal.aborted){resolve(false);return;}
  const done=ok=>{clearTimeout(timer);el.removeEventListener(name,ready);el.removeEventListener('error',cancel);controller.signal.removeEventListener('abort',cancel);resolve(ok)};
  const ready=()=>done(true),cancel=()=>done(false),timer=setTimeout(cancel,2500);
  el.addEventListener(name,ready,{once:true});el.addEventListener('error',cancel,{once:true});controller.signal.addEventListener('abort',cancel,{once:true});
  try{action();}catch{cancel();}
 });
 const tiles=Array.from({length:5},(_,i)=>{
  const tile=document.createElement('span');qaFilmstrip.append(tile);
  const position=end*(i+.5)/5;
  const clip=visuals.filter(c=>position>=c.start&&position<c.start+c.len)
   .sort((a,b)=>tracks.indexOf(b.track)-tracks.indexOf(a.track)||b.start-a.start)[0];
  return {tile,clip,position};
 });
 void (async()=>{
  const canvas=document.createElement('canvas');canvas.width=112;canvas.height=64;
  const context=canvas.getContext('2d');const media=document.createElement('video');media.muted=true;media.preload='auto';
  let lastSource='';
  try{
   for(const {tile,clip,position} of tiles){
    if(controller.signal.aborted)break;
    if(!clip)continue;
    let shot=clip.el;
    if(clip.track!=='image'){
     if(lastSource!==clip.url){if(!await awaitMedia(media,'loadeddata',()=>{media.src=clip.url;})){lastSource='';continue;}lastSource=clip.url;}
     const frameTime=Math.min(Math.max(0,media.duration-.01),Math.max(0,clip.offset+position-clip.start));
     if(Math.abs(media.currentTime-frameTime)>.025&&!await awaitMedia(media,'seeked',()=>{media.currentTime=frameTime;}))continue;
     shot=media;
    }
    const width=shot.videoWidth||shot.naturalWidth,height=shot.videoHeight||shot.naturalHeight;
    if(controller.signal.aborted||!width||!height)continue;
    const scale=Math.max(canvas.width/width,canvas.height/height),w=width*scale,h=height*scale;
    context.drawImage(shot,(canvas.width-w)/2,(canvas.height-h)/2,w,h);
    const img=new Image();img.alt='';img.src=canvas.toDataURL('image/jpeg',.72);tile.append(img);
   }
  }catch{/* Filmstrip is optional; the timeline and original media remain usable. */}
  finally{media.removeAttribute('src');media.load();}
 })();
}

for(const [id,symbol] of [['qpPlay','▶'],['qpPause','■']]){const button=q(id);button.setAttribute('aria-label',button.textContent);button.title=button.textContent;button.classList.add('qaTransportIcon');button.dataset.symbol=symbol;}
const toolFold=document.createElement('details');toolFold.className='qaSelectedToolFold';const toolSummary=document.createElement('summary');toolSummary.dataset.cs='Nástroje';toolSummary.dataset.en='Tools';toolFold.append(toolSummary);panel.before(toolFold);toolFold.append(qaImportRow,qaReplace,qaReplaceInput,qaDownloadBackground,panel);
for(const d of [fold,saveFold,prompt,help]){d.open=false;d.addEventListener('toggle',()=>{if(d.open)for(const other of [fold,saveFold,prompt,help])if(other!==d)other.open=false;});}
window.addEventListener('qa:motion-mode',e=>{if(e.detail==='locked')toolFold.open=false;});
qaMediaMode.addEventListener('click',e=>{if(e.target.closest('button[data-media-mode]'))toolFold.open=true;});
function qaPlainRailIcons(){const icons={image:'▧',backgrounds:'▤',objects:'◇',living:'♧',funny:'☺',motion:'↗',video:'▸',editor:'✎',voice:'♩',sound:'♫'};for(const b of workspace.querySelectorAll('[data-qa-rail]')){const key=b.dataset.tool||b.dataset.qaEditorMode;const label=b.textContent.trim();if(label){b.title=label;b.setAttribute('aria-label',label)}b.dataset.plainIcon=icons[key]||'⋯';}}
qaPlainRailIcons();new MutationObserver(qaPlainRailIcons).observe(tools,{childList:true});window.addEventListener('qa:language',qaPlainRailIcons);
// Keep image controls in small mutually exclusive tabs, without moving the rendering canvas.
const qaImage=q('qpImage');
if(qaImage&&!qaImage.querySelector('.qaImageTabs')){
 const tabs=document.createElement('div');tabs.className='qaImageTabs';
 const specs=[['qpImageFile','Soubor'],['qpBright','Jas'],['qpContrast','Kontrast'],['qpSat','Sytost'],['qpRotate','Otočení'],['qpRatio','Formát']];
 for(const [id,title] of specs){
  const el=q(id);if(!el)continue;
  const item=id==='qpImageCanvas'?el:el.closest('label');
  if(!item)continue;
  const tab=document.createElement('details');tab.className='qaImageTab';
  const head=document.createElement('summary');head.textContent=title;
  tab.append(head,item);tabs.append(tab);
  tab.addEventListener('toggle',()=>{if(tab.open)for(const other of tabs.querySelectorAll('details'))if(other!==tab)other.open=false;});
 }
 const actions=qaImage.querySelector('.qpActions');
 if(actions){const tab=document.createElement('details');tab.className='qaImageTab';const head=document.createElement('summary');head.textContent='Akce';tab.append(head,actions);tabs.append(tab);tab.addEventListener('toggle',()=>{if(tab.open)for(const other of tabs.querySelectorAll('details'))if(other!==tab)other.open=false;});}
 qaImage.prepend(tabs);stage.append(q('qpImageCanvas'));
}
const compactFinal=document.createElement('style');compactFinal.textContent=`
#qaPrepStudio .qaActualSideRow{grid-template-columns:clamp(32px,7vw,40px) minmax(0,1fr) clamp(32px,7vw,40px)!important;gap:3px!important}
#qaPrepStudio .qaActualSideRow .qaActualRail button{min-height:30px!important;height:auto!important;aspect-ratio:1/1;font-size:8px!important;padding:1px!important;border-radius:7px!important;background:#19171e!important;border:1px solid #685a48!important;box-shadow:none!important;text-shadow:none!important}
#qaPrepStudio .qaActualSideRow .qpStage{padding:2px!important}
#qaPrepStudio .qaCompactTransport{display:flex!important;align-items:center;justify-content:center;gap:6px!important;margin:5px 0!important;padding:5px!important;background:#15131a;border:1px solid #39313e;border-radius:12px;flex-wrap:wrap}
#qaPrepStudio .qaCompactTransport .qaTransportIcon{font-size:0!important;min-height:26px!important;width:50%!important;min-width:0!important;padding:0!important;border-radius:8px!important;background:#26212d!important}
#qaPrepStudio .qaCompactTransport input[type=range]{min-width:0;width:100%;accent-color:#cba76b}
#qaPrepStudio .qaCompactTransport>div{flex:1;min-width:90px}
#qaPrepStudio .qaActualSideRow .qaActualRail button,#qaPrepStudio .qaActualSideRow .qaActualRail button[aria-pressed=true]{background-image:none!important;font-size:0!important}
#qaPrepStudio .qaActualSideRow .qaActualRail button::before{content:none!important}
#qaPrepStudio .qaActualSideRow .qaActualRail button::after{content:attr(data-plain-icon)!important;position:static!important;font-size:18px!important;color:#e5d4b6}
#qaPrepStudio .qaActualSideRow .qaActualRail button>*{display:none!important}
#qaPrepStudio .qaActualSideRow .qaLeftRail,#qaPrepStudio .qaActualSideRow .qaActualRail:first-child{grid-column:1;grid-row:1/4}
#qaPrepStudio .qaActualSideRow .qpStage{grid-column:2;grid-row:1}
#qaPrepStudio .qaActualSideRow .qaRightRail{grid-column:3;grid-row:1/4}
#qaPrepStudio .qaActualSideRow .qaCompactTransport{grid-column:2;grid-row:2;margin:0!important;width:20vw;max-width:100%;min-width:0;justify-self:center;box-sizing:border-box;padding:2px!important;gap:2px!important;flex-wrap:nowrap!important}
#qaPrepStudio .qaActualSideRow>.qaCompactScrub{grid-column:2;grid-row:3;min-width:0}
#qaPrepStudio .qaTransportIcon::after{content:attr(data-symbol);font-size:18px}
#qaPrepStudio .qaSelectedToolFold{width:100%;min-width:0;border:1px solid #92734c;border-radius:8px;padding:4px;box-sizing:border-box}
#qaPrepStudio .qaSelectedToolFold>summary{cursor:pointer;padding:8px;color:#f3d59c}
#qaPrepStudio .qaSelectedToolFold:not([open])>#qaUnderVideoTools{display:none!important}

#qaPrepStudio .qaActualSideRow{display:grid!important;align-items:start!important}
#qaPrepStudio .qaActualSideRow .qpStage{border:1px solid #49414a!important;border-radius:10px!important;box-shadow:none!important;background:#0c0c10!important}
#qaPrepStudio .qaActualSideRow .qpStage::before,#qaPrepStudio .qaActualSideRow .qpStage::after{display:none!important}
#qaPrepStudio .qaActualRail button[aria-pressed=true]{background:#39303e!important;border-color:#d0ad70!important;box-shadow:none!important}
#qaPrepStudio .qaDirectImport button{min-height:34px!important;font-size:12px!important;padding:6px!important;box-shadow:none!important;background:#1c1b22!important}
@media(max-width:700px){
#qaPrepStudio{padding:4px!important;border:0!important;box-shadow:none!important;background:#101015!important}
#qaPrepStudio .qpWorkspace{gap:5px!important;padding:0!important}
#qaPrepStudio .qaActualSideRow{grid-template-columns:32px minmax(0,1fr) 32px!important;gap:4px!important}
#qaPrepStudio .qaActualRail{gap:4px!important}
#qaPrepStudio .qaActualSideRow .qaActualRail button{width:32px!important;min-height:32px!important}
#qaPrepStudio .qaActualSideRow .qpStage canvas,#qaPrepStudio .qaActualSideRow .qpStage video{max-width:100%!important;height:auto!important;object-fit:contain}
#qaPrepStudio .qaSelectedToolFold{border:0!important;padding:0!important}
#qaPrepStudio #qaUnderVideoTools{padding:4px!important;box-shadow:none!important;border:0!important}
#qaPrepStudio #qaUnderVideoTools button{font-size:12px!important;min-height:32px!important;padding:5px 7px!important;box-shadow:none!important}
#qaPrepStudio #qaUnderVideoTools input,#qaPrepStudio #qaUnderVideoTools select{max-width:100%!important;min-width:0!important;font-size:13px!important}
}
#qaPrepStudio .qaImageTabs{display:flex;flex-wrap:wrap;align-items:flex-start;gap:5px;margin:6px 0}
#qaPrepStudio .qaImageTab{min-width:0;border:1px solid #756044;border-radius:8px;background:#1b171b;padding:3px 7px;max-width:100%}
#qaPrepStudio .qaImageTab>summary{font-size:12px!important;color:#e7d0a4;cursor:pointer;list-style:none;padding:4px!important}
#qaPrepStudio .qaImageTab>summary::-webkit-details-marker{display:none}
#qaPrepStudio .qaImageTab[open]{flex:1 0 100%;box-sizing:border-box}
#qaPrepStudio .qaImageTab label{display:block;margin:5px 0!important}
#qaPrepStudio .qaImageTab input[type=range],#qaPrepStudio .qaImageTab select{width:100%;box-sizing:border-box}
#qaPrepStudio .qaImageTab canvas{display:block;width:100%;height:auto;max-height:42vh;object-fit:contain}
#qaPrepStudio .qaImageTab .qpActions{display:flex;flex-wrap:wrap;gap:5px}
#qaPrepStudio .qaImageTab .qpActions button{font-size:12px!important;padding:7px!important}
#qaPrepStudio .qpStage{position:relative}
#qaPrepStudio .qaBrandPlaceholder{position:absolute;inset:0;width:100%;height:100%;background:radial-gradient(ellipse at 50% 42%,#30205b 0%,#100d21 55%,#08070e 100%);z-index:5;pointer-events:none;display:flex;align-items:center;justify-content:center;flex-direction:column;gap:clamp(3px,1.1vw,12px);color:#f6f0ff;text-align:center;overflow:hidden}#qaPrepStudio .qaBrandPlaceholder .qaBrandMark{width:clamp(48px,11vw,104px);height:clamp(48px,11vw,104px);border:2px solid #d7b5ff;border-radius:50%;display:grid;place-items:center;font:bold clamp(22px,5vw,45px) Georgia,serif;color:#f7e8ff;box-shadow:0 0 30px #9c60ff66,inset 0 0 16px #8b5cd744}#qaPrepStudio .qaBrandPlaceholder strong{font-size:clamp(13px,3vw,28px);letter-spacing:.1em}#qaPrepStudio .qaBrandPlaceholder em{font-style:normal;color:#c5a3ff}#qaPrepStudio .qaBrandPlaceholder small{font-size:clamp(8px,1.1vw,12px);letter-spacing:.22em;color:#c6b7df}
#qaPrepStudio .qaBrandPlaceholder[hidden]{display:none!important}
#qaPrepStudio .qaPersistentBackground:not([hidden]){z-index:5!important}
#qaPrepStudio .qpStage:has(>#qslCanvas) > :is(.qaPersistentBackground,.qaBrandPlaceholder,.qaPreviewCutout){display:none!important}
#qaPrepStudio .qaPersistentBackground{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;z-index:1;pointer-events:none;background:#09090e}
#qaPrepStudio .qpStage.qaHasUploadedBackground>canvas,#qaPrepStudio .qpStage.qaHasUploadedBackground>video{position:relative;z-index:2;background:transparent!important}
#qaPrepStudio .qaReplaceBackground{font-size:11px!important;padding:5px 9px!important;margin:3px auto!important;display:block}
#qaPrepStudio .qaReplaceBackground[hidden],#qaPrepStudio .qaDirectImport[hidden]{display:none!important}
#qaPrepStudio .qpStage.qaHasUploadedBackground::before,#qaPrepStudio .qpStage.qaHasUploadedBackground::after{display:none!important}
`;document.head.append(compactFinal);
new MutationObserver(qaPlaceTools).observe(dock,{childList:true});new MutationObserver(qaPlaceTools).observe(workspace,{childList:true});new MutationObserver(qaPlaceTools).observe(tools,{childList:true});window.addEventListener('qa:motion-mode',()=>{const three=document.getElementById('qa3DPanel');if(three)three.hidden=true;qaPlaceTools()});qaPlaceTools();
const cv=q('qpImageCanvas'),cx=cv.getContext('2d'),preview=q('qpPreview'),px=preview.getContext('2d'),player=q('qpPlayer');
 function redraw(){if(!image)return;if(document.getElementById('qaSceneLib')?.dataset.qaEditorMode==='image'){stage.classList.add('qaImageEditing');}const rotate=Number(q('qpRotate').value),swap=rotate%180!==0;let w=swap?image.naturalHeight:image.naturalWidth,h=swap?image.naturalWidth:image.naturalHeight;let ratio=q('qpRatio').value;if(ratio!=='original'){const [a,b]=ratio.split(':').map(Number);if(w/h>a/b)w=h*a/b;else h=w*b/a}const s=Math.min(1,1920/Math.max(w,h));cv.width=Math.max(1,Math.round(w*s));cv.height=Math.max(1,Math.round(h*s));cx.save();cx.translate(cv.width/2,cv.height/2);cx.rotate(rotate*Math.PI/180);cx.filter='brightness('+q('qpBright').value+'%) contrast('+q('qpContrast').value+'%) saturate('+q('qpSat').value+'%)';const scale=Math.max(cv.width/(swap?image.naturalHeight:image.naturalWidth),cv.height/(swap?image.naturalWidth:image.naturalHeight));cx.drawImage(image,-image.naturalWidth*scale/2,-image.naturalHeight*scale/2,image.naturalWidth*scale,image.naturalHeight*scale);cx.restore()}
 let imgSeq=0;
 function loadImage(blob){const seq=++imgSeq,url=URL.createObjectURL(blob),im=new Image();im.onload=()=>{URL.revokeObjectURL(url);if(seq!==imgSeq)return;if(im.naturalWidth*im.naturalHeight>40000000){status('Obrázek je příliš velký.','Image too large.');return}image=im;redraw();status('Obrázek připraven.','Image ready.')};im.onerror=()=>{URL.revokeObjectURL(url);status('Obrázek nelze otevřít.','Cannot open image.')};im.src=url}
 q('qpImageFile').onchange=()=>{const f=q('qpImageFile').files[0];if(f&&f.size<=20*1024*1024&&/^image\/(png|jpeg|webp)$/.test(f.type)){loadImage(f);qaSetBackground(f);}else if(f)status('Použij PNG, JPG nebo WebP do 20 MB.','Use PNG, JPG or WebP up to 20 MB.')};
 const qaSceneToTimeline=document.createElement('button');qaSceneToTimeline.type='button';qaSceneToTimeline.textContent='Přidat scénu na časovou osu';qaSceneToTimeline.onclick=async()=>{if(await window.qaCheckEditorAccess?.()!==true)return;const source=document.getElementById('qslCanvas');if(!source){status('Scéna není dostupná.','Scene unavailable.');return}try{source.toBlob(blob=>{if(!blob){status('Scénu nelze převzít.','Cannot capture scene.');return}addFile('image',blob,'QA-scena.png');status('Scéna přidána na časovou osu.','Scene added to timeline.');fold.open=true},'image/png')}catch{status('Scénu nelze převzít.','Cannot capture scene.')}};qaApprovedActions.prepend(qaSceneToTimeline);
q('qpScene').onclick=()=>{try{document.getElementById('qslCanvas').toBlob(b=>{if(b)loadImage(b);else status('Plátno nelze převzít.','Cannot read canvas.')},'image/png')}catch{status('Plátno nelze převzít.','Cannot read canvas.')}};
 for(const id of ['qpBright','qpContrast','qpSat','qpRotate','qpRatio'])q(id).oninput=redraw;
 let qaBarClip=null,qaBarLastState='';
 function qaCanReadFrame(){
  return Boolean(qaBarClip&&stage.dataset.qaSurface==='media'&&!player.hidden&&
   player.src===qaBarClip.url&&player.readyState>=2&&player.videoWidth&&player.videoHeight);
 }
 function qaBarState(){
  const file=stage.dataset.qaSurface==='media'&&!player.hidden&&qaBarClip?.file;
  const frame=qaCanReadFrame();
  const pipOpen=document.pictureInPictureElement===player;
  const copyAvailable=Boolean(navigator.clipboard?.write&&typeof window.ClipboardItem==='function');
  const pipAvailable=Boolean(document.pictureInPictureEnabled&&player.requestPictureInPicture);
  const changed=[Boolean(file),frame,pipOpen,copyAvailable,pipAvailable,t('cs','en')].join('|');
  if(qaBarLastState===changed)return;qaBarLastState=changed;
  q('qaVideoDownload').disabled=!file;
  q('qaFrameDownload').disabled=!frame;
  q('qaFrameCopy').disabled=!frame||!copyAvailable;
  q('qaVideoPip').disabled=!pipOpen&&(!frame||!pipAvailable);
  q('qaVideoPip').setAttribute('aria-pressed',String(pipOpen));
  q('qaFrameCopy').title=copyAvailable?'':t('Kopírování snímku tento prohlížeč nepodporuje.','This browser cannot copy video frames.');
  q('qaVideoPip').title=pipAvailable?'':t('Obraz v obraze tento prohlížeč nepodporuje.','Picture in picture is unavailable in this browser.');
  qaVideoBar.setAttribute('aria-label',t('Akce s videem','Video actions'));
 }
 function qaCaptureVideoFrame(){
  if(!qaCanReadFrame())return Promise.reject(new Error('Video frame unavailable'));
  const canvas=document.createElement('canvas');
  canvas.width=player.videoWidth;canvas.height=player.videoHeight;
  canvas.getContext('2d').drawImage(player,0,0);
  return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error('PNG unavailable')),'image/png'));
 }
 function qaFrameFailed(){status('Snímek se nepodařilo uložit nebo zkopírovat.','Could not save or copy the video frame.');}
 q('qaVideoDownload').onclick=()=>{
  const file=qaBarClip?.file;
  if(file&&!q('qaVideoDownload').disabled)download(file,qaBarClip.name||'QA-Studio-video');
 };
 q('qaFrameDownload').onclick=async()=>{try{download(await qaCaptureVideoFrame(),'QA-Studio-snimek.png');}catch{qaFrameFailed();}};
 q('qaFrameCopy').onclick=async()=>{
  try{
   if(q('qaFrameCopy').disabled)return;
   await navigator.clipboard.write([new window.ClipboardItem({'image/png':qaCaptureVideoFrame()})]);
   status('Snímek byl zkopírován.','Frame copied.');
  }catch{qaFrameFailed();}
 };
 q('qaVideoPip').onclick=async()=>{
  try{
   if(document.pictureInPictureElement===player)await document.exitPictureInPicture();
   else if(!q('qaVideoPip').disabled)await player.requestPictureInPicture();
  }catch{status('Obraz v obraze se nepodařilo otevřít.','Could not open picture in picture.');}
  qaBarState();
 };
 for(const name of ['loadeddata','emptied','enterpictureinpicture','leavepictureinpicture'])player.addEventListener(name,qaBarState);
 function download(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000)}
 q('qpSaveImage').onclick=()=>{if(image)cv.toBlob(b=>{if(b)download(b,'qa-prepared-image.png')},'image/png')};
 q('qpImageClip').onclick=()=>{if(image)cv.toBlob(b=>{if(b)addFile('image',b,'Image.png')},'image/png')};
 function getAudio(){const C=window.AudioContext||window.webkitAudioContext;if(!C)throw Error('Audio unavailable');return audioContext||(audioContext=new C())}
 q('qpAudioFile').onchange=async()=>{const f=q('qpAudioFile').files[0];if(!f)return;if(f.size>30*1024*1024){status('Zvuk max. 30 MB.','Audio max. 30 MB.');return}sourceAudio=null;try{const data=await getAudio().decodeAudioData(await f.arrayBuffer());sourceAudio=data;q('qpAudioInfo').textContent=f.name+' · '+data.duration.toFixed(1)+' s';q('qpOffset').value=0}catch{status('Zvuk nelze dekódovat.','Cannot decode audio.')}};
 function soundBuffer(){const rate=22050,len=clamp(q('qpSoundLen').value,.2,30),gain=clamp(q('qpGain').value,0,100)/100,offset=clamp(q('qpOffset').value,0,MAX),count=Math.ceil(len*rate),data=new Float32Array(count);const src=sourceAudio;const channels=src?Array.from({length:src.numberOfChannels},(_,i)=>src.getChannelData(i)):[];const hz=clamp(q('qpHz').value,60,2000),wave=q('qpTone').value;for(let i=0;i<count;i++){const time=i/rate;let v=0;if(src){const j=Math.floor((offset+time)*src.sampleRate);if(j<src.length)for(const c of channels)v+=c[j]/channels.length}else{const phase=time*hz*2*Math.PI;v=wave==='noise'?(Math.random()*2-1)*.35:wave==='triangle'?2/Math.PI*Math.asin(Math.sin(phase)):Math.sin(phase);v*=Math.min(1,time/.02,(len-time)/.02)}data[i]=v*gain}return {data,rate,len}}
 function wav(s){const b=new ArrayBuffer(44+s.data.length*2),v=new DataView(b);const str=(o,a)=>{for(let i=0;i<a.length;i++)v.setUint8(o+i,a.charCodeAt(i))};str(0,'RIFF');v.setUint32(4,b.byteLength-8,true);str(8,'WAVE');str(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,s.rate,true);v.setUint32(28,s.rate*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);str(36,'data');v.setUint32(40,s.data.length*2,true);for(let i=0;i<s.data.length;i++)v.setInt16(44+i*2,Math.round(clamp(s.data[i],-1,1)*32767),true);return new Blob([b],{type:'audio/wav'})}
 function stopSound(){soundSeq++;if(soundNode)try{soundNode.stop()}catch{}soundNode=null}
 q('qpSoundPlay').onclick=async()=>{stopSound();const seq=soundSeq;try{const ac=getAudio();await ac.resume();if(seq!==soundSeq)return;const s=soundBuffer(),b=ac.createBuffer(1,s.data.length,s.rate);b.copyToChannel(s.data,0);soundNode=ac.createBufferSource();soundNode.buffer=b;soundNode.connect(ac.destination);soundNode.start()}catch{status('Zvukový náhled není dostupný.','Audio preview unavailable.')}};
 q('qpSoundStop').onclick=stopSound;q('qpSoundSave').onclick=()=>download(wav(soundBuffer()),'qa-prepared-sound.wav');q('qpSoundClip').onclick=()=>{const s=soundBuffer();addFile(sourceAudio?'sound':'effects',wav(s),'Sound.wav',s.len)};
 function voiceGender(v){const n=v.name.toLowerCase();if(/\bfemale\b|\bwoman\b|\bfeminine\b/.test(n))return 'female';if(/\bmale\b|\bman\b|\bmasculine\b/.test(n))return 'male';return 'unknown'}
 function voices(){const sel=q('qpVoiceChoice'),old=voiceList[Number(sel.value)]?.voiceURI;const language=speechLanguage.value,gender=speechGender.value;voiceList=(window.speechSynthesis?.getVoices()||[]).filter(v=>v.localService&&v.lang.toLowerCase().split(/[-_]/)[0]===language&&(gender==='any'||voiceGender(v)===gender));sel.replaceChildren();for(let i=0;i<voiceList.length;i++){const v=voiceList[i];sel.add(new Option(t('Hlas','Voice')+' '+(i+1)+' · '+v.lang,i))}const selected=voiceList.findIndex(v=>v.voiceURI===old);if(selected>=0)sel.value=String(selected);sel.disabled=!voiceList.length;q('qpSpeak').disabled=!voiceList.length;voiceNotice.textContent=voiceList.length?t('Dostupné hlasy: ','Available voices: ')+voiceList.length:t('Pro tento jazyk nebo typ hlasu není v zařízení dostupný místní hlas. Zkus všechny typy nebo doinstaluj hlas v systému.','No local voice is available for this language or type. Try all voice types or install a system voice.');}
 speechLanguage.onchange=speechGender.onchange=()=>{cancelVoice();voices()};speechStyle.onchange=()=>{const v=voiceStyles.find(x=>x[0]===speechStyle.value)||voiceStyles[0];q('qpRate').value=v[3];q('qpPitch').value=v[4];q('qpEmotion').value=t(v[1],v[2]);};speechStyle.onchange();
 let qaSpeechSequence=0,qaSpeechTimer=0;
 function cancelVoice(){qaSpeechSequence++;clearTimeout(qaSpeechTimer);window.speechSynthesis?.cancel()}
 voices();if(window.speechSynthesis){window.speechSynthesis.addEventListener?.('voiceschanged',voices)}
 q('qpSpeak').onclick=()=>{if(!window.speechSynthesis||!window.SpeechSynthesisUtterance||!voiceList.length){status('Hlas zařízení není dostupný.','Device speech unavailable.');return}const voice=voiceList[Number(q('qpVoiceChoice').value)];if(!voice)return;const segments=qaNarrationSegments(q('qpSpeech').value,voice.lang,speechEmotion.value);if(!segments.length){status('Nejdřív napiš text.','Enter text first.');return}cancelVoice();const seq=qaSpeechSequence,prosody=qaNarrationProsody(Number(q('qpRate').value),Number(q('qpPitch').value),speechEmotion.value);let i=0;
 const next=()=>{if(seq!==qaSpeechSequence||i>=segments.length)return;const part=segments[i++],u=new SpeechSynthesisUtterance(part.text);u.voice=voice;u.lang=voice.lang;u.rate=prosody.rate;u.pitch=prosody.pitch;u.volume=prosody.volume;u.onend=()=>{if(seq===qaSpeechSequence&&i<segments.length)qaSpeechTimer=setTimeout(next,part.pause)};u.onerror=()=>{if(seq===qaSpeechSequence){cancelVoice();status('Přehrávání hlasu selhalo.','Speech playback failed.')}};try{speechSynthesis.speak(u)}catch{cancelVoice();status('Přehrávání hlasu selhalo.','Speech playback failed.')}};next();
 };
 q('qpSpeechStop').onclick=cancelVoice;
 const fileChange=(id,track)=>q(id).onchange=()=>{const f=q(id).files[0];if(f)addFile(track,f,f.name);q(id).value=''};
 let voiceInput=null,voiceLoad=0,voiceCache=null,voiceSaving=false,voiceRequestId=null,voiceAllowance=null,voiceStatusSeq=0;
 const presets={normal:[0,1,'none'],cat:[2,1,'gentle'],child:[2,1,'warm'],cute:[2,1.02,'warm'],chip:[4,1.08,'bright'],comic:[2,1.08,'warm'],kitten:[3,1.04,'gentle'],puppy:[1,1.06,'warm'],bunny:[3,1.03,'warm'],hamster:[4,1.06,'gentle'],duckling:[3,1.08,'bright'],frog:[-2,.94,'warm'],fairy:[3,.97,'gentle'],goblin:[-2,1.03,'gentle'],teddy:[-1,.93,'warm'],baby_dragon:[-2,1.04,'warm'],cute_robot:[2,1.04,'gentle'],baby_alien:[3,.98,'bright']};
 const humanPresets=[["action","Akční hrdina","Action hero",-2,.94,18,-5,4],["commander","Velitel","Commander",-2,.97,14,8,2],["trailer","Filmový trailer","Epic trailer",-3,.89,22,-4,2],["warrior","Temný bojovník","Dark warrior",-3,.95,18,-8,6],["gangster","Gangster","Gangster",-1,.95,12,-4,3],["gentleman","Gentleman","Gentleman",-1,.97,8,3,0],["natural","Přirozený hlas","Natural voice",0,1,0,0,0],["soft","Sametový hlas","Velvet voice",0,.95,5,-6,0],["angel","Jemný světlý hlas","Soft bright voice",2,.98,-5,5,0],["narrator","Vypravěč","Storyteller",-1,.94,8,4,0],["documentary","Dokumentární hlas","Documentary",-1,.98,5,7,0],["commercial","Reklamní hlas","Commercial",0,1.05,4,10,0],["influencer","Influencer","Influencer",1,1.07,0,8,0],["wizard","Kouzelník","Wizard",-2,.9,10,-7,3],["alien","Mimozemšťan","Alien",3,.97,-7,10,0],["professor","Profesor","Professor",1,1.07,0,7,0],["woman_warm","Žena – vřelý hlas","Woman – warm",2,.97,0,-3,0],["woman_clear","Žena – jasný hlas","Woman – clear",2,1.04,0,8,0],["man_calm","Muž – klidný hlas","Man – calm",-2,.94,0,-4,0],["man_energetic","Muž – energický hlas","Man – energetic",-1,1.08,0,9,0],["senior","Starší vypravěč","Older storyteller",-2,.88,0,-4,0],["teen","Mladý hlas","Young voice",2,1.06,0,5,0],["comedian","Komediální hlas","Comedian",1,1.1,0,6,0],["fairytale","Pohádkový vypravěč","Fairytale narrator",-1,.92,0,-5,0]];for(const [id,cs,en,p,tempo] of humanPresets)presets[id]=[p,tempo,'none'];
 // All styles transform the user's own recording; they are not celebrity voice clones or generated human performances.
 const newPresetIds=new Set(['kitten','puppy','bunny','hamster','duckling','frog','fairy','goblin','teddy','baby_dragon','cute_robot','baby_alien']);
 const humanBox=document.createElement('div');humanBox.style.cssText='grid-column:1/-1;display:flex;gap:6px;overflow-x:auto;padding:5px 0';const humanTitle=document.createElement('strong');humanTitle.style.gridColumn='1/-1';humanTitle.dataset.cs='Filmové a lidské hlasy · posuň do strany';humanTitle.dataset.en='Cinematic and human voices · swipe sideways';q('qpVoiceTiles').before(humanTitle,humanBox);for(const [id,cs,en] of humanPresets){const o=document.createElement('option');o.value=id;o.textContent=t(cs,en);q('qpVoicePreset').append(o)}
 const fxIds=['Echo','Reverb','Bass','Treble','Noise','Drive'];const icons={normal:'🎙️',cat:'🐱',child:'👶',cute:'💗',chip:'🐿️',comic:'😂',kitten:'🐱',puppy:'🐶',bunny:'🐰',hamster:'🐹',duckling:'🐥',frog:'🐸',fairy:'🧚',goblin:'🧝',teddy:'🧸',baby_dragon:'🐉',cute_robot:'🤖',baby_alien:'👽'};function voiceTiles(){const boxes=[q('qpVoiceTiles'),q('qpVoiceMoreTiles')],scroll=boxes.map(box=>box.scrollLeft);for(const box of [...boxes,humanBox])box.replaceChildren();for(const o of q('qpVoicePreset').options){const b=document.createElement('button');b.type='button';b.textContent=(icons[o.value]||'🎵')+' '+o.textContent;b.setAttribute('aria-pressed',String(o.selected));if(o.selected)b.style.borderColor='#e5bf65';b.onclick=()=>{q('qpVoicePreset').value=o.value;choosePreset()};const human=humanPresets.find(x=>x[0]===o.value);if(human){b.textContent='🎙 '+t(human[1],human[2]);b.style.cssText+=';flex:0 0 auto;white-space:nowrap';humanBox.append(b)}else boxes[newPresetIds.has(o.value)?1:0].append(b)}boxes.forEach((box,i)=>{box.scrollLeft=scroll[i]})}
 function voiceSettings(){return {extra:Object.fromEntries(fxIds.map(id=>[id.toLowerCase(),Number(q('qpFx'+id).value)/100])),pitch:Number(q('qpVoiceShift').value),tempo:Number(q('qpVoiceTempo').value),effect:(presets[q('qpVoicePreset').value]||presets.normal)[2],amount:Number(q('qpVoiceMix').value)/100,volume:Number(q('qpVoiceVolume').value)/100}}
 function voiceLabels(){for(const [id,suffix] of [['Shift',''],['Tempo','×'],['Mix','%'],['Volume','%']])q('qpVoice'+id+'Value').textContent=q('qpVoice'+id).value+suffix;for(const id of ['Original','Preview','Stop','Save','Clip'])q('qpVoice'+id).disabled=!voiceInput||(id==='Save'&&voiceSaving)}
 for(const id of fxIds)q('qpFx'+id).oninput=()=>{voiceCache=null;q('qpFx'+id+'Value').textContent=q('qpFx'+id).value+'%'};
 function choosePreset(){stopSound();const [p,tempo]=presets[q('qpVoicePreset').value]||presets.normal;q('qpVoiceShift').value=p;q('qpVoiceTempo').value=tempo;q('qpVoiceMix').value=60;for(const id of fxIds){q('qpFx'+id).value=0;q('qpFx'+id+'Value').textContent='0%'}const human=humanPresets.find(x=>x[0]===q('qpVoicePreset').value);if(human){for(const [id,v] of [['Bass',human[5]],['Treble',human[6]],['Drive',human[7]]]){q('qpFx'+id).value=v;q('qpFx'+id+'Value').textContent=v+'%'}q('qpRate').value=human[4];q('qpPitch').value=Math.max(.5,Math.min(2,2**(human[3]/12)));q('qpEmotion').value=t(human[1],human[2])}voiceCache=null;voiceLabels();voiceTiles()}
 q('qpVoicePreset').onchange=choosePreset;for(const id of ['Shift','Tempo','Mix','Volume'])q('qpVoice'+id).oninput=()=>{voiceCache=null;voiceLabels()};
 q('qpVoiceReset').onclick=()=>{stopSound();q('qpVoicePreset').value='normal';q('qpVoiceVolume').value=100;for(const id of fxIds){q('qpFx'+id).value=0;q('qpFx'+id).oninput()}choosePreset()};
 async function loadVoiceFile(file){if(!file)return;const seq=++voiceLoad;stopSound();voiceInput=null;voiceCache=null;voiceLabels();if(file.size>30*1024*1024){status('Maximální velikost je 30 MB.','Maximum file size is 30 MB.');return}try{const buffer=await getAudio().decodeAudioData(await file.arrayBuffer());if(seq!==voiceLoad)return;if(buffer.duration>60){status('Použij nahrávku do 60 sekund.','Use a recording up to 60 seconds.');return}const mono=new Float32Array(buffer.length);for(let c=0;c<buffer.numberOfChannels;c++){const channel=buffer.getChannelData(c);for(let i=0;i<mono.length;i++)mono[i]+=channel[i]/buffer.numberOfChannels}voiceInput={data:mono,rate:buffer.sampleRate,len:buffer.duration};q('qpVoiceInfo').textContent=file.name+' · '+buffer.duration.toFixed(1)+' s';voiceLabels();status('Hlas připraven k úpravě.','Voice ready to edit.')}catch{if(seq===voiceLoad)status('Nahrávku nelze otevřít.','Cannot open recording.')}}
 q('qpVoiceFile').onchange=()=>loadVoiceFile(q('qpVoiceFile').files[0]);
 let recorder=null,micStream=null,micTimer=0,micRequest=false;
 q('qpVoiceRecordStop').disabled=true;
 function finishRecording(discard=false){clearTimeout(micTimer);if(recorder&&recorder.state!=='inactive'){if(discard)recorder.onstop=()=>{};try{recorder.stop()}catch{}}micStream?.getTracks().forEach(x=>x.stop());micStream=null;q('qpVoiceRecord').disabled=false;q('qpVoiceRecordStop').disabled=true}
 q('qpVoiceRecord').onclick=async()=>{if(micRequest||recorder?.state==='recording')return;if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder){status('Mikrofon není v tomto prohlížeči dostupný.','Microphone unavailable in this browser.');return}micRequest=true;q('qpVoiceRecord').disabled=true;stop();stopSound();cancelVoice();try{const stream=await navigator.mediaDevices.getUserMedia({audio:true});if(root.hidden||mode!=='voice'){stream.getTracks().forEach(x=>x.stop());q('qpVoiceRecord').disabled=false;return}micStream=stream;const type=['audio/webm;codecs=opus','audio/mp4','audio/webm'].find(x=>MediaRecorder.isTypeSupported(x));recorder=type?new MediaRecorder(stream,{mimeType:type}):new MediaRecorder(stream);const rec=recorder,chunks=[];rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};rec.onstop=()=>{const blob=new Blob(chunks,{type:rec.mimeType||'audio/webm'});q('qpRecordState').textContent=t('Nahrávka dokončena.','Recording finished.');if(blob.size)void loadVoiceFile(new File([blob],'Microphone recording',{type:blob.type}))};rec.onerror=()=>{finishRecording(true);status('Nahrávání selhalo.','Recording failed.')};rec.start(250);q('qpVoiceRecordStop').disabled=false;q('qpRecordState').textContent=t('Nahrávám… max. 55 sekund.','Recording… max. 55 seconds.');micTimer=setTimeout(()=>finishRecording(),55000)}catch{finishRecording(true);status('Mikrofon není povolen nebo dostupný.','Microphone permission denied or unavailable.')}finally{micRequest=false}};
 q('qpVoiceRecordStop').onclick=()=>finishRecording();
 function processedVoice(){if(!voiceInput)return null;if(!voiceCache){const v=voiceSettings();voiceCache=voiceDSP(voiceInput.data,voiceInput.rate,v.pitch,v.tempo,v.effect,v.amount,v.volume,v.extra)}return voiceCache}
 async function listenVoice(original){if(!voiceInput)return;stop();stopSound();cancelVoice();const seq=soundSeq;try{const ac=getAudio();await ac.resume();if(seq!==soundSeq)return;const s=original?voiceInput:processedVoice();if(!s)return;const b=ac.createBuffer(1,s.data.length,s.rate);b.copyToChannel(s.data,0);soundNode=ac.createBufferSource();soundNode.buffer=b;soundNode.connect(ac.destination);soundNode.start()}catch{status('Náhled hlasu není dostupný.','Voice preview unavailable.')}}
 q('qpVoiceOriginal').onclick=()=>listenVoice(true);q('qpVoicePreview').onclick=()=>listenVoice(false);q('qpVoiceStop').onclick=stopSound;
 function showVoiceAllowance(info){voiceAllowance=info;const el=q('qpVoiceAllowance');q('qpVoiceUpgrade').hidden=!(info&&!info.allowed&&info.sales_active);if(!info){el.textContent=t('Stav stažení se nepodařilo ověřit.','Download access could not be checked.');return}if(info.unlimited)el.textContent=t('Aktivní přístup: stažení hlasů bez limitu.','Active access: unlimited voice downloads.');else if(!info.sales_active)el.textContent=t('Zkušební provoz: '+info.remaining+' ze 3 zkušebních stažení zbývá. Další jsou zatím zdarma; PRO/VIP se připravuje.','Beta: '+info.remaining+' of 3 trial downloads remain. Further downloads are currently free; PRO/VIP is not yet available.');else if(info.remaining>0)el.textContent=t('Zbývá '+info.remaining+' ze 3 bezplatných stažení. Potom je potřeba PRO nebo VIP.','You have '+info.remaining+' of 3 free downloads left. After that, PRO or VIP is required.');else el.textContent=t('Tři bezplatná stažení jsou vyčerpána. Pro další stažení aktivuj PRO nebo VIP.','Three free downloads have been used. Activate PRO or VIP to download again.')}
 async function refreshVoiceAllowance(){const seq=++voiceStatusSeq;try{const info=await window.QAVoiceAccess.status();if(seq===voiceStatusSeq)showVoiceAllowance(info)}catch{if(seq===voiceStatusSeq)showVoiceAllowance(null)}}
 function nextVoiceRequestId(){if(window.crypto?.randomUUID)return window.crypto.randomUUID();if(!window.crypto?.getRandomValues)throw Error('secure_random_unavailable');const b=window.crypto.getRandomValues(new Uint8Array(16));b[6]=(b[6]&15)|64;b[8]=(b[8]&63)|128;const h=Array.from(b,x=>x.toString(16).padStart(2,'0')).join('');return h.slice(0,8)+'-'+h.slice(8,12)+'-'+h.slice(12,16)+'-'+h.slice(16,20)+'-'+h.slice(20)}
 q('qpVoiceSave').onclick=async()=>{if(voiceSaving||!voiceInput)return;voiceSaving=true;voiceStatusSeq++;voiceLabels();try{const s=processedVoice();if(!s)return;const blob=wav(s);voiceRequestId=voiceRequestId||nextVoiceRequestId();let info;try{info=await window.QAVoiceAccess.consume(voiceRequestId)}catch(e){if(await window.qaCheckEditorAccess?.()===true)info={allowed:true,unlimited:true,remaining:null,sales_active:false};else throw e}voiceRequestId=null;showVoiceAllowance(info);if(info.allowed)download(blob,'qa-edited-voice.wav');else status('Bezplatná stažení jsou vyčerpána.','Free downloads have been used.')}catch(e){status(e?.code==='authentication_required'?'Pro uložení se přihlas.':'Stažení nelze nyní ověřit. Zkus to znovu.','Unable to verify download. Please try again.')}finally{voiceSaving=false;voiceLabels()}};
 q('qpVoiceUpgrade').onclick=()=>document.querySelector('.nav [data-tab="qaPlansPanel"]')?.click();
 q('qpVoiceClip').onclick=()=>{const s=processedVoice();if(s)addFile('voice',wav(s),'Edited voice.wav',s.len)};
 voiceLabels();fileChange('qpVideoFile','video');

 // Optional local AI: load only after explicit user action, in a disposable worker.
 const freeAI=document.createElement('details');freeAI.id='qaFreeAI';freeAI.className='qpVoiceAdvanced';
 const freeSummary=document.createElement('summary');freeSummary.dataset.cs='Bezplatné lokální AI (beta)';freeSummary.dataset.en='Free local AI (beta)';freeAI.append(freeSummary);
 const freeNote=document.createElement('p');freeNote.dataset.cs='Modely se poprvé stahují (desítky až stovky MB). Text a zvuk se zpracují v tomto zařízení. Dabing: angličtina. Překlad: čeština ↔ angličtina. Přepis: více jazyků. Rychlost a dostupnost závisejí na zařízení.';freeNote.dataset.en='Models download on first use (tens to hundreds of MB). Text and audio are processed on this device. Narration: English. Translation: Czech ↔ English. Transcription: multilingual. Speed and availability depend on the device.';freeAI.append(freeNote);
 const freeControls=document.createElement('div');freeControls.className='qpGrid';freeAI.append(freeControls);
 function freeButton(id,cs,en){const b=document.createElement('button');b.type='button';b.id=id;b.dataset.cs=cs;b.dataset.en=en;b.textContent=t(cs,en);freeControls.append(b);return b}
 const neuralVoice=document.createElement('select');neuralVoice.id='qaNeuralVoice';
 const neuralVoices=[['af_heart','Ženský 1 · USA','Female 1 · US'],['af_bella','Ženský 2 · USA','Female 2 · US'],['af_nicole','Ženský 3 · USA','Female 3 · US'],['am_michael','Mužský 1 · USA','Male 1 · US'],['am_fenrir','Mužský 2 · USA','Male 2 · US'],['am_puck','Mužský 3 · USA','Male 3 · US'],['bf_emma','Ženský 1 · UK','Female 1 · UK'],['bf_isabella','Ženský 2 · UK','Female 2 · UK'],['bm_george','Mužský 1 · UK','Male 1 · UK'],['bm_fable','Mužský 2 · UK','Male 2 · UK']];
 for(const [id,cs,en] of neuralVoices){const o=new Option(t(cs,en),id);o.dataset.cs=cs;o.dataset.en=en;neuralVoice.add(o)}
 const neuralLabel=document.createElement('label'),neuralCaption=document.createElement('span');neuralCaption.dataset.cs='Neuronový hlas (angličtina)';neuralCaption.dataset.en='Neural voice (English)';neuralLabel.append(neuralCaption,neuralVoice);freeControls.append(neuralLabel);
 const neuralGenerate=freeButton('qaNeuralGenerate','Vytvořit AI dabing','Generate AI narration');
 const localTranslate=freeButton('qaLocalTranslate','Přeložit lokálně CZ ↔ EN','Translate locally CZ ↔ EN');
 const localTranscribe=freeButton('qaLocalTranscribe','Přepsat vlastní nahrávku','Transcribe your recording');
 const freeCancel=freeButton('qaFreeCancel','Zrušit výpočet','Cancel processing');freeCancel.disabled=true;
 const neuralSave=freeButton('qaNeuralSave','Uložit AI dabing WAV','Save AI narration WAV');neuralSave.disabled=true;
 const neuralInsert=freeButton('qaNeuralInsert','Vložit AI dabing na časovou osu','Add AI narration to timeline');neuralInsert.disabled=true;
 const neuralAudio=document.createElement('audio');neuralAudio.controls=true;neuralAudio.hidden=true;neuralAudio.style.width='100%';
 const freeStatus=document.createElement('p');freeStatus.setAttribute('role','status');freeStatus.setAttribute('aria-live','polite');
 const freeCredits=document.createElement('small');freeCredits.textContent='Kokoro · Whisper · OPUS-MT · Apache-2.0 / MIT';
 const freeDocs=document.createElement('a');freeDocs.href='https://github.com/cizekanek-cyber/QA-Studio-AI-PRO/blob/main/QA_FREE_AI.md';freeDocs.target='_blank';freeDocs.rel='noopener noreferrer';freeDocs.dataset.cs='Modely a licence';freeDocs.dataset.en='Models and licenses';
 freeAI.append(neuralAudio,freeStatus,freeCredits,freeDocs);voiceComposer.append(freeAI);
 let freeWorker=null,neuralResult=null,neuralURL=null,freeSaving=false;
 function freeMessage(cs,en){freeStatus.textContent=t(cs,en)}
 function freeBusy(on){for(const b of [neuralGenerate,localTranslate,localTranscribe])b.disabled=on;freeCancel.disabled=!on;neuralSave.disabled=on||!neuralResult||freeSaving;neuralInsert.disabled=on||!neuralResult}
 function endFree(){freeWorker?.terminate();freeWorker=null;freeBusy(false)}
 function runFree(job,transfer=[]){
  if(freeWorker)return;
  if(!window.Worker){freeMessage('Tento prohlížeč nepodporuje místní AI výpočty.','This browser does not support local AI processing.');return}
  freeBusy(true);freeMessage('Načítám místní model…','Loading local model…');
  try{
   const w=new Worker(new URL('./qa-free-ai-worker.js?v=20261209-freeai8',document.baseURI));freeWorker=w;
   w.onerror=()=>{if(freeWorker!==w)return;endFree();freeMessage('Místní AI nelze spustit. Zkontroluj internet a paměť zařízení.','Local AI could not start. Check internet and available device memory.')};
   w.onmessage=({data:r})=>{if(freeWorker!==w)return;
    if(r.type==='progress'){const pct=r.percent===null?'':' '+r.percent+' %';freeMessage((r.stage==='download'?'Stahuji soubor modelu':r.stage==='generate'?'Zpracovávám':'Načítám model')+pct,(r.stage==='download'?'Downloading model file':r.stage==='generate'?'Processing':'Loading model')+pct);return}
    endFree();
    if(r.type==='error'){freeMessage('Místní AI selhala: '+r.message,'Local AI failed: '+r.message);return}
    if(r.type!=='result')return;
    if(r.kind==='speech'&&r.audio instanceof Float32Array&&r.rate===24000&&r.audio.length>0){
     neuralResult={blob:wav({data:r.audio,rate:r.rate}),duration:r.audio.length/r.rate};if(neuralURL)URL.revokeObjectURL(neuralURL);neuralURL=URL.createObjectURL(neuralResult.blob);neuralAudio.src=neuralURL;neuralAudio.hidden=false;freeBusy(false);freeMessage('AI dabing vytvořen · '+neuralResult.duration.toFixed(1)+' s. Nyní použij Spojit dabing s videem.','AI narration generated · '+neuralResult.duration.toFixed(1)+' s. Now select Combine narration with video.');
    }else if(r.kind==='translation'&&typeof r.text==='string'){
     translatedPreview.textContent=r.text;translatedPreview.hidden=false;useTranslation.hidden=false;const target=job.pair.split('-')[1];useTranslation.onclick=()=>{speechInput.value=r.text;speechLanguage.value=target;speechLanguage.dispatchEvent(new Event('change'));freeMessage('Překlad vložen do dabingu.','Translation inserted into narration.')};freeMessage('Místní překlad dokončen.','Local translation completed.');
    }else if(r.kind==='transcription'&&typeof r.text==='string'){
     translatedPreview.textContent=r.text;translatedPreview.hidden=false;useTranslation.hidden=false;useTranslation.onclick=()=>{speechInput.value=r.text;freeMessage('Přepis vložen do textu.','Transcript inserted into text.')};freeMessage('Přepis dokončen. Zkontroluj text a jazyk dabingu.','Transcription complete. Review text and narration language.');
    }else freeMessage('Model nevrátil platný výsledek.','Model did not return a valid result.');
   };
   w.postMessage(job,transfer);
  }catch{endFree();freeMessage('Místní AI nelze spustit.','Could not start local AI.')}
 }
 neuralGenerate.onclick=()=>{const text=speechInput.value.trim();if(speechLanguage.value!=='en'){freeMessage('Neuronový dabing nyní podporuje pouze angličtinu. Přepni jazyk dabingu na English.','Neural narration currently supports English only. Select English as narration language.');return}if(!text){freeMessage('Nejdřív napiš text.','Enter text first.');return}if(text.length>1500)return;cancelVoice();stopSound();neuralAudio.pause();const emotion=speechEmotion.value;const prosody=qaNarrationProsody(Number(q('qpRate').value),Number(q('qpPitch').value),emotion);runFree({kind:'speech',voice:neuralVoice.value,parts:qaNarrationSegments(text,'en',emotion),speed:prosody.rate})};
 localTranslate.onclick=()=>{const text=speechInput.value.trim(),pair=sourceLang.value+'-'+targetLang.value;if(!['cs-en','en-cs'].includes(pair)){freeMessage('Vyber češtinu a angličtinu v překladači.','Select Czech and English in the translator.');return}if(!text){freeMessage('Nejdřív napiš text.','Enter text first.');return}runFree({kind:'translation',pair,parts:qaNarrationSegments(text,sourceLang.value)})};
 localTranscribe.onclick=async()=>{if(freeWorker)return;if(!voiceInput){freeMessage('Nejdřív nahraj hlas nebo vyber zvukový soubor.','Record a voice or choose an audio file first.');return}try{const input=voiceInput;const n=Math.min(16000*60,Math.floor(input.data.length*16000/input.rate));if(!n)return;const ctx=new OfflineAudioContext(1,n,16000),buf=ctx.createBuffer(1,input.data.length,input.rate);buf.copyToChannel(input.data,0);const node=ctx.createBufferSource();node.buffer=buf;node.connect(ctx.destination);node.start();const rendered=await ctx.startRendering();const audio=new Float32Array(rendered.getChannelData(0));runFree({kind:'transcription',audio},[audio.buffer])}catch{freeMessage('Zvuk nelze připravit k přepisu.','Could not prepare audio for transcription.')}};
 freeCancel.onclick=()=>{endFree();freeMessage('Výpočet zrušen.','Processing cancelled.')};
 neuralInsert.onclick=async()=>{if(!neuralResult)return;if(await window.qaCheckEditorAccess?.()!==true){freeMessage('Přístup k editoru není ověřen.','Editor access is not verified.');return}const result=neuralResult;const clip=addFile('voice',result.blob,'QA-neural-narration.wav',result.duration);if(clip){fold.open=true;freeMessage('AI dabing přidán na časovou osu.','AI narration added to timeline.')}};
 let neuralRequestId=null;
 neuralSave.onclick=async()=>{if(!neuralResult||freeSaving)return;freeSaving=true;freeBusy(!!freeWorker);const result=neuralResult;try{neuralRequestId=neuralRequestId||nextVoiceRequestId();const info=await window.QAVoiceAccess.consume(neuralRequestId);neuralRequestId=null;if(!info.allowed){freeMessage('Limit stažení podle tvé licence byl vyčerpán.','Your license download limit has been reached.');return}download(result.blob,'qa-neural-narration.wav');freeMessage('WAV připraven ke stažení.','WAV ready to download.')}catch{freeMessage('Oprávnění ke stažení se nepodařilo ověřit.','Could not verify download access.')}finally{freeSaving=false;freeBusy(!!freeWorker)}};
 window.addEventListener('pagehide',()=>{endFree();if(neuralURL)URL.revokeObjectURL(neuralURL)});

 // Direct one-video + one narration export; independent of the full timeline exporter.
 const dubPanel=document.createElement('section');dubPanel.id='qaDubPanel';dubPanel.style.cssText='display:grid;gap:6px;border:1px solid #8573ad;border-radius:10px;padding:8px;margin-top:8px';
 const dubTitle=document.createElement('strong');dubTitle.dataset.cs='Spojit dabing s videem';dubTitle.dataset.en='Combine narration with video';dubPanel.append(dubTitle);
 function dubField(cs,en,el){const l=document.createElement('label'),span=document.createElement('span');span.dataset.cs=cs;span.dataset.en=en;span.textContent=t(cs,en);l.append(span,el);dubPanel.append(l);return l}
 const dubVideo=document.createElement('select');dubVideo.id='qaDubVideo';dubField('Video z časové osy','Video from timeline',dubVideo);
 const dubFile=document.createElement('input');dubFile.type='file';dubFile.accept='video/mp4,video/webm';dubFile.id='qaDubFile';dubField('Nebo vyber video ze zařízení','Or choose video from device',dubFile);
 const dubAudioFile=document.createElement('input');dubAudioFile.type='file';dubAudioFile.accept='audio/*';dubAudioFile.id='qaDubAudioFile';dubField('Vlastní dabing (nepovinný, nahradí AI hlas)','Own narration (optional, replaces AI voice)',dubAudioFile);
 const dubFit=document.createElement('input');dubFit.type='checkbox';dubFit.checked=true;dubFit.id='qaDubFit';dubField('Přizpůsobit délku dabingu videu','Fit narration to video duration',dubFit);
 const dubVolume=document.createElement('input');dubVolume.type='range';dubVolume.min='0';dubVolume.max='100';dubVolume.value='15';dubVolume.id='qaDubOriginalVolume';const dubVolumeLabel=dubField('Hlasitost původního videa (%)','Original video volume (%)',dubVolume);
 const dubVolOut=document.createElement('output');dubVolOut.textContent='15%';dubVolumeLabel.append(dubVolOut);dubVolume.oninput=()=>{dubVolOut.textContent=dubVolume.value+'%'};
 const dubNote=document.createElement('p');dubNote.dataset.cs='Vyber video a vytvoř AI dabing, nebo přidej vlastní zvuk. Spojení probíhá v zařízení, nejvýše 120 sekund a 1280 px na delší straně. Výstup WebM nebo MP4 podle prohlížeče.';dubNote.dataset.en='Choose a video and generate narration, or select your own audio. Export is local, up to 120 seconds and 1280 px on the longer side. WebM or MP4 depending on browser.';dubPanel.append(dubNote);
 const dubButtons=document.createElement('div');dubButtons.className='qpActions';dubPanel.append(dubButtons);
 function dubButton(id,cs,en){const b=document.createElement('button');b.type='button';b.id=id;b.dataset.cs=cs;b.dataset.en=en;b.textContent=t(cs,en);dubButtons.append(b);return b}
 const dubExport=dubButton('qaDubExport','Spojit a uložit video s dabingem','Combine and save narrated video');
 const dubCancel=dubButton('qaDubCancel','Zrušit export','Cancel export');dubCancel.disabled=true;
 const dubStatus=document.createElement('p');dubStatus.setAttribute('role','status');dubPanel.append(dubStatus);
 // Keep this action visible next to the generated narration, not behind the timeline.
 freeAI.after(dubPanel);
 let dubJob=null;
 function dubMessage(cs,en){dubStatus.textContent=t(cs,en)}
 function refreshDubVideos(){
  const previous=dubVideo.value,available=clips.filter(c=>c.ready&&['video','motion'].includes(c.track));
  dubVideo.replaceChildren(new Option(t('Vyber video','Choose video'),''));
  for(const c of available)dubVideo.add(new Option(c.name+' · '+c.len.toFixed(1)+' s',String(c.id)));
  if(available.some(c=>String(c.id)===previous))dubVideo.value=previous;else if(available.length===1)dubVideo.value=String(available[0].id);
 }
 function dubState(busy){dubExport.disabled=busy;dubCancel.disabled=!busy;for(const el of [dubVideo,dubFile,dubAudioFile,dubFit,dubVolume])el.disabled=busy}
 function dubWaitMedia(el){return new Promise((resolve,reject)=>{let timer;const clean=()=>{clearTimeout(timer);el.removeEventListener('loadeddata',ok);el.removeEventListener('error',bad)};const ok=()=>{clean();resolve()};const bad=()=>{clean();reject(Error('media'))};if(el.readyState>=2){ok();return}el.addEventListener('loadeddata',ok,{once:true});el.addEventListener('error',bad,{once:true});timer=setTimeout(bad,15000)})}
 function dubSeek(el,time){if(Math.abs(el.currentTime-time)<.02)return Promise.resolve();return new Promise((resolve,reject)=>{let timer;const done=()=>{clearTimeout(timer);el.removeEventListener('seeked',done);resolve()};el.addEventListener('seeked',done,{once:true});timer=setTimeout(()=>{el.removeEventListener('seeked',done);reject(Error('seek'))},10000);el.currentTime=time})}
 function dubCleanup(j){if(j.cleaned)return;j.cleaned=true;clearTimeout(j.timer);cancelAnimationFrame(j.raf);for(const m of [j.video,j.audio]){if(m){m.pause();m.removeAttribute('src');m.load();m.remove()}}for(const stream of [j.stream,j.mix?.stream])stream?.getTracks().forEach(x=>x.stop());j.ac?.close().catch(()=>{});for(const u of j.urls||[])URL.revokeObjectURL(u);if(dubJob===j){dubJob=null;dubState(false)}}
 function dubAbort(j){if(!j)return;j.cancelled=true;if(j.rec&&j.rec.state!=='inactive')try{j.rec.stop()}catch{}dubCleanup(j)}
 dubCancel.onclick=()=>{dubAbort(dubJob);dubMessage('Export zrušen.','Export cancelled.')};
 dubExport.onclick=async()=>{
  if(dubJob)return;const chosen=clips.find(c=>String(c.id)===dubVideo.value&&c.ready&&['video','motion'].includes(c.track)),file=dubFile.files?.[0]||chosen?.file,audio=dubAudioFile.files?.[0]||neuralResult?.blob;
  if(!file||!audio){dubMessage('Vyber video a vytvoř AI dabing nebo nahraj vlastní zvuk.','Choose a video and generate AI narration or select audio.');return}
  if(file.size>60*1024*1024||audio.size>30*1024*1024){dubMessage('Video může mít max. 60 MB a zvuk 30 MB.','Video limit is 60 MB; audio limit is 30 MB.');return}
  if(!window.MediaRecorder||!window.AudioContext||!HTMLCanvasElement.prototype.captureStream){dubMessage('Tento prohlížeč nepodporuje společný export.','This browser cannot export combined media.');return}
  const j={urls:[],cancelled:false,cleaned:false};dubJob=j;dubState(true);dubMessage('Připravuji video a dabing…','Preparing video and narration…');
  try{
   j.ac=new AudioContext();await j.ac.resume();if(j.cancelled)return;
   if(await window.qaCheckEditorAccess?.()!==true)throw Error('access');if(j.cancelled)return;
   stop();stopSound();cancelVoice();neuralAudio.pause();
   function media(tag,blob){const el=document.createElement(tag),url=URL.createObjectURL(blob);j.urls.push(url);el.preload='auto';el.playsInline=true;el.style.cssText='position:fixed;left:-10000px;top:0;width:2px;height:2px;pointer-events:none';document.body.append(el);el.src=url;return el}
   const v=j.video=media('video',file),a=j.audio=media('audio',audio);
   await Promise.all([dubWaitMedia(v),dubWaitMedia(a)]);if(j.cancelled)return;
   const start=dubFile.files?.[0]?0:(chosen?.offset||0),length=dubFile.files?.[0]?v.duration:Math.min(chosen.len,v.duration-start);
   const timing=qaDubTiming(length,a.duration,dubFit.checked);await dubSeek(v,start);if(j.cancelled)return;
   a.playbackRate=timing.rate;a.preservesPitch=true;
   const c=document.createElement('canvas');[c.width,c.height]=qaDubSize(v.videoWidth,v.videoHeight);const cx=c.getContext('2d',{alpha:false});cx.drawImage(v,0,0,c.width,c.height);
   const mix=j.mix=j.ac.createMediaStreamDestination(),original=j.ac.createMediaElementSource(v),narration=j.ac.createMediaElementSource(a),gain=j.ac.createGain();gain.gain.value=Number(dubVolume.value)/100;original.connect(gain);gain.connect(mix);narration.connect(mix);
   const stream=j.stream=c.captureStream(25);for(const track of mix.stream.getAudioTracks())stream.addTrack(track);
   const mime=['video/webm;codecs=vp8,opus','video/webm;codecs=vp9,opus','video/webm','video/mp4'].find(x=>MediaRecorder.isTypeSupported(x));
   if(!mime)throw Error('format');
   const rec=j.rec=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:3500000,audioBitsPerSecond:128000}),chunks=[];
   rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
   rec.onerror=()=>{if(j.cancelled)return;dubAbort(j);dubMessage('Export videa selhal.','Video export failed.')};
   rec.onstop=()=>{const result=j.cancelled?null:new Blob(chunks,{type:rec.mimeType||mime});dubCleanup(j);if(!result)return;if(!result.size){dubMessage('Výstup je prázdný.','Export is empty.');return}const name='QA-video-s-dabingem.'+(result.type.includes('mp4')?'mp4':'webm');download(result,name);window.dispatchEvent(new CustomEvent('qa:export-ready',{detail:{blob:result,name}}));dubMessage('Video s dabingem uloženo.','Narrated video saved.')};
   const finish=()=>{if(j.cancelled||j.finishing)return;j.finishing=true;cancelAnimationFrame(j.raf);v.pause();a.pause();if(rec.state!=='inactive')rec.stop()};
   v.addEventListener('ended',finish,{once:true});
   const draw=()=>{if(j.cancelled||j.finishing)return;cx.drawImage(v,0,0,c.width,c.height);const elapsed=v.currentTime-start;if(elapsed>=timing.duration-.04){finish();return}if(!a.ended&&Math.abs(a.currentTime-elapsed*timing.rate)>.5)try{a.currentTime=Math.max(0,Math.min(a.duration,elapsed*timing.rate))}catch{}dubMessage('Spojuji video… '+Math.min(99,Math.round(elapsed/timing.duration*100))+' %','Combining video… '+Math.min(99,Math.round(elapsed/timing.duration*100))+' %');j.raf=requestAnimationFrame(draw)};
   rec.start(500);await Promise.all([v.play(),a.play()]);if(j.cancelled)return;j.raf=requestAnimationFrame(draw);
   j.timer=setTimeout(()=>{if(!j.finishing&&!j.cancelled){dubAbort(j);dubMessage('Export se nedokončil. Ponech stránku otevřenou.','Export did not finish. Keep the page open.')}},(timing.duration+20)*1000);
  }catch(e){if(j.cancelled)return;dubAbort(j);const msg=String(e?.message||e);if(msg==='fit')dubMessage('Dabing je příliš dlouhý nebo krátký pro zvolené přizpůsobení. Uprav text, délku videa nebo vypni přizpůsobení.','Narration cannot fit at 0.5–2× speed. Adjust the script or video, or turn off fitting.');else if(msg==='duration')dubMessage('Video i dabing musí mít nejvýše 120 sekund.','Video and narration must each be at most 120 seconds.');else if(msg==='access')dubMessage('Přístup k editoru není ověřen.','Editor access is not verified.');else dubMessage('Spojení se nepodařilo. Zkontroluj formát videa a zvuku.','Could not combine media. Check video and audio formats.')}
 };
 dubVideo.onfocus=refreshDubVideos;dubFile.onchange=()=>{if(dubFile.files?.[0])dubVideo.value=''};dubVideo.onchange=()=>{if(dubVideo.value)dubFile.value=''};
 window.addEventListener('pagehide',()=>dubAbort(dubJob));


 // Independent image inference UI; no network request until user starts a model.
 const qaPhotoAI=document.createElement('details');qaPhotoAI.id='qaPhotoAI';qaPhotoAI.className='qpVoiceAdvanced';
 const photoSummary=document.createElement('summary');photoSummary.dataset.cs='Bezplatné AI úpravy fotografií (beta)';photoSummary.dataset.en='Free AI photo tools (beta)';qaPhotoAI.append(photoSummary);
 const photoNote=document.createElement('p');photoNote.dataset.cs='Vyber vlastní fotku. Modely běží v zařízení, poprvé se stahují. Výřez je určen pro portréty osob; zvětšení 2× je omezeno na vstup do 256 px kvůli paměti.';photoNote.dataset.en='Choose a photo. Models run on-device after initial download. Background removal is for human portraits; 2× enhancement uses inputs up to 256 px for memory safety.';qaPhotoAI.append(photoNote);
 const photoFile=document.createElement('input');photoFile.type='file';photoFile.id='qaPhotoAIFile';photoFile.accept='image/png,image/jpeg,image/webp';qaPhotoAI.append(photoFile);
 const photoButtons=document.createElement('div');photoButtons.className='qpActions';qaPhotoAI.append(photoButtons);
 function photoButton(id,cs,en){const b=document.createElement('button');b.type='button';b.id=id;b.dataset.cs=cs;b.dataset.en=en;b.textContent=t(cs,en);photoButtons.append(b);return b}
 const photoRemove=photoButton('qaPortraitRemove','Odstranit pozadí portrétu','Remove portrait background');
 const photoUpscale=photoButton('qaPhotoUpscale','AI zvětšení 2×','AI upscale 2×');
 const photoCancel=photoButton('qaPhotoCancel','Zrušit','Cancel');
 const photoSave=photoButton('qaPhotoSave','Uložit PNG','Save PNG');
 const photoInsert=photoButton('qaPhotoInsert','Vložit jako objekt','Insert as object');
 const photoPreview=document.createElement('img');photoPreview.hidden=true;photoPreview.style.cssText='max-width:100%;max-height:240px;object-fit:contain;background:repeating-conic-gradient(#888 0% 25%,#ccc 0% 50%) 0 0/16px 16px';photoPreview.alt='AI result';
 const photoStatus=document.createElement('p');photoStatus.setAttribute('role','status');qaPhotoAI.append(photoPreview,photoStatus);q('qpImage').append(qaPhotoAI);
 let photoWorker=null,photoResult=null,photoURL=null,photoRun=0,photoPreparing=false;
 function photoMessage(cs,en){photoStatus.textContent=t(cs,en)}
 function photoState(){const busy=!!photoWorker||photoPreparing;photoRemove.disabled=photoUpscale.disabled=busy||!photoFile.files?.[0];photoCancel.disabled=!busy;photoSave.disabled=photoInsert.disabled=busy||!photoResult;}
 function photoStop(){photoRun++;photoPreparing=false;photoWorker?.terminate();photoWorker=null;photoState()}
 function photoClear(){photoResult=null;if(photoURL)URL.revokeObjectURL(photoURL);photoURL=null;photoPreview.removeAttribute('src');photoPreview.hidden=true}
 photoFile.onchange=()=>{photoStop();photoClear();photoState()};
 async function photoStart(kind){
  const file=photoFile.files?.[0];if(!file||photoWorker||photoPreparing)return;
  if(file.size>20*1024*1024){photoMessage('Maximální velikost je 20 MB.','Maximum file size is 20 MB.');return}
  const run=++photoRun;photoPreparing=true;photoClear();photoState();photoMessage('Připravuji obrázek…','Preparing image…');let bitmap;
  try{
   bitmap=await createImageBitmap(file);if(run!==photoRun)return;
   const limit=kind==='portrait'?1024:256;
   if(kind==='upscale'&&(bitmap.width>limit||bitmap.height>limit)){photoMessage('Pro místní zvětšení použij obrázek do 256 × 256 px. Větší obrázek nezmenšuji automaticky.','Local upscaling requires an image up to 256 × 256 px. Larger inputs are not automatically downscaled.');return}
   const scale=Math.min(1,limit/Math.max(bitmap.width,bitmap.height)),width=Math.round(bitmap.width*scale),height=Math.round(bitmap.height*scale);
   if(width<16||height<16)throw Error('Image too small');
   const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;const cx=canvas.getContext('2d',{willReadFrequently:true});cx.drawImage(bitmap,0,0,width,height);const pixels=cx.getImageData(0,0,width,height).data;
   const worker=new Worker(new URL('./qa-free-ai-worker.js?v=20261209-freeai8',document.baseURI));photoWorker=worker;photoPreparing=false;photoState();photoMessage('Načítám model…','Loading model…');
   worker.onerror=()=>{if(run!==photoRun)return;photoStop();photoMessage('Místní AI se nepodařilo spustit.','Local AI could not start.')};
   worker.onmessage=async({data:r})=>{
    if(run!==photoRun||photoWorker!==worker)return;
    if(r.type==='progress'){const pct=r.percent===null?'':' '+r.percent+' %';photoMessage((r.stage==='download'?'Stahuji model':'Zpracovávám')+pct,(r.stage==='download'?'Downloading model':'Processing')+pct);return}
    if(r.type==='error'){photoStop();photoMessage('AI úprava selhala: '+r.message,'AI editing failed: '+r.message);return}
    if(r.type!=='result'||r.kind!==kind||!(r.pixels instanceof Uint8ClampedArray)||!Number.isInteger(r.width)||!Number.isInteger(r.height)||r.width<1||r.height<1||r.width>2048||r.height>2048||r.pixels.length!==r.width*r.height*4){photoStop();photoMessage('Neplatný výsledek modelu.','Invalid model result.');return}
    worker.terminate();photoWorker=null;photoPreparing=true;photoState();
    try{const c=document.createElement('canvas');c.width=r.width;c.height=r.height;c.getContext('2d').putImageData(new ImageData(r.pixels,r.width,r.height),0,0);const png=await new Promise(resolve=>c.toBlob(resolve,'image/png'));if(run!==photoRun)return;if(!png)throw Error('PNG encoding failed');photoResult=png;photoURL=URL.createObjectURL(png);photoPreview.src=photoURL;photoPreview.hidden=false;photoMessage('Hotovo · '+r.width+' × '+r.height+' px','Finished · '+r.width+' × '+r.height+' px');}catch{if(run===photoRun)photoMessage('PNG se nepodařilo vytvořit.','Could not encode PNG.')}finally{if(run===photoRun){photoPreparing=false;photoState()}}
   };
   worker.postMessage({kind,width,height,pixels},[pixels.buffer]);
  }catch{if(run===photoRun){photoStop();photoMessage('Obrázek nebo místní model nelze načíst.','Could not load image or local model.')}}finally{bitmap?.close();if(run===photoRun&&!photoWorker){photoPreparing=false;photoState()}}
 }
 photoRemove.onclick=()=>photoStart('portrait');photoUpscale.onclick=()=>photoStart('upscale');photoCancel.onclick=()=>{photoStop();photoMessage('Zrušeno.','Cancelled.')};
 photoSave.onclick=()=>{if(photoResult)download(photoResult,'qa-ai-photo.png')};
 photoInsert.onclick=async()=>{const blob=photoResult;if(!blob)return;if(await window.qaCheckEditorAccess?.()!==true){photoMessage('Přístup k editoru není ověřen.','Editor access is not verified.');return}window.dispatchEvent(new CustomEvent('qa:insert-cutout',{detail:{blob,name:'QA AI photo'}}))};
 photoState();window.addEventListener('pagehide',()=>{photoStop();photoClear()});


 const recordingTools=document.createElement('details');recordingTools.className='qpRecordingTools';const recordingSummary=document.createElement('summary');recordingSummary.dataset.cs='Úprava vlastní nahrávky a zábavné efekty';recordingSummary.dataset.en='Edit your recording and fun effects';recordingTools.append(recordingSummary);for(const n of [...q('qpVoice').children]){if(n!==voiceComposer&&n!==recordingTools)recordingTools.append(n)}q('qpVoice').append(recordingTools);
 function duration(){return clips.length?Math.min(MAX,Math.max(.2,...clips.map(c=>c.start+c.len))):0}
 function addFile(track,file,name,known,start=0){
  if(clips.length>=24||file.size>60*1024*1024){status('Max. 24 klipů a 60 MB na soubor.','Max 24 clips and 60 MB per file.');return}
  const isImg=track==='image',isVideo=track==='video'||track==='motion';
  if(!(isImg?file.type.startsWith('image/'):isVideo?file.type.startsWith('video/'):file.type.startsWith('audio/'))){status('Nepodporovaný typ souboru.','Unsupported file type.');return}
  const url=URL.createObjectURL(file),el=isImg?new Image():document.createElement(isVideo?'video':'audio');const clip={id:nextId++,track,name,url,el,file,start,len:Math.min(5,MAX-start),offset:0,volume:1,source:5,ready:false};clips.push(clip);
  const ready=()=>{if(!clips.includes(clip))return;const d=isImg?MAX:known||el.duration;if(!Number.isFinite(d)||d<=0){remove(clip.id);status('Délku souboru nelze načíst.','Cannot read media duration.');return}clip.source=d;clip.offset=isImg?0:Math.min(clip.offset,Math.max(0,d-.01));clip.len=qaProjectClipLength(track,d,clip.start,clip.offset,clip.qaSavedLen??null);clip.ready=true;delete clip.qaSavedLen;render();if(isVideo&&!running&&stage.classList.contains('qaLocalVideoPreview')&&stage.dataset.qaSurface==='media')sync(false);};
  if(isImg)el.onload=ready;else{el.preload='metadata';el.playsInline=true;el.onloadedmetadata=ready}
  el.onerror=()=>{remove(clip.id);status('Médium nelze otevřít.','Cannot open media.')};el.src=url;render();return clip;
 }
 // Prior local drafts are read only and open only on request.
 let qaRestoreClipsRunning=false;
 async function qaRestoreClips(){try{const db=await qaProjectDB();let saved;try{saved=await new Promise((resolve,reject)=>{const req=db.transaction('media','readonly').objectStore('media').get('timeline');req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});}finally{db.close();}if(!qaClearedLocally&&Array.isArray(saved))for(const c of saved.slice(0,24)){if(!(c.file instanceof Blob)||!tracks.includes(c.track))continue;const start=clamp(c.start,0,MAX-.2);const item=addFile(c.track,c.file,c.name,undefined,start);if(item){item.offset=Math.max(0,Number(c.offset)||0);item.volume=Number.isFinite(c.volume)?clamp(c.volume,0,1):1;item.qaSavedLen=Number(c.len)>0?Number(c.len):5;}}}catch(err){console.warn('Timeline restore failed',err);}finally{qaRestoreClipsRunning=false;render();}}
 window.addEventListener('qa:creator-video',async e=>{
  const selected=e.detail;
  if(!(selected instanceof File))return;
  const inferred=/\.mp4$/i.test(selected.name)?'video/mp4':/\.webm$/i.test(selected.name)?'video/webm':'';
  const file=!selected.type&&inferred?new File([selected],selected.name,{type:inferred}):selected;
  if(!['video/mp4','video/webm'].includes(file.type))return;
  const start=Math.max(0,...clips.filter(c=>c.track==='video'||c.track==='motion').map(c=>c.start+c.len));
  if(start>=MAX-.2){fold.open=true;status('Časová osa je plná.','The timeline is full.');return;}
  addFile('video',file,file.name,undefined,start);
  stage.classList.add('qaLocalVideoPreview');qaSyncModeButtons('video');qaPlaceTools();fold.open=true;
  q('qpSeek').value=start;q('qpSeek').oninput();
 });
 window.addEventListener('qa:creator-photo',async e=>{
  if(!(e.detail instanceof File)||await window.qaCheckEditorAccess?.()!==true)return;
  const file=qaNormalizeImport(e.detail);
  if(!file.type.startsWith('image/')||file.size>30*1024*1024){status('Vyber fotku do 30 MB.','Choose a photo up to 30 MB.');return;}
  const url=URL.createObjectURL(file),img=new Image();
  img.onload=()=>{
   URL.revokeObjectURL(url);
   const scene=document.getElementById('qaSceneLib');if(scene)scene.dataset.qaEditorMode='image';
   window.dispatchEvent(new CustomEvent('qa:motion-mode',{detail:'image'}));
   player.hidden=true;preview.hidden=false;paintImage(null);qaBarState();qaSetBackground(file);
   status('Fotka je v editoru.','Photo is in the editor.');
  };
  img.onerror=()=>{URL.revokeObjectURL(url);status('Obrázek nelze otevřít.','Cannot open image.');};
  img.src=url;
 });
 window.addEventListener('qa:motion-import',e=>{if(e.detail?.file)addFile('motion',e.detail.file,e.detail.file.name||'Motion.webm',e.detail.duration)});
 function remove(id){stop();const c=clips.find(x=>x.id===id);if(!c)return;c.el.pause?.();URL.revokeObjectURL(c.url);clips=clips.filter(x=>x!==c);render();if(stage.dataset.qaSurface==='media'&&!stage.classList.contains('qaImageEditing'))sync(false);}
 function render(){if(!q('qaMotionCommands').hidden)qaMotionInputs();refreshDubVideos();const d=duration();qaUpdateClipPicker();qaTimelinePreview(d);q('qpSeek').max=d;position=Math.min(position,d);q('qpSeek').value=position;clock();const lanes=q('qpLanes');lanes.replaceChildren();for(const track of tracks){const lane=document.createElement('div');lane.className='qpLane';const title=document.createElement('span');title.textContent=label(track);const rail=document.createElement('div');rail.className='qpRail';for(const c of clips.filter(x=>x.track===track)){const b=document.createElement('button');b.type='button';b.className='qpBlock';b.disabled=!c.ready;b.setAttribute('aria-pressed',String(qaSelectedClip===c.id));b.dataset.clipId=c.id;b.onclick=()=>qaSelectClip(c.id);b.style.cssText='left:'+c.start/d*100+'%;width:'+c.len/d*100+'%;background:'+colors[track];b.textContent=c.name;rail.append(b)}lane.append(title,rail);lanes.append(lane)}
  const list=q('qpClips');list.replaceChildren();for(const c of clips){const item=document.createElement('div');item.className='qpClip';const title=document.createElement('strong');title.textContent=label(c.track)+' · '+c.name;item.append(title);const grid=document.createElement('div');grid.className='qpGrid';for(const [key,a,b,min,max,step] of [['start','Start na ose (s)','Timeline start (s)',0,MAX-.2,.1],['offset','Začátek zdroje (s)','Source start (s)',0,Math.max(0,c.source-.2),.1],['len','Délka (s)','Length (s)',.2,Math.min(MAX,c.source),.1],['volume','Hlasitost','Volume',0,1,.1]]){if(c.track==='image'&&['offset','volume'].includes(key))continue;const l=document.createElement('label');l.textContent=t(a,b);const inp=document.createElement('input');inp.type='number';inp.min=min;inp.max=max;inp.step=step;inp.value=Number(c[key].toFixed(2));inp.disabled=!c.ready;inp.onchange=()=>{stop();c[key]=clamp(inp.value,min,max);c.len=qaProjectClipLength(c.track,c.source,c.start,c.offset,c.len);render();if(stage.dataset.qaSurface==='media'&&!stage.classList.contains('qaImageEditing'))sync(false);};l.append(inp);grid.append(l)}const del=document.createElement('button');del.type='button';del.textContent=t('Odebrat','Remove');del.onclick=()=>remove(c.id);item.append(grid,del);list.append(item)}
 }
 function clock(){
  const seek=q('qpSeek'),end=duration(),elapsed=position.toFixed(1),total=end.toFixed(1);
  q('qpTime').textContent=elapsed+' / '+total+' s';seek.value=position;
  qaFilmstrip.style.setProperty('--qa-playhead',Math.min(99.6,end>0?position/end*100:0)+'%');
  seek.disabled=!clips.some(c=>c.ready);
  seek.setAttribute('aria-label',t('Pozice na časové ose','Timeline position'));
  seek.setAttribute('aria-valuetext',t(elapsed+' z '+total+' sekund',elapsed+' of '+total+' seconds'));qaCutState();
 }
 function paintImage(im){px.clearRect(0,0,preview.width,preview.height);preview.classList.toggle('qaEmptyPreview',!im);if(im){px.fillStyle='#080c15';px.fillRect(0,0,preview.width,preview.height);}if(im){const s=Math.min(preview.width/im.naturalWidth,preview.height/im.naturalHeight),w=im.naturalWidth*s,h=im.naturalHeight*s;px.drawImage(im,(preview.width-w)/2,(preview.height-h)/2,w,h)}}
 function mediaAt(c,time,play){const target=c.offset+time-c.start;if(Math.abs(c.el.currentTime-target)>.45||!play)try{c.el.currentTime=target}catch{}c.el.volume=c.volume;if(play&&c.el.paused)c.el.play().catch(()=>{});if(!play)c.el.pause()}
 function sync(play){const active=clips.filter(c=>c.ready&&position>=c.start&&position<c.start+c.len);const visual=active.filter(c=>['image','motion','video'].includes(c.track)).sort((a,b)=>tracks.indexOf(b.track)-tracks.indexOf(a.track)||b.id-a.id)[0];for(const c of clips){if(c.track==='image')continue;if(active.includes(c)&&['voice','sound','effects'].includes(c.track))mediaAt(c,position,play);else c.el.pause?.()}
  qaBarClip=visual&&visual.track!=='image'?visual:null;
  if(visual&&visual.track!=='image'){preview.hidden=true;player.hidden=false;if(visualId!==visual.id){player.src=visual.url;visualId=visual.id}const target=visual.offset+position-visual.start;if(Math.abs(player.currentTime-target)>.45||!play)try{player.currentTime=target}catch{}player.volume=visual.volume;if(play&&player.paused)player.play().catch(()=>{});if(!play)player.pause()}else{player.pause();player.hidden=true;preview.hidden=false;visualId=null;paintImage(visual?.el)}qaMotionPreview(visual);qaBarState();clock()
 }
 function syncTransport(){const button=q('qpPlay'),active=running||sceneRunning;button.dataset.cs=active?'⏸ Pozastavit':'▶ Přehrát';button.dataset.en=active?'⏸ Pause':'▶ Play';button.dataset.symbol=active?'Ⅱ':'▶';button.textContent=t(button.dataset.cs,button.dataset.en);button.title=button.textContent;button.setAttribute('aria-label',button.textContent);button.setAttribute('aria-pressed',String(active));const stopButton=q('qpPause');stopButton.title=stopButton.textContent;stopButton.setAttribute('aria-label',stopButton.textContent)}
 window.addEventListener('qa:scene-state',e=>{sceneRunning=e.detail===true;syncTransport()});
 function stop(){running=false;cancelAnimationFrame(frame);player.pause();for(const c of clips)c.el.pause?.();if(sceneRunning||stage.dataset.qaSurface==='scene')window.dispatchEvent(new CustomEvent('qa:scene-transport',{detail:'stop'}));syncTransport()}
 q('qpPlay').onclick=()=>{if(sceneRunning){window.dispatchEvent(new CustomEvent('qa:scene-transport',{detail:'pause'}));return}if(running){stop();return}if(!clips.some(c=>c.ready)){if(stage.dataset.qaSurface==='scene'){window.dispatchEvent(new CustomEvent('qa:scene-transport',{detail:'play'}));return}status('Nejdřív vlož médium na časovou osu.','Add media to the timeline first.');return}stage.classList.remove('qaImageEditing');if(clips.some(c=>['image','motion','video'].includes(c.track))){stage.classList.add('qaLocalVideoPreview');qaPlaceTools();}stop();stopSound();cancelVoice();if(position>=duration())position=0;started=performance.now()-position*1000;running=true;syncTransport();sync(true);const tick=now=>{if(!running)return;const end=duration();position=Math.min(end,(now-started)/1000);if(root.hidden){stop();return}if(position>=end){position=Math.max(0,end-.01);sync(false);position=end;clock();stop();return}sync(true);frame=requestAnimationFrame(tick)};frame=requestAnimationFrame(tick)};
 q('qpPause').onclick=()=>{stop();position=0;sync(false)};q('qpSeek').oninput=()=>{if(q('qpSeek').disabled)return;stage.classList.remove('qaImageEditing');if(clips.some(c=>['image','motion','video'].includes(c.track))){stage.classList.add('qaLocalVideoPreview');qaPlaceTools();}stop();position=Number(q('qpSeek').value);sync(false)};
 q('qpCopy').onclick=async()=>{try{await navigator.clipboard.writeText(JSON.stringify(plan(),null,2));status('Zadání zkopírováno.','Instructions copied.')}catch{status('Kopírování není dostupné, ulož JSON.','Clipboard unavailable; save JSON.')}};
 function translate(){voices();speechInput.placeholder=t('Napiš text pro dabing','Enter voiceover text');for(const el of root.querySelectorAll('[data-cs][data-en]'))el.textContent=t(el.dataset.cs,el.dataset.en);voiceTiles();if(voiceAllowance)showVoiceAllowance(voiceAllowance);qaPlaceTools();render();syncTransport();qaBarState()}
 window.addEventListener('qa:language',translate);
 window.addEventListener('qa:motion-mode',e=>{stage.classList.remove('qaLocalVideoPreview','qaImageEditing');finishRecording();stop();stopSound();cancelVoice();if(['image','sound','voice','video'].includes(e.detail)){mode=e.detail;root.hidden=false;for(const k of ['Image','Sound','Voice','Video'])q('qp'+k).hidden=k.toLowerCase()!==mode;translate();if(mode==='voice')void refreshVoiceAllowance();}else if(e.detail==='locked'){root.hidden=true}else{root.hidden=false;for(const k of ['Image','Sound','Voice','Video'])q('qp'+k).hidden=true;translate()}});
 window.addEventListener('pagehide',()=>{finishRecording(true);stop();stopSound();cancelVoice()});
 // Keep the live canvas and transport first in actual DOM, independent of legacy CSS.
 const enforcePlayerOrder=()=>{
 if(workspace.firstElementChild!==qaActualSideRow)workspace.prepend(qaActualSideRow);
 if(qaActualSideRow.firstElementChild!==stage)qaActualSideRow.prepend(stage);
 if(stage.nextElementSibling!==transport)stage.after(transport);
 if(transport.nextElementSibling!==scrub)transport.after(scrub);


 qaActualSideRow.style.setProperty('order','-9999','important');
 qaActualSideRow.style.setProperty('display','flex','important');
 qaActualSideRow.style.setProperty('flex-direction','column','important');
 for(const [node,order] of [[stage,-3],[transport,-2],[scrub,-1]])node.style.setProperty('order',String(order),'important');
 };
 enforcePlayerOrder();
 new MutationObserver(enforcePlayerOrder).observe(workspace,{childList:true});
 window.addEventListener('qa:motion-mode',enforcePlayerOrder);
 const qaControlStyle=document.createElement('style');qaControlStyle.id='qaModernControls';qaControlStyle.textContent=`
#qaPrepStudio #qaVideoActions{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:5px;margin:2px 2px 7px;padding:4px;color:#f4dfb6}
#qaPrepStudio #qaVideoActions button{min-width:0;min-height:44px;padding:4px;font-size:12px;line-height:1.15;white-space:normal;border:1px solid #8e73b4;background:#30243c;color:#fff}
#qaPrepStudio #qaVideoActions button[aria-pressed=true]{background:#7350a8;border-color:#e0caff}
@media(max-width:480px){#qaPrepStudio #qaVideoActions{grid-template-columns:repeat(2,minmax(0,1fr));gap:4px}}

#qaPrepStudio .qpWorkspace :is(button,summary),#qaSceneLib #qaUnderVideoTools :is(button,summary){border-radius:8px!important;transition:background-color .15s,border-color .15s,opacity .15s;box-sizing:border-box}
#qaPrepStudio .qpWorkspace :is(button,summary):focus-visible,#qaPrepStudio .qpWorkspace :is(input,select,textarea):focus-visible,#qaSceneLib #qaUnderVideoTools button:focus-visible{outline:2px solid #d6bdff!important;outline-offset:2px}
#qaPrepStudio .qpWorkspace button:disabled,#qaSceneLib #qaUnderVideoTools button:disabled{opacity:.45!important;cursor:not-allowed!important;box-shadow:none!important}
#qaPrepStudio .qaCompactTransport{width:min(100%,260px)!important;display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px!important;padding:4px!important;align-self:center}
#qaPrepStudio .qaCompactTransport .qaTransportIcon{width:100%!important;min-height:44px!important;height:auto!important;background:#34254a!important;border:1px solid #8e73b4!important;color:#fff!important}
#qaPrepStudio .qaCompactTransport .qaTransportIcon[aria-pressed=true]{background:#7350a8!important;border-color:#e0caff!important}
#qaPrepStudio .qaCompactTransport .qaTransportIcon::after{font-size:20px!important}
#qaPrepStudio .qaCompactScrub input[type=range]{accent-color:#b996ef;min-height:32px!important;touch-action:pan-y}
#qaPrepStudio .qaDirectImport{display:flex!important;gap:6px!important;flex-wrap:wrap}
#qaPrepStudio .qaDirectImport button{min-height:44px!important;flex:1 1 120px;font-size:12px!important;background:#33264a!important;color:#f4edff!important;border:1px solid #8066a3!important}
#qaPrepStudio #qaClearMedia{background:#29242f!important;border-color:#a17b86!important}
@media(max-width:700px){#qaPrepStudio .qaUnifiedModeBar>button,#qaPrepStudio #qaUnderVideoTools summary,#qaPrepStudio .qaCompactSettings summary{min-height:44px!important}}
@media(prefers-reduced-motion:reduce){#qaPrepStudio .qpWorkspace :is(button,summary){transition:none!important}}
`;document.head.append(qaControlStyle);
const qaSingleStageStyle=document.createElement('style');qaSingleStageStyle.id='qaSingleStageLayout';qaSingleStageStyle.textContent="\n#qaPrepStudio #qaUnderVideoTools{display:block!important;width:100%!important;min-width:0!important;box-sizing:border-box!important}\n#qaPrepStudio .qaSelectedToolFold:not([open])>#qaUnderVideoTools{display:none!important}\n#qaPrepStudio .qaCompactSettings{display:grid!important;grid-template-columns:repeat(3,minmax(0,1fr))!important;gap:6px!important;align-items:start!important;width:100%!important;min-width:0!important}\n#qaPrepStudio .qaCompactSettings>.qaSettingsMoved{display:contents!important}\n#qaPrepStudio .qaCompactSettings>.qaSettingsMoved>section,#qaPrepStudio .qaCompactSettings>.qaSettingsMoved>div,#qaPrepStudio .qaCompactSettings>#qpStatus,#qaPrepStudio .qaCompactSettings>.qaCreatorHelp{grid-column:1/-1!important;width:100%!important;max-width:none!important;min-width:0!important;box-sizing:border-box!important}\n#qaPrepStudio .qaCompactSettings>details[open],#qaPrepStudio .qaCompactSettings>.qaSettingsMoved>details[open]{grid-column:1/-1!important;max-width:none!important}\n#qaPrepStudio .qaCompactSettings details[open]>summary,#qaPrepStudio .qaCompactSettings>.qpProjectDetails:last-child{max-width:none!important}\n#qaPrepStudio #qaUnderVideoTools [hidden]{display:none!important}\n#qaPrepStudio #qpVoice,#qaPrepStudio #qpVoice .qpVoiceComposer,#qaPrepStudio #qpVoice .qpVoiceComposerRow{width:100%!important;max-width:none!important;min-width:0!important;box-sizing:border-box!important}\n#qaPrepStudio #qpVoice #qpSpeech{width:100%!important;min-height:110px!important;height:110px!important;resize:vertical;box-sizing:border-box}\n#qaPrepStudio #qpVoice .qpGrid{grid-template-columns:repeat(2,minmax(0,1fr))!important}\n#qaPrepStudio #qpVoice .qpVoiceComposerActions{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;align-items:center;gap:6px!important}\n#qaPrepStudio #qpVoice .qpVoiceComposerActions>label,#qaPrepStudio #qpVoice .qpVoiceComposerActions>.qpActions{grid-column:1/-1;min-width:0!important}\n#qaPrepStudio #qpVoice .qpActions{display:flex!important;flex-wrap:wrap!important;gap:6px!important}\n#qaPrepStudio #qpVoice .qpActions>button{flex:1 1 125px;min-width:0!important}\n#qaPrepStudio #qpVoice input[type=file]{max-width:100%!important}\n#qaPrepStudio #qpVoice .qpVoiceComposerActions>button,#qaPrepStudio #qpVoice .qpVoiceComposerActions>span{grid-column:1/-1}\n#qaSceneLib #qaUnderVideoTools .qsl-layout{display:none!important}\n#qaSceneLib:is([data-qa-editor-mode=\"editor\"],[data-qa-editor-mode=\"backgrounds\"],[data-qa-editor-mode=\"objects\"],[data-qa-editor-mode=\"living\"],[data-qa-editor-mode=\"funny\"]) #qaUnderVideoTools .qsl-layout:not([hidden]){display:flex!important;flex-direction:column!important;width:100%!important;min-width:0!important}\n#qaSceneLib .qsl-layout #qslCanvas{display:none!important}\n#qaSceneLib #qaPrepStudio .qpStage>#qslCanvas{display:block!important;width:100%!important;height:auto!important;max-width:100%!important}\n#qaPrepStudio .qpStage>[hidden]{display:none!important}\n#qaPrepStudio .qpStage[data-qa-surface=\"scene\"]>:is(#qpPreview,#qpPlayer,#qpImageCanvas){display:none!important}\n#qaPrepStudio .qpStage>#qpImageCanvas{display:none!important}\n#qaPrepStudio .qpStage.qaImageEditing[data-qa-surface=\"media\"]>#qpImageCanvas{display:block!important;position:relative!important;z-index:6!important;width:100%!important;height:auto!important;max-width:100%!important}\n#qaPrepStudio .qpStage.qaImageEditing[data-qa-surface=\"media\"]>:is(#qpPreview,#qpPlayer,.qaPersistentBackground,.qaBrandPlaceholder){display:none!important}\n#qaPrepStudio .qpStage:has(>#qpPlayer:not([hidden]))>:is(.qaPersistentBackground,.qaBrandPlaceholder){display:none!important}\n#qaPrepStudio .qpStage:has(>#qpPreview:not(.qaEmptyPreview):not([hidden]))>:is(.qaBrandPlaceholder,.qaPersistentBackground){display:none!important}\n@media(max-width:700px){\n #qaWelcome .qaEmbeddedHomeEditor #qaPrepStudio,#qaPrepStudio{width:100%!important;max-width:100%!important;margin:0!important;box-sizing:border-box!important}\n #qaPrepStudio .qpWorkspace>.qaTopTools,#qaPrepStudio .qpWorkspace>.qaPlaybackBar{display:none!important}\n #qaPrepStudio .qpWorkspace>.qaUnifiedModeBar{display:grid!important;grid-template-columns:repeat(3,minmax(0,1fr))!important;gap:5px!important;width:100%!important}\n #qaPrepStudio .qpWorkspace>.qaUnifiedModeBar>button{min-height:44px!important;font-size:12px!important;line-height:1.15!important;padding:5px!important}\n #qaPrepStudio .qpWorkspace>.qaActualSideRow{width:100%!important;max-width:100%!important;gap:5px!important}\n #qaPrepStudio .qaActualSideRow>.qaCompactTransport{width:100%!important;max-width:100%!important}\n #qaPrepStudio .qaActualSideRow>.qaCompactScrub{width:100%!important}\n #qaPrepStudio #qaUnderVideoTools summary{min-height:40px!important;font-size:11px!important}\n #qaPrepStudio #qpVoice .qpVoiceComposer{padding:8px!important}\n #qaPrepStudio #qpVoice .qpVoiceComposerActions>select{width:100%!important}\n #qaSceneLib .qaSceneGroups{grid-template-columns:repeat(3,minmax(0,1fr))!important;gap:5px!important}\n #qaSceneLib .qaSceneGroups>details[open]{grid-column:1/-1!important}\n #qaSceneLib .qaSceneGroups>details{min-width:0!important;padding:3px!important}\n}";document.head.append(qaSingleStageStyle);
 translate();paintImage(null);const current=document.getElementById('qaSceneLib')?.dataset.qaEditorMode;window.dispatchEvent(new CustomEvent('qa:motion-mode',{detail:current||'editor'}));root.dataset.qaReady='true';return true
}
function tick(){if(!mount()&&++tries<40)setTimeout(tick,250)}tick();
})();
