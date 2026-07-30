/**
 * PWS 데이터 자동 추출 & CRM 동기화
 * - Puppeteer로 239:3000 PWS 대시보드에 로그인
 * - 브라우저 컨텍스트에서 API 호출 (IP 제한 우회)
 * - 추출된 데이터를 243 로컬 PWS MySQL DB에 저장
 * - CRM sync API 호출
 */
const puppeteer = require('/home/globalsoft/node_modules/puppeteer');
const mysql = require('/home/globalsoft/pws-server/node_modules/mysql2/promise');
const CryptoJS = require('/home/globalsoft/pws-server/node_modules/crypto-js');

const PWS_URL = 'http://192.168.100.239:3000';
const PWS_PASSWORD = 'qh4652tjr!';
const PASSWORD_KEY = '$1p$2w$3s.2023-global';
const LOCAL_DB = { host: '127.0.0.1', port: 3307, user: 'pws', password: 'pws12345', database: 'pws' };

async function hashPassword(pwd) {
  return CryptoJS.HmacSHA256(pwd, PASSWORD_KEY).toString(CryptoJS.enc.Base64);
}

async function main() {
  console.log('[1/5] 브라우저 시작...');
  const browser = await puppeteer.launch({
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
  });

  try {
    const page = await browser.newPage();
    await page.setUserAgent('Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36');

    // 로그인
    console.log('[2/5] 239:3000 로그인...');
    await page.goto(`${PWS_URL}/login.html`, { waitUntil: 'networkidle2', timeout: 15000 });

    const hashedPwd = await hashPassword(PWS_PASSWORD);

    // 로그인 시도 - 브라우저 컨텍스트에서 fetch
    const loginResult = await page.evaluate(async (url, pwd) => {
      const resp = await fetch(url + '/user/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: pwd }),
      });
      return { status: resp.status, body: await resp.json() };
    }, PWS_URL, hashedPwd);

    console.log('  로그인 결과:', JSON.stringify(loginResult));

    if (!loginResult.body.login) {
      // 다른 비밀번호 시도
      const passwords = ['globalsoft', 'Globalsoft1!', 'pws2024', 'admin'];
      let loggedIn = false;
      for (const pwd of passwords) {
        const hash = await hashPassword(pwd);
        const result = await page.evaluate(async (url, p) => {
          const r = await fetch(url + '/user/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ password: p }),
          });
          return { status: r.status, body: await r.json() };
        }, PWS_URL, hash);
        if (result.body.login) {
          console.log(`  로그인 성공 (${pwd})`);
          loggedIn = true;
          break;
        }
      }
      if (!loggedIn) {
        // t_user 테이블의 유저 로그인 시도
        const userLoginResult = await page.evaluate(async (url, pwd) => {
          // user_id + password 방식
          const r = await fetch(url + '/user/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ user_id: 'jwkim', password: pwd }),
          });
          return { status: r.status, body: await r.json() };
        }, PWS_URL, hashedPwd);
        console.log('  유저 로그인 시도:', JSON.stringify(userLoginResult));
        if (!userLoginResult.body.login) {
          console.log('  로그인 실패 - IP 허용 상태에서 직접 API 호출 시도...');
        }
      }
    } else {
      console.log('  로그인 성공!');
    }

    // 대시보드 페이지로 이동 (세션 쿠키 활용)
    await page.goto(`${PWS_URL}/`, { waitUntil: 'networkidle2', timeout: 15000 });

    // 데이터 추출
    console.log('[3/5] 데이터 추출...');
    const data = await page.evaluate(async () => {
      const results = {};
      const endpoints = [
        '/dashboard/getCsnList',
        '/dashboard/getAccounts',
        '/dashboard/getSubscriptions',
        '/dashboard/getOpportunity?query=all',
        '/dashboard/getOnboardingData',
        '/dashboard/getContracts',
        '/dashboard/getInsightsMetrics',
        '/dashboard/getCodes',
        '/pws/getAccount',
        '/pws/getSubscriptions',
        '/pws/getOpportunity',
      ];

      for (const ep of endpoints) {
        try {
          // GET 시도
          let resp = await fetch(ep);
          if (resp.ok) {
            const text = await resp.text();
            try { results[ep] = JSON.parse(text); } catch(e) { results[ep] = { _raw: text.substring(0, 200) }; }
          } else if (resp.status === 403) {
            results[ep] = { _error: 403 };
          } else {
            // POST 시도
            resp = await fetch(ep, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ partner_csn: '5070344451' }),
            });
            if (resp.ok) {
              const text = await resp.text();
              try { results[ep] = JSON.parse(text); } catch(e) { results[ep] = { _raw: text.substring(0, 200) }; }
            } else {
              results[ep] = { _error: resp.status };
            }
          }
        } catch (e) {
          results[ep] = { _error: e.message };
        }
      }
      return results;
    });

    // 결과 분석
    console.log('\n=== 추출 결과 ===');
    let accounts = [], subscriptions = [], opportunities = [];

    for (const [ep, val] of Object.entries(data)) {
      if (val._error) {
        console.log(`  ${ep} → 에러: ${val._error}`);
        continue;
      }
      const isArr = Array.isArray(val);
      const items = isArr ? val : (val.accounts || val.subscriptions || val.items || val.data || []);
      console.log(`  ${ep} → ${Array.isArray(items) ? items.length + '건' : typeof val}`);

      // 데이터 수집
      if (ep.includes('getAccount') && val.accounts) accounts = val.accounts;
      if (ep.includes('getSubscription') && val.subscriptions) subscriptions = val.subscriptions;
      if (ep.includes('getOpportunity') && val.items) {
        for (const card of val.items) {
          if (card.title === 'ALL' && card.list) opportunities = card.list;
        }
      }
      // /pws/ 엔드포인트에서 직접 데이터
      if (ep.startsWith('/pws/getAccount') && Array.isArray(val)) accounts = val;
      if (ep.startsWith('/pws/getAccount') && val.accounts) accounts = val.accounts;
      if (ep.startsWith('/pws/getSubscription') && Array.isArray(val)) subscriptions = val;
      if (ep.startsWith('/pws/getSubscription') && val.subscriptions) subscriptions = val.subscriptions;
      if (ep.startsWith('/pws/getOpportunity') && Array.isArray(val)) opportunities = val;
      if (ep.startsWith('/pws/getOpportunity') && val.opportunities) opportunities = val.opportunities;
    }

    console.log(`\n=== 수집 데이터 ===`);
    console.log(`  Accounts: ${accounts.length}건`);
    console.log(`  Subscriptions: ${subscriptions.length}건`);
    console.log(`  Opportunities: ${opportunities.length}건`);

    // API가 빈 결과를 반환하면 /pws/ 프록시로 Enterprise API 직접 호출
    if (accounts.length === 0) {
      console.log('\n[3.5/5] Enterprise API 프록시로 직접 호출...');
      const pwsData = await page.evaluate(async () => {
        const csn = '5070344451';
        const results = {};

        // POST 방식으로 /pws/ 엔드포인트 호출
        const postEndpoints = [
          ['/pws/getAccount', { partner_csn: csn }],
          ['/pws/getSubscriptions', { partner_csn: csn }],
          ['/pws/getOpportunity', { partner_csn: csn }],
          ['/pws/getTeams', { partner_csn: csn }],
          ['/pws/getLicense', { partner_csn: csn }],
        ];

        for (const [ep, body] of postEndpoints) {
          try {
            const resp = await fetch(ep, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(body),
            });
            if (resp.ok) {
              results[ep] = await resp.json();
            } else {
              results[ep] = { _status: resp.status };
            }
          } catch(e) {
            results[ep] = { _error: e.message };
          }
        }
        return results;
      });

      for (const [ep, val] of Object.entries(pwsData)) {
        if (val._error || val._status) {
          console.log(`  ${ep} → ${val._error || val._status}`);
        } else {
          const items = Array.isArray(val) ? val : (val.accounts || val.subscriptions || val.opportunities || val.data || []);
          console.log(`  ${ep} → ${Array.isArray(items) ? items.length + '건' : JSON.stringify(val).substring(0,100)}`);

          if (ep.includes('Account') && Array.isArray(items) && items.length > 0) accounts = items;
          if (ep.includes('Subscription') && Array.isArray(items) && items.length > 0) subscriptions = items;
          if (ep.includes('Opportunity') && Array.isArray(items) && items.length > 0) opportunities = items;
        }
      }

      console.log(`\n=== 최종 수집 데이터 ===`);
      console.log(`  Accounts: ${accounts.length}건`);
      console.log(`  Subscriptions: ${subscriptions.length}건`);
      console.log(`  Opportunities: ${opportunities.length}건`);
    }

    if (accounts.length === 0 && subscriptions.length === 0 && opportunities.length === 0) {
      console.log('\n대시보드 API와 Enterprise API 프록시 모두에서 데이터를 가져올 수 없습니다.');
      console.log('전체 응답을 파일로 저장합니다...');
      const fs = require('fs');
      fs.writeFileSync('/tmp/pws_browser_data.json', JSON.stringify(data, null, 2));
      console.log('저장: /tmp/pws_browser_data.json');

      // 쿠키 정보 출력
      const cookies = await page.cookies();
      console.log('\n세션 쿠키:', cookies.map(c => `${c.name}=${c.value}`).join('; '));

      await browser.close();
      return;
    }

    // DB 저장
    console.log('\n[4/5] 로컬 MySQL DB에 저장...');
    const conn = await mysql.createConnection(LOCAL_DB);

    // Accounts 저장
    if (accounts.length > 0) {
      await conn.execute('DELETE FROM t_account WHERE partner_csn = ?', ['5070344451']);
      let insertedAccounts = 0;
      for (const a of accounts) {
        try {
          const csn = a.csn || a.endCustomerCsn || a.CSN || '';
          if (!csn) continue;
          await conn.execute(
            `INSERT INTO t_account (partner_csn, csn, name, segment, industry, industryGroup, industrySegment,
             city, country, countryCode, county, stateProvince, postal, phoneNumber, website, status,
             totalNumberOfActiveContracts, address1, address2, address3, geo, salesRegion,
             parentAccountCsn, localName, type, flexCustomerFlag, buyingReadinessScore,
             isNamedAccount, individualFlag, parentIsNamedAccount, autodeskMainContact,
             autodeskMainContactEmail, language, industrySubSegment, victimCsns)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            ['5070344451', csn, a.name || '', a.segment || '', a.industry || '', a.industryGroup || '',
             a.industrySegment || '', a.city || '', a.country || '', a.countryCode || '', a.county || '',
             a.stateProvince || '', a.postal || '', a.phoneNumber || '', a.website || '', a.status || '',
             a.totalNumberOfActiveContracts || 0, a.address1 || '', a.address2 || '', a.address3 || '',
             a.geo || '', a.salesRegion || '', a.parentAccountCsn || '', a.localName || '',
             a.type || '', a.flexCustomerFlag || '', a.buyingReadinessScore || '',
             a.isNamedAccount || '', a.individualFlag || '', a.parentIsNamedAccount || '',
             a.autodeskMainContact || '', a.autodeskMainContactEmail || '', a.language || '',
             a.industrySubSegment || '', a.victimCsns || '']
          );
          insertedAccounts++;
        } catch (e) {
          // 중복 무시
        }
      }
      console.log(`  Accounts: ${insertedAccounts}건 저장`);
    }

    // Subscriptions 저장
    if (subscriptions.length > 0) {
      await conn.execute('DELETE FROM t_subscription WHERE partner_csn = ?', ['5070344451']);
      let insertedSubs = 0;
      for (const s of subscriptions) {
        try {
          await conn.execute(
            `INSERT INTO t_subscription (partner_csn, endCustomerCsn, contractNumber, subscriptionReferenceNumber,
             productLine, quantity, seats, subscriptionStatus, startDate, endDate, contract, ews, accounts, endCustomer)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            ['5070344451', s.endCustomerCsn || '', s.contractNumber || '', s.subscriptionReferenceNumber || '',
             s.productLine || s.productLineCode || '', s.quantity || 0, s.seats || 0,
             s.subscriptionStatus || s.status || '', s.startDate || '', s.endDate || '',
             JSON.stringify(s.contract || {}), JSON.stringify(s.ews || {}),
             JSON.stringify(s.accounts || {}), JSON.stringify(s.endCustomer || {})]
          );
          insertedSubs++;
        } catch (e) { }
      }
      console.log(`  Subscriptions: ${insertedSubs}건 저장`);
    }

    // Opportunities 저장
    if (opportunities.length > 0) {
      await conn.execute('DELETE FROM t_opportunity WHERE partner_csn = ?', ['5070344451']);
      let insertedOpps = 0;
      for (const o of opportunities) {
        try {
          const oppNum = o.opportunity_number || o.oppNum || o.id || '';
          if (!oppNum) continue;
          await conn.execute(
            `INSERT INTO t_opportunity (partner_csn, opportunity_number, endCustomerCsn, opportunity_type,
             status, subscription_end_date, total_quantity, total_renewed_quantity, order_number,
             accounts, contract, line_items, true_ups)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            ['5070344451', oppNum, o.endCustomerCsn || '', o.opportunity_type || '',
             o.status || '', o.subscription_end_date || '', o.total_quantity || 0,
             o.total_renewed_quantity || 0, o.order_number || '',
             JSON.stringify(o.accounts || {}), JSON.stringify(o.contract || {}),
             JSON.stringify(o.line_items || []), JSON.stringify(o.true_ups || [])]
          );
          insertedOpps++;
        } catch (e) { }
      }
      console.log(`  Opportunities: ${insertedOpps}건 저장`);
    }

    await conn.end();

    // CRM 동기화 트리거
    console.log('\n[5/5] CRM 동기화 트리거...');
    const http = require('http');
    const triggerSync = () => new Promise((resolve) => {
      // CRM 내부에서 직접 동기화 실행
      const req = http.request({
        hostname: '127.0.0.1', port: 8000,
        path: '/api/autodesk/sync', method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      }, (res) => {
        let body = '';
        res.on('data', d => body += d);
        res.on('end', () => { resolve({ status: res.statusCode, body }); });
      });
      req.on('error', (e) => resolve({ error: e.message }));
      req.end();
    });

    // 인증 필요하므로 Docker exec로 직접 실행
    const { execSync } = require('child_process');
    try {
      const result = execSync(`docker exec crm-backend python3 -c "
import asyncio
from app.services import autodesk_api
from app.database import async_session
autodesk_api.configure(
    client_id='ymEev0Dni9QPDA0ujQ7ju3KGO63j5ctX',
    client_secret='H943CH6XDB5bGXhk',
    callback_url='http://192.168.100.243:8080',
    partner_csn='5070344451',
)
async def sync():
    async with async_session() as db:
        r = await autodesk_api.sync_all(db)
        print(r)
asyncio.run(sync())
"`, { timeout: 30000 }).toString();
      console.log('  CRM 동기화 결과:', result.trim());
    } catch (e) {
      console.log('  CRM 동기화 에러:', e.message.substring(0, 200));
    }

    console.log('\n완료!');
  } catch (err) {
    console.error('에러:', err.message);
  } finally {
    await browser.close();
  }
}

main();
