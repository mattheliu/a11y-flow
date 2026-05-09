import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, relative } from 'node:path';
import { countAxe, countIssues } from './results.js';

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function rows(results, cwd) {
  return results.map((result) => {
    const counts = countIssues([result]);
    const report = result.reportPath ? relative(cwd, result.reportPath) : '';
    return `<tr>
      <td>${escapeHtml(result.routeName)}</td>
      <td>${escapeHtml(result.viewportName)}</td>
      <td>${result.steps.length}</td>
      <td>${result.reverseSteps?.length || 0}</td>
      <td>${counts.total}</td>
      <td>${counts.error}</td>
      <td>${counts.warning}</td>
      <td>${counts.new || 0}</td>
      <td>${result.axe?.enabled ? result.axe.violations?.length || 0 : ''}</td>
      <td><a href="${escapeHtml(report)}">Open report</a></td>
    </tr>`;
  }).join('');
}

export async function writeIndexReport({ results, outPath, cwd = process.cwd() }) {
  await mkdir(dirname(outPath), { recursive: true });
  const counts = countIssues(results);
  const axeCounts = countAxe(results);
  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>a11y-flow index</title>
  <style>
    :root {
      --paper: #f4f1ea;
      --panel: #fffdfa;
      --ink: #171717;
      --muted: #686057;
      --line: #d7d0c4;
      --rail: #28231d;
      --accent: #006c67;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      color: var(--ink);
      background: var(--paper);
      font: 14px/1.5 Charter, "Iowan Old Style", Georgia, serif;
    }
    header {
      padding: 30px 34px;
      background: var(--panel);
      border-bottom: 3px solid var(--rail);
    }
    h1 { margin: 0 0 8px; font-size: 32px; letter-spacing: 0; }
    main { padding: 24px 34px 42px; display: grid; gap: 18px; }
    .metrics {
      display: grid;
      grid-template-columns: repeat(6, minmax(130px, 1fr));
      gap: 12px;
    }
    .metric, table {
      background: var(--panel);
      border: 1px solid var(--line);
      box-shadow: 0 18px 44px rgba(40, 35, 29, 0.12);
    }
    .metric { padding: 14px; border-top: 4px solid var(--rail); }
    .metric span { display: block; color: var(--muted); font-family: ui-monospace, Menlo, Consolas, monospace; font-size: 12px; }
    .metric strong { display: block; margin-top: 6px; font-size: 28px; }
    table { width: 100%; border-collapse: collapse; }
    th, td { padding: 12px 10px; border-bottom: 1px solid var(--line); text-align: left; }
    th { background: #eee8dc; color: var(--muted); font-family: ui-monospace, Menlo, Consolas, monospace; font-size: 12px; }
    a { color: var(--accent); font-weight: 700; }
    .meta { color: var(--muted); margin: 0; font-family: ui-monospace, Menlo, Consolas, monospace; font-size: 12px; }
    @media (max-width: 800px) {
      .metrics { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      header, main { padding-left: 16px; padding-right: 16px; }
    }
  </style>
</head>
<body>
  <header>
    <h1>a11y-flow report index</h1>
    <p class="meta">${new Date().toISOString()} · ${results.length} page/viewport combinations</p>
  </header>
  <main>
    <section class="metrics">
      <div class="metric"><span>Total Issues</span><strong>${counts.total}</strong></div>
      <div class="metric"><span>Errors</span><strong>${counts.error}</strong></div>
      <div class="metric"><span>Warnings</span><strong>${counts.warning}</strong></div>
      <div class="metric"><span>New</span><strong>${counts.new || 0}</strong></div>
      <div class="metric"><span>Suppressed</span><strong>${counts.suppressed || 0}</strong></div>
      <div class="metric"><span>Axe Violations</span><strong>${axeCounts.violations}</strong></div>
    </section>
    <section>
      <table>
        <thead><tr><th>Route</th><th>Viewport</th><th>Steps</th><th>Reverse</th><th>Issues</th><th>Errors</th><th>Warnings</th><th>New</th><th>Axe</th><th>Report</th></tr></thead>
        <tbody>${rows(results, cwd)}</tbody>
      </table>
    </section>
  </main>
</body>
</html>`;
  await writeFile(outPath, html, 'utf8');
}
