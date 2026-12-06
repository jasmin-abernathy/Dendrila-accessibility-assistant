'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(require.resolve('../assets/reading-provider.js'),'utf8');
const bridge=fs.readFileSync(require.resolve('../assets/retro-persistence.js'),'utf8');
const site='a'.repeat(32),key='daa-retro-reading-'+site;
function load(defaultChecked,stored,blocked=false){
  const events={},nativeEvents={},values=new Map(stored==null?[]:[[key,stored]]);
  const label={classList:{contains:()=>true},closest:()=>null,getClientRects:()=>[{}]};
  const node={defaultChecked,checked:defaultChecked,dataset:{},labels:[label],disabled:false,matches:()=>true,closest:()=>null,addEventListener:(name,fn)=>{nativeEvents[name]=fn;}};
  const window={addEventListener:(name,fn)=>{events[name]=fn;}};
  const localStorage={getItem:k=>{if(blocked)throw Error('blocked');return values.get(k)??null;},setItem:(k,v)=>{if(blocked)throw Error('blocked');values.set(k,v);}};
  const document={querySelector:()=>null,getElementById:id=>id==='retro-layout-accessible'?node:null,baseURI:'https://example.test/',currentScript:{src:'https://example.test/retro-persistence.js?daa_site='+site}};
  const context={window,document,getComputedStyle:()=>({visibility:'visible'}),localStorage,URL};
  vm.createContext(context);vm.runInContext(source,context);vm.runInContext(bridge,context);
  return {node,values,events,nativeEvents,provider:window.DAAReadingProvider};
}
let p=load(false,null);assert.equal(p.node.checked,false);assert.equal(p.values.size,0);
p.node.checked=true;p.nativeEvents.change();assert.equal(p.values.get(key),'true');
p=load(false,'true');assert.equal(p.node.checked,true);
p=load(true,'false');assert.equal(p.node.checked,false);
p.values.set(key,'true');p.events.storage({key});assert.equal(p.node.checked,true);
p.values.set(key,'false');p.events.pageshow({persisted:true});assert.equal(p.node.checked,false);
p.values.delete(key);p.events.storage({key:null});assert.equal(p.node.checked,true);
p=load(true,null);assert.equal(p.node.checked,true);assert.equal(p.values.size,0);
p=load(false,null,true);p.node.checked=true;assert.doesNotThrow(()=>p.nativeEvents.change());assert.equal(p.node.checked,true);
assert.equal(p.provider.rememberRetro('invalid'),false);
console.log('Préférence Retro : défaut natif, navigation, historique, stockage bloqué OK');
