// 今日やらないと翌日のLINE「やってね」通知に載る行に赤い枠（daigoさん 2026-12-04）
//  ・通知と同じ数え方（その日を含めて3回以上空いたら通知）→ 今の時点で2回以上空いている所に枠
//  ・連動の行は中の項目が1つでも当たれば枠。開くと当たった項目にも枠
//  ・昨日やった所・今日やった所・通知に載せない項目（在庫管理システム入力）には出さない
//  ・前の番から引き継いだ連動行（同じ名前の行が前の番にもある）には出さない
//  ・編集中・過去の日を見ているときは出さない
const BASE = 'http://localhost:3999';
let pass = 0, fail = 0;
const check = (name, ok, extra) => {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (extra !== undefined ? ' : ' + extra : ''));
  if (ok) pass++; else fail++;
};
const put = (k, v) => fetch(BASE + '/api/state/' + encodeURIComponent(k), {
  method: 'PUT', headers: { 'Content-Type': 'text/plain; charset=utf-8' }, body: v });
const S = '枇杷島', STAFF = '試験 太郎';
const DAY = 86400000;
const ymd = t => new Date(t + 9 * 3600000).toISOString().slice(0, 10);
const TODAY = ymd(Date.now()), D1 = ymd(Date.now() - DAY), D2 = ymd(Date.now() - 2 * DAY), D3 = ymd(Date.now() - 3 * DAY);
const rec = (ids, d) => JSON.stringify(Object.fromEntries(ids.map(i => [i, { staff: STAFF, time: '10:00', ts: d + ' 10:00' }])));
const fs = require('fs');
const OUT = process.env.OUT || 'tests/out';
const AREAS = [['shower_b1', 'シャワー男1'], ['shower_b2', 'シャワー男2'], ['toilet_m', 'トイレ'],
  ['floor_x', 'フロア'], ['machine_x', 'マシン'], ['sauna_x', 'サウナ']];
const it = (id, title, sec, extra) => Object.assign({ id, title, desc: '', section: sec }, extra || {});
const SEC = 'やることリスト（上から順に）';

(async () => {
  await put('staffRoster', JSON.stringify({ '枇杷島': [STAFF], '笠寺': [STAFF], '萩野通': [STAFF] }));
  await put('sdef_' + S + '_customAreas', JSON.stringify(AREAS.map(([k, n]) => ({ key: k, name: n, icon: 'shower-head', hidden: true }))));
  for (const [k, n] of AREAS) {
    await put('sdef_' + S + '_customItems_' + k, JSON.stringify([it('a', n + 'の床', n), it('b', n + 'の拭き上げ', n)]));
    await put('sdef_' + S + '_customSections_' + k, JSON.stringify([n]));
  }
  await put('sdef_' + S + '_customItems_routine_asa', JSON.stringify([
    it('r_kin', '金種表の確認', SEC),
    it('r_sauna', 'サウナ清掃', SEC, { link: 'sauna_x' }),
    it('r_shower', 'シャワー清掃', SEC, { link: 'shower_b1,shower_b2' }),
    it('r_toilet', 'トイレ清掃', SEC, { link: 'toilet_m' }),
    it('r_floor', 'フロア清掃', SEC, { link: 'floor_x' }),
    it('r_mach', 'マシン清掃', SEC, { link: 'machine_x' }),
    it('r_trash', '施設内のゴミ回収', SEC),
    it('r_towel', '在庫管理システム入力', SEC),
  ]));
  await put('sdef_' + S + '_customItems_routine_hiru', JSON.stringify([
    it('h_shower', 'シャワー清掃', SEC, { link: 'shower_b1,shower_b2' }),
    it('h_mop', 'モップの掃除', SEC),
    it('h_vac', '掃除機のゴミ捨て', SEC),
    it('h_plain', '受付カウンター拭き', SEC),
  ]));
  await put('sdef_' + S + '_customItems_routine_ban', JSON.stringify([
    it('b_mop', 'モップの掃除', SEC),
    it('b_vac', '掃除機のゴミ捨て', SEC),
  ]));
  const K = (a, d) => 'clean_' + S + '_' + STAFF + '_' + a + '_' + d;
  await put(K('sauna_x@routine_asa', TODAY), rec(['a', 'b'], TODAY));
  await put(K('routine_asa', TODAY), rec(['r_kin'], TODAY));
  await put(K('shower_b1@routine_asa', D1), rec(['a', 'b'], D1));
  await put(K('shower_b2@routine_asa', D1), rec(['b'], D1));
  await put(K('shower_b2@routine_asa', D2), rec(['a'], D2));       // 2日空き → 明日通知
  await put(K('toilet_m@routine_asa', D1), rec(['a', 'b'], D1));
  await put(K('floor_x@routine_asa', D3), rec(['a', 'b'], D3));     // 3日空き → もう通知に載る
  await put(K('machine_x@routine_asa', D1), rec(['a', 'b'], D1));
  await put(K('routine_asa', D2), rec(['r_trash'], D2));             // 2日空き → 明日通知
  // モップの掃除: 中番は2日前が最後だが、今日の遅番がやった → 中番も済み扱い（daigoさん 2026-12-04）
  await put(K('routine_hiru', D2), rec(['h_mop', 'h_vac', 'h_plain'], D2));
  await put(K('routine_ban', TODAY), rec(['b_mop'], TODAY));
  // 掃除機のゴミ捨て: どの番も2日前が最後 → 中番に枠
  // 在庫管理システム入力は記録なしだが通知に載せない項目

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
  await pg.evaluate(() => { currentArea = 'routine_asa'; render(); });
  await pg.waitForTimeout(300);

  const red = async () => (await pg.locator('.rt-row.rt-notify').evaluateAll(els => els.map(e => e.dataset.id))).sort().join(',');
  check('赤い枠はシャワー・フロア・ゴミ回収だけ', await red() === 'r_floor,r_shower,r_trash', await red());
  check('赤い枠の行に「明日通知」', await pg.locator('.rt-row.rt-notify .notify-tag').count() === 3);
  check('ほかの行に「明日通知」は無い', await pg.locator('.notify-tag').count() === 3);
  await pg.screenshot({ path: OUT + '/notify-routine.png', fullPage: true });

  await pg.evaluate(() => { routineExpanded.add('r_shower'); render(); });
  await pg.waitForTimeout(300);
  const kids = await pg.locator('.rt-child.rt-notify').evaluateAll(els => els.map(e => e.dataset.area + ':' + e.dataset.id));
  check('開くと空いている項目だけ赤い枠', kids.length === 1 && /^shower_b2/.test(kids[0]) && /:a$/.test(kids[0]), kids.join(','));
  await pg.locator('.rt-row[data-id="r_shower"]').scrollIntoViewIfNeeded();
  await pg.screenshot({ path: OUT + '/notify-open.png', fullPage: true });

  await pg.evaluate(() => { currentArea = 'routine_hiru'; render(); });
  await pg.waitForTimeout(300);
  const hred = (await pg.locator('.rt-row.rt-notify').evaluateAll(els => els.map(e => e.dataset.id))).sort().join(',');
  check('中番: 引き継ぎのシャワーと、遅番がやったモップの掃除には出ない。ゴミ捨て・カウンターには出る', hred === 'h_plain,h_vac', hred);
  await pg.screenshot({ path: OUT + '/notify-hiru.png', fullPage: true });

  await pg.evaluate(() => { currentArea = 'routine_asa'; routineEditMode = true; render(); });
  await pg.waitForTimeout(200);
  check('編集中は出さない', await pg.locator('.rt-notify, .notify-tag').count() === 0);
  await pg.evaluate(D => { routineEditMode = false; dateInput.value = D; render(); }, D1);
  await pg.waitForTimeout(400);
  check('過去の日を見ているときは出さない', await pg.locator('.rt-notify').count() === 0);

  // 今日やると枠が消える
  await pg.evaluate(T => { dateInput.value = T; currentArea = 'routine_asa'; render(); }, TODAY);
  await pg.waitForTimeout(300);
  await pg.locator('.rt-row[data-id="r_trash"]').click();
  await pg.waitForTimeout(600);
  check('チェックすると枠が消える', !(await red()).includes('r_trash'), await red());
  check('ページのエラーなし', errs.length === 0, JSON.stringify(errs.slice(0, 3)));
  await b.close();
  console.log('pass=' + pass + ' fail=' + fail);
})();
