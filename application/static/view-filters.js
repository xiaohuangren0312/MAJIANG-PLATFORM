// Shared stage controls, search and filter feedback.
function stages(){if(route==='teams'||route==='players'){const selected=(!params.get('stage')||params.get('stage')==='all')?'live':params.get('stage');return `<div class="stage-nav">${[{id:'live',name:'实时排行'},...tournament.stages].map(s=>`<button data-stage="${s.id}" class="${selected===s.id?'active':''}">${esc(s.name)}</button>`).join('')}</div>`}return `<div class="stage-nav">${[{id:'all',name:'全部阶段'},...tournament.stages].map(s=>`<button data-stage="${s.id}" class="${stage(params)===s.id?'active':''}">${esc(s.name)}</button>`).join('')}</div>`}
function bindStages(){document.querySelectorAll('[data-stage]').forEach(b=>b.onclick=()=>{const q=Object.fromEntries(params);q.stage=b.dataset.stage;if(route==='teams'||route==='players')q.metric='competitive';navigate(route,q)})}
function queryFilters(forResults){return `<div class="filters"><label>阶段<select id="filter-stage">${opts([{id:"all",name:"全部阶段"},...tournament.stages],stage(params))}</select></label>${tournament.type==="team"?`<label>队伍<select id="team">${opts([{id:"",name:"全部队伍"},...tournament.teams],params.get("team")||"")}</select></label>`:""}<label>开始日期<input id="from" type="date" value="${esc(params.get('from')||'')}"></label><label>结束日期<input id="to" type="date" value="${esc(params.get('to')||'')}"></label><label>选手 / 队伍<input id="search" placeholder="搜索名字" value="${esc(params.get('search')||'')}"></label>${forResults?`<label class="checkbox"><input type="checkbox" id="yakuman-only" ${params.get('yakuman')==='yes'?'checked':''}>仅看役满</label><label class="checkbox"><input type="checkbox" id="penalty-only" ${params.get('penalty')==='yes'?'checked':''}>含积分调整</label>`:`<label>赛程状态<select id="state">${opts([{id:'all',name:'全部'},{id:'scheduled',name:'待开始'},{id:'completed',name:'已完赛'}],params.get('state')||'all')}</select></label>`}<button class="button filter-icon-button" id="apply" title="筛选" aria-label="筛选"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5h16l-6 7v6l-4 2v-8z"/></svg><span class="filter-action-label">筛选</span></button><button class="button filter-icon-button" style="background:#e8eedf;color:var(--green)" id="reset" title="重置" aria-label="重置"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 10a9 9 0 1 1 2.5 8M3 4v6h6"/></svg><span class="filter-action-label">重置</span></button></div><p id="filter-message" class="note" role="status"></p>`}
function bindQuery(forResults){
 $('apply').onclick=()=>{if($('from').value&&$('to').value&&$('from').value>$('to').value){$('filter-message').textContent='开始日期不能晚于结束日期';return}navigate(route,{...(params.get('month')?{month:params.get('month')}:{}),stage:$('filter-stage').value,team:$('team')?.value||'',from:$('from').value,to:$('to').value,search:$('search').value.trim(),...(forResults?{yakuman:$('yakuman-only').checked?'yes':'',penalty:$('penalty-only').checked?'yes':''}:{state:$('state').value})})};$('reset').onclick=()=>navigate(route);bindStages()}
const searchWords=value=>String(value||'').trim().split(/\s+/).filter(Boolean);
function matchesQuery(m,seats){const names=searchWords(params.get('search'));return (stage(params)==='all'||m.stageId===stage(params))&&(!params.get('from')||m.date>=params.get('from'))&&(!params.get('to')||m.date<=params.get('to'))&&(!params.get('team')||seats.some(s=>s.teamId===params.get('team')))&&names.every(name=>seats.some(s=>(player(s.playerId)?.name||'').toLowerCase().includes(name.toLowerCase())||(team(s.teamId)?.name||'').toLowerCase().includes(name.toLowerCase())))}
// Reuse the page's existing filter handlers in one compact search toolbar.
function compactFilters(){
 const filters=document.querySelector('.filters'),search=$('search');if(!filters||!search)return;
 const apply=$('apply'),reset=$('reset'),labels=[...filters.querySelectorAll(':scope > label')].filter(x=>!x.contains(search));
 const bar=document.createElement('div');bar.className='search-toolbar';
 const searchBox=document.createElement('div');searchBox.className='search-toolbar-input';
 search.type='hidden';
 const entry=document.createElement('input');entry.type='search';entry.setAttribute('aria-label','添加搜索关键词');const target=route==='teams'?'队伍名':route==='players'?'选手名':'选手 / 队伍';entry.placeholder=(params.get('search')?'继续搜索':'搜索')+target;entry.setAttribute('aria-label',entry.placeholder);
 const clearResults=()=>navigate('results',{month:$('result-month').value});
 const chips=document.createElement('div');chips.className='search-chips';
 function chip(label,remove){const item=document.createElement('span');item.className='search-chip';const text=document.createElement('span');text.textContent=label;const close=document.createElement('button');close.type='button';close.textContent='×';close.setAttribute('aria-label','移除 '+label);close.onclick=remove;item.append(text,close);chips.append(item)}
 const words=searchWords(params.get('search'));
 words.forEach((word,i)=>chip(word,()=>{const q=Object.fromEntries(params),remaining=words.filter((_,n)=>n!==i);if(remaining.length)q.search=remaining.join(' ');else delete q.search;navigate(route,q)}));
 const fields={from:'开始',to:'结束',state:'状态',team:'队伍',min:'至少出场',sort:'指标',yakuman:'仅看役满',penalty:'含积分调整',month:'月份',stage:'阶段'};
 Object.entries(fields).forEach(([key,label])=>{const value=params.get(key);if(!value||value==='all'||value==='live'||key==='min'&&(route==='teams'||value==='0')||key==='sort'&&value==='total')return;const control=$(key);const text=control?.tagName==='SELECT'?control.selectedOptions[0]?.textContent:key==='stage'?stageName(value):value;chip(key==='yakuman'||key==='penalty'?label:label+'：'+text,()=>{const q=Object.fromEntries(params);delete q[key];navigate(route,q)})});
 const existingApply=apply.onclick;
 apply.onclick=()=>{search.value=[...new Set([...words,...searchWords(entry.value)])].join(' ');existingApply()};
 const submit=document.createElement('button');submit.type='button';submit.className='search-submit';submit.setAttribute('aria-label','搜索');submit.title='搜索';submit.innerHTML='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/></svg>';
 submit.onclick=()=>apply.click();entry.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();apply.click()}};
 searchBox.append(submit,chips,entry,search);bar.append(searchBox);
 if(labels.length){
  const details=document.createElement('details');details.className='search-filter-menu';
  const summary=document.createElement('summary');summary.textContent='+ 添加筛选条件';summary.setAttribute('aria-label','展开筛选条件');
  const panel=document.createElement('div');panel.className='search-filter-panel';panel.append(...labels);
  apply.textContent='应用筛选';apply.className='button';panel.append(apply);details.append(summary,panel);bar.append(details);
  summary.addEventListener('click',e=>{
   if(!matchMedia('(max-width:640px)').matches)return;e.preventDefault();details.open=false;
   const sheet=document.createElement('dialog');sheet.className='mobile-filter-sheet';sheet.setAttribute('aria-label','筛选条件');
   const head=document.createElement('div');head.className='mobile-filter-head';const title=document.createElement('h2');title.textContent=route==='schedule'?'筛选赛程':'筛选条件';const close=document.createElement('button');close.type='button';close.textContent='×';close.setAttribute('aria-label','关闭筛选');head.append(title,close);
   const body=document.createElement('div');body.className='mobile-filter-body';body.append(...labels);labels.forEach(l=>l.classList.toggle('mobile-date-field',!!l.querySelector('input[type=date]')));
   const message=$('filter-message'),anchor=message?document.createComment('filter-message'):null;if(message){message.before(anchor);body.append(message)}
   const foot=document.createElement('div');foot.className='mobile-filter-footer';const clear=document.createElement('button');clear.type='button';clear.textContent=route==='results'?'清除筛选':'重置';clear.onclick=()=>{if(route==='results'){sheet.close();clearResults();return}body.querySelectorAll('input,select').forEach(c=>{if(c.tagName==='SELECT'){c.selectedIndex=0}else if(c.type==='checkbox'){c.checked=false}else c.value=c.type==='number'?'0':''});if(message)message.textContent=''};
   apply.textContent='查看结果';apply.setAttribute('aria-label','查看结果');foot.append(clear,apply);sheet.append(head,body,foot);document.body.append(sheet);
   const restore=()=>{panel.append(...labels,apply);apply.textContent='应用筛选';apply.setAttribute('aria-label','应用筛选');if(anchor){anchor.replaceWith(message)}sheet.remove();summary.focus()};sheet.addEventListener('close',restore,{once:true});close.onclick=()=>sheet.close();sheet.addEventListener('click',ev=>{if(ev.target===sheet){const r=sheet.getBoundingClientRect();if(ev.clientY<r.top||ev.clientX<r.left||ev.clientX>r.right)sheet.close()}});
   const prior=apply.onclick;apply.onclick=()=>{if(message)message.textContent='';prior();if(!message?.textContent.trim())sheet.close() };sheet.addEventListener('close',()=>{apply.onclick=prior},{once:true});sheet.showModal();close.focus();
  });
 }
 reset.onclick=()=>{if(route==='results'){clearResults();return}if(location.hash===href(route))render();else navigate(route)};reset.textContent='×';reset.title=route==='results'?'清除筛选':'重置全部条件';reset.setAttribute('aria-label',reset.title);reset.className='search-tool-button';reset.removeAttribute('style');reset.hidden=route==='results'?!Array.from(params).some(([k,v])=>!['month','event','focus'].includes(k)&&v&&v!=='all'):!chips.childElementCount;bar.append(reset);
 const refresh=document.createElement('button');refresh.type='button';refresh.className='search-tool-button';refresh.textContent='⟳';refresh.title='刷新数据';refresh.setAttribute('aria-label','刷新数据');refresh.onclick=()=>refreshPublicData(true);bar.append(refresh);
 filters.replaceWith(bar);
 const oldToggle=$('toggle-schedule-filters');if(oldToggle)oldToggle.remove();const oldPanel=$('schedule-filter-panel');if(oldPanel)oldPanel.hidden=false;
}
document.addEventListener('click',e=>{document.querySelectorAll('.search-filter-menu[open]').forEach(d=>{if(!d.contains(e.target))d.open=false})});
document.addEventListener('keydown',e=>{if(e.key==='Escape')document.querySelectorAll('.search-filter-menu[open]').forEach(d=>{d.open=false;d.querySelector('summary').focus()})});
function addFilterFeedback(count,unit){
 const active=['search','from','to','state','yakuman','penalty','month','stage','team'].some(k=>params.get(k)&&!['all','live'].includes(params.get(k)));
 const feedback=document.createElement('div');feedback.className='filter-feedback';feedback.setAttribute('role','status');
 const text=document.createElement('span');text.textContent=`当前月份 · ${active?'找到':'共'} ${count} ${unit}`;if(params.get('month')==='all')text.textContent=`全部月份 · ${count} ${unit}`;
 feedback.append(text);
 const clear=()=>navigate(route);
 if(active){const button=document.createElement('button');button.type='button';button.textContent='清除条件';button.onclick=clear;feedback.append(button)}
 const anchor=$('schedule-filter-panel')||document.querySelector('.filters');anchor?.after(feedback);
 if(!count&&active){const emptyBox=$('content').querySelector('.empty');if(emptyBox){const button=document.createElement('button');button.type='button';button.className='button clear-empty';button.textContent='清除筛选';button.onclick=clear;emptyBox.append(button)}}
}
