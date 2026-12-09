# -*- coding: utf-8 -*-
"""読み取りのみ（2026-12-09）: 枇杷島の朝・中・遅番の一覧と、ペーパー・時刻を含む項目を出す。"""
import json, re


def jload(v, fb):
    try:
        x = json.loads(v) if isinstance(v, str) else fb
        return fb if x is None else x
    except Exception:
        return fb


def report(kv):
    st = '枇杷島'
    for area in ('routine_asa', 'routine_hiru', 'routine_ban'):
        items = jload(kv.get('sdef_%s_customItems_%s' % (st, area)), [])
        hidden = set(jload(kv.get('sdef_%s_hiddenItems_%s' % (st, area)), []))
        print('==== %s (%d件) hidden=%s' % (area, len(items), sorted(hidden)))
        for n, c in enumerate(items):
            if not isinstance(c, dict):
                continue
            extra = {k: c[k] for k in c if k not in ('id', 'title', 'desc', 'section')}
            print('%2d %s%s | %s | sec=%s | %s | desc=%s' % (
                n, 'x ' if c.get('id') in hidden else '', c.get('id'), c.get('title'),
                c.get('section'), json.dumps(extra, ensure_ascii=False), c.get('desc') or ''))
    print('==== 枇杷島の項目でペーパー・時刻を含むもの')
    pat = re.compile(r'ペーパー|\d+時|\d+:\d\d')
    for k in sorted(kv):
        if not k.startswith('sdef_%s_' % st):
            continue
        v = kv[k]
        if isinstance(v, str) and pat.search(v):
            for c in jload(v, []) if v.startswith('[') else []:
                s = json.dumps(c, ensure_ascii=False)
                if pat.search(s):
                    print(k, s[:400])
            if not v.startswith('['):
                print(k, '(配列でない)', v[:300])
    print('==== 枇杷島の設定の鍵')
    for k in sorted(kv):
        if k.startswith('sdef_%s_' % st) and 'customItems' not in k:
            print(' ', k, len(kv[k] or ''))
