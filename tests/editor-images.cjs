'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const registered={};
let blocks=[], notice=null, selected=null;
const panel=()=>{};
const catalog=JSON.parse(fs.readFileSync('languages/dendrila-accessibility-assistant-fr_FR-daa-block-guide.json','utf8')).locale_data.messages;
const wp={
  i18n:{__:(text)=>catalog[text]?.[0]||text},
  plugins:{registerPlugin:(name,plugin)=>{registered[name]=plugin;}},
  editor:{PluginDocumentSettingPanel:panel,PluginPrePublishPanel:panel},
  element:{createElement:(type,props,...children)=>({type,props:props||{},children}),useMemo:fn=>fn(),useEffect:fn=>fn()},
  data:{useSelect:fn=>fn(()=>({getBlocks:()=>blocks})),dispatch:name=>name==='core/notices'?{
    createWarningNotice:(message,args)=>{notice={message,args};},removeNotice:()=>{notice=null;}
  }:{selectBlock:id=>{selected=id;}}}
};
vm.runInNewContext(fs.readFileSync('assets/block-guide.js','utf8'),{window:{wp}});
const pre=()=>{const rendered=registered['daa-image-prepublish'].render();return rendered.children[0].type(rendered.children[0].props);};
function find(node,predicate){
  if(!node||typeof node!=='object')return [];
  if(Array.isArray(node))return node.flatMap(x=>find(x,predicate));
  return [...(predicate(node)?[node]:[]),...find(node.children,predicate)];
}
const image=(id,alt)=>({name:'core/image',clientId:id,attributes:{id:123,url:'image.jpg',alt}});
blocks=[image('empty',''),image('described','Deux jardiniers'),{name:'core/gallery',innerBlocks:[image('nested','photo.png')]}];
registered['daa-image-reminder'].render();
assert.match(notice.message,/2 image/);
assert.equal(notice.args.isDismissible,true);
const buttons=find(pre(),n=>n.type==='button');
assert.equal(buttons.length,2);
buttons[1].props.onClick();assert.equal(selected,'nested');
assert.equal(buttons[0].props.type,'button');
assert.equal(find(pre(),n=>n.type==='p'&&n.children.some(s=>typeof s==='string'&&s.includes('publication reste possible'))).length,1);
blocks=[image('described','Deux jardiniers')];registered['daa-image-reminder'].render();assert.equal(notice,null);
assert.equal(find(pre(),n=>n.type==='button').length,0);
blocks=[{name:'core/cover',clientId:'video',attributes:{url:'video.mp4',backgroundType:'video'}},{name:'core/media-text',clientId:'media',attributes:{mediaType:'image',mediaId:8,mediaAlt:''}}];
assert.equal(find(pre(),n=>n.type==='button').length,1);
console.log('Gutenberg : récapitulatif sans blocage, imbrication, sélection et avis de correction OK');
