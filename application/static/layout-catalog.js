(() => {
  'use strict';
  const {byId,esc} = window.HqlUI;
  const pages = JSON.parse(byId('pages').textContent);
  const items = byId('catalog-items');
  const groups = byId('catalog-groups');
  const query = byId('catalog-query');
  const empty = byId('catalog-empty');
  const picker = byId('catalog-picker');
  const paths = {
    grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
    home:'M3 4h18v16H3zM3 9h18M9 9v11',
    schedule:'M3 5h18v16H3zM7 3v4m10-4v4M3 10h18',
    results:'M4 3h16v18H4zM8 8h8M8 12h8M8 16h4',
    teams:'M3 21V10h4v11M10 21V4h4v17M17 21v-8h4v8',
    players:'M17 8a5 5 0 1 1-10 0 5 5 0 1 1 10 0ZM4 21a8 8 0 0 1 16 0',
    team:'m3 7 9-4 9 4-9 4zM3 12l9 4 9-4M3 17l9 4 9-4',
    header:'M4 5h16M4 12h16M4 19h16',
    poster:'M3 5h18v14H3zM10 9l5 3-5 3Z',
    settings:'M5 4v16M12 4v16M19 4v16M2 9h6M9 15h6M16 8h6',
    history:'M3 11a9 9 0 1 1 3 8M3 5v6h6M12 7v5l4 2',
    search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0ZM15 15l6 6',
    plus:'M4 12h16M12 4v16',
    desktop:'M2 4h20v13H2zM12 17v3M8 20h8',
    mobile:'M6 2h12v20H6zM11 19h2',
    arrow:'M4 12h16m-6-6 6 6-6 6',
  };
  paths.player = paths.players;
  paths.result = paths.home;
  function icon(key) {
    const path = Object.hasOwn(paths,key) ? paths[key] : paths.home;
    return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+path+'"/></svg>';
  }
  document.querySelectorAll('[data-icon]').forEach(el=>el.insertAdjacentHTML('afterbegin',icon(el.dataset.icon)));

  const href = p=>'/manage/pages/'+encodeURIComponent(p.id)+'/';
  const status = p=>p.hasDraft?'有草稿':p.version?'已发布':'默认布局';
  const version = p=>p.version?'V'+esc(p.version):'默认';
  const fmt = new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false});
  function updateLabel(p) {
    const date = new Date(p.updatedAt);
    return p.updatedAt && !isNaN(+date) ? '更新于 '+fmt.format(date) : '尚无发布记录';
  }
  function card(p) {
    const tag=p.version?'<span>'+version(p)+'</span>':'';
    const title=esc(p.title),url=href(p);
    return '<article class="page-card">'+
      '<div class="identity"><span class="symbol">'+icon(p.id)+'</span>'+
      '<div><h2><a class="editor-link" href="'+url+'">'+title+'</a></h2><small>'+esc(p.group)+'</small></div>'+
      '<span class="badge'+(p.hasDraft?' draft':'')+'">'+status(p)+'</span></div>'+
      '<p>'+esc(p.description)+'</p>'+
      '<div class="device-tags"><span>'+icon('desktop')+'电脑</span><span>'+icon('mobile')+'手机</span>'+tag+'</div>'+
      '<footer><small>'+updateLabel(p)+'</small>'+
      '<div class="card-links"><a class="primary" href="'+url+'" aria-label="进入'+title+'设计器">进入设计器 '+icon('arrow')+'</a>'+
      '<a href="'+url+'?mode=preview" aria-label="预览'+title+'">预览</a></div>'+
      '<a class="history-link" href="'+url+'?mode=history" aria-label="'+title+'版本记录" title="版本记录">'+icon('history')+'<span>版本</span></a></footer></article>';
  }

  let active='全部';
  const categories=['全部',...new Set(pages.map(p=>p.group))];
  groups.innerHTML=categories.map(group=>{
    const count=pages.filter(p=>group==='全部'||group===p.group).length;
    return '<button type="button" data-group="'+esc(group)+'">'+esc(group)+' '+count+'</button>';
  }).join('');
  function render() {
    const text=query.value.trim().toLowerCase();
    const found=pages.filter(p=>(active==='全部'||p.group===active)&&
      [p.title,p.group,p.description,status(p)].join(' ').toLowerCase().includes(text));
    groups.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.group===active)));
    items.innerHTML=found.map(card).join('');
    empty.hidden=found.length>0;
  }
  groups.addEventListener('click',e=>{
    const b=e.target.closest('button');
    if(b){active=b.dataset.group;render()}
  });
  query.addEventListener('input',render);
  empty.querySelector('button').onclick=()=>{active='全部';query.value='';render();query.focus()};
  const toggles=document.querySelectorAll('[data-view]');
  toggles.forEach(button=>button.onclick=()=>{
    toggles.forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
    items.classList.toggle('list',button.dataset.view==='list');
  });
  document.querySelectorAll('[data-mode]').forEach(button=>button.onclick=()=>{
    const history=button.dataset.mode==='history';
    byId('picker-title').textContent=history?'版本记录':'新建页面草稿';
    byId('picker-caption').textContent=history?'选择页面查看发布记录。':'选择页面进入设计器，已有草稿可继续编辑。';
    byId('picker-pages').innerHTML=pages.map(p=>{
      const action=history?(p.version?version(p):'暂无发布记录'):(p.hasDraft?'继续编辑':'新建草稿');
      return '<a href="'+href(p)+(history?'?mode=history':'')+'">'+icon(p.id)+esc(p.title)+'<small>'+action+'</small>'+icon('arrow')+'</a>';
    }).join('');
    picker.showModal();
  });
  render();
})();
