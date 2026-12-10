/* Local photo templates and shortcuts for the existing QA Studio workspace. */
(()=>{
'use strict';
const formats=[
 {tag:'9:16',w:1080,h:1920,names:[['Reels · Noir','Reels · Noir'],['Příběh · Glow','Story · Glow'],['Promo · Neon','Promo · Neon'],['Portrét · Velvet','Portrait · Velvet'],["Polární signál","Arctic Signal"],["Růžová hodina","Rose Hour"],["Les na filmu","Forest Film"],["Sametová noc","Velvet Night"]],free:['#110d1d','#a78bfa','REELS',.08,.12,.84,.68]},
 {tag:'1:1',w:1080,h:1080,names:[['Čtverec · Studio','Square · Studio'],['Album · Editorial','Album · Editorial'],['Produkt · Gold','Product · Gold'],['Mozaika · Pop','Mosaic · Pop'],["Jantarový tisk","Amber Print"],["Orchidejová obálka","Orchid Cover"],["Pohlednice od moře","Tide Postcard"],["Měděné studio","Copper Studio"]],free:['#142930','#8de7cf','STUDIO',.08,.13,.84,.63]},
 {tag:'16:9',w:1920,h:1080,names:[['Širokoúhlá · Film','Widescreen · Film'],['Příroda · Horizon','Nature · Horizon'],['Kanál · Spotlight','Channel · Spotlight'],['Úvod · Panorama','Intro · Panorama'],["Modrý atlas","Blue Atlas"],["Růžová premiéra","Rose Premiere"],["Olivový deník","Olive Journal"],["Zlaté plátno","Champagne Screen"]],free:['#141b30','#f4c985','CINEMA',.05,.10,.62,.80]}
];
const vipIds=[['reels-glow','reels-neon','reels-velvet','arctic-signal','rose-hour','forest-film','velvet-night'],['square-editorial','square-gold','square-pop','amber-print','orchid-cover','tide-postcard','copper-studio'],['wide-horizon','wide-spotlight','wide-panorama','blue-atlas','rose-premiere','olive-journal','champagne-screen']];
const t=(cs,en)=>window.QALocale?.text(cs,en)??(localStorage.getItem('qa-studio-language')==='cs'?cs:en);
const element=(type,cls,attrs={})=>{const el=document.createElement(type);if(cls)el.className=cls;Object.assign(el,attrs);return el};
const str=(el,cs,en)=>{el.textContent=t(cs,en);return el};
function paint(canvas,format,recipe,image,title){
 const [bg,ink,mark,x,y,w,h]=recipe;
 const W=canvas.width=format.w,H=canvas.height=format.h,C=canvas.getContext('2d'),U=Math.min(W,H);
 C.fillStyle=bg;C.fillRect(0,0,W,H);
 const gradient=C.createLinearGradient(0,0,W,H);gradient.addColorStop(0,ink+'55');gradient.addColorStop(1,bg+'00');C.fillStyle=gradient;C.fillRect(0,0,W,H);
 const X=W*x,Y=H*y,FW=W*w,FH=H*h;
 C.fillStyle='#141621';C.fillRect(X,Y,FW,FH);
 if(image){
  const scale=Math.max(FW/image.naturalWidth,FH/image.naturalHeight),dw=image.naturalWidth*scale,dh=image.naturalHeight*scale;
  C.save();C.beginPath();C.rect(X,Y,FW,FH);C.clip();C.drawImage(image,X+(FW-dw)/2,Y+(FH-dh)/2,dw,dh);C.restore();
 }else{
  const shade=C.createLinearGradient(X,Y,X+FW,Y+FH);shade.addColorStop(0,ink+'74');shade.addColorStop(1,bg);C.fillStyle=shade;C.fillRect(X,Y,FW,FH);
  C.fillStyle='#ffffffdd';C.font='600 '+Math.round(U*.030)+'px system-ui';C.textAlign='center';C.fillText(t('Sem přijde tvoje fotka','Your photo goes here'),X+FW/2,Y+FH/2,FW*.85);C.textAlign='start';
 }
 C.strokeStyle=ink;C.lineWidth=U*.003;C.strokeRect(X,Y,FW,FH);
 const side=x+w<.75,tx=side?W*.70:X,ty=side?H*.44:H*.88;
 C.fillStyle=ink;C.font='700 '+Math.round(U*.024)+'px system-ui';C.fillText(mark,tx,ty-U*.055);
 if(title){C.fillStyle='#fff';C.font='800 '+Math.round(U*.059)+'px system-ui';C.fillText(title,tx,ty+U*.012,side?W*.25:FW);}
}
function mount(){
 const workspace=document.querySelector('#qaPrepStudio .qpWorkspace');
 const player=workspace?.querySelector('.qaActualSideRow');
 if(!player||document.getElementById('qaCreatorQuick'))return;
 const toolBar=workspace.querySelector('.qaUnifiedModeBar');
 const more=element('details','qaCreatorMore'),moreTitle=element('summary'),moreGrid=element('div');
 more.append(moreTitle,moreGrid);
 const moreMedia=element('button','qaCreatorButton',{type:'button'});
 moreMedia.onclick=()=>workspace.querySelector('.qaDirectImport input')?.click();
 if(toolBar){
  for(const button of [...toolBar.querySelectorAll('button[data-media-mode]')]){
   if(!['image','video','voice'].includes(button.dataset.mediaMode))moreGrid.append(button);
  }
  moreGrid.append(moreMedia);toolBar.append(more);
 }
 const controls=element('section','qaCreatorQuick',{id:'qaCreatorQuick'});
 const firefly=element('a','qaCreatorPrimary',{href:'https://firefly.adobe.com/generate/video',target:'_blank',rel:'noopener noreferrer'});
 const importVideo=element('button','qaCreatorButton',{type:'button'});
 const importPhoto=element('button','qaCreatorButton',{type:'button'});
 const note=element('p','qaCreatorNote');
 const video=element('input',null,{type:'file',accept:'video/mp4,video/webm,.mp4,.webm',hidden:true,id:'qaCreatorVideo'});
 const photo=element('input',null,{type:'file',accept:'image/png,image/jpeg,image/webp,image/avif',hidden:true,id:'qaCreatorPhoto'});
 importVideo.onclick=()=>video.click();
 video.onchange=()=>{const file=video.files?.[0];video.value='';if(file)window.dispatchEvent(new CustomEvent('qa:creator-video',{detail:file}));};
 const quickPhoto=element('input',null,{type:'file',accept:'image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp',hidden:true,id:'qaQuickPhoto'});
 quickPhoto.onchange=()=>{const file=quickPhoto.files?.[0];quickPhoto.value='';if(file)window.dispatchEvent(new CustomEvent('qa:creator-photo',{detail:file}));};
 controls.append(importVideo,importPhoto,firefly,note,video,quickPhoto);

 const shelf=element('details','qaCreatorShelf',{id:'qaCreatorShelf'});
 const summary=element('summary','qaCreatorSummary');
 const intro=element('p','qaCreatorNote');
 const grid=element('div','qaCreatorGrid');
 const composer=element('div','qaCreatorComposer',{hidden:true});
 const title=element('input',null,{type:'text',maxLength:45,id:'qaCreatorTitle'});
 const titleLabel=element('label',null,{htmlFor:title.id});
 const preview=element('canvas',null,{id:'qaCreatorPreview'});
 const pick=element('button','qaCreatorButton',{type:'button'});
 const apply=element('button','qaCreatorPrimary',{type:'button',disabled:true});
 const save=element('button','qaCreatorButton',{type:'button',disabled:true});
 const status=element('p','qaCreatorNote',{id:'qaCreatorStatus'});
 status.setAttribute('role','status');
 const buttons=element('div','qaCreatorComposeActions');
 buttons.append(pick,apply,save);
 composer.append(titleLabel,title,preview,buttons);
 shelf.append(summary,intro,grid,composer,status,photo);
 if(!document.getElementById('qaSceneLib')?.dataset.qaEditorMode){const brief=workspace.querySelector('.qaSelectedToolFold');if(brief)brief.open=false;}
 player.after(controls);
 workspace.append(shelf);

 let selected=formats[0],recipe=selected.free,image=null,photoVersion=0,selectionVersion=0,active=false;
 const cards=[];
 const redraw=()=>{if(active)paint(preview,selected,recipe,image,title.value.trim());apply.disabled=save.disabled=!image;};
 function choose(format,style=format.free,slot=0){
  selectionVersion++;selected=format;recipe=style;active=true;shelf.open=true;composer.hidden=false;status.textContent='';
  for(const [card,f,index] of cards)card.setAttribute('aria-pressed',String(f===format&&index===slot));
  redraw();
 }
 importPhoto.onclick=()=>quickPhoto.click();
 pick.onclick=()=>photo.click();
 title.oninput=redraw;
 photo.onchange=()=>{
  const file=photo.files?.[0];photo.value='';if(!file)return;
  if(!file.type.startsWith('image/')||file.size>30*1024*1024){str(status,'Vyber obrázek do 30 MB.','Choose an image up to 30 MB.');return;}
  if(!active)choose(formats[0]);
  const version=++photoVersion,img=new Image(),url=URL.createObjectURL(file);
  img.onload=()=>{URL.revokeObjectURL(url);if(version!==photoVersion)return;image=img;status.textContent='';redraw();};
  img.onerror=()=>{URL.revokeObjectURL(url);if(version===photoVersion)str(status,'Fotku se nepodařilo načíst.','Could not open this photo.');};
  img.src=url;
 };
 const output=cb=>{if(image)preview.toBlob(blob=>{if(blob)cb(blob);else str(status,'Obrázek se nepodařilo vytvořit.','Could not create the image.');},'image/png');};
 apply.onclick=()=>output(blob=>{
  window.dispatchEvent(new CustomEvent('qa:insert-template',{detail:{blob,name:'QA-photo-template.png'}}));
  str(status,'Šablona vložena jako pozadí scény.','Template added as the scene background.');
 });
 save.onclick=()=>output(blob=>{
  const url=URL.createObjectURL(blob),a=element('a',null,{href:url,download:'QA-photo-template.png'});
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
 });
 async function chooseVip(format,index){
  const version=++selectionVersion;
  const core=window.QAAuthCore;
  try{
   const {data}=await core.createClient().auth.getSession();
   if(version!==selectionVersion)return;
   if(!data.session){str(status,'Šablona je pro VIP. Pro ověření přístupu se přihlas.','This is a VIP template. Sign in to check access.');return;}
   const id=vipIds[formats.indexOf(format)][index-1];
   const response=await fetch(core.project+'/functions/v1/qa-photo-template-access',{method:'POST',cache:'no-store',signal:AbortSignal.timeout(8000),headers:{'Content-Type':'application/json',apikey:core.publishableKey,Authorization:'Bearer '+data.session.access_token},body:JSON.stringify({id})});
   if(version!==selectionVersion)return;
   if(response.status===403){str(status,'Tahle šablona vyžaduje aktivní VIP přístup.','This template requires active VIP access.');return;}
   if(!response.ok)throw Error('VIP template unavailable');
   const {recipe:r}=await response.json();
   if(version!==selectionVersion)return;
   if(!r||!/^#[0-9a-f]{6}$/i.test(r.bg)||!/^#[0-9a-f]{6}$/i.test(r.ink)||typeof r.mark!=='string'||r.mark.length>20||
      ![r.x,r.y,r.w,r.h].every(v=>Number.isFinite(v)&&v>=0&&v<=1)||r.w<=0||r.h<=0||r.x+r.w>1||r.y+r.h>1)throw Error('Invalid recipe');
   choose(format,[r.bg,r.ink,r.mark,r.x,r.y,r.w,r.h],index);
  }catch{
   if(version===selectionVersion)str(status,'VIP šablony zatím nejsou dostupné. Vyzkoušej jednu ze tří zdarma.','VIP templates are not available right now. Try one of the three free templates.');
  }
 }
 for(const format of formats)format.names.forEach((name,index)=>{
   const card=element('button','qaCreatorCard',{type:'button'});
   const art=element('span','qaCreatorArt');
   art.setAttribute('aria-hidden','true');art.dataset.look=String(index%4);
   art.style.setProperty('--qa-color',index<4?format.free[1]:['#8ac8e9','#ffb4bc','#a1d2aa','#e8c991'][index-4]);art.style.setProperty('--qa-frame',format.w+' / '+format.h);
   const desc=element('strong'),meta=element('small');
   meta.textContent=format.tag+' · '+(index?'VIP':'');
   card.append(art,desc,meta);card.setAttribute('aria-pressed','false');
   card.onclick=()=>{
    if(!index){choose(format);return;}
    str(status,'Ověřuji VIP přístup…','Checking VIP access…');void chooseVip(format,index);
   };
   grid.append(card);cards.push([card,format,index,desc,meta]);
 });
 function translate(){
  str(moreTitle,'Další nástroje','More tools');str(moreMedia,'Další média','More media');
  str(firefly,'AI video zdarma','Free AI video');firefly.setAttribute('aria-label',t('Otevřít Adobe Firefly v nové kartě','Open Adobe Firefly in a new tab'));
  str(importVideo,'Vložit video','Import video');str(importPhoto,'Vložit fotku','Import photo');
  str(note,'Adobe Firefly: bezplatný účet s omezením. Stáhni MP4 a vlož ho zpět.','Adobe Firefly: limited free account. Download the MP4 and import it here.');
  str(summary,'Fotošablony · 3 zdarma + 21 VIP','Photo templates · 3 free + 21 VIP');
  str(intro,'Vyber styl a dosaď vlastní fotku. Fotka zůstává v prohlížeči.','Choose a style and add your own photo. It stays in your browser.');
  str(titleLabel,'Vlastní nadpis (nepovinný)','Your title (optional)');
  preview.setAttribute('aria-label',t('Náhled fotošablony','Photo template preview'));
  str(pick,'Vybrat fotku','Choose photo');str(apply,'Použít v editoru','Apply in editor');str(save,'Stáhnout PNG','Download PNG');
  for(const [,format,index,desc,meta] of cards){str(desc,...format.names[index]);meta.textContent=format.tag+' · '+(index?'VIP':t('Zdarma','Free'));}
  redraw();
 }
 window.addEventListener('qa:language',translate);translate();
}
const style=element('style',null,{id:'qaCreatorToolsStyle'});
style.textContent=`

#qaWelcome .qaHomeHeroGroup .qaApprovedBanner{display:block!important;aspect-ratio:auto!important;height:clamp(140px,22vw,272px)!important;overflow:hidden}
#qaWelcome .qaHomeHeroGroup .qaApprovedBanner:is(img),#qaWelcome .qaHomeHeroGroup .qaApprovedBanner img{width:100%!important;height:100%!important;object-fit:cover!important;object-position:50% 9%}
#qaWelcome #qaSceneLib.qaEmbeddedHomeEditor>.qaSelectedToolFold{order:10}
#qaWelcome #qaSceneLib.qaEmbeddedHomeEditor>#qaUnifiedTools{display:none!important}
#qaWelcome #qaSceneLib.qaEmbeddedHomeEditor:not([data-qa-editor-mode])>:is(.qsl-layout,.qsl-toolbar,#qslCategories){display:none!important}
#qaWelcome #qaPrepStudio .qpWorkspace>:is(.qaTopTools,.qaDirectImport,.qaPlaybackBar:empty){display:none!important}
#qaWelcome #qaPrepStudio .qaActualSideRow>.qpStage{width:min(100%,760px)!important;margin:0 auto!important}
#qaWelcome #qaPrepStudio .qaActualSideRow>.qpStage :is(canvas,video){max-height:min(46vh,415px)!important;object-fit:contain!important}
#qaPrepStudio .qpStage:has(#qpPlayer:not([hidden])) :is(.qaPersistentBackground,.qaBrandPlaceholder){display:none!important}
#qaPrepStudio .qpWorkspace>.qaCreatorQuick{order:-85!important}
#qaPrepStudio .qpWorkspace>.qaCreatorShelf{order:950!important}
#qaPrepStudio .qaCreatorQuick,#qaPrepStudio .qaCreatorShelf{box-sizing:border-box;width:100%;min-width:0;background:#191823;border:1px solid #39324b;border-radius:13px;padding:8px;color:#f6eeff}
#qaPrepStudio .qaCreatorQuick{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));align-items:stretch;gap:6px}
#qaPrepStudio .qaCreatorQuick input[hidden],#qaPrepStudio .qaCreatorShelf [hidden]{display:none!important}
#qaPrepStudio :is(.qaCreatorPrimary,.qaCreatorButton){display:flex;align-items:center;justify-content:center;text-align:center;min-height:44px;min-width:0;margin:0;padding:5px 7px;border-radius:9px;border:1px solid #504761;background:#262138;color:#f9f4ff;text-decoration:none;font:650 clamp(11px,3vw,14px)/1.2 system-ui;cursor:pointer}
#qaPrepStudio .qaCreatorPrimary{color:#1b112d;background:#c9b0ff;border-color:#d3beff}
#qaPrepStudio :is(.qaCreatorCard,.qaCreatorPrimary,.qaCreatorButton,.qaCreatorSummary):focus-visible{outline:2px solid #e8ccff;outline-offset:2px}
#qaPrepStudio button:disabled{opacity:.55;cursor:not-allowed}
#qaPrepStudio .qaCreatorNote{grid-column:1/-1;margin:0;padding:2px;color:#d4cbdf;font:400 12px/1.35 system-ui}
#qaPrepStudio .qaCreatorNote:empty{display:none}
#qaPrepStudio .qaCreatorSummary{cursor:pointer;min-height:38px;align-content:center;color:#e8dbff}
#qaPrepStudio .qaCreatorGrid{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:6px;margin:6px 0}
#qaPrepStudio .qaCreatorCard{display:grid!important;grid-template-rows:40px auto auto;align-content:start;justify-items:center;gap:4px;padding:5px!important;min-width:0;width:100%;border:1px solid #423953!important;border-radius:8px!important;background:#222031!important;color:#f6eeff!important;text-align:center;box-shadow:none!important}
#qaPrepStudio .qaCreatorCard[aria-pressed=true]{border-color:#cfadff!important;background:#36284c!important}
#qaPrepStudio .qaCreatorCard strong{font:650 11px/1.25 system-ui;overflow-wrap:anywhere}
#qaPrepStudio .qaCreatorCard small{color:#d4c3ed;font:500 10px/1.2 system-ui}
#qaPrepStudio .qaCreatorArt{display:block;width:auto;aspect-ratio:var(--qa-frame);height:37px;max-width:100%;border:1px solid var(--qa-color);border-radius:4px;background:radial-gradient(at 25% 25%,var(--qa-color),#242033 75%)}
#qaPrepStudio .qaCreatorArt[data-look="1"]{background:linear-gradient(155deg,#2b2641 55%,var(--qa-color) 56%)}
#qaPrepStudio .qaCreatorArt[data-look="2"]{background:linear-gradient(45deg,var(--qa-color),#242033 50%,#524275)}
#qaPrepStudio .qaCreatorArt[data-look="3"]{background:repeating-linear-gradient(45deg,#242033 0 8px,#50446b 8px 14px)}
#qaPrepStudio .qaCreatorComposer{display:grid;gap:7px;justify-items:center;padding:8px;background:#14121f;border-radius:8px;margin-bottom:7px}
#qaPrepStudio .qaCreatorComposer input{width:min(100%,360px);min-height:40px;box-sizing:border-box}
#qaPrepStudio .qaCreatorComposer canvas{display:block;width:auto;height:auto;max-height:37vh;max-width:100%;object-fit:contain}
#qaPrepStudio .qaCreatorComposeActions{display:flex;flex-wrap:wrap;justify-content:center;gap:5px}
#qaPrepStudio .qaActualSideRow>.qaCompactTransport{width:min(100%,16rem)!important;margin:0 auto!important;background:#1a1928!important;border-color:#39324b!important}
#qaPrepStudio .qaActualSideRow .qaCompactTransport .qaTransportIcon{min-height:40px!important}
#qaPrepStudio .qaActualSideRow>.qaCompactScrub{color:#ded3ec;width:min(100%,40rem);margin-inline:auto!important}
#qaPrepStudio .qaCompactScrub input{accent-color:#c9b0ff}
#qaPrepStudio .qpWorkspace>.qaUnifiedModeBar{display:grid!important;grid-template-columns:repeat(3,minmax(0,1fr))!important;gap:5px!important}
#qaPrepStudio .qaCreatorMore{grid-column:1/-1;width:100%;margin:0!important;background:#222031;border-radius:8px;padding:2px 6px}
#qaPrepStudio .qaCreatorMore>summary{cursor:pointer;min-height:32px;align-content:center;color:#e4d8f6}
#qaPrepStudio .qaCreatorMore>div{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:5px;margin-bottom:4px}
#qaPrepStudio .qaCreatorMore:not([open])>div{display:none}
#qaPrepStudio .qpWorkspace>.qaUnifiedModeBar>button{min-height:42px!important;min-width:0!important;font-size:12px!important;background:#242032!important;border-color:#504262!important;color:#f1e8ff!important}
#qaPrepStudio .qpWorkspace>.qaUnifiedModeBar>button[aria-pressed="true"]{background:#523676!important;border-color:#c6a2ff!important}
#qaPrepStudio .qaCompactSettings>.qaCreatorHelp{max-width:none!important;width:100%!important;grid-column:1/-1!important}
#qaPrepStudio .qaCompactSettings>.qaCreatorHelp>summary{max-width:none!important;color:#d9ecff!important;background:#153454!important;border-color:#3a6e9e!important}
#qaPrepStudio #qaInlineLibrary h2{font-size:15px!important;margin:6px 0!important}
#qaPrepStudio #qaInlineLibrary [data-categories]{grid-template-columns:repeat(auto-fill,minmax(76px,1fr))!important;gap:4px!important}
#qaPrepStudio #qaInlineLibrary [data-categories] button{min-height:44px!important;padding:0!important}
#qaPrepStudio #qaInlineLibrary [data-categories] button .qaBrandingNative{aspect-ratio:auto!important;display:grid!important;grid-template-rows:33px auto}
#qaPrepStudio #qaInlineLibrary [data-categories] button img{width:100%!important;height:33px!important;max-height:33px!important;object-fit:cover!important}
#qaPrepStudio #qaInlineLibrary [data-categories] button :is(strong,small,.qaBrandingCaption){font-size:10px!important;line-height:1.15!important;padding:2px!important}
#qaPrepStudio #qaInlineLibrary .qs-grid,#qaSharedLibrary.tab .qs-grid{grid-template-columns:repeat(auto-fill,minmax(100px,1fr))!important;gap:5px!important}
#qaPrepStudio #qaInlineLibrary article,#qaSharedLibrary.tab article{min-width:0!important;padding:4px!important;gap:3px!important;border-radius:7px!important}
#qaPrepStudio #qaInlineLibrary article img,#qaSharedLibrary.tab article img{height:56px!important;max-height:56px!important;object-fit:contain!important}
#qaPrepStudio #qaInlineLibrary article :is(strong,small),#qaSharedLibrary.tab article :is(strong,small){font-size:11px!important;line-height:1.2!important;overflow-wrap:anywhere}
#qaWelcome .qaCompactLibraryBelowBanner .qaShowcase{grid-template-columns:repeat(auto-fill,minmax(76px,1fr))!important;gap:4px!important}
#qaWelcome .qaCompactLibraryBelowBanner [data-collection]{padding:4px!important}
#qaWelcome .qaCompactLibraryBelowBanner [data-collection] img{height:36px!important;max-height:36px!important}
@media(max-width:620px){#qaPrepStudio .qaCreatorGrid{grid-template-columns:repeat(3,minmax(0,1fr))}}
`;
document.head.append(style);
mount();
if(!document.getElementById('qaCreatorQuick')){
 const watch=new MutationObserver(()=>{mount();if(document.getElementById('qaCreatorQuick'))watch.disconnect();});
 watch.observe(document.body,{subtree:true,childList:true});
 setTimeout(()=>watch.disconnect(),12000);
}
})();
