/* Gutenberg sidebar: read the selected block without touching its content. */
(function(wp){
  'use strict';
  const __ = wp?.i18n?.__ || ((text) => text);
  if(!wp||!wp.plugins||!wp.data||!wp.element)return;
  const h=wp.element.createElement;
  const Panel=wp.editor?.PluginDocumentSettingPanel||wp.editPost?.PluginDocumentSettingPanel;
  const PrePublish=wp.editor?.PluginPrePublishPanel||wp.editPost?.PluginPrePublishPanel;
  const imageTypes=new Set(['core/image','core/cover','core/media-text']);
  function imageChecks(blocks){
    const stack=[...(blocks||[])].reverse(), rows=[];
    let visited=0;
    while(stack.length&&visited<500){
      const b=stack.pop(),a=b.attributes||{}; visited++;
      if(imageTypes.has(b.name)){
        const alt=b.name==='core/media-text'?a.mediaAlt:a.alt;
        const hasImage=b.name==='core/image'?!!(a.url||a.id):b.name==='core/cover'?!!(a.url||a.id)&&a.backgroundType!=='video':a.mediaType==='image'&&!!(a.mediaUrl||a.mediaId);
        if(hasImage&&(!String(alt||'').trim()||/\.(jpe?g|png|gif|webp|svg|avif)$/i.test(String(alt).trim()))){
          rows.push({id:b.clientId,label:b.name==='core/cover'?(__('Cover', 'dendrila-accessibility-assistant')):b.name==='core/media-text'?(__('Media and text', 'dendrila-accessibility-assistant')):(__('Image', 'dendrila-accessibility-assistant')),reason:String(alt||'').trim()?(__('Alternative resembles a file name', 'dendrila-accessibility-assistant')):(__('Empty alternative: specify or confirm decoration', 'dendrila-accessibility-assistant'))});
        }
      }
      for(const child of [...(b.innerBlocks||[])].reverse())stack.push(child);
    }
    return {rows,partial:stack.length>0};
  }
  function useChecks(){
    const blocks=wp.data.useSelect(select=>select('core/block-editor')?.getBlocks(),[]);
    return wp.element.useMemo(()=>imageChecks(blocks||[]),[blocks]);
  }
  function Summary({checks}){
    const {rows,partial}=checks;
    return h('div',{className:'daa-image-summary'},
      h('p',{role:'status'},rows.length?rows.length+(' '+__('image(s) to review in the current blocks.', 'dendrila-accessibility-assistant')):(__('No empty or file-name-like alternatives detected in the examined blocks.', 'dendrila-accessibility-assistant'))),
      partial?h('p',null,(__('Analysis limited to 500 blocks.', 'dendrila-accessibility-assistant'))):null,
      rows.length?h('ul',null,rows.slice(0,20).map((row,i)=>h('li',{key:row.id},h('button',{type:'button',className:'button daa-image-select',onClick:()=>wp.data.dispatch('core/block-editor').selectBlock(row.id)},row.label+' '+(i+1)+(' '+__(': select', 'dendrila-accessibility-assistant'))),h('div',null,row.reason)))):null,
      rows.length>20?h('p',null,(__('The first 20 images are shown. Correct them to see the next ones.', 'dendrila-accessibility-assistant'))):null,
      h('p',null,(__('Example: “Two volunteers planting tomatoes”. A purely decorative image may have an empty alternative. A chart also needs an accessible detailed description on the page.', 'dendrila-accessibility-assistant'))),
      h('p',null,(__('Also check complex images, featured images and dynamic content. Publishing remains possible.', 'dendrila-accessibility-assistant'))));
  }
  function Reminder(){
    const checks=useChecks();
    wp.element.useEffect(()=>{
      const store=wp.data.dispatch('core/notices');
      if(!store)return;
      if(checks.rows.length)store.createWarningNotice(checks.rows.length+(' '+__('image(s) to review: provide useful alternatives or confirm decorations. See Dendrila in the page settings.', 'dendrila-accessibility-assistant')),{id:'daa-image-advice',isDismissible:true});
      else store.removeNotice('daa-image-advice');
    },[checks.rows.length]);
    return null;
  }
  function advice(block){
    if(!block)return [(__('Select a block to see relevant guidance.', 'dendrila-accessibility-assistant'))];
    const a=block.attributes||{};
    switch(block.name){
      case 'core/image':return [a.alt&&String(a.alt).trim()?(__('Check that the alternative describes the useful information on this page.', 'dendrila-accessibility-assistant')):(__('Empty alternative: confirm that the image is purely decorative; otherwise enter alternative text in the block settings.', 'dendrila-accessibility-assistant')),(__('A visible caption does not replace an alternative.', 'dendrila-accessibility-assistant'))];
      case 'core/heading':return [(__('Give it an informative heading; level H', 'dendrila-accessibility-assistant'))+(a.level||2)+'.',(__('Do not choose a level solely for its visual size. Check the hierarchy on the full page.', 'dendrila-accessibility-assistant'))];
      case 'core/button':return [(__('In the Button block, provide descriptive text and check its destination.', 'dendrila-accessibility-assistant')),(__('Check contrast, focus and keyboard activation in the rendered page.', 'dendrila-accessibility-assistant'))];
      case 'core/cover':case 'core/media-text':return [(__('Check that the image has an alternative if it conveys useful information.', 'dendrila-accessibility-assistant')),(__('For a chart or map, add an accessible detailed description to the page.', 'dendrila-accessibility-assistant'))];
      case 'core/gallery':return [(__('Select each Image block in the gallery and check its alternative.', 'dendrila-accessibility-assistant'))];
      case 'core/table':return [(__('Enable a header row for data tables. Check associations, labels and behavior at 320 px.', 'dendrila-accessibility-assistant'))];
      case 'core/video':return [(__('Check required captions and alternatives, and access to controls with a keyboard.', 'dendrila-accessibility-assistant'))];
      case 'core/paragraph':return [(__('Use descriptive links. Avoid conveying information through color alone.', 'dendrila-accessibility-assistant'))];
      default:return [(__('Check accessible names, structure, contrast and block interactions in the public rendering.', 'dendrila-accessibility-assistant'))];
    }
  }
  function Guide(){
    const block=wp.data.useSelect(select=>select('core/block-editor')?.getSelectedBlock()||null,[]);
    const rows=advice(block);
    return h(Panel,{name:'daa-selected-block',title:(__('Dendrila · Selected block', 'dendrila-accessibility-assistant')),className:'daa-block-guide'},h('p',null,block?block.name:(__('No block selected', 'dendrila-accessibility-assistant'))),h('ul',null,rows.map((row,i)=>h('li',{key:i},row))),h('p',null,(__('Guidance for current settings; no content changed.', 'dendrila-accessibility-assistant'))));
  }
  function ImageGuide(){
    const checks=useChecks();
    return h(Panel,{name:'daa-image-review',title:(__('Dendrila · Images to review', 'dendrila-accessibility-assistant'))},h(Summary,{checks}));
  }
  function BeforePublish(){
    const checks=useChecks();
    return h(PrePublish,{title:(__('Dendrila · Image review', 'dendrila-accessibility-assistant')),initialOpen:true},h(Summary,{checks}));
  }
  if(Panel){
    wp.plugins.registerPlugin('daa-selected-block',{render:Guide});
    wp.plugins.registerPlugin('daa-image-review',{render:ImageGuide});
  }
  if(PrePublish)wp.plugins.registerPlugin('daa-image-prepublish',{render:BeforePublish});
  wp.plugins.registerPlugin('daa-image-reminder',{render:Reminder});
})(window.wp);
