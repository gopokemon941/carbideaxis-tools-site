(() => {
  if(window.caBuyerReady) return;
  window.caBuyerReady=true;
  const known=['product_view','inquiry_start','whatsapp_click','email_click','form_submit_success','form_submit_fail'];
  const path=new URL(document.querySelector('link[rel="canonical"]')?.href || location.origin).pathname;
  function push(name){
    (window.dataLayer=window.dataLayer||[]).push({event:'ca_'+name,ca_page:path});
  }
  window.addEventListener('carbideaxis:interaction', e=>{
    if(known.includes(e.detail?.name)) push(e.detail.name);
  });
  if(document.querySelector('form[data-rfq]')) push('contact_view');
  document.addEventListener('click', e=>{
    const a=e.target.closest?.('a[href]');
    if(!a || a.origin!==location.origin) return;
    if(a.pathname==='/contact') push('quote_click');
    if(a.pathname.startsWith('/assets/downloads/model-list')) push('template_click');
    if(a.closest('#site-search-results')) push('search_result_click');
  },true);
  const input=document.getElementById('site-search-input');
  if(input) {
    let used=false;
    input.addEventListener('input',()=>{
      if(!used && input.value.trim()){used=true;push('search_start')}
    });
  }
})();
