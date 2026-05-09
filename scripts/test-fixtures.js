import { strict as assert } from 'node:assert';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { scanFocusFlow } from '../src/scanner.js';

const cases = [
  ['fixtures/hidden-focus.html', 'hidden-focus'],
  ['fixtures/weak-focus.html', 'weak-focus-indicator'],
  ['fixtures/missing-focus-label.html', 'missing-focus-label'],
  ['fixtures/positive-tabindex.html', 'positive-tabindex'],
  ['examples/dialog.html', 'dialog-focus-leak', async ({ page }) => {
    await page.getByRole('button', { name: 'Edit profile' }).click();
  }],
  ['examples/dialog.html', 'dialog-escape-not-close', async ({ page }) => {
    await page.getByRole('button', { name: 'Edit profile' }).click();
  }],
  ['examples/menu.html', 'menu-focus-outside', async ({ page }) => {
    await page.getByRole('button', { name: 'Account' }).click();
  }],
  ['examples/menu.html', 'menu-escape-not-close', async ({ page }) => {
    await page.getByRole('button', { name: 'Account' }).click();
  }],
  ['examples/combobox.html', 'combobox-expanded-without-listbox', async ({ page }) => {
    await page.getByRole('combobox', { name: 'City' }).click();
  }],
  ['examples/combobox.html', 'combobox-active-descendant-missing', async ({ page }) => {
    await page.getByRole('combobox', { name: 'City' }).click();
  }],
  ['examples/combobox.html', 'combobox-escape-not-close', async ({ page }) => {
    await page.getByRole('combobox', { name: 'City' }).click();
  }]
];

for (const [file, expectedCode, flow] of cases) {
  const target = pathToFileURL(resolve(file)).toString();
  const result = await scanFocusFlow(target, {
    maxTabs: 8,
    headed: false,
    viewport: { width: 1024, height: 768 },
    viewportName: 'fixture',
    routeName: file,
    flow
  });
  const codes = result.issues.map((issue) => issue.code);
  assert(
    codes.includes(expectedCode),
    `${file} expected ${expectedCode}, got ${codes.join(', ') || 'no issues'}`
  );
  console.log(`ok ${file} -> ${expectedCode}`);
}
