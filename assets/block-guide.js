/* Gutenberg sidebar: read the selected block without touching its content. */
(function(wp){
  'use strict';
  if(!wp||!wp.plugins||!wp.editPost||!wp.editPost.PluginDocumentSettingPanel||!wp.data||!wp.element)return;
  const h=wp.element.createElement, Panel=wp.editPost.PluginDocumentSettingPanel;
  function advice(block){
    if(!block)return ['Sélectionnez un bloc pour afficher les conseils adaptés.'];
    const a=block.attributes||{};
    switch(block.name){
      case 'core/image':return [a.alt&&String(a.alt).trim()?'Vérifiez que l’alternative décrit l’information utile dans cette page.':'Alternative vide : confirmez que l’image est seulement décorative ; sinon, renseignez le champ Texte alternatif dans les réglages du bloc.','Une légende visible ne remplace pas l’alternative.'];
      case 'core/heading':return ['Donnez un intitulé informatif ; niveau H'+(a.level||2)+'.','Ne choisissez pas le niveau pour sa seule taille visuelle. Vérifiez la hiérarchie dans la page complète.'];
      case 'core/button':return ['Dans le bloc Bouton, donnez un texte explicite et vérifiez sa destination.','Vérifiez contraste, focus et activation au clavier dans le rendu.'];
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
  wp.plugins.registerPlugin('daa-selected-block',{render:Guide});
})(window.wp);
