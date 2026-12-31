'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

test('PWA manifest names محفظتي and declares installable app icons', () => {
  const manifest = JSON.parse(read('manifest.webmanifest'));
  assert.equal(manifest.name, 'محفظتي');
  assert.equal(manifest.short_name, 'محفظتي');
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.start_url, '/');
  for (const size of [192, 512]) {
    const icon = manifest.icons.find(item => item.sizes === `${size}x${size}` && item.purpose === 'any');
    assert.ok(icon, `missing ${size}px standard icon`);
    const assetPath = path.join(root, icon.src.slice(1));
    assert.ok(fs.existsSync(assetPath), `missing asset ${icon.src}`);
    const png = fs.readFileSync(assetPath);
    assert.equal(png.toString('hex', 0, 8), '89504e470d0a1a0a', `${icon.src} is not a PNG`);
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [size, size]);
  }
  assert.ok(manifest.icons.some(icon => icon.purpose === 'maskable'));
});

test('PWA shell supports offline launch without caching the stock API', () => {
  const worker = read('sw.js');
  for (const asset of ['/', '/index.html', '/styles.css', '/app.js', '/portfolio.js', '/companies.js', '/manifest.webmanifest', '/icons/icon-192.png', '/icons/icon-512.png', '/icons/gold-holding.svg']) {
    assert.ok(worker.includes(`'${asset}'`), `offline shell missing ${asset}`);
  }
  assert.match(worker, /url\.pathname\.startsWith\('\/api\/'\)/);
  assert.match(worker, /cache\.match\('\/'\)/);
  assert.match(worker, /self\.clients\.claim\(\)/);
});

test('stock holdings show circular brands, history-only movement, mini charts, and gold artwork', () => {
  const app = read('app.js');
  const html = read('index.html');
  const css = read('styles.css');
  const gold = read('icons/gold-holding.svg');
  assert.match(app, /function observedShareMovement\(symbol\)/);
  assert.match(app, /لا توجد مقارنة سابقة/);
  assert.match(app, /function createMiniPriceChart\(symbol\)/);
  assert.match(app, /بين فحصين/);
  assert.match(app, /goldImage\.src = '\/icons\/gold-holding\.svg'/);
  assert.match(html, /class="gold-section-mark" src="\/icons\/gold-holding\.svg"/);
  assert.match(css, /\.company-logo-wrap, \.company-avatar, \.home-company-mark \{ border-radius: 50%; \}/);
  assert.match(gold, /<svg[^>]+viewBox="0 0 64 64"/);
  assert.match(read('scripts/build.js'), /'gold-holding\.svg'/);
});

test('portfolio hero shows the combined portfolio total while selected-share details stay separate', () => {
  const html = read('index.html');
  const hero = html.match(/<section class="instrument-card portfolio-total-card"[\s\S]*?<\/section>/)?.[0];
  assert.ok(hero);
  assert.match(hero, /quote-caption">إجمالي قيمة المحفظة<\/span>[\s\S]*?id="price"/);
  assert.doesNotMatch(hero, /AYRD|focus-company-select|share-price|السهم/);
  const stockCard = html.match(/<section class="stock-quote-card"[\s\S]*?<\/section>/)?.[0];
  assert.ok(stockCard);
  assert.match(stockCard, /id="focus-company-select"[\s\S]*?id="share-price"/);
  assert.match(stockCard, /id="price-kind"/);
  assert.doesNotMatch(stockCard, /focus-quote-updated|quote-state/);
  assert.match(html, /id="checked-at"/);
  assert.doesNotMatch(html, /welcome-mark/);
  const app = read('app.js');
  assert.ok(app.includes("new Intl.NumberFormat('de-DE'"));
  assert.ok(app.includes('لم يتغير السعر منذ آخر فحص ناجح'));
  assert.ok(app.includes('إغلاق منشور من SGBV، وليس سعراً مباشراً.'));
});

test('portfolio explanations are concise and quote metadata is not repeated', () => {
  const html = read('index.html');
  const status = html.match(/<p class="portfolio-status">([\s\S]*?)<\/p>/)?.[1] || '';
  assert.ok(status.length < 180);
  assert.match(status, /الترشيحات استرشادية/);
  assert.match(status, /لا فتوى ولا شهادة شرعية/);
  assert.doesNotMatch(status, /نصيحة استثمارية|SGBV/);
  assert.equal((html.match(/id="checked-at"/g) || []).length, 1);
  assert.doesNotMatch(html, /focus-quote-updated/);
});

test('portfolio total card contains an accessible history sparkline and never invents a trend', () => {
  const html = read('index.html');
  const hero = html.match(/<section class="instrument-card portfolio-total-card"[\s\S]*?<\/section>/)?.[0];
  assert.ok(hero);
  assert.match(hero, /id="portfolio-total-chart"[^>]*role="img"/);
  assert.match(hero, /id="portfolio-total-chart-hint"/);
  assert.match(hero, /class="portfolio-total-grid"/);
  assert.match(hero, /id="portfolio-total-points"/);
  const app = read('app.js');
  assert.match(app, /portfolio\.createSnapshot\(holdings, snapshotQuotes, freshSymbols, Date\.now\(\)\)/);
  assert.match(app, /history\.push\(snapshot\)/);
  assert.match(app, /visible\.length < 2/);
  assert.match(app, /smoothLinePath\(points\)/);
  assert.match(app, /path \+= ` C/);
  assert.match(app, /لا يمثل عائداً استثمارياً/);
  assert.match(app, /latestTotal > previousTotal \? 'positive' : latestTotal < previousTotal \? 'negative' : 'neutral'/);
  assert.match(app, /trend-\$\{trend\}/);
  assert.match(read('styles.css'), /trend-positive \.portfolio-total-line/);
  assert.match(read('styles.css'), /trend-negative \.portfolio-total-line/);
  assert.match(read('sw.js'), /mahfazati-shell-v29/);
});

test('mobile home previews real holdings and labels observed changes without implying returns', () => {
  const html = read('index.html');
  assert.match(html, /class="home-portfolio" data-mobile-screen="home"/);
  assert.match(html, /id="home-holdings-preview"/);
  assert.match(html, /class="market-note" data-mobile-screen="home"/);
  assert.match(html, /class="stock-quote-card" data-mobile-screen="portfolio"/);
  const app = read('app.js');
  assert.match(app, /function renderHomePortfolioPreview\(\)/);
  assert.match(app, /function renderPortfolioObservations\(\)/);
  assert.match(app, /بين فحصين/);
  assert.match(app, /quote\?\.fetchedAt \? dateTime\(quote\.fetchedAt\)/);
  assert.match(app, /fallback\.textContent = company\.symbol\.slice\(0, 2\); fallback\.hidden = true/);
  assert.match(app, /logo\.addEventListener\('error', \(\) => \{ logo\.hidden = true; fallback\.hidden = false; \}/);
  assert.match(app, /ليس عائداً استثمارياً/);
  const css = read('styles.css');
  assert.match(css, /\.home-portfolio \{ display: block/);
  assert.match(css, /\.portfolio-total-observed-change\.up/);
  assert.match(css, /\.portfolio-total-observed-change\.down/);
  assert.match(css, /\.home-company-mark img \{[^}]*background: #fff/);
  assert.match(css, /\.home-company-fallback/);
});

test('gold is a local portfolio asset priced from a dated parallel-market reference', () => {
  const html = read('index.html');
  const app = read('app.js');
  assert.match(html, /id="gold-form"/);
  assert.match(html, /id="gold-weight"/);
  assert.match(html, /id="gold-karat"/);
  assert.match(html, /id="gold-cost-per-gram"/);
  assert.match(html, /مرجع EXDZ للسوق الموازية/);
  assert.match(html, /id="gold-value"/);
  assert.match(html, /id="gold-difference"/);
  assert.match(html, /سعر الشراء السابق للغرام/);
  assert.match(html, /سعر السوق الحالي للغرام · تلقائي/);
  assert.match(html, /id="gold-performance-status"/);
  assert.match(app, /ربح غير محقق تقديري/);
  assert.match(app, /خسارة غير محققة تقديرية/);
  assert.doesNotMatch(html, /id="gold-weight"[^>]*value=/);
  assert.match(app, /const GOLD_HOLDING_KEY = 'mahfazati-gold-holding-v1'/);
  assert.match(app, /async function refreshGoldQuote\(\)/);
  assert.match(app, /fetch\('\/api\/gold'/);
  assert.match(app, /calculateCombinedPortfolioTotal\(\)/);
  assert.match(app, /portfolio\.estimateGoldValue\(goldHolding\.grams/);
  assert.match(app, /goldHolding\.paidPerGram/);
  const goldApi = read('api/gold.js');
  assert.match(goldApi, /https:\/\/www\.exchangedz\.com\/gold/);
  assert.match(goldApi, /age > 7 \* 86_400_000/);
  const devServer = read('dev-server.js');
  assert.match(devServer, /pathname === '\/api\/gold'/);
  const portfolio = read('portfolio.js');
  assert.match(portfolio, /function estimateGoldValue\(grams, unitPrice\)/);
  assert.match(portfolio, /unit === 'gram'/);
});

test('cash savings are device-local money that counts in the portfolio total', () => {
  const html = read('index.html');
  const app = read('app.js');
  assert.match(html, /id="cash-form"/);
  assert.match(html, /id="cash-name"/);
  assert.match(html, /id="cash-amount"/);
  assert.match(html, /id="cash-list"/);
  assert.match(html, /id="cash-title">المدخرات النقدية</);
  assert.doesNotMatch(html, /id="cash-amount"[^>]*value=/);
  assert.match(app, /const CASH_KEY = 'mahfazati-cash-savings-v1'/);
  assert.match(app, /function readCashSavings\(\)/);
  assert.match(app, /function renderCashSavings\(\)/);
  assert.match(app, /function saveCashSaving\(event\)/);
  assert.match(app, /function removeCashSaving\(id\)/);
  assert.match(app, /cashSavingsTotal\(\)/);
  assert.match(app, /shiftPortfolioHistory\(/);
  assert.match(app, /localStorage\.setItem\(CASH_KEY, JSON\.stringify\(next\)\)/);
  const totalStart = app.indexOf('function calculateCombinedPortfolioTotal() {');
  const totalEnd = app.indexOf('\n  }', totalStart);
  assert.match(app.slice(totalStart, totalEnd), /cashSavingsTotal\(\)/);
  const snapshotStart = app.indexOf('function savePortfolioObservation(');
  const snapshotEnd = app.indexOf('\n  }', snapshotStart);
  assert.match(app.slice(snapshotStart, snapshotEnd), /cashTotal/);
  assert.match(html, /الأسهم والذهب والنقد · دج/);
});

test('projects are device-local portfolio goals that show progress without changing asset totals', () => {
  const html = read('index.html');
  const app = read('app.js');
  const css = read('styles.css');
  assert.match(html, /id="projects" data-mobile-screen="projects"/);
  assert.match(html, /id="project-form"/);
  assert.match(html, /id="project-name"/);
  assert.match(html, /id="project-target"/);
  assert.match(html, /id="projects-list"/);
  assert.match(html, /محلي على هذا الجهاز/);
  assert.doesNotMatch(html, /id="project-target"[^>]*value=/);
  assert.match(app, /const PROJECTS_KEY = 'mahfazati-projects-v1'/);
  assert.match(app, /function readProjects\(\)/);
  assert.match(app, /function renderProjects\(\)/);
  assert.match(app, /role', 'progressbar'/);
  assert.match(app, /const formattedAmount = total === null \? '—' : number\(total\)/);
  assert.match(app, /wholeDzd\(currentValue\)/);
  assert.match(app, /localStorage\.setItem\(PROJECTS_KEY, JSON\.stringify\(next\)\)/);
  const totalStart = app.indexOf('function calculateCombinedPortfolioTotal() {');
  const totalEnd = app.indexOf('\n  }', totalStart);
  const totalCalculation = app.slice(totalStart, totalEnd);
  assert.ok(totalCalculation);
  assert.doesNotMatch(totalCalculation, /projects|PROJECTS_KEY/);
  assert.match(css, /\.project-progress-track/);
});

test('finance UI uses clear rectangular cards with a single prominent portfolio total', () => {
  const css = read('styles.css');
  const designSystem = css.slice(css.lastIndexOf('/* Unified finance-app card system'));
  assert.match(designSystem, /--card-radius:\s*12px/);
  assert.match(designSystem, /\.stock-quote-card,[\s\S]*?\.portfolio-section,[\s\S]*?\.chart-panel,[\s\S]*?\.summary-card/);
  assert.match(designSystem, /\.portfolio-total-card\s*\{[\s\S]*?min-height:\s*144px[\s\S]*?border-radius:\s*var\(--card-radius\)/);
  assert.match(designSystem, /\.summary-card\.summary-date\s*\{[^}]*background:\s*var\(--card-surface\)/);
  const worker = read('sw.js');
  assert.match(worker, /mahfazati-shell-v29/);
});

test('mobile experience uses five real app tabs with a persistent touch-friendly bottom bar', () => {
  const html = read('index.html');
  for (const screen of ['home', 'portfolio', 'projects', 'chart', 'history']) {
    assert.ok(html.includes(`data-screen-target="${screen}"`));
    assert.ok(html.includes(`data-mobile-screen="${screen}"`));
  }
  assert.match(html, /viewport-fit=cover/);
  assert.match(html, /<nav class="bottom-nav" aria-label="التنقل الرئيسي">/);
  const css = read('styles.css');
  const referenceMobile = css.slice(css.lastIndexOf('/* Responsive portfolio dashboard'));
  assert.match(referenceMobile, /\.home-portfolio \{ display: block/);
  assert.match(referenceMobile, /\.bottom-nav \{[^}]*border-radius: 26px 26px 0 0/);
  assert.match(referenceMobile, /\.bottom-nav a\.active::after/);
  assert.match(referenceMobile, /padding: 6px 12px calc\(6px \+ env\(safe-area-inset-bottom/);
  const app = read('app.js');
  assert.match(app, /applyMobileScreen\(link\.dataset\.screenTarget, \{ updateHash: true, scroll: true \}\)/);
  assert.match(app, /mobileScrollPositions\[previousScreen\] = window\.scrollY/);
});

test('web app links its manifest, install metadata and service worker registration', () => {
  const html = read('index.html');
  assert.match(html, /rel="manifest" href="\/manifest\.webmanifest"/);
  assert.match(html, /id="install-app"/);
  assert.match(html, /apple-mobile-web-app-title" content="محفظتي"/);
  assert.match(html, /<span class="quote-caption">إجمالي قيمة المحفظة<\/span>/);
  assert.match(html, /id="share-price"/);
  assert.match(html, /id="focus-company-select"/);
  assert.match(html, /id="focus-company-logo"/);
  assert.match(html, /id="details-symbol"/);
  const app = read('app.js');
  const vercel = JSON.parse(read('vercel.json'));
  assert.ok(app.includes('calculateCombinedPortfolioTotal()'));
  assert.ok(app.includes("fetch('/api/gold'"));
  assert.ok(app.includes('ui.price.textContent = formattedAmount;'));
  assert.match(html, /id="company-select"/);
  assert.match(html, /id="company-list"/);
  assert.match(html, /id="quote-refresh-feedback"/);
  assert.ok(app.includes("fetch('/api/quotes'"));
  assert.ok(app.includes('logoWrap.appendChild(logo)'));
  assert.ok(app.includes("logo.addEventListener('error'"));
  assert.ok(app.includes('company-logo-fallback'));
  assert.ok(app.includes('renderSelectedQuote()'));
  assert.ok(app.includes("selectedSymbol = companies.get(ui.focusSelect.value)"));
  assert.ok(app.includes('historyKey(symbol)'));
  assert.ok(app.includes("localStorage.setItem(PORTFOLIO_KEY, JSON.stringify(positions))"));
  const contentSecurityPolicy = vercel.headers.find(rule => rule.source === '/(.*)').headers.find(header => header.key === 'Content-Security-Policy').value;
  for (const host of ['https://www.ayrade.com', 'https://www.biopharmdz.com', 'https://www.saidalgroup.dz', 'https://moustachir.dz']) assert.ok(contentSecurityPolicy.includes(host));
  assert.match(read('dev-server.js'), /pathname === '\/api\/quotes'/);
  assert.ok(read('scripts/build.js').includes("'companies.js'"));
  assert.ok(app.includes("navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' })"));
  assert.match(read('app.js'), /controllerchange/);
  assert.match(read('app.js'), /beforeinstallprompt/);
  assert.ok(vercel.headers.some(rule => rule.source === '/sw.js' && rule.headers.some(header => header.key === 'Cache-Control' && header.value.includes('no-store'))));
});
