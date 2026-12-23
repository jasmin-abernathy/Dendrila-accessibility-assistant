/* Gutenberg sidebar: read the selected block without touching its content. */
(function(wp){
  'use strict';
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
          rows.push({id:b.clientId,label:b.name==='core/cover'?'Couverture':b.name==='core/media-text'?'Média et texte':'Image',reason:String(alt||'').trim()?'Alternative ressemblant à un nom de fichier':'Alternative vide : préciser ou confirmer la décoration'});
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
      h('p',{role:'status'},rows.length?rows.length+' image(s) à vérifier dans les blocs courants.':'Aucune alternative vide ou ressemblant à un nom de fichier détectée dans les blocs examinés.'),
      partial?h('p',null,'Analyse limitée à 500 blocs.'):null,
      rows.length?h('ul',null,rows.slice(0,20).map((row,i)=>h('li',{key:row.id},h('button',{type:'button',className:'button daa-image-select',onClick:()=>wp.data.dispatch('core/block-editor').selectBlock(row.id)},row.label+' '+(i+1)+' : sélectionner'),h('div',null,row.reason)))):null,
      rows.length>20?h('p',null,'Les 20 premières images sont affichées. Corrigez-les pour afficher les suivantes.'):null,
      h('p',null,'Exemple : « Deux bénévoles plantent des tomates ». Une décoration pure peut avoir une alternative vide. Un graphique exige aussi une description détaillée accessible dans la page.'),
      h('p',null,'Vérifiez aussi les images complexes, les images mises en avant et les contenus dynamiques. La publication reste possible.'));
  }
  function Reminder(){
    const checks=useChecks();
    wp.element.useEffect(()=>{
      const store=wp.data.dispatch('core/notices');
      if(!store)return;
      if(checks.rows.length)store.createWarningNotice(checks.rows.length+' image(s) à vérifier : renseignez les alternatives utiles ou confirmez les décorations. Voir Dendrila dans les réglages de la page.',{id:'daa-image-advice',isDismissible:true});
      else store.removeNotice('daa-image-advice');
    },[checks.rows.length]);
    return null;
  }
  function advice(block){
    if(!block)return ['Sélectionnez un bloc pour afficher les conseils adaptés.'];
    const a=block.attributes||{};
    switch(block.name){
      case 'core/image':return [a.alt&&String(a.alt).trim()?'Vérifiez que l’alternative décrit l’information utile dans cette page.':'Alternative vide : confirmez que l’image est seulement décorative ; sinon, renseignez le champ Texte alternatif dans les réglages du bloc.','Une légende visible ne remplace pas l’alternative.'];
      case 'core/heading':return ['Donnez un intitulé informatif ; niveau H'+(a.level||2)+'.','Ne choisissez pas le niveau pour sa seule taille visuelle. Vérifiez la hiérarchie dans la page complète.'];
      case 'core/button':return ['Dans le bloc Bouton, donnez un texte explicite et vérifiez sa destination.','Vérifiez contraste, focus et activation au clavier dans le rendu.'];
      case 'core/cover':case 'core/media-text':return ['Vérifiez que l’image possède une alternative si elle transmet une information utile.','Pour un graphique ou une carte, ajoutez une description détaillée accessible dans la page.'];
      case 'core/gallery':return ['Sélectionnez chaque bloc Image de la galerie et vérifiez son alternative.'];
      case 'core/table':return ['Activez une ligne d’en-tête pour les tableaux de données. Vérifiez les associations, intitulés et le comportement à 320 px.'];
      case 'core/video':return ['Vérifiez les sous-titres et alternatives nécessaires, ainsi que l’accès aux commandes au clavier.'];
      case 'core/paragraph':return ['Utilisez des liens descriptifs. Évitez les informations communiquées par la seule couleur.'];
      default:return ['Vérifiez les noms accessibles, la structure, les contrastes et les interactions du bloc dans le rendu public.'];
    }
  }
  function Guide(){
    const block=wp.data.useSelect(select=>select('core/block-editor')?.getSelectedBlock()||null,[]);
    const rows=advice(block);
    return h(Panel,{name:'daa-selected-block',title:'Dendrila · Bloc sélectionné',className:'daa-block-guide'},h('p',null,block?block.name:'Aucun bloc sélectionné'),h('ul',null,rows.map((row,i)=>h('li',{key:i},row))),h('p',null,'Conseils sur les réglages en cours ; aucun contenu modifié.'));
  }
  function ImageGuide(){
    const checks=useChecks();
    return h(Panel,{name:'daa-image-review',title:'Dendrila · Images à vérifier'},h(Summary,{checks}));
  }
  function BeforePublish(){
    const checks=useChecks();
    return h(PrePublish,{title:'Dendrila · Vérification des images',initialOpen:true},h(Summary,{checks}));
  }
  if(Panel){
    wp.plugins.registerPlugin('daa-selected-block',{render:Guide});
    wp.plugins.registerPlugin('daa-image-review',{render:ImageGuide});
  }
  if(PrePublish)wp.plugins.registerPlugin('daa-image-prepublish',{render:BeforePublish});
  wp.plugins.registerPlugin('daa-image-reminder',{render:Reminder});
})(window.wp);
