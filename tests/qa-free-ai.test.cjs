const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'..','qa-free-ai-worker.js'),'utf8');
const sandbox={Float32Array,self:{}};vm.createContext(sandbox);vm.runInContext(src+';this.validate=qaValidateJob;this.join=qaJoinAudio;',sandbox);
test('Local AI worker only accepts declared models and bounded inputs',()=>{const v={kind:'speech',voice:'af_heart',parts:[{text:'Hello.',pause:250}],speed:1};assert.doesNotThrow(()=>sandbox.validate(v));assert.throws(()=>sandbox.validate({...v,voice:'unknown'}));assert.throws(()=>sandbox.validate({...v,parts:[{text:'x'.repeat(221),pause:0}]}));assert.doesNotThrow(()=>sandbox.validate({kind:'translation',pair:'cs-en',parts:[{text:'Ahoj'}]}));assert.throws(()=>sandbox.validate({kind:'translation',pair:'fr-en',parts:[{text:'Bonjour'}]}));assert.doesNotThrow(()=>sandbox.validate({kind:'transcription',audio:new Float32Array(16000)}))});
test('Neural audio is joined with pauses and rejects silent or invalid model output',()=>{const a=sandbox.join([{audio:new Float32Array([.2,.3]),pause:1},{audio:new Float32Array([.4]),pause:0}],1000);assert.equal(a.length,4);assert.equal(a[2],0);assert.throws(()=>sandbox.join([{audio:new Float32Array([0]),pause:0}]));assert.throws(()=>sandbox.join([{audio:new Float32Array([NaN]),pause:0}]))});
