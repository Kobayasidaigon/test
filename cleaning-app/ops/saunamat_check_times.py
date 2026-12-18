# -*- coding: utf-8 -*-
"""笠寺・枇杷島の朝・中・遅番に、時刻つきの「サウナマットチェック」を足す
（2026-12-18 daigoさん「サウナマットチェックはあるけど時間帯が決まっていないので
みんなやる時間が適当。時間指定でやれるようにしたい」。お客さんが使って新品が空になる
ことがあるので、たまりきる前に洗濯・乾燥を回すため）。

入れる場所: 各番の「サウナマット回収」(asa/hiru/ban_saunamat_pickup) のすぐ下に、
時刻の早い順。区分は書かない（題名の「サウナ」「マット」で回収と同じ「必須」に入る）。
ふつうのチェック（数の入力・写真なし）。

あわせて（daigoさん 2026-12-18「サウナマット回収は消そうか」）: 題名に「サウナマット回収」が
入っている *_saunamat_pickup を、その番の hiddenItems に足して隠す（項目・記録は残る。
戻すときは hiddenItems から id を外す）。笠寺 朝番の asa_saunamat_pickup は題名が
「シャワーマット回収」なので隠さない。

やらないこと:
  - いまある項目を消す・idを変える・並びを入れ替える
  - 記録（clean_ など）を触る
  - 同じidがもう入っていたら何も書かない（何度流しても増えない）
"""
import json

STORES = ['笠寺', '枇杷島']
ADDED_AT = '2026-12-18'
DESC = '新品の残りを確認。使用済みがたまっていたら洗濯・乾燥を回す'
# 番ごとの時刻（daigoさんが決めた時刻を入れる）
TIMES = {
    'routine_asa': ['11:00', '13:00'],
    'routine_hiru': ['15:00', '17:00'],
    'routine_ban': ['20:00', '22:00'],
}
PREFIX = {'routine_asa': 'asa', 'routine_hiru': 'hiru', 'routine_ban': 'ban'}


def jload(v, fb):
    if not isinstance(v, str):
        return fb
    try:
        x = json.loads(v)
        return fb if x is None else x
    except Exception:
        return fb


def rows_for(area):
    p = PREFIX[area]
    # ★ idは一度入れたら変えない（記録はこのidで結び付く）。時刻を後で直すときは題名だけ変える
    return [{'id': '%s_saunamat_check_%s' % (p, t.replace(':', '')),
             'title': 'サウナマットチェック（%s）' % t, 'desc': DESC} for t in TIMES[area]]


def build(kv):
    writes, rep = {}, {'added': [], 'same': []}
    for st in STORES:
        for area in TIMES:
            k = 'sdef_%s_customItems_%s' % (st, area)
            items = jload(kv.get(k), None)
            if not isinstance(items, list) or not items:
                raise SystemExit('::error::%s / %s の一覧が読めません' % (st, area))
            ids = [c.get('id') for c in items if isinstance(c, dict)]
            anchor = '%s_saunamat_pickup' % PREFIX[area]
            if anchor not in ids:
                raise SystemExit('::error::%s / %s に目印 %s がありません' % (st, area, anchor))
            hk = 'sdef_%s_hiddenItems_%s' % (st, area)
            hid = jload(kv.get(hk), [])
            if not isinstance(hid, list):
                raise SystemExit('::error::%s が読めません' % hk)
            a_item = items[ids.index(anchor)]
            if 'サウナマット回収' in str(a_item.get('title', '')) and anchor not in hid:
                writes[hk] = json.dumps(hid + [anchor], ensure_ascii=False)
                rep.setdefault('hidden', []).append((st, area, a_item.get('title')))
            new = [r for r in rows_for(area) if r['id'] not in ids]
            if not new:
                rep['same'].append((st, area))
                continue
            at = ids.index(anchor)
            # 前に入れた分が目印の下に続いていれば、その後ろに足す
            while at + 1 < len(items) and str(items[at + 1].get('id', '')).startswith(PREFIX[area] + '_saunamat_check_'):
                at += 1
            sec = items[ids.index(anchor)].get('section')
            add = [dict(r, section=sec, addedAt=ADDED_AT) for r in new]
            out = items[:at + 1] + add + items[at + 1:]
            nid = set(r['id'] for r in add)
            if [c.get('id') for c in out if c.get('id') not in nid] != ids:
                raise SystemExit('::error::%s / %s で並びが変わります。止めます' % (st, area))
            writes[k] = json.dumps(out, ensure_ascii=False)
            rep['added'].append((st, area, [r['title'] for r in add], len(items), len(out)))
    return writes, rep
