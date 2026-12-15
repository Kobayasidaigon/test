// 画面サンプル: 萩野通 朝番の「時計確認」に場所を入れる（daigoさん 2026-12-15）
//  A（おすすめ）: 時計確認をサウナから出して独立した行にし、開くと9か所が並ぶ
//  B: サウナ3部屋の時計確認はそのまま、残り6か所を別の行にする
// 本番データには触らない（手元のサーバーに試しのデータを入れて撮るだけ）。
const BASE = 'http://localhost:3999';
const put = (k, v) => fetch(BASE + '/api/state/' + encodeURIComponent(k), {
  method: 'PUT', headers: { 'Content-Type': 'text/plain; charset=utf-8' }, body: v });
const S = '萩野通', STAFF = '試験 太郎';
const TODAY = new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10);
const OUT = process.env.OUT || 'tests/out';
const MODE = process.env.MODE || 'A';
const SEC = 'やることリスト（上から順に）';
const ROOMS = [['sauna_b1', 'サウナ男A'], ['sauna_b2', 'サウナ男B'], ['sauna_b3', 'サウナ女']];
const SAUNA_ITEMS = [['bench', 'サウナ室のベンチ・床の清掃'], ['heater', 'ヒーター・サウナストーンまわりの確認'],
  ['vent', 'においの対応'], ['sauna_shoerack', '靴置きの清掃'], ['sauna_amenity3', 'シャワー3点セットの補充']];
const PLACES_ALL = [['clk_sauna_a', 'サウナ男A'], ['clk_sauna_b', 'サウナ男B'], ['clk_sauna_w', 'サウナ女'],
  ['clk_esthe1', 'エステ①'], ['clk_esthe2', 'エステ②'], ['clk_bijiririsu', 'ビジリリス'],
  ['clk_whitening', 'ホワイトニング'], ['clk_powder1', 'パウダールーム①'], ['clk_powder2', 'パウダールーム②']];
const PLACES = MODE === 'A' ? PLACES_ALL : PLACES_ALL.slice(3);

(async () => {
  await put('staffRoster', JSON.stringify({ '枇杷島': [STAFF], '笠寺': [STAFF], '萩野通': [STAFF] }));
  await put('sdef_' + S + '_customAreas', JSON.stringify([
    ...ROOMS.map(([k, n]) => ({ key: k, name: n, icon: 'flame', hidden: true })),
    { key: 'clock', name: '時計確認', icon: 'clock', hidden: true }]));
  for (const [k, n] of ROOMS) {
    const items = SAUNA_ITEMS.map(([id, t]) => ({ id, title: t, desc: '', section: n }));
    if (MODE === 'B') items.push({ id: 'sauna_clock', title: '時計確認', desc: '時計が動いているか確認。ずれていたら時間を直す', section: n, addedAt: '2026-12-14' });
    await put('sdef_' + S + '_customItems_' + k, JSON.stringify(items));
    await put('sdef_' + S + '_customSections_' + k, JSON.stringify([n]));
  }
  await put('sdef_' + S + '_customItems_clock', JSON.stringify(
    PLACES.map(([id, t]) => ({ id, title: t, desc: '', section: '場所', addedAt: TODAY }))));
  await put('sdef_' + S + '_customSections_clock', JSON.stringify(['場所']));
  await put('sdef_' + S + '_customItems_routine_asa', JSON.stringify([
    { id: 'routine_asa_v3_01', section: SEC, title: 'サウナ電源・開錠', desc: '※絶対最初にやる', link: '' },
    { id: 'routine_asa_v3_04', section: SEC, title: 'サウナ清掃', link: 'sauna_b1,sauna_b2,sauna_b3', linkTabs: true },
    { id: 'routine_asa_clock', section: SEC, title: MODE === 'A' ? '時計確認' : '時計確認（サウナ以外）',
      desc: '時計が動いているか・ずれていないか。ずれていたら時間を直す', link: 'clock', addedAt: TODAY, pri: 'must' },
    { id: 'routine_asa_v3_05', section: SEC, title: 'シャワー清掃', desc: 'マット・排水溝ネットの交換も', link: '' },
  ]));

  // 昨日まではやってある形にして、赤枠（明日通知）が出ないようにする
  const D1 = new Date(Date.now() + 9 * 3600000 - 86400000).toISOString().slice(0, 10);
  const rec = ids => JSON.stringify(Object.fromEntries(ids.map(i => [i, { staff: STAFF, time: '10:00', ts: D1 + ' 10:00' }])));
  const K = a => 'clean_' + S + '_' + STAFF + '_' + a + '_' + D1;
  for (const [k] of ROOMS) await put(K(k + '@routine_asa'), rec(SAUNA_ITEMS.map(x => x[0]).concat(MODE === 'B' ? ['sauna_clock'] : [])));
  await put(K('clock@routine_asa'), rec(PLACES.map(p => p[0])));
  await put(K('routine_asa'), rec(['routine_asa_v3_01', 'routine_asa_v3_05']));

  const { chromium } = require('playwright');
  const b = await chromium.launch();
  const pg = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const errs = [];
  pg.on('pageerror', e => errs.push(String(e)));
  await pg.goto(BASE + '/');
  await pg.evaluate(({ S, STAFF, TODAY }) => {
    localStorage.setItem('currentStore', S);
    localStorage.setItem('storeAuthed_' + S, '1');
    localStorage.setItem('currentStaff', STAFF);
    localStorage.setItem('currentStaffDay', TODAY);
    localStorage.setItem('currentArea', 'routine_asa');
  }, { S, STAFF, TODAY });
  await pg.goto(BASE + '/');
  await pg.waitForFunction(() => typeof window.render === 'function', null, { timeout: 30000 });
  await pg.waitForTimeout(1500);
  await pg.evaluate(() => { const m = {}; saveProofRates(m); currentArea = 'routine_asa'; render(); });
  await pg.waitForTimeout(300);
  // 閉じた一覧
  await pg.screenshot({ path: OUT + '/clock-' + MODE + '-list.png' });
  // 時計確認を開く
  await pg.evaluate(() => { routineExpanded.add('routine_asa_clock'); render(); });
  await pg.waitForTimeout(300);
  // 2か所だけチェック済みにして見え方を出す
  for (const id of ['clk_sauna_a', 'clk_esthe1'].filter(i => PLACES.some(p => p[0] === i))) {
    await pg.click('.rt-child[data-id="' + id + '"]');
    await pg.waitForTimeout(250);
  }
  await pg.locator('.rt-row[data-id="routine_asa_clock"], [data-id="routine_asa_clock"]').first().scrollIntoViewIfNeeded();
  await pg.evaluate(() => {
    const el = document.querySelector('[data-id="routine_asa_clock"]');
    if (el) window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 220);
  });
  await pg.waitForTimeout(300);
  await pg.screenshot({ path: OUT + '/clock-' + MODE + '-open.png' });
  if (MODE === 'B') {
    await pg.evaluate(() => { routineExpanded.clear(); routineExpanded.add('routine_asa_v3_04'); render(); });
    await pg.waitForTimeout(300);
    await pg.screenshot({ path: OUT + '/clock-B-sauna.png', fullPage: false });
  }
  console.log('errors:', errs.length ? errs.join(' | ') : 'なし');
  await b.close();
})().catch(e => { console.log('例外 ' + e); process.exit(1); });
