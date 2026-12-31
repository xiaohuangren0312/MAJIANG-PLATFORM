(() => {
  'use strict';
  const entities = {'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'};
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => entities[c]);
  const byId = id => document.getElementById(id);
  const one = (selector, root = document) => root.querySelector(selector);
  const csrf = () => document.cookie.split('; ').find(s => s.startsWith((window.HQL_BRAND?.csrfCookie || 'csrftoken')+'='))?.split('=')[1] || '';
  const fmt = n => n == null ? '未记录' : (n > 0 ? '+' : '') + (n/10).toFixed(1);
  const pct = n => n == null ? '—' : (n*100).toFixed(1)+'%';
  const cl = n => n >= 0 ? 'positive' : 'negative';
  function dateLabel(date) {
    if (!date) return '';
    const d = new Date(date+'T12:00:00');
    return Number.isNaN(+d) ? String(date) : (d.getMonth()+1)+'月'+d.getDate()+'日 周'+'日一二三四五六'[d.getDay()];
  }
  function button(label, action, options={}) {
    return '<button type="button" class="ui-button'+(options.primary?' ui-primary':'')+'" data-action="'+esc(action)+'"'+(options.disabled?' disabled':'')+'>'+esc(label)+'</button>';
  }
  window.HqlUI = Object.freeze({esc,byId,one,csrf,fmt,pct,cl,dateLabel,button});
})();
