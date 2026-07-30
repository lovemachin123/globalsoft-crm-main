/**
 * PWS 자동 동기화: 239 → 243
 * 네트워크 응답 가로채기 방식으로 데이터 추출
 */
const puppeteer = require('/home/globalsoft/node_modules/puppeteer');
const mysql = require('/home/globalsoft/pws-server/node_modules/mysql2/promise');
const fs = require('fs');

const PWS_URL = 'http://www.globalsoft-pws.co.kr:3000';
const PWS_USER = 'jwkim';
const PWS_PASS = 'qh4652tjr!';
const PARTNER_CSN = '5070344451';
const LOCAL_DB = { host: '127.0.0.1', port: 3307, user: 'pws', password: 'pws12345', database: 'pws' };

async function login(page) {
  await page.goto(`${PWS_URL}/login`, { waitUntil: 'networkidle2' });
  await page.type('input[name=userId]', PWS_USER, { delay: 20 });
  await page.type('input[name=password]', PWS_PASS, { delay: 20 });
  await page.click('input[type=submit]');
  await page.waitForNavigation({ waitUntil: 'networkidle2' }).catch(() => {});
  if (!page.url().includes('/main/')) throw new Error('로그인 실패');
}

async function main() {
  const startTime = Date.now();
  console.log(`[${new Date().toLocaleString('ko-KR')}] PWS 동기화 시작\n`);

  const browser = await puppeteer.launch({
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
  });

  try {
    const page = await browser.newPage();
    page.setDefaultTimeout(120000);

    // 네트워크 응답 가로채기
    const captured = {};
    page.on('response', async (response) => {
      const url = response.url();
      const path = url.replace(PWS_URL, '');
      if (path.includes('/dashboard/') || path.includes('/pws/')) {
        try {
          const text = await response.text();
          try {
            const json = JSON.parse(text);
            captured[path] = json;
          } catch(e) {}
        } catch(e) {}
      }
    });

    // 1. 로그인
    console.log('[1/4] 로그인...');
    await login(page);
    console.log('  성공\n');

    // 2. 각 페이지 방문 → API 응답 자동 캡처
    console.log('[2/4] 페이지 방문으로 데이터 캡처...');

    // Onboarding Dashboard → getOnboardingData (accounts)
    console.log('  Onboarding Dashboard...');
    await page.goto(`${PWS_URL}/main/onboardingDashboard`, { waitUntil: 'networkidle2' });
    await new Promise(r => setTimeout(r, 5000));

    // Opportunities Dashboard → getOpportunity
    console.log('  Opportunities Dashboard...');
    await page.goto(`${PWS_URL}/main/oppnDashboard`, { waitUntil: 'networkidle2' });
    await new Promise(r => setTimeout(r, 5000));

    // 캡처된 데이터 확인
    console.log('\n  캡처된 API 응답:');
    for (const [path, data] of Object.entries(captured)) {
      if (data && typeof data === 'object') {
        if (data.accounts) console.log(`    ${path} → accounts: ${data.accounts.length}건`);
        else if (data.items) console.log(`    ${path} → items: ${data.items.length}건`);
        else if (data.subscriptions) console.log(`    ${path} → subscriptions: ${data.subscriptions.length}건`);
        else if (data.contracts) console.log(`    ${path} → contracts: ${data.contracts.length}건`);
        else if (data.codes) console.log(`    ${path} → codes: ${data.codes.length}건`);
        else if (data.times) console.log(`    ${path} → times: ${data.times.length}건`);
        else if (data.csnList) console.log(`    ${path} → csnList: ${data.csnList.length}건`);
        else console.log(`    ${path} → keys: ${Object.keys(data).join(', ')}`);
      }
    }
    console.log('');

    // 3. 데이터 파싱
    console.log('[3/4] 데이터 파싱...');
    let accounts = [], subscriptions = [], opportunities = [];

    // getOnboardingData → accounts
    for (const [path, data] of Object.entries(captured)) {
      if (path.includes('getOnboardingData') && data.accounts) {
        accounts = data.accounts;
        console.log(`  Accounts: ${accounts.length}건 (from ${path})`);
      }
      if (path.includes('getSubscription') && data.subscriptions) {
        if (data.subscriptions.length > subscriptions.length) subscriptions = data.subscriptions;
        console.log(`  Subscriptions: ${data.subscriptions.length}건 (from ${path})`);
      }
      if (path.includes('getContracts') && data.contracts) {
        if (data.contracts.length > subscriptions.length) subscriptions = data.contracts;
        console.log(`  Contracts: ${data.contracts.length}건 (from ${path})`);
      }
      if (path.includes('getOpportunity') && data.items) {
        const all = data.items.find(i => i.title === 'ALL');
        if (all && all.list) {
          opportunities = all.list;
          console.log(`  Opportunities: ${all.list.length}건 (from ${path})`);
        }
      }
    }

    // Subscription이 아직 없으면 추가 페이지/API 시도
    if (subscriptions.length === 0) {
      console.log('\n  Subscription 데이터 부족 → 추가 fetch 시도...');

      // 브라우저 세션에서 직접 API 호출 시도 (다양한 엔드포인트)
      const subEndpoints = [
        '/dashboard/getSubscriptions',
        '/dashboard/getContracts?endCustomerCsn=all',
        '/dashboard/getAccounts',
      ];
      for (const ep of subEndpoints) {
        if (captured[ep]) continue;
        const result = await page.evaluate(async (endpoint) => {
          try {
            const r = await fetch(endpoint);
            return r.ok ? await r.json() : null;
          } catch(e) { return null; }
        }, ep);
        if (result) {
          captured[ep] = result;
          if (result.subscriptions && result.subscriptions.length > subscriptions.length) {
            subscriptions = result.subscriptions;
            console.log(`  Subscriptions: ${subscriptions.length}건 (from ${ep})`);
          }
          if (result.contracts && result.contracts.length > subscriptions.length) {
            subscriptions = result.contracts;
            console.log(`  Contracts→Subscriptions: ${subscriptions.length}건 (from ${ep})`);
          }
        }
      }
    }

    // Raw 데이터 저장
    fs.writeFileSync('/tmp/pws_sync_data.json', JSON.stringify(captured, null, 2));
    console.log(`\n  === Accounts: ${accounts.length}, Subscriptions: ${subscriptions.length}, Opportunities: ${opportunities.length} ===`);
    console.log('  Raw: /tmp/pws_sync_data.json\n');

    // 4. DB 저장 + CRM 동기화
    console.log('[4/4] DB 저장 + CRM 동기화...');
    const conn = await mysql.createConnection(LOCAL_DB);

    // Accounts 저장
    if (accounts.length > 0) {
      await conn.execute('DELETE FROM t_account WHERE partner_csn = ?', [PARTNER_CSN]);
      let cnt = 0;
      for (const a of accounts) {
        const csn = a.csn || a.endCustomerCsn || '';
        if (!csn) continue;
        try {
          await conn.execute(
            `INSERT INTO t_account (partner_csn, csn, name, segment, industry, industryGroup, industrySegment,
             city, country, countryCode, county, stateProvince, postal, phoneNumber, website, status,
             totalNumberOfActiveContracts, address1, address2, address3, geo, salesRegion,
             parentAccountCsn, localName, type, flexCustomerFlag, buyingReadinessScore,
             isNamedAccount, individualFlag, parentIsNamedAccount, autodeskMainContact,
             autodeskMainContactEmail, language, industrySubSegment, victimCsns)
             VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
            [PARTNER_CSN, csn, a.name||'', a.segment||'', a.industry||'', a.industryGroup||'',
             a.industrySegment||'', a.city||'', a.country||'', a.countryCode||'', a.county||'',
             a.stateProvince||'', a.postal||'', a.phoneNumber||'', a.website||'', a.status||'',
             a.totalNumberOfActiveContracts||0, a.address1||'', a.address2||'', a.address3||'',
             a.geo||'', a.salesRegion||'', a.parentAccountCsn||'', a.localName||'',
             a.type||'', a.flexCustomerFlag||'', a.buyingReadinessScore||'',
             a.isNamedAccount||'', a.individualFlag||'', a.parentIsNamedAccount||'',
             a.autodeskMainContact||'', a.autodeskMainContactEmail||'', a.language||'',
             a.industrySubSegment||'', a.victimCsns||'']
          );
          cnt++;
        } catch (e) {}
      }
      console.log(`  Accounts: ${cnt}건 저장`);
    }

    // Subscriptions 저장
    if (subscriptions.length > 0) {
      await conn.execute('DELETE FROM t_subscription WHERE partner_csn = ?', [PARTNER_CSN]);
      let cnt = 0;
      for (const s of subscriptions) {
        try {
          await conn.execute(
            `INSERT INTO t_subscription (partner_csn, endCustomerCsn, contractNumber, subscriptionReferenceNumber,
             productLine, quantity, seats, subscriptionStatus, startDate, endDate, contract, ews, accounts, endCustomer)
             VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
            [PARTNER_CSN, s.endCustomerCsn||'', s.contractNumber||'', s.subscriptionReferenceNumber||'',
             s.productLine||s.productLineCode||'', s.quantity||0, s.seats||0,
             s.subscriptionStatus||s.status||'', s.startDate||'', s.endDate||'',
             typeof s.contract==='string'?s.contract:JSON.stringify(s.contract||{}),
             typeof s.ews==='string'?s.ews:JSON.stringify(s.ews||{}),
             typeof s.accounts==='string'?s.accounts:JSON.stringify(s.accounts||{}),
             typeof s.endCustomer==='string'?s.endCustomer:JSON.stringify(s.endCustomer||{})]
          );
          cnt++;
        } catch (e) {}
      }
      console.log(`  Subscriptions: ${cnt}건 저장`);
    }

    // Opportunities 저장
    if (opportunities.length > 0) {
      await conn.execute('DELETE FROM t_opportunity WHERE partner_csn = ?', [PARTNER_CSN]);
      let cnt = 0;
      for (const o of opportunities) {
        const oppNum = o.opportunity_number || o.oppNum || o.id || '';
        if (!oppNum) continue;
        try {
          await conn.execute(
            `INSERT INTO t_opportunity (partner_csn, opportunity_number, endCustomerCsn, opportunity_type,
             status, subscription_end_date, total_quantity, total_renewed_quantity, order_number,
             accounts, contract, line_items, true_ups)
             VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
            [PARTNER_CSN, oppNum, o.endCustomerCsn||'', o.opportunity_type||'',
             o.status||'', o.subscription_end_date||'', o.total_quantity||0,
             o.total_renewed_quantity||0, o.order_number||'',
             typeof o.accounts==='string'?o.accounts:JSON.stringify(o.accounts||{}),
             typeof o.contract==='string'?o.contract:JSON.stringify(o.contract||{}),
             typeof o.line_items==='string'?o.line_items:JSON.stringify(o.line_items||[]),
             typeof o.true_ups==='string'?o.true_ups:JSON.stringify(o.true_ups||[])]
          );
          cnt++;
        } catch (e) {}
      }
      console.log(`  Opportunities: ${cnt}건 저장`);
    }

    await conn.end();

    // CRM 동기화
    const { execSync } = require('child_process');
    try {
      const result = execSync(`docker exec crm-backend python3 -c "
import asyncio
from app.services import autodesk_api
from app.database import async_session
autodesk_api.configure(client_id='ymEev0Dni9QPDA0ujQ7ju3KGO63j5ctX',client_secret='H943CH6XDB5bGXhk',callback_url='http://192.168.100.243:8080',partner_csn='5070344451')
async def s():
    async with async_session() as db:
        r = await autodesk_api.sync_all(db)
        print(r)
asyncio.run(s())
"`, { timeout: 60000 }).toString();
      console.log(`  CRM: ${result.trim()}`);
    } catch (e) {
      console.log(`  CRM 에러: ${(e.stderr?.toString() || e.message).substring(0, 200)}`);
    }

    console.log(`\n완료! (${((Date.now() - startTime) / 1000).toFixed(1)}초)`);

  } finally {
    await browser.close();
  }
}

main().catch(e => { console.error('Fatal:', e.message); process.exit(1); });
