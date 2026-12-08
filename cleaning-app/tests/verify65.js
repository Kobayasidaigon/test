// 続けてすばやくチェックしても外れない・別の端末にすぐ出る（daigoさん 2026-12-08）
//  ・端末A で8項目を続けて押す（送信は遅れて・順番も入れ替わって届く回線にする）
//  ・A の画面・サーバー・端末B の全部に8つ入っていること
//  ・B に出るまでの時間
const BASE = 'http://localhost:3999';
let pass = 0, fail = 0;
const check = (name, ok, extra) => {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (extra !== undefined ? ' : ' + extra : ''));
  if (ok) pass++; else fail++;
};
const put = (k, v) => fetch(BASE + '/api/state/' + encodeURIComponent(k), {
  method: 'PUT', headers: { 'Content-Type': 'text/plain; charset=utf-8' }, body: v });
const S = '枇杷島', STAFF = '試験 太郎';
const ymd = t => new Date(t + 9 * 3600000).toISOString().slice(0, 10);
const TODAY = ymd(Date.now());
const IDS = ['i1', 'i2', 'i3', 'i4', 'i5', 'i6', 'i7', 'i8'];

(async () => {
  await put('staffRoster', JSON.stringify({ '枇杷島': [STAFF], '笠寺': [STAFF], '萩野通': [STAFF] }));
  await put('sdef_' + S + '_customAreas', JSON.stringify([{ key: 'zz', name: '試験エリア', icon: 'shower-head' }]));
  await put('sdef_' + S + '_customItems_zz', JSON.stringify(IDS.map(id => ({ id, title: '項目' + id, desc: '', section: '試験' }))));
  await put('sdef_' + S + '_customSections_zz', JSON.stringify(['試験']));

  const { chromium } = require('playwright');
  const b = await chromium.launch();
  const errs = [];
  const open = async (slowPut) => {
    const ctx = await b.newContext({ viewport: { width: 820, height: 1180 } });
    const pg = await ctx.newPage();
    pg.on('pageerror', e => errs.push(String(e)));
    if (slowPut) {
      // 送信をばらばらに遅らせる（遅い回線・追い越しの再現）
      await pg.route('**/api/state/**', async route => {
        if (route.request().method() === 'PUT') await new Promise(r => setTimeout(r, 80 + Math.random() * 500));
        route.continue();
      });
    }
    await pg.goto(BASE + '/');
    await pg.evaluate(({ S, STAFF, TODAY }) => {
      localStorage.setItem('currentStore', S);
      localStorage.setItem('storeAuthed_' + S, '1');
      localStorage.setItem('currentStaff', STAFF);
      localStorage.setItem('currentStaffDay', TODAY);
      localStorage.setItem('currentArea', 'zz');
    }, { S, STAFF, TODAY });
    await pg.goto(BASE + '/');
    await pg.waitForFunction(() => typeof window.render === 'function', null, { timeout: 30000 });
    await pg.waitForTimeout(1500);
    // 抜き打ちの写真は試験の外（写真の画面が出ないように）
    await pg.evaluate(() => { needsProof = () => false; currentArea = 'zz'; render(); });
    return pg;
  };
  const A = await open(true), B = await open(false);
  await B.waitForTimeout(1000);
  const key = await A.evaluate(() => recordKey('zz'));

  // 続けて押す（60ms おき）
  const t0 = Date.now();
  for (const id of IDS) {
    await A.evaluate(id => toggleItem(id), id);
    await A.waitForTimeout(60);
  }
  // B に8つ出るまで待つ
  let tB = -1;
  for (let i = 0; i < 100; i++) {
    const n = await B.evaluate(k => Object.keys(JSON.parse(localStorage.getItem(k) || '{}')).length, key);
    if (n === IDS.length) { tB = Date.now() - t0; break; }
    await B.waitForTimeout(100);
  }
  await A.waitForTimeout(2500);   // 待ち受けの返事が全部戻るまで
  const aRec = await A.evaluate(k => Object.keys(JSON.parse(localStorage.getItem(k) || '{}')).sort().join(','), key);
  const sRec = Object.keys(JSON.parse(await (await fetch(BASE + '/api/state/' + encodeURIComponent(key))).text() || '{}')).sort().join(',');
  const bRec = await B.evaluate(k => Object.keys(JSON.parse(localStorage.getItem(k) || '{}')).sort().join(','), key);
  check('A の端末に8つ残る', aRec === IDS.join(','), aRec);
  check('サーバーに8つ入る', sRec === IDS.join(','), sRec);
  check('B に8つ出る', bRec === IDS.join(','), bRec);
  check('B に出るまで3秒以内', tB >= 0 && tB < 3000, tB + 'ms（押し終わりまで約' + (IDS.length * 60) + 'ms）');

  // 外すほうも続けて
  for (const id of ['i2', 'i4', 'i6']) { await A.evaluate(id => toggleItem(id), id); await A.waitForTimeout(40); }
  await A.waitForTimeout(2500);
  const want = 'i1,i3,i5,i7,i8';
  const aRec2 = await A.evaluate(k => Object.keys(JSON.parse(localStorage.getItem(k) || '{}')).sort().join(','), key);
  const sRec2 = Object.keys(JSON.parse(await (await fetch(BASE + '/api/state/' + encodeURIComponent(key))).text() || '{}')).sort().join(',');
  const bRec2 = await B.evaluate(k => Object.keys(JSON.parse(localStorage.getItem(k) || '{}')).sort().join(','), key);
  check('続けて外しても A は合っている', aRec2 === want, aRec2);
  check('続けて外してもサーバーは合っている', sRec2 === want, sRec2);
  check('続けて外しても B は合っている', bRec2 === want, bRec2);
  // B の画面にもチェックが付いている
  const bChecked = await B.evaluate(() => { render(); return document.querySelectorAll('.item.done, .item.checked, [data-id].done').length; });
  console.log('B 画面のチェック済み表示数 ' + bChecked);
  check('ページのエラーなし', errs.length === 0, JSON.stringify(errs.slice(0, 3)));
  await b.close();
  console.log('pass=' + pass + ' fail=' + fail);
})();
