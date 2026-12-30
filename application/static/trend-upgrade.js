// A cutoff is meaningful only if the full field can be reconstructed.
(function(){
 function dailyCutoffs(lines,qualification){
  if(!qualification||qualification.special||lines.some(s=>s.total==null||s.difference))return [];
  const count=qualification.count;
  if(count<1||count>=lines.length)return [];
  const played=new Set();
  return lines[0].points.map((p,i)=>{
   lines.forEach(s=>{if(s.points[i].played)played.add(s.id)});
   if(played.size!==lines.length)return null;
   return lines.map(s=>s.points[i].total).sort((a,b)=>b-a)[count-1];
  });
 }
 if(typeof module!=='undefined'){module.exports={dailyCutoffs};return}

 const palette=['#c34834','#206baa','#18836b','#8758b2','#ab7012','#b4447c','#218591','#8a5744','#515bb5'];
 const night=['#ff927d','#88c7ff','#67d4b8','#caa0ff','#ffcb73','#ff9ed3','#73d5ed','#e6b49d','#b1bdfc'];
 const pointText=n=>n==null?'未知':fmt(n);
 const deltaText=p=>p.start?'阶段带入':p.played?'当日 '+pointText(p.delta):'轮空 / 无记录';
 const pathFor=(totals,x,y)=>totals.map((n,i)=>n==null?'':(totals[i-1]==null?'M':'L')+x(i)+','+y(n)).join(' ');
 function showTrend(requested){
  const t=tournament;
  const previous=$('score-trend-dialog');
  if(previous){previous.close();previous.remove()}
  const dialog=document.createElement('dialog');
  dialog.id='score-trend-dialog';
  dialog.className='pt-trend';
  dialog.setAttribute('aria-label','队伍积分走势');
  dialog.innerHTML=`<div class="pt-heading"><h2>积分走势</h2>
    <select aria-label="切换阶段" id="trend-stage">${t.stages.map(s=>`<option value="${esc(s.id)}">${esc(s.name)}</option>`).join('')}</select>
    <button id="close-score-trend" aria-label="关闭积分走势图">关闭 ×</button></div>
    <div class="pt-body"></div>`;
  const body=dialog.querySelector('.pt-body'),select=dialog.querySelector('select');
  select.value=teamBoardContext(t,requested).stage;
  if(!select.value)select.selectedIndex=0;
  document.body.append(dialog);
  dialog.showModal();
  const close=()=>dialog.close();
  $('close-score-trend').onclick=close;
  window.addEventListener('hashchange',close);
  let observer;
  dialog.onclose=()=>{observer?.disconnect();window.removeEventListener('hashchange',close);dialog.remove()};
  select.onchange=load;
  load();
  function load(){
   observer?.disconnect();
   const stage=select.value,field=teamBoardContext(t,stage).rows,qualification=qualificationMap(t,'team',stage);
   const colors=['night','vampire'].includes(document.documentElement.dataset.viewerTheme)?night:palette;
   const lines=field.map(({id,name},i)=>{
    const k=t.teams.findIndex(team=>team.id===id);
    const series=scoreSeries(t,'team',id,stage,'competitive');
    return {id,name,color:colors[(k<0?i:k)%colors.length],...series,points:[{start:true,total:series.carry},...series.points]};
   });
   if(!lines.length){body.textContent='本阶段暂无队伍';return}
   const days=lines[0].points.map(p=>p.start?'阶段带入':p.date);
   const cuts=dailyCutoffs(lines,qualification),hasCut=cuts.some(Number.isFinite);
   const matches=t.results.filter(m=>m.stageId===stage).sort((a,b)=>(a.time||'').localeCompare(b.time||'')||a.number-b.number);
   const gaps=lines.filter(s=>s.difference||s.total==null);
   const focus=new Set();
   let index=days.length-1,zoom=1,x,y;
   body.scrollTop=0;
   body.innerHTML=`<div class="pt-bar">
    <span id="trend-date-label"></span>
    ${hasCut?`<span class="pt-cut">前 ${qualification.count} 名晋级线 <b></b></span>`:qualification?.special?'<span>按实际名单晋级</span>':''}
    <div class="pt-zoom"><button id="trend-out" aria-label="缩小">−</button><button id="trend-fit" aria-label="重置缩放">100%</button><button id="trend-in" aria-label="放大">＋</button></div></div>
    <div class="pt-layout"><div class="pt-main">
    <div class="pt-area" tabindex="0" aria-label="积分走势图，可左右滑动"></div>
    <div class="pt-slider"><button data-step="-1" aria-label="上一比赛日">‹</button><input type="range" aria-label="选择比赛日" min="0" max="${index}" value="${index}" id="trend-day"><button data-step="1" aria-label="下一比赛日">›</button></div>
    <div class="pt-links"></div></div>
    <div class="pt-side"><div class="pt-bar"><b>队伍对比</b><span id="pt-count"></span><button id="trend-show-all">显示全部</button></div>
    <div class="pt-legend">${lines.map(s=>`<button style="--team:${s.color}" data-team-legend="${esc(s.id)}" aria-pressed="false"><span>${esc(s.name)}</span><strong></strong><small></small></button>`).join('')}</div></div></div>
    <p class="pt-note">点击队名可多选对比 · 空心点为轮空或无记录 · 含阶段带入</p>
    ${gaps.length?`<details><summary>${gaps.length} 支队伍有历史差额或积分未知</summary>${gaps.map(s=>`<p>${esc(s.name)}　${s.total==null?'部分积分未知':'可还原终点 '+fmt(s.total)+' PT，与榜单相差 '+fmt(s.difference)+' PT'}</p>`).join('')}</details>`:''}
    <details><summary>各比赛日积分表</summary><div class="table-scroll"><table><thead><tr><th>比赛日</th>${lines.map(s=>`<th>${esc(s.name)}</th>`).join('')}</tr></thead><tbody>${days.map((day,i)=>`<tr><th>${esc(day)}</th>${lines.map(s=>`<td>${pointText(s.points[i].total)}<small>${deltaText(s.points[i])}</small></td>`).join('')}</tr>`).join('')}</tbody></table></div></details>`;
   const area=body.querySelector('.pt-area'),links=body.querySelector('.pt-links'),range=$('trend-day');
   const legends=Array.from(body.querySelectorAll('[data-team-legend]'));
   const visible=s=>!focus.size||focus.has(s.id);
   function highlight(){
    $('pt-count').textContent=focus.size?'已选 '+focus.size+' 队':'全部 '+lines.length+' 队';
    $('trend-show-all').disabled=!focus.size;
    legends.forEach((b,i)=>{b.setAttribute('aria-pressed',String(focus.has(lines[i].id)))});
    area.querySelectorAll('[data-team-series]').forEach((g,i)=>{g.style.opacity=visible(lines[i])?'1':'.08'});
   }
   function update(i,center=false){
    index=Math.max(0,Math.min(days.length-1,i));
    const date=days[index];
    range.value=index;
    range.setAttribute('aria-valuetext',date);
    $('trend-date-label').textContent=date;
    if(hasCut)body.querySelector('.pt-cut b').textContent=cuts[index]==null?'—':fmt(cuts[index])+' PT';
    body.querySelectorAll('[data-step]').forEach(b=>b.disabled=b.dataset.step==='1'?index===days.length-1:index===0);
    area.querySelector('.pt-mark').setAttribute('transform','translate('+x(index)+' 0)');
    legends.forEach((b,k)=>{
     const p=lines[k].points[index];
     b.querySelector('strong').textContent=pointText(p.total);
     b.querySelector('small').textContent=deltaText(p);
    });
    links.innerHTML=index?'<b>当日对局</b>'+ (matches.filter(m=>m.date===date).map(m=>`<a href="${esc(resultLink(m.id))}">${esc(m.time)} · ${esc(m.tableName||tableName(m.table))} ↗</a>`).join('')||'暂无明细'):'阶段带入 · 实际结转积分';
    if(center)area.scrollLeft=Math.max(0,x(index)-area.clientWidth/2);
   }
   const values=lines.flatMap(s=>s.points.map(p=>p.total)).filter(Number.isFinite);
   const low=Math.min(0,...values),high=Math.max(1,...values);
   function draw(){
    const width=Math.max(area.clientWidth*zoom,days.length*(zoom===1?10:22*zoom)+86),height=area.clientHeight;
    const left=54,right=26,n=days.length-1,spacing=(width-left-right)/Math.max(1,n);
    const scale=(high-low)/6;
    const unit=Math.max(1,Math.ceil(scale/10**Math.floor(Math.log10(scale)))*10**Math.floor(Math.log10(scale)));
    const min=Math.floor(low/unit)*unit,max=Math.ceil(high/unit)*unit;
    x=i=>left+i*spacing;
    y=v=>20+(max-v)/(max-min)*(height-56);
    const grid=[];
    for(let v=min;v<=max;v+=unit)grid.push(`<line x1="${left}" x2="${width-right}" y1="${y(v)}" y2="${y(v)}" stroke="currentColor" opacity="${v===0 ? .48 : .13}"/><text x="${left-10}" y="${y(v)+4}" text-anchor="end">${v/10}</text>`);
    area.innerHTML=`<svg width="${width}" height="${height}" role="img" aria-label="按比赛日累计积分 PT">
     <text x="6" y="13">PT</text>${grid.join('')}
     ${days.map((date,i)=>i===n||((n-i)*spacing>=46&&i%Math.ceil(50/spacing)===0)?`<text x="${x(i)}" y="${height-10}" text-anchor="middle">${esc(i?date.slice(5):'带入')}</text>`:'').join('')}
     <line class="pt-mark" y1="10" y2="${height-30}" stroke="currentColor" stroke-dasharray="3 4" opacity=".55"/>
     ${lines.map(s=>`<g data-team-series="${esc(s.id)}" stroke="${s.color}" fill="${s.color}">
      <path d="${pathFor(s.points.map(p=>p.total),x,y)}" stroke-linejoin="round" stroke-width="2.4" fill="none"/>
      ${s.points.map((p,i)=>p.total==null?'':`<circle cx="${x(i)}" cy="${y(p.total)}" r="3.1" stroke-width="1.6" fill="${p.start||p.played?s.color:'var(--pt-paper)'}"><title>${esc(s.name)} · ${esc(days[i])} · ${fmt(p.total)} PT</title></circle>`).join('')}</g>`).join('')}
     ${hasCut?`<path class="pt-cut-path" d="${pathFor(cuts,x,y)}" stroke="var(--pt-gold)" stroke-width="3" stroke-dasharray="6 5" fill="none"/>`:''}</svg>`;
    highlight();update(index,true);
    $('trend-fit').textContent=Math.round(zoom*100)+'%';
    $('trend-out').disabled=zoom<=1;
    $('trend-in').disabled=zoom>=3;
   }
   const locate=e=>{
    const i=Math.round((e.clientX-area.getBoundingClientRect().left+area.scrollLeft-x(0))/(x(1)-x(0)));
    if(i!==index)update(i);
   };
   area.onpointermove=e=>{if(e.pointerType==='mouse')locate(e)};
   area.onclick=locate;
   range.oninput=()=>update(Number(range.value),true);
   body.querySelectorAll('[data-step]').forEach(b=>b.onclick=()=>update(index+Number(b.dataset.step),true));
   legends.forEach((b,i)=>b.onclick=()=>{
    const id=lines[i].id;
    if(focus.has(id))focus.delete(id);else focus.add(id);
    highlight();
   });
   $('trend-show-all').onclick=()=>{focus.clear();highlight()};
   $('trend-out').onclick=()=>{zoom=Math.max(1,zoom-.5);draw()};
   $('trend-in').onclick=()=>{zoom=Math.min(3,zoom+.5);draw()};
   $('trend-fit').onclick=()=>{zoom=1;draw()};
   observer=new ResizeObserver(draw);observer.observe(area);
   draw();
  }
 }
 window.openTeamTrend=showTrend;
})();
