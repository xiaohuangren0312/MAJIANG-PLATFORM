'use strict';
const config = JSON.parse(document.getElementById('batch-config').textContent);
const $ = id => document.getElementById(id);
const days = new Set();
let stage, draft = [], previewDates = [], filter = '', metric = 0, changed = false, busy = false, stale = false;
const labels = ['每队出战','两队同桌','每队分桌'];
const teamName = id => config.teams[id] || id;
const tableName = id => config.tables[id] || String(id);
const sum = values => values.reduce((a,b) => a+b,0);
const slot = r => r.day+' '+r.time;
function node(tag, text) {
    const n = document.createElement(tag);
    if (text !== undefined) n.textContent = text;
    return n;
}
function button(text, action, cls='') {
    const n = node('button',text);
    n.type='button'; n.className=cls; n.onclick=action;
    return n;
}
function options(select, values, name, value) {
    select.replaceChildren(...values.map(v => new Option(name(v),String(v),false,v===value)));
}
function info(text,error=false) { delete $('page-error').dataset.conflict;showPageError($('page-error'),error?text:'');$('message').textContent=error?'':text; }
function outdated() {
    changed=!!draft.length;
    if (changed) info('排程设置已修改，请重新生成预览。');
    if(changed){$('draft-state').textContent='设置已修改 · 需重新生成';$('status').textContent='设置已修改，请重新生成';}
    $('save').disabled=true;
    $('swap-days').disabled=true;
}
const plans = new Map();
function resizeTimes(times, count) {
    const result = times.slice(0, count);
    while (result.length < count) {
        const previous = result.at(-1);
        const minutes = previous ? Number(previous.slice(0,2))*60 + Number(previous.slice(3)) + 60 : NaN;
        result.push(!result.length ? '19:30' : minutes < 1440 ? String(Math.floor(minutes/60)).padStart(2,'0')+':'+String(minutes%60).padStart(2,'0') : '');
    }
    return result;
}
const slotTables = new Map();
function defaultTables() {
    return [...$('tables').querySelectorAll(':checked')].map(box=>Number(box.value));
}
function tableButton(day,index) {
    const overrides=slotTables.get(day);
    const selected=overrides[index] ?? defaultTables();
    const caption=selected.length===1 ? tableName(selected[0]).replace(/^(白|黑)桌$/,'$1') : selected.length+'桌';
    const picker=button(caption,()=>{
        const dialog=node('dialog'), heading=node('h2',day+' · 第 '+(index+1)+' 半庄用桌');
        dialog.setAttribute('aria-label',heading.textContent);
        const checks=stage.tables.map(number=>{
            const label=node('label'), box=node('input');
            box.type='checkbox';box.checked=selected.includes(number);box.value=number;
            label.append(box,tableName(number));dialog.append(label);return box;
        });
        dialog.prepend(heading);
        const saveChoice=(value)=>{overrides[index]=value;dialog.close();paintDays();outdated()};
        dialog.append(button('沿用默认',()=>saveChoice(null)),button('取消',()=>dialog.close()),button('确定',()=>{
            const values=checks.filter(box=>box.checked).map(box=>Number(box.value));
            if(values.length)saveChoice(values);else checks[0]?.focus();
        },'primary'));
        dialog.onclose=()=>dialog.remove();document.body.append(dialog);dialog.showModal();
    });
    picker.className='slot-table';picker.setAttribute('aria-label',day+' 第 '+(index+1)+' 半庄用桌：'+selected.map(tableName).join('、'));
    return picker;
}
function paintDays() {
    $('days').replaceChildren();
    for (const day of [...days].sort()) {
        if (!plans.has(day)) plans.set(day,resizeTimes([],2));
        const times = plans.get(day), row = node('div');
        row.className='day-row';row.setAttribute('role','group');row.setAttribute('aria-label',day);
        if(!slotTables.has(day))slotTables.set(day,[]);
        slotTables.get(day).length=times.length;
        const weekday = new Date(day+'T12:00:00').getDay();
        const title=node('strong',day+'　周'+'日一二三四五六'[weekday]);title.className='day-title';row.append(title);
        const label = node('label','半庄数 '), count = node('input');
        count.type='number'; count.min=1; count.max=48; count.value=times.length;
        count.onchange=()=>{
            const n=count.valueAsNumber;
            if (!Number.isInteger(n)||n<1||n>48) {count.value=times.length;info('每个比赛日可安排 1 至 48 个半庄。',true);return}
            plans.set(day,resizeTimes(times,n));paintDays();outdated();
        };
        label.append(count); row.append(label,button('+ 半庄',()=>{if(times.length<48){plans.set(day,resizeTimes(times,times.length+1));paintDays();outdated()}}));
        const line=node('div');line.className='line round-times';
        line.append(node('span','开赛时间'));
        times.forEach((value,i)=>{
            const caption=node('label'), field=node('input');
            caption.append(node('span',i+1));
            field.setAttribute('aria-label',day+' 第 '+(i+1)+' 半庄开赛时间');
            field.type='time'; field.value=value;
            field.oninput=()=>{times[i]=field.value;outdated()};
            const group=node('div');group.className='round-slot';caption.append(field);group.append(caption,tableButton(day,i));line.append(group);
        });
        const copyTime=button('同步时间',()=>{
            const targets=[...days].filter(d=>d!==day&&plans.get(d).length===times.length);
            if(!targets.length){info('没有其他半庄数相同的日期。');return}
            if(times.some(t=>!t)||new Set(times).size!==times.length){info('请先填全时间并检查重复时段。',true);return}
            if(!confirm('将这组时间应用到 '+targets.join('、')+'？'))return;
            targets.forEach(d=>plans.set(d,[...times]));paintDays();outdated();
        });
        copyTime.title='应用到其他相同半庄数的日期';
        copyTime.setAttribute('aria-label',copyTime.title);
        row.classList.toggle('four-round-day',times.length===4);
        row.append(line,copyTime,button('移除',()=>{days.delete(day);plans.delete(day);slotTables.delete(day);paintDays();outdated()}));
        $('days').append(row);
    }
    calendar();
}
function initializeStage() {
    stage=config.stages.find(s=>s.id===$('stage').value);
    $('wind-mode').value=stage?.windMode || 'random';showWindMode();
    draft=[];previewDates=[];filter='';changed=false;
    $('tables').replaceChildren();
    for(const t of stage?.tables || []) {
        const label=node('label'), box=node('input');
        box.type='checkbox';box.checked=true;box.value=t;box.onchange=()=>{paintDays();outdated()};
        label.append(box,tableName(t));$('tables').append(label);
    }
    slotTables.clear();paintDays();
    info(!stage?'没有可排程的开放阶段。':!stage.tables.length?'请先配置阶段用桌。':
         stage.teams.length<4?'本阶段至少需要四支启用且已获参赛资格的队伍。':'',!stage||!stage.tables.length||stage.teams.length<4);
    $('generate').disabled=!stage || !stage.tables.length || stage.teams.length<4;
    render();
}
function stageMatches(){return config.matches.filter(m=>m.stage===stage?.id)}
function pairKey(a,b){return JSON.stringify(a<b?[a,b]:[b,a])}
function counts(rows) {
    const appearances=new Map(), pairs=new Map(), tables=new Map();
    const inc=(map,key)=>map.set(key,(map.get(key)||0)+1);
    function add(row){
        const teams=[...new Set(row.teams)];
        teams.forEach((t,i)=>{
            inc(appearances,t);inc(tables,JSON.stringify([t,row.table]));
            teams.slice(i+1).forEach(u=>inc(pairs,pairKey(t,u)));
        });
    }
    rows.forEach(add);
    return {appearances,pairs,tables,add};
}
function occupied(rows){
    const slots=new Map();
    for(const row of rows){
        const key=slot(row);
        if(!slots.has(key))slots.set(key,{teams:new Set(),tables:new Set()});
        const at=slots.get(key);at.tables.add(row.table);row.teams.forEach(t=>at.teams.add(t));
    }
    return slots;
}
function windCounts(rows) {
    const counts=new Map();
    for(const row of rows) row.teams.forEach((team,wind)=>{
        if(!counts.has(team)) counts.set(team,[0,0,0,0]);
        counts.get(team)[wind]++;
    });
    return counts;
}
function distributeWinds(rows,history) {
    // Edge-colour matches against groups of four appearances of each team.
    // Each endpoint can use a wind once. Swap alternating paths to free one.
    const winds=[0,1,2,3], appearances=new Map(), matches=[];
    for(const row of rows){
        const match=new Array(4);matches.push(match);
        for(const team of row.teams){
            let group=appearances.get(team);
            if(!group || group.every(Boolean)){
                group=Array(4).fill(null);appearances.set(team,group);
            }
            const a=winds.find(w=>!match[w]), b=winds.find(w=>!group[w]);
            if(a!==b){
                let vertex=match, color=b;
                const path=[];
                while(vertex[color]){
                    const edge=vertex[color];
                    path.push([edge,color]);vertex=edge.match===vertex?edge.group:edge.match;
                    color=color===a?b:a;
                }
                for(const [edge,w] of path)edge.match[w]=edge.group[w]=null;
                for(const [edge,w] of path)edge.match[w===a?b:a]=edge.group[w===a?b:a]=edge;
            }
            match[b]=group[b]={team,match,group};
        }
    }
    rows.forEach((row,i)=>row.teams=matches[i].map(edge=>edge.team));
    // Reduce accumulated stage imbalance without changing any table membership.
    const counts=windCounts([...history,...rows]);
    let improved;
    do {
        improved=false;
        for(const row of rows)for(let a=0;a<4;a++)for(let b=a+1;b<4;b++){
            const x=counts.get(row.teams[a]),y=counts.get(row.teams[b]);
            if(x[a]-x[b]+y[b]-y[a]<=2)continue;
            [row.teams[a],row.teams[b]]=[row.teams[b],row.teams[a]];
            x[a]--;x[b]++;y[b]--;y[a]++;improved=true;
        }
    } while(improved);
}
function showWindMode(){
    const fixed=$('wind-mode').value==='fixed';
    [...$('rows').closest('table').tHead.rows[0].cells].slice(-4).forEach((cell,i)=>{
        cell.textContent=fixed?'东南西北'[i]:'队伍'+ '一二三四'[i];
    });
    $('wind-section').hidden=!fixed;
}
function generate(){
    try{
        if(stale)return;
        const dates=[...days].sort(), tables=[...$('tables').querySelectorAll(':checked')].map(x=>Number(x.value));
        if(!dates.length)throw Error('请选择比赛日。');
        let total=0;
        for(const day of dates){
            const times=plans.get(day);
            for(const [index,time] of times.entries()){
                const selected=slotTables.get(day)[index] ?? tables;
                if(!selected.length)throw Error(day+' '+time+' 请选择用桌。');
                total+=selected.length;
            }
            if(times.some(t=>!t)||new Set(times).size!==times.length)throw Error(day+' 的开赛时间未填全或有重复。');
            if(times.some((t,i)=>i>0&&t<=times[i-1]))throw Error(day+' 的半庄时间须依次递增。');
        }
        if(total>500)throw Error('每批最多生成 500 场。');
        if(draft.length&&!confirm('替换当前整批草稿并重新生成预览？'))return;
        const weights=['appear','pair','spread'].map(id=>$(id).checked);
        const stats=counts(stageMatches()), taken=occupied(config.matches), rows=[];
        for(const day of dates)for(const [index,time] of plans.get(day).entries()){
            const booked=taken.get(slot({day,time}));
            const free=(slotTables.get(day)[index] ?? tables).filter(t=>!booked?.tables.has(t));
            let pool=stage.teams.filter(t=>!booked?.teams.has(t));
            if(pool.length<4*free.length)throw Error(day+' '+time+' 可出战队伍不足，请减少同时用桌或更换时段。');
            for(const table of free){
                const teams=[];
                while(teams.length<4){
                    const cost=t=> (weights[0]?stats.appearances.get(t)||0:0)
                        +(weights[1]?sum(teams.map(u=>stats.pairs.get(pairKey(t,u))||0)):0)
                        +(weights[2]?stats.tables.get(JSON.stringify([t,table]))||0:0);
                    const scores=pool.map(t=>cost(t)+Math.random()*0.01);
                    const best=scores.indexOf(Math.min(...scores));
                    teams.push(pool.splice(best,1)[0]);
                }
                const row={day,time,table,teams};rows.push(row);stats.add(row);
            }
        }
        if(!rows.length)throw Error('所选日期和时段的桌次均已有赛程。');
        if($('wind-mode').value==='fixed')distributeWinds(rows,stageMatches().filter(row=>row.knownWind));
        draft=rows;previewDates=dates;filter='';changed=false;
        $('setup-panel').open=false;$('validation-details').open=false;
        info('');render();
    }catch(err){info(err.message,true)}
}
function choices(values,name,current,onchange,caption){
    const s=node('select');s.setAttribute('aria-label',caption);
    options(s,values,name,current);s.onchange=()=>onchange(s.value);
    return s;
}
function exchangeDraftDays(rows, first, second) {
    if (!first || !second || first === second) throw Error('请选择两个不同的比赛日。');
    return rows.map(row => row.day === first ? {...row, day:second} :
        row.day === second ? {...row, day:first} : row);
}
function swapDaysDialog() {
    if (!draft.length || previewDates.length < 2 || busy || changed || stale) return;
    const dialog=node('dialog');dialog.className='swap-days-dialog';
    dialog.setAttribute('aria-label','交换比赛日');
    const dates=[...previewDates].sort(), first=dates.includes(filter)?filter:dates[0];
    const count=day=>draft.filter(row=>row.day===day).length;
    const caption=day=>day+'（'+count(day)+' 场）';
    const from=choices(dates,caption,first,()=>refresh(),'第一个比赛日');
    const to=choices(dates,caption,dates.find(day=>day!==first),()=>refresh(),'第二个比赛日');
    const note=node('p');note.setAttribute('role','status');
    const apply=button('交换赛程',()=>{
        if (apply.disabled || busy || changed || stale) return;
        const a=from.value,b=to.value;
        draft=exchangeDraftDays(draft,a,b);
        dialog.close();
        info('已交换 '+a+' 与 '+b+' 的预览赛程，尚未保存。');
        render();
    },'primary');
    function refresh(){
        const same=from.value===to.value;
        apply.disabled=same;
        note.textContent=same?'请选择两个不同的比赛日。':
            caption(from.value)+' ↔ '+caption(to.value);
    }
    for(const [text,select] of [['第一个比赛日',from],['第二个比赛日',to]]){
        const label=node('label',text);label.append(select);dialog.append(label);
    }
    dialog.prepend(node('h2','交换比赛日'));
    dialog.append(node('p','仅交换当前预览；时间、桌次、队伍和座次保持原安排。'),note);
    const actions=node('div');actions.className='swap-days-actions';
    actions.append(button('取消',()=>dialog.close()),apply);dialog.append(actions);
    dialog.onclose=()=>{dialog.remove();$('swap-days').focus()};
    document.body.append(dialog);refresh();dialog.showModal();
}
function conflicts(){
    const slots=occupied(config.matches), errors=new Map();
    draft.forEach((r,i)=>{
        const key=slot(r);
        if(!slots.has(key))slots.set(key,{teams:new Set(),tables:new Set()});
        const used=slots.get(key);
        const clash=r.teams.findIndex((team,k)=>r.teams.indexOf(team)<k||used.teams.has(team));
        if(!r.time)errors.set(i,{reason:'请填写开赛时间',field:'开赛时间'});
        else if(used.tables.has(r.table))errors.set(i,{reason:'该时段桌次已占用',field:'桌次'});
        else if(clash>=0||r.teams.length!==4)errors.set(i,{reason:'该时段队伍重复出场',field:'队伍 '+(Math.max(0,clash)+1)});
        used.tables.add(r.table);r.teams.forEach(t=>used.teams.add(t));
    });
    return errors;
}
function statistics(){
    const rows=[...stageMatches(),...draft], stats=counts(rows);
    const teams=[...new Set([...(stage?.teams||[]),...rows.flatMap(r=>r.teams)])];
    const tables=[...new Set([...(stage?.tables||[]),...rows.map(r=>r.table)])];
    if($('wind-mode').value==='fixed'){
        const counts=windCounts([...stageMatches().filter(row=>row.knownWind),...draft]);
        const body=$('wind-rows');body.replaceChildren();
        let uneven=0;
        for(const team of teams){
            const values=counts.get(team)||[0,0,0,0], tr=body.insertRow();
            for(const value of [teamName(team),...values,sum(values)])tr.insertCell().textContent=value;
            if(Math.max(...values)!==Math.min(...values))uneven++;
        }
        const unknown=stageMatches().filter(row=>!row.knownWind).length;
        $('wind-note').textContent=(uneven?uneven+' 支队伍四风次数尚未相等':'各队四风次数相等')+(unknown?'；另有 '+unknown+' 场待定风位未计入':'');
    }
    const data=[[],[],[]];
    teams.forEach((t,i)=>{
        data[0].push([teamName(t),stats.appearances.get(t)||0]);
        teams.slice(i+1).forEach(u=>data[1].push([teamName(t),teamName(u),stats.pairs.get(pairKey(t,u))||0]));
        data[2].push([teamName(t),...tables.map(n=>stats.tables.get(JSON.stringify([t,n]))||0)]);
    });
    function range(values){return values.length?Math.max(...values)-Math.min(...values):0}
    const differences=[range(data[0].map(r=>r[1])),range(data[1].map(r=>r[2])),
                       Math.max(0,...data[2].map(r=>range(r.slice(1))))];
    $('metrics').replaceChildren(...labels.map((label,i)=>{
        const b=button(label,()=>{metric=i;$('validation-details').open=true;statistics()},metric===i?'on':'');
        const diff=differences[i],value=node('b',diff?'差 '+diff+' 次':'一致');
        if(diff)value.className='different';b.append(value);return b;
    }));
    $('metric-title').textContent=labels[metric];
    const notices=differences.map((diff,i)=>diff?labels[i]+'最多相差 '+diff+' 次':'').filter(Boolean);
    $('warning').hidden=!notices.length;
    $('warning').textContent=notices.join('；')+'，可按赛事安排保存。';
    const table=$('detail');table.replaceChildren();
    const head=table.createTHead().insertRow();
    for(const label of [['队伍','出战场数'],['队伍一','队伍二','同桌次数'],['队伍',...tables.map(tableName)]][metric])head.append(node('th',label));
    const body=table.createTBody();
    for(const values of data[metric]){const tr=body.insertRow();for(const v of values)tr.insertCell().textContent=v}
}
function render(){
    const errors=conflicts(),selectedDates=[...new Set(draft.map(r=>r.day))].sort();
    if(filter&&!selectedDates.includes(filter))filter='';
    $('generate').textContent=draft.length?'重新生成预览':'生成预览';
    $('total').textContent=selectedDates.length+' 个比赛日 · '+draft.length+' 场待保存';
    $('setup-summary').textContent=draft.length?selectedDates.length+' 个比赛日 · '+draft.length+' 场 · '+($('wind-mode').value==='fixed'?'固定座次':'随机抽风'):'选择比赛日和排程要求';
    if(!draft.length)$('setup-panel').open=true;
    $('draft-state').textContent=stale?'赛事已更新':changed?'设置已修改 · 需重新生成':draft.length?'草稿 · 未保存':'尚未生成';
    $('preview-empty').hidden=!!draft.length;
    $('validation').hidden=!draft.length;
    $('wind-toggle').hidden=$('wind-mode').value!=='fixed';
    $('regenerate').hidden=!draft.length;
    $('regenerate').disabled=$('generate').disabled||busy||stale;
    $('swap-days').hidden=!draft.length;
    $('swap-days').disabled=previewDates.length<2||busy||changed||stale;
    $('filters').replaceChildren(...(draft.length?['',...selectedDates]:[]).map(d=>button(d||'全部日期',()=>{filter=d;render()},d===filter?'on':'')));
    $('rows').replaceChildren();
    let previousDay='';
    draft.map((r,i)=>({r,i})).sort((a,b)=>a.r.day.localeCompare(b.r.day)||a.r.time.localeCompare(b.r.time)||a.r.table-b.r.table).forEach(({r,i})=>{
        if(filter&&filter!==r.day)return;
        if(r.day!==previousDay){
            previousDay=r.day;
            const group=$('rows').insertRow();group.className='day-group';
            const heading=node('th',r.day+'　周'+'日一二三四五六'[new Date(r.day+'T12:00:00').getDay()]+' · '+draft.filter(row=>row.day===r.day).length+' 场');
            heading.colSpan=7;heading.scope='rowgroup';group.append(heading);
        }
        const tr=$('rows').insertRow();tr.dataset.index=i;if(errors.has(i))tr.className='invalid';
        function edit(key,value){r[key]=value;render()}
        tr.insertCell().append(choices(previewDates,x=>x,r.day,v=>edit('day',v),'比赛日'));
        const time=node('input');time.type='time';time.setAttribute('aria-label','开赛时间');time.value=r.time;time.onchange=()=>edit('time',time.value);tr.insertCell().append(time);
        tr.insertCell().append(choices(stage.tables,tableName,r.table,v=>edit('table',Number(v)),'桌次'));
        r.teams.forEach((t,k)=>tr.insertCell().append(choices(stage.teams,teamName,t,v=>{r.teams[k]=v;render()},'队伍 '+(k+1))));
    });
    const first=errors.entries().next().value;
    if(first){
        const [index,{reason,field}]=first,row=draft[index],host=$('page-error');host.dataset.conflict='1';
        showPageError(host,[row.day,row.time||'时间待填',tableName(row.table)].join(' · ')+'：'+reason,{
            label:'定位到该场',run:()=>{filter=row.day;render();const tr=$('rows').querySelector('[data-index="'+index+'"]');tr.scrollIntoView({block:'center'});tr.querySelector('[aria-label="'+field+'"]').focus({preventScroll:true})}
        });
    }else if($('page-error').dataset.conflict){delete $('page-error').dataset.conflict;showPageError($('page-error'),'')}
    $('status').textContent=stale?'赛事已更新，请刷新后重新生成':changed?'设置已修改，请重新生成':first?errors.size+' 场排程有冲突':draft.length?'无排程冲突':'选择比赛日后生成预览';
    $('status').classList.toggle('has-conflict',!!first||changed||stale);
    $('locate-conflict').hidden=!first;
    $('locate-conflict').onclick=()=>{if(first){const [index,{field}]=first;filter=draft[index].day;render();const row=$('rows').querySelector('[data-index="'+index+'"]');row.scrollIntoView({block:'center'});row.querySelector('[aria-label="'+field+'"]').focus({preventScroll:true})}};
    $('save-count').textContent=draft.length+' 场待保存';
    $('save').disabled=!draft.length||busy||changed||stale||!!first;
    statistics();
}
async function save(){
    if($('save').disabled)return;
    busy=true;document.querySelector('main').inert=true;$('save').disabled=true;info('正在保存…');
    try{
        const response=await fetch('/api/events/'+encodeURIComponent(config.id)+'/',{method:'POST',headers:{
            'Content-Type':'application/json','X-CSRFToken':document.querySelector('[name=csrfmiddlewaretoken]').value
        },body:JSON.stringify({action:'batch-schedule',windMode:$('wind-mode').value,stageId:stage.id,revision:config.revision,rows:draft})});
        const result=await response.json();
        if(response.status===409){stale=true;throw Error('赛事已更新，当前草稿仍可查看。请刷新页面后重新生成。')}
        if(!response.ok)throw Error(result.error||'保存失败');
        const count=draft.length;
        stage.windMode=$('wind-mode').value;config.matches.push(...draft.map(r=>({...r,stage:stage.id,knownWind:stage.windMode==='fixed'})));config.revision=result.revision;
        draft=[];filter='';info('已保存 '+count+' 场赛程。');
    }catch(err){info(err.message,true)}finally{busy=false;document.querySelector('main').inert=false;render()}
}
options($('stage'),config.stages.map(s=>s.id),id=>config.stages.find(s=>s.id===id).name,config.stages[0]?.id);
$('wind-mode').onchange=()=>{
    if(draft.length&&!confirm('切换风位安排会清除当前预览，继续？')){
        $('wind-mode').value=$('wind-mode').value==='fixed'?'random':'fixed';return;
    }
    draft=[];changed=false;showWindMode();render();
};
$('stage').onchange=()=>{if(draft.length&&!confirm('切换阶段会清除当前草稿，继续？')){$('stage').value=stage.id;return}initializeStage()};
const picked = new Set();
const today = new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Shanghai'});
let month = new Date(today.slice(0,7)+'-01T12:00:00Z');
function calendar() {
    const prefix=month.toISOString().slice(0,7);
    $('month').textContent=month.getUTCFullYear()+' 年 '+(month.getUTCMonth()+1)+' 月';
    const grid=$('calendar-grid');grid.replaceChildren();
    for(const name of '一二三四五六日')grid.append(node('span',name));
    const offset=(month.getUTCDay()+6)%7;
    for(let i=0;i<offset;i++)grid.append(node('span'));
    const end=new Date(Date.UTC(month.getUTCFullYear(),month.getUTCMonth()+1,0)).getUTCDate();
    for(let i=1;i<=end;i++){
        const date=prefix+'-'+String(i).padStart(2,'0');
        const cell=button(i,()=>{
            if(picked.has(date))picked.delete(date);else picked.add(date);
            update();
        });
        function update(){
            cell.setAttribute('aria-pressed',String(days.has(date)||picked.has(date)));
            $('add-picked').textContent='添加所选日期（'+picked.size+'）';
            $('add-picked').disabled=!picked.size;
        }
        if(date===today)cell.setAttribute('aria-current','date');
        cell.disabled=days.has(date);cell.setAttribute('aria-label',date);update();grid.append(cell);
    }
}
for(const [id,step] of [['prev-month',-1],['next-month',1]])$(id).onclick=()=>{
    month.setUTCMonth(month.getUTCMonth()+step);calendar();
};
$('add-picked').onclick=()=>{
    picked.forEach(day=>days.add(day));picked.clear();paintDays();outdated();
};
calendar();
for(const id of ['appear','pair','spread'])$(id).onchange=outdated;
$('generate').onclick=generate;$('save').onclick=save;
$('swap-days').onclick=swapDaysDialog;
$('regenerate').onclick=generate;
$('validation-toggle').onclick=()=>{$('validation-details').open=!$('validation-details').open};
$('validation-details').ontoggle=()=>{$('validation-toggle').setAttribute('aria-expanded',String($('validation-details').open));$('validation-toggle').textContent=$('validation-details').open?'收起明细':'校验明细'};
$('wind-toggle').onclick=()=>{$('validation-details').open=true;$('wind-section').scrollIntoView({block:'nearest'})};
window.addEventListener('beforeunload',e=>{if(draft.length){e.preventDefault();e.returnValue=''}});
initializeStage();
