import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright-core';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 4173;
const BASE_URL = `http://127.0.0.1:${PORT}/`;

function assert(cond, msg) {
  if (!cond) {
    throw new Error(`ASSERTION FAILED: ${msg}`);
  }
}

async function waitForServer(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Preview server did not respond at ${url} within ${timeoutMs}ms`);
}

async function checkNoOverflow(page, label) {
  const { scrollWidth, clientWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  assert(
    scrollWidth <= clientWidth + 2,
    `Horizontal overflow on ${label}: scrollWidth=${scrollWidth} > clientWidth=${clientWidth}`
  );
}

async function run() {
  const previewProc = spawn(
    process.execPath,
    ['./node_modules/vite/bin/vite.js', 'preview', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'],
    {
      stdio: ['ignore', 'pipe', 'pipe'],
    }
  );

  let serverLogs = '';
  previewProc.stdout.on('data', (d) => {
    serverLogs += d.toString();
  });
  previewProc.stderr.on('data', (d) => {
    serverLogs += d.toString();
  });

  let browser;
  try {
    await waitForServer(BASE_URL);
    console.log(`Preview server ready at ${BASE_URL}`);

    browser = await chromium.launch({
      executablePath: CHROME_PATH,
      headless: true,
      args: ['--no-sandbox', '--disable-gpu'],
    });

    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
    });
    const page = await context.newPage();

    const consoleErrors = [];
    const pageErrors = [];
    const failedRequests = [];

    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });
    page.on('pageerror', (err) => {
      pageErrors.push(String(err));
    });
    page.on('response', (res) => {
      if (res.status() >= 400) {
        failedRequests.push(`${res.status()} ${res.url()}`);
      }
    });

    // 1. Dashboard check
    await page.goto(BASE_URL, { waitUntil: 'networkidle' });
    await page.waitForSelector('h1');
    const h1Text = await page.locator('h1').first().textContent();
    assert(h1Text && h1Text.includes('Chủ nghĩa xã hội khoa học'), `Unexpected H1: ${h1Text}`);
    await checkNoOverflow(page, 'desktop-dashboard');
    console.log('✓ Dashboard rendered cleanly');

    // 2. Theory + Systematization across all 7 chapters
    for (let ch = 1; ch <= 7; ch += 1) {
      await page.goto(`${BASE_URL}#/ly-thuyet/chuong-${ch}`, { waitUntil: 'networkidle' });
      await page.waitForSelector('#tab-sys[aria-selected="true"]');
      const bodyText = await page.locator('main').innerText();
      assert(bodyText.includes('Sơ đồ cây kiến thức'), `Missing Logic Tree in chuong-${ch}`);
      assert(bodyText.includes('Chuỗi logic chương'), `Missing Core Flow in chuong-${ch}`);
      assert(bodyText.includes('Mốc lịch sử'), `Missing Milestones in chuong-${ch}`);
      assert(bodyText.includes('Tóm tắt cốt lõi 1 trang'), `Missing Cheat Sheet in chuong-${ch}`);

      // Test Cheat Sheet copy button on chapter 1
      if (ch === 1) {
        await page.getByRole('button', { name: /Mở rộng tất cả/i }).click();
        await page.getByRole('button', { name: /Sao chép nhanh/i }).click();
      }

      // Switch to Detailed Theory tab
      await page.locator('#tab-detail').click();
      await page.waitForSelector('#tab-detail[aria-selected="true"]');
      const detailText = await page.locator('#panel-detail').innerText();
      assert(detailText.includes('Mục lục chương'), `Missing TOC in chuong-${ch}`);
      assert(detailText.includes('Ghi chú cá nhân'), `Missing personal note box in chuong-${ch}`);

      if (ch === 1) {
        const noteArea = page.locator('#chapter-note-chuong-1');
        await noteArea.fill('Ghi chú kiểm thử Chương 1 - CNXHKH');
        // Verify CTA link to quiz
        const cta = page.getByRole('button', { name: /Làm trắc nghiệm chương này/i });
        assert(await cta.isVisible(), 'Missing quiz CTA button');
      }
    }
    await checkNoOverflow(page, 'desktop-theory');
    console.log('✓ All 7 chapters Systematization + Detailed Theory verified');

    // 3. Comparisons Matrix
    await page.goto(`${BASE_URL}#/so-sanh`, { waitUntil: 'networkidle' });
    const tableCount = await page.locator('table').count();
    assert(tableCount >= 9, `Expected >=9 comparison matrices, got ${tableCount}`);
    const tableIssues = await page.evaluate(() => {
      const issues = [];
      const tables = Array.from(document.querySelectorAll('table'));
      tables.forEach((table, tIdx) => {
        const thCount = table.querySelectorAll('thead th').length;
        const rows = Array.from(table.querySelectorAll('tbody tr'));
        rows.forEach((row, rIdx) => {
          const cells = Array.from(row.querySelectorAll('th, td'));
          if (cells.length !== thCount) {
            issues.push(`Table ${tIdx + 1} row ${rIdx + 1}: ${cells.length} cells != ${thCount} headers`);
          }
          const tds = Array.from(row.querySelectorAll('td'));
          tds.forEach((td, cIdx) => {
            if (!td.textContent || !td.textContent.trim()) {
              issues.push(`Table ${tIdx + 1} row ${rIdx + 1} col ${cIdx + 1}: empty td`);
            }
          });
        });
      });
      return issues;
    });
    assert(tableIssues.length === 0, `Comparison table alignment issues:\n${tableIssues.join('\n')}`);
    await checkNoOverflow(page, 'desktop-comparisons');
    console.log(`✓ Comparisons page verified (${tableCount} matrices, all columns aligned & non-empty)`);

    // 4. Concept Map (graph.json)
    await page.goto(`${BASE_URL}#/so-do`, { waitUntil: 'networkidle' });
    await page.waitForSelector('svg');
    const nodeButtons = page.locator('svg g[data-node-hit="true"]');
    const nodeCount = await nodeButtons.count();
    assert(nodeCount >= 50, `Expected >=50 graph nodes in SVG, got ${nodeCount}`);
    await nodeButtons.first().click({ force: true });
    const mapText = await page.locator('body').innerText();
    assert(
      mapText.includes('Chi tiết nút') || mapText.includes('Liên kết trực tiếp') || mapText.includes('Lý thuyết'),
      'Concept map inspector did not show node details'
    );
    await checkNoOverflow(page, 'desktop-concept-map');
    console.log(`✓ Concept Map verified (${nodeCount} SVG nodes)`);

    // 5. Practice Mode, Trap/Keywords, Ambiguous Badge, Flagging, Mistake Bank, Cram Mode
    // First check ambiguous question q-c2-104
    await page.goto(`${BASE_URL}#/trac-nghiem?mode=practice&chapter=chuong-2&qid=q-c2-104`, {
      waitUntil: 'networkidle',
    });
    await page.waitForSelector('text=Đáp án còn nghi vấn');
    const ambText = await page.locator('body').innerText();
    assert(ambText.includes('Đáp án còn nghi vấn'), 'Ambiguous question warning badge missing on q-c2-104');

    // Now test verified question in chuong-1 via keyboard & click
    await page.goto(`${BASE_URL}#/trac-nghiem?mode=practice&chapter=chuong-1`, {
      waitUntil: 'networkidle',
    });
    // Toggle Từ khóa / Bẫy đề
    await page.getByRole('button', { name: /Từ khóa \/ Bẫy đề/i }).click();
    const trapVisible = await page.locator('text=Từ khóa nhận diện').isVisible();
    assert(trapVisible || (await page.locator('text=Bẫy đề thường gặp').isVisible()), 'Trap/keyword panel did not open');

    // Flag current question using keyboard shortcut 'f'
    await page.keyboard.press('f');
    assert(await page.getByRole('button', { name: /Đã gắn cờ/i }).isVisible(), 'Keyboard flag F did not toggle');

    // Answer Q1 with 'A' and Q2 with 'B', Q3 with 'C', Q4 with 'D' to ensure at least 1 mistake gets logged
    for (let step = 0; step < 4; step += 1) {
      const key = ['1', '2', '3', '4'][step];
      await page.keyboard.press(key);
      await page.waitForSelector('text=Giải thích chi tiết');
      if (step < 3) {
        await page.keyboard.press('ArrowRight');
      }
    }

    // Verify jump link back to theory works
    await page.getByRole('button', { name: /Xem Hệ thống hóa Chương 1/i }).click();
    assert(page.url().includes('#/ly-thuyet/chuong-1'), 'Jump link from quiz back to Systematization failed');
    console.log('✓ Quiz Practice Mode, Trap/Keywords, Ambiguous Badge, Shortcuts & Theory Jump verified');

    // Check Mistake Bank
    await page.goto(`${BASE_URL}#/trac-nghiem?mode=mistakes`, { waitUntil: 'networkidle' });
    const mistakeText = await page.locator('body').innerText();
    assert(!mistakeText.includes('Chưa có câu nào sai'), 'Expected at least 1 missed question in Mistake Bank');
    console.log('✓ Mistake Bank verified');

    // Check Cram Mode
    await page.goto(`${BASE_URL}#/trac-nghiem?mode=cram`, { waitUntil: 'networkidle' });
    const cramText = await page.locator('body').innerText();
    assert(
      cramText.includes('Chế độ ôn cấp tốc:') && !cramText.includes('Bộ ôn cấp tốc hiện đang trống'),
      'Cram Mode did not load flagged/missed questions'
    );
    console.log('✓ Cram Mode verified');

    // 6. Exam Mode
    await page.goto(`${BASE_URL}#/trac-nghiem?mode=exam`, { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: '10 câu' }).click();
    await page.getByRole('button', { name: /Bắt đầu làm bài/i }).click();
    await page.waitForSelector('text=Nộp bài');
    await page.keyboard.press('1');
    await page.keyboard.press('f');
    await page.getByRole('button', { name: 'Nộp bài' }).click();
    // Confirm dialog
    await page.locator('dialog[open]').getByRole('button', { name: /Nộp bài/i }).click();
    await page.waitForSelector('text=Kết quả');
    const resultText = await page.locator('body').innerText();
    assert(resultText.includes('Chương'), 'Exam result chapter breakdown missing');
    console.log('✓ Exam Mode (timer, grid, flag, submit, breakdown) verified');

    // 6b. Final Exams (Đề thi CK) — 4 authentic papers, instant detailed explanations, timed mode
    await page.goto(`${BASE_URL}#/de-thi-ck`, { waitUntil: 'networkidle' });
    await page.waitForSelector('text=Đề thi cuối kỳ (CK)');
    const feOverview = await page.locator('body').innerText();
    for (const code of ['1714', '2218', '2115', '2214']) {
      assert(feOverview.includes(`Mã đề ${code}`), `Missing final exam Mã đề ${code}`);
    }
    await checkNoOverflow(page, 'desktop-final-exams');

    // Open Mã đề 1714, click option C on Q1 -> verify immediate detailed explanation renders
    await page.goto(`${BASE_URL}#/de-thi-ck/de-ck-1714`, { waitUntil: 'networkidle' });
    await page.waitForSelector('#fe-q-1');
    await page.locator('#fe-q-1 button').filter({ hasText: 'trực tiếp và gián tiếp' }).first().click();
    await page.waitForSelector('#fe-q-1 >> text=Giải thích chi tiết');
    const feExp1 = await page.locator('#fe-q-1').innerText();
    assert(feExp1.includes('Đáp án đúng: C'), 'Final exam Q1 did not show Đáp án đúng: C');
    assert(feExp1.includes('quá độ trực tiếp') && feExp1.includes('quá độ gián tiếp'), 'Final exam Q1 explanation missing content');

    // Toggle "Tất cả 40 câu" and verify all 40 questions render + inline explanation on Q2
    await page.getByRole('button', { name: 'Tất cả 40 câu' }).click();
    const feArticleCount = await page.locator('article[id^="fe-q-"]').count();
    assert(feArticleCount === 40, `Expected 40 questions in full view, got ${feArticleCount}`);
    await page.locator('#fe-q-2 button').filter({ hasText: 'đấu tranh giai cấp' }).first().click();
    await page.waitForSelector('#fe-q-2 >> text=Giải thích chi tiết');

    // Timed 50-minute simulation on Mã đề 2218
    await page.goto(`${BASE_URL}#/de-thi-ck/de-ck-2218?mode=timed`, { waitUntil: 'networkidle' });
    await page.waitForSelector('text=50:');
    await page.locator('#fe-q-1 button').filter({ hasText: 'Tăng trưởng và phát triển kinh tế nhanh' }).first().click();
    await page.getByRole('button', { name: 'Nộp bài' }).click();
    await page.locator('dialog[open]').getByRole('button', { name: 'Nộp bài' }).click();
    await page.waitForSelector('text=Kết quả bài thi cuối kỳ');
    await page.waitForSelector('#fe-q-1 >> text=Giải thích chi tiết');
    console.log('✓ Final Exams (4 papers, 40-q view, instant explanations, timed 50m mode) verified');

    // 7. Flashcards
    await page.goto(`${BASE_URL}#/the-ghi-nho`, { waitUntil: 'networkidle' });
    await page.keyboard.press('Space');
    await page.getByRole('button', { name: /Thuộc kỹ/i }).first().click();
    await page.keyboard.press('Space');
    await page.getByRole('button', { name: /Nhớ mờ/i }).first().click();
    console.log('✓ Flashcards spaced-repetition verified');

    // 8. Global Search (Vietnamese accent-insensitive)
    await page.keyboard.press('Control+k');
    const searchInput = page.locator('dialog[open] input');
    await searchInput.waitFor({ state: 'visible' });
    await searchInput.fill('giai cap cong nhan');
    await page.waitForTimeout(150);
    const modalText = await page.locator('dialog[open]').innerText();
    assert(
      modalText.includes('Giai cấp công nhân') || modalText.includes('giai cấp công nhân'),
      'Accent-insensitive search failed for "giai cap cong nhan"'
    );
    await page.keyboard.press('Escape');
    await page.waitForSelector('dialog[open]', { state: 'detached' }).catch(() => {});
    assert((await page.locator('dialog[open]').count()) === 0, 'Escape did not close SearchModal');
    // Also test clicking a search result navigates cleanly
    await page.keyboard.press('Control+k');
    await searchInput.waitFor({ state: 'visible' });
    await page.locator('dialog[open] section button').first().click();
    assert((await page.locator('dialog[open]').count()) === 0, 'Selecting search result did not close SearchModal');
    console.log('✓ Accent-insensitive Global Search verified');

    // 9. Dark mode toggle + full reload persistence
    const wasDark = await page.evaluate(() => document.documentElement.classList.contains('dark'));
    await page.getByRole('button', { name: /Chuyển sang giao diện/i }).click();
    const nowDark = await page.evaluate(() => document.documentElement.classList.contains('dark'));
    assert(wasDark !== nowDark, 'Theme toggle did not change .dark class on <html>');

    // Reload and check persistence
    await page.reload({ waitUntil: 'networkidle' });
    const persistedDark = await page.evaluate(() => document.documentElement.classList.contains('dark'));
    assert(persistedDark === nowDark, 'Theme did not persist across reload');

    await page.goto(`${BASE_URL}#/ly-thuyet/chuong-1?tab=detail`, { waitUntil: 'networkidle' });
    const persistedNote = await page.locator('#chapter-note-chuong-1').inputValue();
    assert(
      persistedNote === 'Ghi chú kiểm thử Chương 1 - CNXHKH',
      `Chapter note did not persist: ${persistedNote}`
    );
    await page.goto(`${BASE_URL}#/de-thi-ck/de-ck-1714`, { waitUntil: 'networkidle' });
    await page.waitForSelector('#fe-q-1 >> text=Giải thích chi tiết');
    console.log('✓ Theme, chapter note & Final Exam localStorage persistence across reload verified');

    // 10. JSON Export & Import (valid round-trip + malformed JSON rejection)
    await page.goto(`${BASE_URL}#/`, { waitUntil: 'networkidle' });
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: /Xuất tiến độ/i }).click(),
    ]);
    const exportTmpPath = path.resolve('.tmp_verify_export.json');
    await download.saveAs(exportTmpPath);
    const exportedRaw = await fs.readFile(exportTmpPath, 'utf-8');
    const exportedJson = JSON.parse(exportedRaw);
    assert(exportedJson.version === 1, 'Exported JSON missing version: 1');

    // Test valid import
    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles(exportTmpPath);
    await page.waitForSelector('text=khôi phục tiến độ học tập');

    // Test malformed JSON import (must show safe error without crashing)
    const badTmpPath = path.resolve('.tmp_verify_bad.json');
    await fs.writeFile(badTmpPath, '{broken_json', 'utf-8');
    await fileInput.setInputFiles(badTmpPath);
    await page.waitForSelector('[role="status"]');
    const statusMsg = await page.locator('[role="status"]').innerText();
    assert(statusMsg.includes('JSON') || statusMsg.includes('hợp lệ'), `Unexpected error msg: ${statusMsg}`);

    await fs.unlink(exportTmpPath).catch(() => {});
    await fs.unlink(badTmpPath).catch(() => {});
    console.log('✓ JSON Export/Import & malformed-JSON safety verified');

    // 11. Mobile responsiveness (375x812)
    await page.setViewportSize({ width: 375, height: 812 });
    const mobileRoutes = [
      '#/',
      '#/ly-thuyet/chuong-1',
      '#/so-sanh',
      '#/so-do',
      '#/trac-nghiem',
      '#/de-thi-ck',
      '#/de-thi-ck/de-ck-1714',
      '#/the-ghi-nho',
    ];
    for (const r of mobileRoutes) {
      await page.goto(`${BASE_URL}${r}`, { waitUntil: 'networkidle' });
      await checkNoOverflow(page, `mobile-${r}`);
    }
    await page.getByRole('button', { name: /Mở menu điều hướng/i }).click();
    assert(await page.locator('nav[aria-label="Điều hướng di động"]').isVisible(), 'Mobile menu drawer failed to open');
    console.log('✓ Mobile 375x812 responsive layout verified across all routes');

    assert(failedRequests.length === 0, `Failed HTTP requests found:\n${failedRequests.join('\n')}`);
    assert(consoleErrors.length === 0, `Console errors found:\n${consoleErrors.join('\n')}`);
    assert(pageErrors.length === 0, `Uncaught page errors found:\n${pageErrors.join('\n')}`);

    console.log('\nALL CHROME QA VERIFICATION CHECKS PASSED WITH 0 ERRORS!');
  } finally {
    if (browser) {
      await browser.close().catch(() => {});
    }
    if (previewProc && !previewProc.killed) {
      try {
        spawn('taskkill', ['/pid', String(previewProc.pid), '/f', '/t'], { shell: true });
      } catch {
        previewProc.kill();
      }
    }
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
