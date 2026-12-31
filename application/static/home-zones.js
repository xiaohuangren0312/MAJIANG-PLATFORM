(() => {
  'use strict';
  const sections = {
    focus: () => competitionFocus(tournament),
    schedule: () => homeNextMatchDay(),
    results() {
      const latest = sortedResults().slice(0, 4);
      return `<section><div class="section-head"><h2>最近赛果</h2><a href="${href('results')}">完整赛果 →</a></div><div class="match-grid">${latest.map(resultCard).join('')||empty('等待首场赛果')}</div></section>`;
    },
    ranking: () => `<section><div class="section-head"><h2>${teamBoardContext(tournament).finished?'最终排名':'实时排行'}</h2><a href="${href(tournament.type==='team'?'teams':'players')}">完整榜单 →</a></div>${viewerRanking()}</section>`,
    spotlight() {
      const leader = getStats('player').find(r => r.games > 0);
      return `<section class="viewer-spotlight"><div class="section-head"><h2>选手聚焦</h2><a href="${href('players')}">所有选手 →</a></div>${leader?`<a class="viewer-spotlight-person" href="${href('player',{id:leader.id})}"><div class="spotlight-identity">${avatar(leader.id)}<div><h3>${esc(leader.name)}</h3><p>${esc(team(player(leader.id)?.teamId)?.name||'')}</p></div></div><div class="viewer-spotlight-stats"><span class="spotlight-total"><strong class="${cl(leader.total)}">${fmt(leader.total)}</strong>累计 PT</span><span><strong>${leader.games}</strong>场数</span><span><strong>${fixed(leader.avgRank)}</strong>平均顺位</span><span class="spotlight-placements" title="依次为一、二、三、四位次数"><strong>${leader.places.map(n=>`<i>${Number.isInteger(n)?n:n.toFixed(2)}</i>`).join('-')}</strong>顺位数</span></div></a>`:empty('等待首场成绩')}</section>`;
    }
  };

  function renderHome() {
    if (tournament.historical) return historyHome();
    const {focus, schedule, results, ranking, spotlight} = sections;
    $('content').innerHTML = focus()+schedule()+
      `<div class="viewer-home-columns">${results()}<aside>${ranking()}${spotlight()}</aside></div>`;
  }

  window.HqlHome = {render:renderHome};
})();
