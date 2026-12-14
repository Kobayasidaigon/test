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
