// Browser-only venue replay. Training configs and parent messages stay in this context.
// The public event endpoint and all displayed competition data come from development.
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const base='http://127.0.0.1:'+Number(process.env.DEV_PORT || 8770);
const rows=(...ids)=>ids.map((id,i)=>({id,x:0,y:i*100,w:12,h:100}));
const grid=(key)=>'.venue-grid[data-layout-page="'+key+'"]';
async function check(browser){
  const page=await browser.newPage({viewport:{width:1440,height:960},locale:'zh-CN'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(6000);
  const {tournaments}=await (await page.request.get(base+'/data.json')).json();
  const event=tournaments.findLast(t=>t.type==='team'&&t.results?.length&&!t.historical);
  assert.ok(event,'A team event with public scores is required');
  let state={},calls=0;
  await page.route('**/home-layout.json',request=>{
    calls++;
    return state===null?request.fulfill({status:503}):request.fulfill({json:state});
  });
  const go=async key=>{
    await page.goto(base+'/#'+key+'?event='+event.id);
    await page.waitForFunction(name=>document.body.dataset.publicPage===name,key);
  };
  const refresh=()=>page.evaluate(()=>window.HqlVenue.refresh());
  await go('home');
  await refresh();
  assert.equal(await page.locator('.venue-grid').count(),0);
  state={home:{version:1,layout:{desktop:rows('results','ranking','spotlight')}}};
  await page.waitForSelector(grid('home'));
  assert.ok(calls>=2);
  assert.equal(await page.locator('.grid-stack-item').count(),3);
  assert.ok(await page.locator('[data-zone=spotlight] .viewer-spotlight').isVisible());
  const handle=await page.locator(grid('home')).elementHandle();
  state.home.version++;
  await refresh();
  assert.ok(await handle.evaluate(node=>node.isConnected),'same layout must not redraw');
  state=null;
  await refresh();
  assert.ok(await handle.evaluate(node=>node.isConnected),'HTTP failure must keep the published layout');
  state={home:{version:1,layout:{desktop:rows('ranking')}}};
  await refresh();
  assert.ok(await handle.evaluate(node=>node.isConnected),'outdated revision applied');
  state.home.version=3;
  await page.evaluate(()=>{
    const node=document.createElement('section');
    node.id='test-playback';
    node.className='event-highlights';
    node.append(document.createElement('video'));
    document.body.append(node);
  });
  await refresh();
  assert.ok(await handle.evaluate(node=>node.isConnected),'video interrupted');
  await page.evaluate(()=>document.getElementById('test-playback').remove());
  await refresh();
  assert.equal(await page.locator('.grid-stack-item').count(),1);
  await page.setViewportSize({width:320,height:870});
  await page.waitForSelector('.venue-grid',{state:'detached'});
  assert.equal(await page.locator('.viewer-home-columns:visible').count(),1);
  await page.setViewportSize({width:1440,height:960});
  await page.waitForSelector(grid('home'));
  state.header={version:1,layout:{desktop:rows('navigation','context','banner')}};
  state.teams={version:1,layout:{desktop:rows('leader','standings')}};
  await refresh();
  await go('teams');
  await page.waitForSelector(grid('teams')+' .leader-banner');
  assert.ok(await page.locator('.context-bar #event-select').isVisible());
  assert.equal(await page.locator('#event-select').count(),1);
  await go('players');
  assert.ok(await page.locator('.context-bar #event-select').isVisible());
  state.header={version:2,layout:{}};
  await refresh();
  assert.ok(await page.locator('.compact-event-heading #event-select').isVisible());
  await go('teams');
  assert.ok(await page.locator('.context-bar #event-select').isVisible());
  state.teams={version:2,layout:{}};
  await refresh();
  assert.ok(await page.locator('.compact-event-heading #event-select').isVisible());
  await go('home');
  await page.waitForSelector(grid('home'));
  assert.deepEqual(errors,[]);
  console.log('Venue revalidation, unchanged/failed/stale updates, playback, breakpoint and header switching passed.');
}
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||undefined});
  try{await check(browser)}finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
