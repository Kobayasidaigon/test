// 在庫管理システムを開くボタン: 新しいタブの中でリンクを作って /enter へ移る（daigoさん 2026-12-09、iPadで about:blank のまま）
// 動かし方: 偽の在庫 /tmp/invt/fake.js 相当を 4001 で立て、PASS_KASADERA=storepw INVENTORY_BASE=http://localhost:4001 INVENTORY_LINK_SECRET=s INVENTORY_ACCOUNTS='{"笠寺":{"loc":"2","user":"cleaning"}}' BASIC_PASS=masterpw PORT=3998 で server.js を起動
const { chromium } = require('playwright');
const BASE='http://localhost:3998';
let ok=0,ng=0;const ck=(n,c,x)=>{console.log((c?'PASS ':'FAIL ')+n+(x?' : '+x:''));c?ok++:ng++;};
(async()=>{
  const b=await chromium.launch();
  const ctx=await b.newContext({viewport:{width:820,height:1180}});
  const r=await ctx.request.post(BASE+'/api/login',{data:'storepw',headers:{'Content-Type':'text/plain'}});
  ck('店舗合言葉でログイン', r.ok());
  // 発行を2秒遅らせる（遅い回線）
  await ctx.route('**/api/inventory-link',async rt=>{await new Promise(r=>setTimeout(r,2000));rt.continue();});
  const pg=await ctx.newPage();
  await pg.goto(BASE+'/');
  await pg.waitForFunction(()=>typeof openInventorySystem==='function',null,{timeout:30000});
  await pg.waitForTimeout(1500);
  const [tab]=await Promise.all([ctx.waitForEvent('page'), pg.evaluate(()=>{currentStore='笠寺';const b=document.createElement('button');b.dataset.invLink='1';document.body.appendChild(b);b.click();})]);
  await tab.waitForURL(/localhost:4001\/enter/,{timeout:15000}).catch(()=>{});
  ck('新しいタブが在庫の /enter に着く', /4001\/enter\?loc=2&user=cleaning/.test(tab.url()), tab.url().replace(/sig=.*/,'sig=…'));
  // 戻るで中継ページに戻らない
  ck('中継ページが履歴に残らない', (await tab.evaluate(()=>history.length))===1, 'history='+await tab.evaluate(()=>history.length));
  // ログインしていないタブ（別コンテキスト）で中継ページを開くと案内が出る
  const ctx2=await b.newContext();const p2=await ctx2.newPage();
  await p2.goto(BASE+'/inventory-open.html?store=笠寺');await p2.waitForTimeout(1500);
  const t2=await p2.textContent('#msg');ck('未ログインは案内とやり直しボタン', /ログインしていません/.test(t2) && await p2.isVisible('#retry'), t2.split('\n')[0]);
  // ポップアップが止められたら同じ画面で移る
  await pg.evaluate(()=>{window.open=()=>null;});
  await Promise.all([pg.waitForURL(/4001\/enter/,{timeout:15000}).catch(()=>{}), pg.evaluate(()=>document.querySelector('[data-inv-link]').click())]);
  ck('ポップアップ不可なら同じ画面で /enter へ', /4001\/enter\?loc=2/.test(pg.url()));
  const hits=await (await fetch('http://localhost:4001/hits')).json();
  ck('/enter に届いた回数 2', hits.length===2, hits.length);
  await b.close();console.log(`ok ${ok} ng ${ng}`);process.exit(ng?1:0);
})();
