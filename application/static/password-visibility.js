(()=>{
 function attach(input){
  if(input.dataset.visibilityReady)return;
  input.dataset.visibilityReady='1';
  const wrap=document.createElement('span'),toggle=document.createElement('button');
  wrap.style.cssText='display:inline-flex;align-items:center;gap:8px;width:100%;min-width:0';
  input.before(wrap);wrap.append(input,toggle);input.style.minWidth='0';input.style.flex='1';
  toggle.type='button';toggle.className='secondary';
  toggle.style.cssText='display:inline-grid;place-items:center;width:44px;height:44px;flex:none;padding:0;color:inherit;background:transparent;border:0;border-radius:6px;cursor:pointer';
  if(input.closest('.login-page')){
   wrap.style.position='relative';
   input.style.boxSizing='border-box';
   input.style.paddingInlineEnd='48px';
   toggle.style.position='absolute';
   toggle.style.insetInlineEnd='1px';
   toggle.style.top='50%';
   toggle.style.transform='translateY(-50%)';
   toggle.style.margin='0';
  }
  const eye='<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>';
  const off='<path d="m3 3 18 18M10.6 5.1A12 12 0 0 1 12 5c6.5 0 10 7 10 7a19 19 0 0 1-3 3.8M6.4 6.4A19 19 0 0 0 2 12s3.5 7 10 7a12 12 0 0 0 5.4-1.6M10 10a2.8 2.8 0 0 0 4 4"/>';
  function render(){
   const hidden=input.type==='password',label=hidden?'显示密码':'隐藏密码';
   toggle.title=label;toggle.setAttribute('aria-label',label);
   toggle.innerHTML='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(hidden?eye:off)+'</svg>';
  }
  render();toggle.addEventListener('click',()=>{input.type=input.type==='password'?'text':'password';render();});
 }
 function scan(el){if(el.nodeType!==1)return;if(el.matches('input[type=password]'))attach(el);else el.querySelectorAll('input[type=password]').forEach(attach);}
 scan(document.body);
 new MutationObserver(records=>records.forEach(r=>r.addedNodes.forEach(scan))).observe(document.body,{childList:true,subtree:true});
})();
