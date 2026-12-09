const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'..','qa-prep-studio.js'),'utf8');
const sandbox={Blob,atob,Uint8Array};vm.createContext(sandbox);
vm.runInContext("const MAX=120,tracks=['image','motion','voice','sound','effects','video'];"+src.slice(src.indexOf('function qaProjectClipLength'),src.indexOf('// Local pitch/tempo processing.'))+';this.lengthOf=qaProjectClipLength;this.decode=qaDecodeProject;',sandbox);
test('One-minute narration and videos are not silently cut to thirty seconds',()=>{assert.equal(sandbox.lengthOf('voice',60,0),60);assert.equal(sandbox.lengthOf('video',85,0),85);assert.equal(sandbox.lengthOf('video',150,10),110);assert.equal(sandbox.lengthOf('image',120,0),5);assert.equal(sandbox.lengthOf('video',20,0,5,20),15)});
const clip={track:'voice',name:'sample.wav',source:'data:audio/wav;base64,AQID',start:2,offset:1,len:5,volume:.8};
test('Project archive restores media and timeline settings',()=>{const p=sandbox.decode({version:2,clips:[clip],voice:{text:'Hello'},prompt:'Example'});assert.equal(p.items[0].file.size,3);assert.equal(p.items[0].start,2);assert.equal(p.items[0].offset,1);assert.equal(p.text,'Hello')});
test('Invalid and external archives are rejected before replacing current clips',()=>{for(const bad of [{...clip,source:'https://example.com/a.wav'},{...clip,track:'video'},{...clip,start:118,len:4},{...clip,volume:2}])assert.throws(()=>sandbox.decode({version:2,clips:[bad]}));assert.throws(()=>sandbox.decode({version:1,clips:[]}))});

test('Android import accepts known extensions when MIME is missing, but does not override explicit types',()=>{
 const fn=src.slice(src.indexOf('function qaImportMime'),src.indexOf('function qaNormalizeImport'));
 const mime=new Function(fn+';return qaImportMime')();
 assert.equal(mime('','IMG.JPG'),'image/jpeg');assert.equal(mime('application/octet-stream','clip.mp4'),'video/mp4');assert.equal(mime('','voice.m4a'),'audio/mp4');assert.equal(mime('','file.exe'),'');assert.equal(mime('text/plain','clip.mp4'),'text/plain');
});
