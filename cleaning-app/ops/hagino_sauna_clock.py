# -*- coding: utf-8 -*-
"""萩野通のサウナ清掃に「時計確認」を足す（2026-12-14、daigoさん
「萩野通のサウナ清掃のところに時計確認を追加して」）。

まず probe() で萩野通のサウナまわりの行・エリアを読み取りのみで見る。
"""
import json


def jl(v):
    try:
        return json.loads(v) if isinstance(v, str) else None
    except Exception:
        return None


def probe(kv):
    out = []
    for k in sorted(kv):
        if not k.startswith('sdef_萩野通_'):
            continue
        v = jl(kv[k])
        if 'sauna' in k:
            out.append('== %s: %s' % (k, json.dumps(v, ensure_ascii=False)[:3000]))
            continue
        if isinstance(v, list):
            for n, c in enumerate(v):
                if isinstance(c, dict) and ('サウナ' in json.dumps(c, ensure_ascii=False) or 'sauna' in json.dumps(c)):
                    out.append('%s [%d/%d] %s' % (k, n, len(v), json.dumps(c, ensure_ascii=False)))
    for k in ('customItems_sauna', 'areas', 'sdef_萩野通_areas'):
        if k in kv:
            out.append('== %s: %s' % (k, str(kv[k])[:3000]))
    keys = sorted(k for k in kv if k.startswith('sdef_萩野通_'))
    out.append('萩野通の鍵: ' + ', '.join(keys))
    return '\n'.join(out)


# 読み取りの結果（2026-12-14）: 萩野通 朝番「サウナ清掃」(routine_asa_v3_04) は
# link=sauna_b1,sauna_b2,sauna_b3（サウナ男A／男B／女の3部屋、タブで切り替え）。
# 3部屋とも同じidの10項目（bench / heater / … / sauna_amenity3）が並ぶので、
# 「時計確認」も同じidで3部屋の末尾に足す。
# 昔の共通エリア sauna の「時計の確認」(meter) は隠してあり、記録の混ざりを
# 避けるため id は新しく sauna_clock にする。
STORE = '萩野通'
ROOMS = ['sauna_b1', 'sauna_b2', 'sauna_b3']
ROW = {'id': 'sauna_clock', 'title': '時計確認',
       'desc': '時計が動いているか確認。ずれていたら時間を直す',
       'addedAt': '2026-12-14'}   # ★ idは一度入れたら変えない


def build(kv):
    writes, rep = {}, {'added': [], 'same': []}
    for area in ROOMS:
        k = 'sdef_%s_customItems_%s' % (STORE, area)
        items = jl(kv.get(k))
        if not isinstance(items, list) or not items:
            raise SystemExit('::error::%s の一覧が読めません' % k)
        ids = [c.get('id') for c in items if isinstance(c, dict)]
        if ROW['id'] in ids:
            rep['same'].append(area)
            continue
        secs = sorted(set(c.get('section') for c in items if isinstance(c, dict)))
        if len(secs) != 1:
            raise SystemExit('::error::%s の区分が1つに決まりません %s' % (area, secs))
        hid = jl(kv.get('sdef_%s_hiddenItems_%s' % (STORE, area))) or []
        if ROW['id'] in hid:
            raise SystemExit('::error::%s で %s が隠されています' % (area, ROW['id']))
        out = items + [dict(ROW, section=secs[0])]
        assert [c.get('id') for c in out[:-1]] == ids
        writes[k] = json.dumps(out, ensure_ascii=False)
        rep['added'].append((area, secs[0], len(items), len(out)))
    return writes, rep
