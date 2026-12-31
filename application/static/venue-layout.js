// Compose already-rendered public widgets. Move existing nodes to retain focus handlers,
// tab state and filter state. Anchors restore the original markup without another fetch.
(() => {
  'use strict';
  const preview = !!window.HQL_LAYOUT_PREVIEW;
  const mobile = matchMedia('(max-width:900px)');
  const device = () => mobile.matches ? 'mobile' : 'desktop';
  const definitions = {
    header: {
      navigation: ['品牌与主导航','.site-header'],
      banner: ['赛事横幅','#event-banner'],
      context: ['赛事切换','.context-bar']
    },
    home: {
      focus: ['赛事焦点','.event-focus,.archive-summary'],
      schedule: ['下一比赛日','.viewer-matchday'],
      results: ['最近赛果','.viewer-home-columns > section,.history-layout > section:nth-child(2)'],
      ranking: ['实时排行','.viewer-home-columns > aside > section:first-child,.stage-nav,.history-layout > section:first-child'],
      spotlight: ['选手聚焦','.viewer-home-columns > aside > .viewer-spotlight'],
      highlights: ['赛事名场面','.event-highlights']
    },
    schedule: {
      toolbar: ['赛事与月份','.schedule-heading,.schedule-tools,.archive-summary'],
      filters: ['比赛日与筛选','#schedule-filter-panel,.filter-feedback,#filter-message'],
      fixtures: ['比赛日程','.schedule-group,.empty']
    },
    results: {
      toolbar: ['赛事与月份','.page-title,.schedule-tools,.archive-summary'],
      dates: ['比赛日','.viewer-date-jump'],
      filters: ['赛果筛选','.search-toolbar,.filter-feedback,#filter-message'],
      matches: ['赛果列表','.viewer-result-days,.results-grid,.empty']
    },
    teams: {
      toolbar: ['队伍榜与阶段','.page-title,.ranking-controls,.archive-summary'],
      filters: ['队伍筛选','.search-toolbar,.note'],
      progress: ['阶段进度与晋级线','.stage-progress,.cut-summary'],
      leader: ['领先队伍','.leader-banner'],
      standings: ['队伍排名','.ranking-wait,.ranking-table,.empty'],
      eliminated: ['已止步队伍','#eliminated-teams,.stopped-grid']
    },
    players: {
      toolbar: ['个人榜与阶段','.page-title,.ranking-controls,.archive-summary'],
      filters: ['选手筛选','.search-toolbar,.note'],
      leader: ['领先选手','.leader-banner,.player-top'],
      standings: ['个人排名','.ranking-wait,.ranking-table,.empty']
    },
    result: {
      heading: ['对局信息','.back-link,.result-head,.archive-summary,.empty'],
      scores: ['计分明细','.score-summary,.mobile-detail-toggle,#result-score-details'],
      events: ['役满与事件','.result-events'],
      resources: ['视频与牌谱','.result-resources']
    },
    team: {
      identity: ['队伍资料','.back-link,.ink-profile-identity,.archive-summary,.empty'],
      controls: ['阶段与导航','.ink-profile-controls'],
      records: ['队伍内容与战绩','[id^="profile-"]']
    },
    player: {
      identity: ['选手资料','.back-link,.ink-profile-identity,.archive-summary,.empty'],
      controls: ['阶段与导航','.ink-profile-controls'],
      records: ['对局与统计','[id^="profile-"]']
    }
  };
  const editing = () => preview && !draft?.readonly;
  const grids = new Map();
  let published = {};
  let draft, pending;
  let mountedPage = null, applied = null;

  function layoutFor(page) {
    return preview && page === draft?.page ? draft.layout : published[page]?.layout;
  }
  function customized(page) {
    const rows = layoutFor(page)?.[device()];
    return !!definitions[page] && ((editing() && draft?.page===page) || Array.isArray(rows));
  }

  function build(page) {
    if (!customized(page) || !window.HqlGrid) return;
    const header = page==='header';
    const root = header ? document.body : $('content');
    const grid = document.createElement('div');
    grid.className='grid-stack venue-grid';
    grid.dataset.layoutPage=page;
    const nodes = new Map(), anchors=[], hidden=[];
    let instance;
    const rows = layoutFor(page)?.[device()] || [];
    // Resolve every selector before changing sibling positions.
    for (const [id,[title,selectors]] of Object.entries(definitions[page])) {
      const selector = selectors.split(',').map(s=>':scope > '+s).join(',');
      nodes.set(id,{title,items:[...root.querySelectorAll(selector)]});
    }
    // List pages normally move the shared selector into the page heading.
    // A custom header or a hidden heading still needs an accessible event switcher.
    const selector=$('event-select');
    const toolbarHidden=['teams','players','schedule','results'].includes(page) &&
      !editing() && !rows.some(row=>row.id==='toolbar');
    if ((header || toolbarHidden) && selector?.closest('.compact-event-heading')) {
      const anchor=document.createComment('venue:selector');
      selector.before(anchor);
      anchors.push([selector,anchor]);
      document.querySelector('.context-bar label').append(selector);
      document.body.classList.add('venue-context-enabled');
    }
    const first = header ? document.querySelector('.site-header') : root.firstChild;
    root.insertBefore(grid,first);
    root.classList.add(header?'venue-header-active':'venue-page-active');
    const cleanup = () => {
      (instance || grid.gridstack)?.destroy(false);
      for(const [node,anchor] of anchors) {
        if (node===selector)document.body.classList.remove('venue-context-enabled');
        anchor.replaceWith(node);
      }
      for (const inner of hidden) inner.remove();
      grid.remove();
      root.classList.remove(header?'venue-header-active':'venue-page-active');
    };
    try {
      for (const [id,{title,items}] of nodes) {
        const cell=document.createElement('div'), content=document.createElement('div'), inner=document.createElement('div');
        cell.className='grid-stack-item';
        cell.dataset.zone=id;
        content.className='grid-stack-item-content';
        inner.className='venue-zone';
        for (const node of items) {
          const anchor=document.createComment('venue:'+id);
          node.before(anchor);
          anchors.push([node,anchor]);
          inner.append(node);
        }
        if (!items.length && editing() && draft?.page===page) {
          const hint=document.createElement('div');
          hint.className='venue-empty';
          hint.textContent=title+' · 暂无公开内容';
          inner.append(hint);
        }
        if (!(editing() && draft?.page===page) && (!items.length || !rows.some(row=>row.id===id))) {
          // A hidden module can contain a control another module still needs.
          inner.hidden=true;
          root.append(inner);
          hidden.push(inner);
          continue;
        }
        content.append(inner);
        cell.append(content);
        grid.append(cell);
      }
      instance=window.HqlGrid.mount(grid,page,layoutFor(page),editing() && draft?.page===page);
      grids.set(page,cleanup);
      return instance;
    } catch (error) {
      cleanup();
      throw error;
    }
  }

  function unmount() {
    for (const cleanup of grids.values()) cleanup();
    grids.clear();
    mountedPage=null;
    applied=null;
  }

  function signature(page) {
    return JSON.stringify([layoutFor('header')?.[device()],layoutFor(page)?.[device()],device()]);
  }
  function mount(page) {
    unmount();
    mountedPage=page;
    applied=signature(page);
    try {
      build('header');
      if (page!=='header')build(page);
    } catch(error) {
      unmount();
      console.error('Cannot apply venue layout',error);
    }
    if (preview) parent.postMessage({type:'hql-rendered'},location.origin);
  }

  function apply() {
    if (!mountedPage || document.hidden || window.highlightMediaInUse?.() ||
        document.querySelector('dialog[open],.search-filter-menu[open]') ||
        document.activeElement?.closest('.search-toolbar')) return;
    if (pending) {
      published=pending;
      pending=null;
    }
    if (applied!==signature(mountedPage)) mount(mountedPage);
  }

  // A single request at a time. Compare the active device's rows, not metadata, to
  // avoid interrupting interactions when only another page or breakpoint changed.
  let request=null;
  async function refresh() {
    if (preview || document.hidden) return;
    apply();
    if (request) return request;
    const controller=new AbortController();
    const timeout=setTimeout(()=>controller.abort(),4500);
    request=(async()=>{
      try {
        const response=await fetch('/home-layout.json',{cache:'no-cache',signal:controller.signal});
        if (!response.ok || response.status===304) return;
        const next=await response.json();
        if (!next || typeof next!=='object' || Array.isArray(next)) return;
        for (const [key,info] of Object.entries(next)) {
          if (!Object.hasOwn(definitions,key)) continue;
          if (!Number.isInteger(info?.version) || !info.layout || typeof info.layout!=='object' ||
              Array.isArray(info.layout) || info.version < (pending || published)[key]?.version) return;
          for (const rows of Object.values(info.layout)) {
            if (!Array.isArray(rows) || rows.some(row=>!row || !Object.hasOwn(definitions[key],row.id))) return;
          }
        }
        pending=next;
        if (!mountedPage) {
          published=pending;
          pending=null;
        } else apply();
      } catch (error) {
        // A temporarily unreachable venue must not hide public tournament data.
        if (error.name!=='AbortError')console.warn('Venue layout unavailable',error);
      } finally {
        clearTimeout(timeout);
        request=null;
      }
    })();
    return request;
  }

  function showDraft() {
    if (!data || !draft) return;
    const event=data.tournaments.find(t=>t.id===draft.eventId) || latestTournament(data.tournaments) || data.tournaments[0];
    if (!event) {
      unmount();
      $('content').replaceChildren();
      mount(draft.page==='header'?'home':draft.page);
      return;
    }
    const page=draft.page==='header'?'home':draft.page;
    const query=new URLSearchParams({event:event.id});
    const candidate=page==='team'?event.teams?.[0]:page==='player'?event.players?.[0]:
      page==='result'?event.results?.find(m=>m.resources?.videos?.length || m.resources?.records?.length) || event.results?.[0]:null;
    if (candidate)query.set('id',candidate.id);
    history.replaceState(null,'','#'+page+'?'+query);
    render().catch(error=>{
      showPageError(error);
      mount(page);
    });
  }

  async function ready() {
    if (!preview) return;
    // Show the live header with page drafts and the live home with a header draft.
    try {
      const res=await fetch('/home-layout.json',{signal:AbortSignal.timeout(2500)});
      if(res.ok)published=await res.json();
    } catch { /* Default shell remains available offline. */ }
    parent.postMessage({type:'hql-ready'},location.origin);
    showDraft();
  }
  if (preview) {
    // Navigation inside the editor must not replace the iframe with another route.
    document.addEventListener('click',event=>{
      if(event.target.closest('a[href]'))event.preventDefault();
    },true);
    window.addEventListener('message',event=>{
      const message=event.data;
      if (event.origin!==location.origin || event.source!==parent || parent===window ||
          message?.type!=='hql-layout' || !Object.hasOwn(definitions,message.page))return;
      draft={page:message.page,layout:message.layout || {},eventId:message.eventId,readonly:!!message.readonly};
      showDraft();
    });
  } else {
    setInterval(refresh,5000);
    document.addEventListener('visibilitychange',()=>{if (!document.hidden)refresh()});
    window.addEventListener('pageshow',event=>{if(event.persisted)refresh()});
    document.addEventListener('ended',apply,true);
    document.addEventListener('close',apply,true);
  }
  mobile.addEventListener('change',()=>{
    if (mountedPage && preview)mount(mountedPage);
    else apply();
  });
  window.HqlVenue={mount,unmount,ready,refresh};
})();
