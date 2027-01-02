(function () {
  const teaser=document.querySelector('.ca-teaser');
  if(!teaser)return;
  const buttons=Array.from(teaser.querySelectorAll('[data-spot]'));
  for(const button of buttons)button.addEventListener('click',()=>{
    for(const item of buttons)item.setAttribute('aria-pressed',String(item===button));
    for(const pin of teaser.querySelectorAll('[data-pin]'))pin.hidden=pin.dataset.pin!==button.dataset.spot;
    for(const link of teaser.querySelectorAll('[data-spot-link]'))link.hidden=link.dataset.spotLink!==button.dataset.spot;
  });
})();
