// Designer and spectator pages share exactly the same geometry and sizing.
(() => {
  const geometry = ({id,x,y,w,h}) => ({id,x,y,w,h});
  function snapshot(grid) {
    return grid.engine.nodes.map(geometry).sort((a,b) => a.y-b.y || a.x-b.x);
  }
  function mount(container, page, layout, preview) {
    const mobile = innerWidth <= 900;
    const cols = mobile ? 4 : 12, cell = mobile ? 4 : 8;
    const rows = layout?.[mobile ? 'mobile' : 'desktop'];
    const zones = [...container.children].filter(el => el.dataset.zone);
    container.classList.add('layout-grid');
    container.classList.toggle('layout-editing', !!preview);
    container.style.setProperty('--row-step',cell*6+'px');
    const defaults = page === 'home' && !mobile ? {
      results:[0,6],ranking:[6,6],spotlight:[6,6]
    } : {};
    const labels = window.HQL_LAYOUT_PREVIEW && parent !== window ? parent.HqlDesigner?.zones : null;
    let y = 0;
    for (const el of zones) {
      const id = el.dataset.zone;
      const pos = rows?.find(z => z.id === id);
      if (rows && !pos) { el.remove(); continue; }
      const [x,w] = defaults[id] || [0,cols];
      const initial = pos || {id,x,w,y,h:10};
      y += 10;
      for (const [k,v] of Object.entries(initial)) el.setAttribute('gs-'+k,v);
      el.setAttribute('gs-min-h',5);
      if (preview) {
        const spec = labels?.find(z=>z[0]===id);
        el.setAttribute('gs-min-w', mobile ? 4 : spec?.[2] || 1);
        const handle = document.createElement('button');
        handle.type='button';
        handle.className='layout-handle';
        handle.textContent='⠿  '+(spec?.[1] || id);
        handle.setAttribute('aria-label','移动'+(spec?.[1] || id));
        el.append(handle);
        el.querySelector('.grid-stack-item-content').inert=true;
      }
    }
    const grid = GridStack.init({
      column:cols, cellHeight:cell, margin:mobile?6:8, animate:false,
      staticGrid:!preview, sizeToContent:true, handle:'.layout-handle',
      float:false, disableResize:mobile, resizable:{handles:'e,w'}, alwaysShowResizeHandle:true
    },container);
    let raf, dragging=false;
    function measure() {
      cancelAnimationFrame(raf);
      raf=requestAnimationFrame(()=>{
        if (dragging || !container.isConnected || !grid.engine) return;
        for (const node of [...grid.engine.nodes]) grid.resizeToContent(node.el);
        if (preview) {
          for (const n of grid.engine.nodes) {
            n.el.querySelector('.layout-handle').dataset.size=n.w+' × '+Math.ceil(n.h/6);
          }
          container.dispatchEvent(new Event('layout-sized'));
        }
      });
    }
    const observer = new ResizeObserver(measure);
    for (const el of container.querySelectorAll(':scope > .grid-stack-item > .grid-stack-item-content > :first-child')) observer.observe(el);
    if (preview) {
      let before;
      grid.on('dragstart resizestart',(event,el)=>{
        before=snapshot(grid);
        dragging=true;
        container.classList.add('moving');
        container.dispatchEvent(new CustomEvent('layout-select',{detail:el.dataset.zone}));
      });
      grid.on('drag',(_,el)=>{
        const n=el.gridstackNode;
        if (n)container.dispatchEvent(new CustomEvent('layout-over',{detail:geometry(n)}));
      });
      grid.on('dragstop resizestop',(_,el)=>{
        dragging=false;
        container.classList.remove('moving');
        measure();
        // GridStack pushes a taller neighbour down. Swap the two equal-width
        // lanes instead, stopping at the next full row, to avoid an empty lane.
        const start=before;
        requestAnimationFrame(()=>{
          if (!grid.engine)return;
          const end=el.gridstackNode;
          const old=start?.find(r=>r.id===end?.id);
          let swap=null;
          if(old && old.x!==end.x && old.w===end.w && Math.abs(old.y-end.y)<3 &&
              start.some(r=>r.x===end.x && r.y===old.y && r.w===old.w)){
            const band=start.filter(r=>r.y>=old.y);
            const stop=band.find(r=>r.w===cols)?.y??Infinity;
            const lanes=band.filter(r=>r.y<stop);
            if(lanes.every(r=>r.w===old.w && [old.x,end.x].includes(r.x))){
              swap=start.map(r=>lanes.includes(r)?{...r,x:r.x===old.x?end.x:old.x}:r)
                .sort((a,b)=>a.y-b.y||a.x-b.x);
            }
          }
          container.dispatchEvent(new CustomEvent('layout-edited',{detail:swap}));
        });
      });
    }
    const destroy=grid.destroy.bind(grid);
    grid.destroy=(remove=true)=>{observer.disconnect();cancelAnimationFrame(raf);destroy(remove)};
    measure();
    return grid;
  }
  window.HqlGrid={mount,snapshot};
})();
