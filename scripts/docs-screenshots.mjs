// Regenerates the cropped screenshots used by the /docs page.
//
// Usage: start the dev server (npm run dev), then
//   CHROME_PATH=/usr/bin/chromium BASE_URL=http://localhost:3000 npm run docs:screenshots
//
// Every shot is cropped to one control or panel so the docs show only what
// each step talks about. Output goes to public/docs/*.png.

import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';

const BASE = process.env.BASE_URL ?? 'http://localhost:3000';
const OUT = new URL('../public/docs/', import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH ?? '/usr/bin/chromium' });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
const page = await context.newPage();

/** Screenshot the union of the given locators plus some padding. */
async function shot(name, locators, pad = 8) {
  const list = [].concat(locators);
  await list[0].scrollIntoViewIfNeeded();
  const boxes = [];
  for (const l of list) {
    const box = await l.boundingBox();
    if (!box) throw new Error(`${name}: element not visible`);
    boxes.push(box);
  }
  // boundingBox is relative to the viewport; a full-page clip needs page coordinates.
  const scrollY = await page.evaluate(() => window.scrollY);
  const x = Math.max(0, Math.min(...boxes.map((b) => b.x)) - pad);
  const y = Math.max(0, Math.min(...boxes.map((b) => b.y)) - pad + scrollY);
  const right = Math.max(...boxes.map((b) => b.x + b.width)) + pad;
  const bottom = Math.max(...boxes.map((b) => b.y + b.height)) + pad + scrollY;
  await page.screenshot({ path: `${OUT}${name}.png`, clip: { x, y, width: right - x, height: bottom - y }, fullPage: true });
  console.log('saved', name);
}

const go = async (path) => {
  await page.goto(BASE + path, { waitUntil: 'load' });
  await page.waitForTimeout(2000);
};
/** All parts on the canvas, so circuit shots are cropped to the circuit itself. */
const nodes = async () => {
  await page.locator('.react-flow__controls-fitview').click();
  await page.waitForTimeout(400);
  return page.locator('.react-flow__node').all();
};
const card = (title) => page.locator('div.rounded-lg', { has: page.locator(`h3:text-is("${title}")`) }).last();

// Clean state, no welcome dialog, no chat widget in the way.
await go('/');
await page.evaluate(() => {
  localStorage.clear();
  localStorage.setItem('has-visited', 'true');
});
await page.addStyleTag({ content: '#chatbase-bubble-button,#chatbase-message-bubbles,nextjs-portal{display:none!important}' });
const hideWidgets = () =>
  page.addStyleTag({
    content:
      '#chatbase-bubble-button,#chatbase-message-bubbles,#chatbase-bubble-window,nextjs-portal{display:none!important}',
  });

// ---------- Console ----------
await go('/');
await hideWidgets();
await shot('console-header', page.locator('nav[aria-label="Sections"]'), 6);
await shot('console-toolbar', page.locator('button:has-text("Run (R)")').locator('..'));
await shot('console-editor', card('Assembly Editor'));
await page.locator('button:has-text("Run (R)")').click();
await page.waitForTimeout(800);
await shot('console-registers', card('Registers'));
await shot('console-output', page.locator('div.rounded-lg', { has: page.getByText('Console Output', { exact: true }) }).last());
await shot('console-memory', card('Memory View'));

// Processor menu
await page.evaluate(() => window.scrollTo(0, 0));
await page.waitForTimeout(300);
await page.locator('header [role=combobox]').first().click();
await page.waitForTimeout(400);
await shot('console-processor', [page.locator('header button[role=combobox]').first(), page.getByRole('listbox')]);
await page.getByRole('option', { name: 'Intel 8051' }).click({ force: true });
await page.waitForTimeout(600);

// Header menu with theme buttons
await page.getByRole('button', { name: 'Open menu' }).or(page.locator('header button:has(svg.lucide-menu)')).first().click();
await page.waitForTimeout(400);
await shot('theme-menu', page.locator('[role=dialog], [data-radix-popper-content-wrapper]').last());
await page.keyboard.press('Escape');

// Code -> gates with bit code
const bitCode = [
  '; Half adder: P1.0 + P1.1 -> sum P2.0, carry P2.1',
  'LOOP:',
  '    MOV C, P1.0',
  '    ANL C, /P1.1',
  '    MOV 00H, C',
  '    MOV C, P1.1',
  '    ANL C, /P1.0',
  '    ORL C, 00H',
  '    MOV P2.0, C',
  '    MOV C, P1.0',
  '    ANL C, P1.1',
  '    MOV P2.1, C',
  '    SJMP LOOP',
].join('\n');
await page.evaluate((code) => localStorage.setItem('code-8051', code), bitCode);
await go('/');
await hideWidgets();
await page.locator('header [role=combobox]').first().click();
await page.getByRole('option', { name: 'Intel 8051' }).click({ force: true });
await page.waitForTimeout(800);
await shot('convert-code', card('Assembly Editor'));
await page.getByRole('button', { name: 'Convert between code and circuit' }).click();
await page.waitForTimeout(300);
await shot('convert-menu-console', [
  page.locator('button[aria-label="Convert between code and circuit"]'),
  page.getByRole('menu'),
]);
await page.getByRole('menuitem', { name: 'Convert code to gates (opens Playground)' }).click();
await page.waitForTimeout(400);
await shot('convert-preview-gates', page.getByRole('alertdialog'));
await page.getByRole('button', { name: 'Replace circuit and open Playground' }).click();
await page.waitForURL('**/playground');
await page.waitForTimeout(1500);
await hideWidgets();
await shot('convert-result-circuit', await nodes(), 24);

// ---------- Playground ----------
const example = async (label) => {
  await page.selectOption('select:has(option:text("Load example…"))', { label });
  await page.waitForTimeout(600);
};
await shot('pg-toolbar', page.locator('button:has-text("Run clock")').locator('..'));
await shot('pg-palette', page.locator('aside').first());

await example('AND gate');
await page.getByRole('button', { name: 'OFF' }).first().click();
await page.getByRole('button', { name: 'OFF' }).first().click();
await page.waitForTimeout(400);
await shot('pg-and-gate', await nodes(), 24);
const gate = page.locator('.react-flow__node').filter({ hasText: 'AND' }).first();
await gate.click();
await page.waitForTimeout(300);
await shot('pg-truth-table', card('Selected part'));
const switches = page.locator('.react-flow__node').filter({ hasText: 'Switch' });
await shot('pg-pins', [gate, switches.nth(0), switches.nth(1)], 16);
await shot('pg-pin-name', page.locator('.react-flow__node').filter({ hasText: 'LED' }).first(), 12);

await example('Counter with LEDs');
for (let i = 0; i < 6; i++) {
  await page.getByRole('button', { name: 'Step clock' }).click();
  await page.waitForTimeout(80);
}
await shot('pg-counter', await nodes(), 24);
await shot('pg-clock-controls', [
  page.getByRole('button', { name: 'Run clock' }),
  page.getByRole('button', { name: 'Reset state' }),
]);
await shot('pg-examples', page.locator('select:has(option:text("Load example…"))'), 6);

// Gates -> code
await example('Half adder');
await page.getByRole('button', { name: 'Convert between code and circuit' }).click();
await page.waitForTimeout(300);
await shot('convert-menu-playground', [
  page.locator('button[aria-label="Convert between code and circuit"]'),
  page.getByRole('menu'),
]);
await page.getByRole('menuitem', { name: 'Convert circuit to code (opens Console)' }).click();
await page.waitForTimeout(400);
await shot('convert-preview-code', page.getByRole('alertdialog'));
await page.keyboard.press('Escape');

// Error example
await example('Counter with LEDs');
await page.getByRole('button', { name: 'Convert between code and circuit' }).click();
await page.getByRole('menuitem', { name: 'Convert circuit to code (opens Console)' }).click();
await page.waitForTimeout(400);
await shot('convert-error', page.getByRole('alertdialog'));
await page.keyboard.press('Escape');

// Markdown theme sample
await example('Half adder');
await page.evaluate(() => {
  document.documentElement.classList.add('markdown');
});
await page.waitForTimeout(300);
await shot('theme-markdown', card('Circuit'));

await browser.close();
