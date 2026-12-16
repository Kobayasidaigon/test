# -*- coding: utf-8 -*-
"""萩野通 朝番の「時計確認」を独立した行にして、時計のある場所を9か所並べる
（2026-12-16 daigoさんがサンプルAを選択。現場の要望「早番にあまり入らない人でも抜けがないように」）。

やること（萩野通の店舗別定義だけ）:
  1. エリア clock「時計確認」（隠しエリア）を customAreas の末尾へ
  2. clock の項目＝場所9か所（id は一度入れたら変えない。呼び方は後で題名だけ直せる）
  3. 朝番やることリストの「サウナ清掃」(routine_asa_v3_04) のすぐ下に
     「時計確認」(routine_asa_clock, link=clock, pri=must) を入れる
  4. 12/14 にサウナ3部屋の末尾へ足した sauna_clock を外す（記録はそのまま残る）
何度流しても同じ結果になる。
"""
import json

STORE = '萩野通'
TODAY = '2026-12-16'
AREA = {'key': 'clock', 'name': '時計確認', 'icon': 'calendar-clock', 'hidden': True}
SEC = '場所'
PLACES = [('clk_sauna_a', 'サウナ男A'), ('clk_sauna_b', 'サウナ男B'), ('clk_sauna_w', 'サウナ女'),
          ('clk_esthe1', 'エステ①'), ('clk_esthe2', 'エステ②'), ('clk_bijiririsu', 'ビジリリス'),
          ('clk_whitening', 'ホワイトニング'), ('clk_powder1', 'パウダールーム①'), ('clk_powder2', 'パウダールーム②')]
ROW_ID = 'routine_asa_clock'
AFTER = 'routine_asa_v3_04'
ROOMS = ['sauna_b1', 'sauna_b2', 'sauna_b3']
OLD = 'sauna_clock'


def jl(v):
    try:
        return json.loads(v) if isinstance(v, str) else None
    except Exception:
        return None


def k(name):
    return 'sdef_%s_%s' % (STORE, name)


def build(kv):
    writes, rep = {}, []

    areas = jl(kv.get(k('customAreas')))
    if not isinstance(areas, list) or not areas:
        raise SystemExit('::error::customAreas が読めません')
    if any(isinstance(a, dict) and a.get('key') == AREA['key'] for a in areas):
        rep.append('エリア clock はもうある')
    else:
        writes[k('customAreas')] = json.dumps(areas + [AREA], ensure_ascii=False)
        rep.append('エリア clock を足す（%d → %d）' % (len(areas), len(areas) + 1))

    items = [{'id': i, 'title': t, 'desc': '', 'section': SEC, 'addedAt': TODAY} for i, t in PLACES]
    cur = jl(kv.get(k('customItems_clock')))
    if cur is None:
        writes[k('customItems_clock')] = json.dumps(items, ensure_ascii=False)
        rep.append('clock の場所 %d か所を入れる' % len(items))
    else:
        rep.append('clock の項目はもうある（%d 件、触らない）' % len(cur))
    if jl(kv.get(k('customSections_clock'))) is None:
        writes[k('customSections_clock')] = json.dumps([SEC], ensure_ascii=False)

    rk = k('customItems_routine_asa')
    rows = jl(kv.get(rk))
    if not isinstance(rows, list) or not rows:
        raise SystemExit('::error::朝番の一覧が読めません')
    ids = [r.get('id') for r in rows if isinstance(r, dict)]
    if ROW_ID in ids:
        rep.append('朝番の時計確認はもうある')
    else:
        if ids.count(AFTER) != 1:
            raise SystemExit('::error::朝番に %s が %d 件' % (AFTER, ids.count(AFTER)))
        n = ids.index(AFTER)
        base = rows[n]
        if 'サウナ' not in (base.get('title') or ''):
            raise SystemExit('::error::%s の題名がサウナ清掃ではありません: %s' % (AFTER, base.get('title')))
        row = {'id': ROW_ID, 'section': base.get('section'), 'title': '時計確認',
               'desc': '時計が動いているか・ずれていないか。ずれていたら時間を直す',
               'link': 'clock', 'pri': 'must', 'addedAt': TODAY}
        out = rows[:n + 1] + [row] + rows[n + 1:]
        assert [r.get('id') for r in out if r is not row] == ids
        writes[rk] = json.dumps(out, ensure_ascii=False)
        rep.append('朝番 %d 行目（サウナ清掃）の下に時計確認（%d → %d 行）' % (n + 1, len(rows), len(out)))

    for area in ROOMS:
        ak = k('customItems_' + area)
        its = jl(kv.get(ak))
        if not isinstance(its, list) or not its:
            raise SystemExit('::error::%s が読めません' % ak)
        keep = [c for c in its if not (isinstance(c, dict) and c.get('id') == OLD)]
        if len(keep) != len(its):
            writes[ak] = json.dumps(keep, ensure_ascii=False)
            rep.append('%s から sauna_clock を外す（%d → %d）' % (area, len(its), len(keep)))
        else:
            rep.append('%s に sauna_clock は無い' % area)
    return writes, rep
