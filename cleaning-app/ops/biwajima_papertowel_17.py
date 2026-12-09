# -*- coding: utf-8 -*-
"""枇杷島 中番に「ペーパータオル清掃」（17:00〜）を足す（2026-12-09、daigoさん
「枇杷島の17時にペーパータオル清掃を追加してほしいです」）。

入れる場所: 枇杷島 中番（customItems_routine_hiru、14〜19時）の
「ゴルフブースB清掃」(routine_hiru_v3_08、説明 15:00〜) のすぐ下。
区分は pri:'time'（決まった時間）。付けないと題名の「ペーパー」で「必須」に入り、
途中に必須の見出しがもう1つ出てしまう。ふつうのチェック（数・写真なし）。

やらないこと: 他の店舗・他の番、いまある項目の変更・並べ替え、記録（clean_）。
同じidがもう入っていたら何も書かない。
"""
import json

STORE = '枇杷島'
AREA = 'routine_hiru'
ANCHOR = 'routine_hiru_v3_08'
ROW = {'id': 'hiru_papertowel_17', 'title': 'ペーパータオル清掃', 'desc': '17:00〜',
       'pri': 'time', 'addedAt': '2026-12-09'}   # ★ idは一度入れたら変えない


def build(kv):
    k = 'sdef_%s_customItems_%s' % (STORE, AREA)
    items = json.loads(kv.get(k) or 'null')
    if not isinstance(items, list) or not items:
        raise SystemExit('::error::%s の一覧が読めません' % k)
    ids = [c.get('id') for c in items if isinstance(c, dict)]
    if ROW['id'] in ids:
        return {}, {'same': ROW['id']}
    if ANCHOR not in ids:
        raise SystemExit('::error::目印 %s がありません' % ANCHOR)
    at = next(n for n, c in enumerate(items) if isinstance(c, dict) and c.get('id') == ANCHOR)
    row = dict(ROW, section=items[at].get('section'))
    out = items[:at + 1] + [row] + items[at + 1:]
    assert [c.get('id') for c in out if c.get('id') != ROW['id']] == ids
    return {k: json.dumps(out, ensure_ascii=False)}, {
        'added': (STORE, '中番', '「%s」の下' % items[at].get('title'), at + 1, len(items), len(out))}
