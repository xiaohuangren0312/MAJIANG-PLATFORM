"""Read-only public team standings audit. Feed the public data.json through stdin."""
from datetime import datetime, timezone, timedelta
import json
import sys


def label(value):
    return str(value).replace('|', '／').replace('\n', ' ')


def audit(t):
    stages = t['stages']
    stats = t['statistics']
    snapshots = {x['name']: x['rows'] for x in t.get('snapshots', [])}
    historical = bool(t.get('historical') or t.get('archived'))
    issues, transitions, final, previous = [], [], [], {}
    verified = 0
    for i, stage in enumerate(stages):
        name = stage['name']
        rows = stats[stage['id']]['competitive']['team']
        ids = {r['id'] for r in rows}
        if len(ids) != len(rows) or not ids:
            issues.append(name + '榜单为空或有重复队伍')
        if i:
            source = stages[i-1]
            count = source.get('advanceCount', 0)
            actual = source.get('advancedIds')
            if actual is not None and set(actual) != ids:
                issues.append(name + '参赛队与已确认名单不同')
            if not count:
                issues.append(source['name'] + ('未设名额，已有结算名单' if actual else '缺名额及结算名单'))
            quota = count or len(ids)
            top = {k for k, r in previous.items() if r['rank'] <= quota and r.get('games', 0)}
            if ids != top:
                issues.append(name + '未按排名连续晋级，请复核特殊名单')
                transitions.append('名单另核')
            elif ids:
                line = min(previous[k]['total'] for k in ids)
                transitions.append(f'{len(ids)} 队（{line/10:+.1f} PT）')
            for r in rows:
                prior = previous.get(r['id'])
                if not prior or r.get('carry') is None:
                    issues.append(name + r['name'] + '缺上阶段或带入记录')
                elif r['carry'] != (prior['total'] + 1) // 2:
                    issues.append(name + r['name'] + '带入不符合折半向上取整，需核对实际规则或手调')
                else:
                    verified += 1
        source_rows = snapshots.get(name, [])
        original = {x['name']: x for x in source_rows}
        if historical and (not original or len(original) != len(rows)):
            issues.append(name + '快照缺失或队数不同')
        for r in rows:
            if r['rank'] != 1 + sum(x['total'] > r['total'] for x in rows):
                issues.append(name + r['name'] + '名次异常')
            if r.get('carry') is None or r.get('raw') is None or r['carry'] + r['raw'] != r['total']:
                issues.append(name + r['name'] + '总分与净分加带入不符或缺数据')
            if original:
                ref = original.get(r['name'])
                if not ref or ref['total'] != r['total'] or (i and ref.get('carry') != r.get('carry')):
                    issues.append(name + r['name'] + '与快照记录不同或缺失')
        final = sorted(rows, key=lambda r: -r['total']) + [r for r in final if r['id'] not in ids]
        previous = {r['id']:r for r in rows}
    if {r['id'] for r in final} != {r['id'] for r in t['teams']}:
        issues.append('合并排名未覆盖全部队伍')
    if stages and stages[-1].get('advanceCount') and not stages[-1].get('advancedIds'):
        issues.append('末阶段仍有晋级名额')
    return transitions, verified, final, issues


def main(data):
    stamp = datetime.now(timezone(timedelta(hours=8))).strftime('%Y-%m-%d %H:%M')
    print('# 欢雀楼联赛 · 公开队伍榜核对\n')
    print(f'核对时间 {stamp}（北京时间）。来源为 [生产公开榜单](https://hqlmajiang.com/data.json)，只读。\n')
    print('| 赛季 | 各次晋级及末位分数 | 折半带入相符 | 待核事项 |')
    print('|---|---|---:|---|')
    summaries = []
    for t in data['tournaments']:
        if t['type'] != 'team':
            continue
        lines, verified, final, issues = audit(t)
        season = label(t['season'])
        print('|', season, '|', ' → '.join(lines), '|', verified, '|', label('；'.join(issues) or '无'), '|')
        status = '最终' if t.get('archived') or t.get('historical') else '当前，未完赛'
        summaries.append(f"**{season}（{status}）**　" + '、'.join(label(r['name']) for r in final))
    print('\n## 按止步阶段、阶段竞技分排序\n')
    print('\n\n'.join(summaries))
    print('\n## 核对范围\n')
    print('- 检查各阶段排名、总分与带入、晋级名单和最终排名覆盖。已归档赛季以公开快照核对各队的分数及带入。')
    print('- 缺少晋级名额与正式名单时，以后续实际参赛队伍反核排名，仅作线索，不推定历史规则。带入按折半向上取整至 0.1 PT 交叉检查。')
    print('- 部分历史场次只有队伍汇总，无法逐局复算。公开快照和榜单可能同源，未比对外部原始记分单。')


if __name__ == '__main__':
    main(json.load(sys.stdin))
