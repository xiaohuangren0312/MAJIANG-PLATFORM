// Read-only smoke test against a running development server with a populated team event.
// PLAYWRIGHT_CORE and CHROME_BIN may point to an isolated browser installation.
const assert = require('node:assert/strict');
const {chromium} = require(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const origin = 'http://127.0.0.1:' + Number(process.env.DEV_PORT || 8770);

async function check(browser) {
  const page = await browser.newPage({viewport:{width:320,height:870},locale:'zh-CN'});
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on('pageerror',error=>errors.push(error.message));
  page.on('response',response=>{
    if(response.url().includes('/assets/') && !response.ok())errors.push(response.url());
  });
  const {tournaments} = await (await page.request.get(origin+'/data.json')).json();
  const event = tournaments.findLast(t=>t.type==='team' && t.results.length && t.schedule.length && !t.historical);
  assert.ok(event,'The browser check needs a team event with published fixtures and results.');
  const route = async (key,args={},t=event)=>{
    await page.goto(origin+'/#'+key+'?'+new URLSearchParams({event:t.id,...args}));
    await page.waitForFunction(([name,id])=>document.body.dataset.publicPage===name &&
      document.querySelector('#event-select')?.value===id && !document.querySelector('#content[aria-busy]'),[key,t.id]);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),key+' overflows');
  };
  await route('home');
  assert.equal(await page.evaluate(()=>performance.getEntriesByType('resource')
    .some(r=>/view-(calendar|board|profile|result)\.js/.test(r.name))),false);
  // A slow first visit must not overwrite a later navigation to a cached page.
  let release;
  const paused = new Promise(resolve=>{release=resolve});
  await page.route('**/assets/view-calendar.js*', async request=>{
    await paused;
    await request.continue();
  }, {times:1});
  const requested = page.waitForRequest('**/assets/view-calendar.js*');
  await page.goto(origin+'/#schedule?event='+encodeURIComponent(event.id));
  await requested;
  await route('teams');
  const received = page.waitForResponse('**/assets/view-calendar.js*');
  release();
  await received;
  await page.waitForFunction(()=>loadedPages.has('calendar'));
  assert.equal(await page.evaluate(()=>document.body.dataset.publicPage),'teams');
  await route('schedule');
  const fixture = page.locator('[data-fixture-id]:visible').first();
  if(await fixture.count()){
    const active = fixture.locator('[data-lineup-mode][aria-hidden=false]');
    const mode = await active.getAttribute('data-lineup-mode');
    await fixture.locator('.fixture-view-toggle').click();
    assert.notEqual(await active.getAttribute('data-lineup-mode'),mode);
  }
  await route('results',{month:event.results[0].date.slice(0,7)});
  await page.locator('[data-result-card]:visible a[href^="#result?"]').first().click();
  const details = page.locator('.mobile-detail-toggle');
  await details.click();
  assert.equal(await details.getAttribute('aria-expanded'),'true');
  await page.locator('#content a[href^="#results?"]').first().click();
  await page.waitForSelector('[data-result-card]:focus');
  await route('teams');
  await page.locator('#all-team-trend').click();
  await page.locator('#close-score-trend').click();
  await route('players');
  await route('player',{id:event.players[0].id});
  await route('team',{id:event.teams[0].id});
  for(const t of tournaments.filter(t=>t.historical)) {
    await route('home',{},t);
    await route('teams',{},t);
    await route('players',{},t);
  }
  assert.deepEqual(errors,[]);
  console.log('Viewer page imports, mobile navigation, fixture, result return, trend and archived boards passed');
}

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_BIN || undefined});
  try{await check(browser)}finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
