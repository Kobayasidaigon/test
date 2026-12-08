// アルコール補充・茶色タオルは、どの番でも直近24時間以内にやっていれば「明日通知」の枠を出さない（daigoさん 2026-12-08）
//  ・朝番のアルコール補充は2日前が最後（このままだと枠が出る）
//  ・遅番の「ハンドソープ・ペーパータオル・アルコール補充」を25時間前にやった → 枠は出る
//  ・それを23時間前にやった → 朝番の枠は消える。中番のアルコール残量確認も同じ種類として消える
//  ・ほかの行（2日空きのゴミ回収）の枠はそのまま
const BASE = 'http://localhost:3999';
let pass = 0, fail = 0;
const check = (name, ok, extra) => {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (extra !== undefined ? ' : ' + extra : ''));
  if (ok) pass++; else fail++;
};
const put = (k, v) => fetch(BASE + '/api/state/' + encodeURIComponent(k), {
  method: 'PUT', headers: { 'Content-Type': 'text/plain; charset=utf-8' }, body: v });
const del = k => fetch(BASE + '/api/state/' + encodeURIComponent(k), { method: 'DELETE' });
const S = '枇杷島', STAFF = '試験 太郎';
const DAY = 86400000, H = 3600000;
const jst = t => new Date(t + 9 * H).toISOString();
const ymd = t => jst(t).slice(0, 10), hm = t => jst(t).slice(11, 16);
const TODAY = ymd(Date.now()), D2 = ymd(Date.now() - 2 * DAY);
const rec = (ids, d, t) => JSON.stringify(Object.fromEntries(ids.map(i => [i, { staff: STAFF, time: t || '10:00', ts: d + ' ' + (t || '10:00') }])));
const OUT = process.env.OUT || 'tests/out';
const it = (id, title, sec) => ({ id, title, desc: '', section: sec });
const SEC = 'やることリスト（上から順に）';

(async () => {
  await put('staffRoster', JSON.stringify({ '枇杷島': [STAFF], '笠寺': [STAFF], '萩野通': [STAFF] }));
  await put('sdef_' + S + '_customItems_routine_asa', JSON.stringify([
    it('a_alc', 'アルコール補充', SEC), it('a_trash', '施設内のゴミ回収', SEC), it('a_towel', '茶色タオル交換', SEC)]));
  await put('sdef_' + S + '_customItems_routine_hiru', JSON.stringify([
    it('h_alc', 'アルコール残量確認', SEC)]));
  await put('sdef_' + S + '_customItems_routine_ban', JSON.stringify([
    it('b_alc', 'ハンドソープ・ペーパータオル・アルコール補充', SEC), it('b_towel', '茶色タオル交換', SEC)]));
  const K = (a, d) => 'clean_' + S + '_' + STAFF + '_' + a + '_' + d;
  await put(K('routine_asa', D2), rec(['a_alc', 'a_trash', 'a_towel'], D2));
  await put(K('routine_hiru', D2), rec(['h_alc'], D2));
  const t25 = Date.now() - 25 * H, t23 = Date.now() - 23 * H;
  await put(K('routine_ban', ymd(t25)), rec(['b_alc', 'b_towel'], ymd(t25), hm(t25)));

  const { chromium } = require('playwright');
  const b = await chromium.launch();
  const pg = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, timezoneId: 'Asia/Tokyo' });
  const errs = [];
  pg.on('pageerror', e => errs.push(String(e)));
  await pg.goto(BASE + '/');
  await pg.evaluate(({ S, STAFF, TODAY }) => {
    localStorage.clear();
    localStorage.setItem('currentStore', S);
    localStorage.setItem('storeAuthed_' + S, '1');
    localStorage.setItem('currentStaff', STAFF);
    localStorage.setItem('currentStaffDay', TODAY);
    localStorage.setItem('currentArea', 'routine_asa');
  }, { S, STAFF, TODAY });
  const open = async (area) => {
    await pg.goto(BASE + '/');
    await pg.waitForFunction(() => typeof window.render === 'function', null, { timeout: 30000 });
    await pg.waitForTimeout(1500);
    await pg.evaluate(a => { currentArea = a; render(); }, area);
    await pg.waitForTimeout(300);
  };
  const red = async () => (await pg.locator('.rt-row.rt-notify').evaluateAll(els => els.map(e => e.dataset.id))).sort().join(',');

  await open('routine_asa');
  check('25時間前なら朝番のアルコール補充・茶色タオルに枠が出る', await red() === 'a_alc,a_towel,a_trash', await red());
  await pg.screenshot({ path: OUT + '/alc-before.png', fullPage: true });

  await del(K('routine_ban', ymd(t25)));
  await put(K('routine_ban', ymd(t23)), rec(['b_alc', 'b_towel'], ymd(t23), hm(t23)));
  await pg.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.indexOf('clean_') === 0) localStorage.removeItem(k); });
  await open('routine_asa');
  check('23時間前に遅番がやったら朝番のアルコール補充・茶色タオルの枠は消える（ゴミ回収は残る）', await red() === 'a_trash', await red());
  await pg.screenshot({ path: OUT + '/alc-after.png', fullPage: true });
  await pg.evaluate(() => { currentArea = 'routine_hiru'; render(); });
  await pg.waitForTimeout(300);
  check('中番のアルコール残量確認も枠なし', await red() === '', await red());
  check('ページのエラーなし', errs.length === 0, JSON.stringify(errs.slice(0, 3)));
  await b.close();
  console.log('pass=' + pass + ' fail=' + fail);
})();
