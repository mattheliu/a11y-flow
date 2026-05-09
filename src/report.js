import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, relative, resolve } from 'node:path';

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function countBy(items, key) {
  return items.reduce((counts, item) => {
    const value = item[key] || 'unknown';
    counts[value] = (counts[value] || 0) + 1;
    return counts;
  }, {});
}

function summaryCards(result) {
  const severity = countBy(result.issues, 'severity');
  const baseline = result.baseline?.counts;
  const axeViolations = result.axe?.violations?.length || 0;
  const axeNodes = (result.axe?.violations || []).reduce((total, violation) => total + (violation.nodes?.length || 0), 0);
  const cards = [
    ['Focus Steps', result.steps.length, `${result.maxTabs} max tabs`],
    ['Reverse Steps', result.reverseSteps?.length || 0, 'Shift+Tab samples'],
    ['Issues', result.issues.length, `${severity.error || 0} error / ${severity.warning || 0} warning / ${severity.info || 0} info`],
    ['Suppressed', result.suppressed?.length || 0, 'ignored with reason'],
    ['Viewport', `${result.viewport.width}x${result.viewport.height}`, 'scan size']
  ];
  if (baseline) {
    cards.push(['Baseline', `${baseline.new} new`, `${baseline.existing} existing / ${baseline.resolved} resolved`]);
  }
  if (result.axe?.enabled) {
    cards.push(['Axe', axeViolations, `${axeNodes} affected node${axeNodes === 1 ? '' : 's'}`]);
  }
  return cards.map(([label, value, detail]) => `<div class="metric">
    <span>${escapeHtml(label)}</span>
    <strong>${escapeHtml(value)}</strong>
    <small>${escapeHtml(detail)}</small>
  </div>`).join('');
}

function filterButtons(result) {
  const baselineFilters = result.baseline
    ? '<button class="filter" type="button" data-filter="new">New</button><button class="filter" type="button" data-filter="existing">Existing</button>'
    : '';
  return `<button class="filter" type="button" data-filter="all" aria-pressed="true">All</button>
        <button class="filter" type="button" data-filter="error">Errors</button>
        <button class="filter" type="button" data-filter="warning">Warnings</button>
        <button class="filter" type="button" data-filter="info">Info</button>
        ${baselineFilters}`;
}

function issueRows(issues, docBase) {
  if (!issues.length) {
    return '<p class="empty">No focus flow issues detected by the current prototype rules.</p>';
  }
  return issues.map((issue) => `<article class="issue-row" data-step="${issue.step}" data-severity="${escapeHtml(issue.severity)}" data-status="${escapeHtml(issue.status)}">
    <button class="issue-jump" type="button" data-step="${issue.step}">
      <span class="pill ${escapeHtml(issue.severity)}">${escapeHtml(issue.severity)}</span>
      <span class="issue-main">
        <strong>${escapeHtml(issue.title || issue.code)}</strong>
        <span>${escapeHtml(issue.message)}</span>
      </span>
      <span class="issue-meta">
        <span class="status ${escapeHtml(issue.status)}">${escapeHtml(issue.status)}</span>
        <span>${issue.step > 0 ? `step ${escapeHtml(issue.step)}` : 'state'}</span>
      </span>
    </button>
    <details class="issue-detail">
      <summary>Evidence and fix</summary>
      <dl>
        <dt>Rule</dt>
        <dd><code>${escapeHtml(issue.code)}</code>${issue.docs ? ` · <a href="${escapeHtml(`${docBase}/${issue.docs}`)}">docs</a>` : ''}</dd>
        <dt>Fix</dt>
        <dd>${escapeHtml(issue.help)}</dd>
        <dt>Selector</dt>
        <dd><code>${escapeHtml(issue.selector)}</code></dd>
        <dt>Evidence</dt>
        <dd><code>${escapeHtml(JSON.stringify(issue.evidence || {}))}</code></dd>
      </dl>
    </details>
  </article>`).join('');
}

function axeRows(axe) {
  if (!axe?.enabled) {
    return '';
  }
  if (axe.error) {
    return `<div class="axe-panel">
      <h2>Axe</h2>
      <p class="empty">axe-core could not complete: ${escapeHtml(axe.error)}</p>
    </div>`;
  }
  const violations = axe.violations || [];
  const incomplete = axe.incomplete || [];
  if (!violations.length && !incomplete.length) {
    return `<div class="axe-panel">
      <h2>Axe</h2>
      <p class="empty">No axe-core violations or incomplete checks reported.</p>
    </div>`;
  }
  const violationRows = violations.map((violation) => `<article class="axe-row">
    <div class="axe-head">
      <span class="pill ${escapeHtml(violation.impact === 'critical' || violation.impact === 'serious' ? 'error' : 'warning')}">${escapeHtml(violation.impact)}</span>
      <strong>${escapeHtml(violation.help || violation.id)}</strong>
    </div>
    <p>${escapeHtml(violation.description)}</p>
    <p class="meta"><code>axe/${escapeHtml(violation.id)}</code>${violation.helpUrl ? ` · <a href="${escapeHtml(violation.helpUrl)}">axe docs</a>` : ''} · ${violation.nodes?.length || 0} node${(violation.nodes?.length || 0) === 1 ? '' : 's'}</p>
    <details>
      <summary>Targets</summary>
      <ol>
        ${(violation.nodes || []).slice(0, 8).map((node) => `<li>
          <code>${escapeHtml((node.target || []).join(', '))}</code>
          ${node.failureSummary ? `<small>${escapeHtml(node.failureSummary)}</small>` : ''}
        </li>`).join('')}
      </ol>
    </details>
  </article>`).join('');
  const incompleteRows = incomplete.length ? `<details class="axe-incomplete">
    <summary>${incomplete.length} incomplete axe check${incomplete.length === 1 ? '' : 's'}</summary>
    <div class="axe-list">
      ${incomplete.map((item) => `<div>
        <code>axe/${escapeHtml(item.id)}</code>
        <span>${escapeHtml(item.help || item.description)}</span>
      </div>`).join('')}
    </div>
  </details>` : '';
  return `<div class="axe-panel">
    <h2>Axe</h2>
    <p class="meta">axe-core results are reported separately from focus-flow baseline and CI failure counts.</p>
    <div class="axe-list">${violationRows}</div>
    ${incompleteRows}
  </div>`;
}

function suppressedRows(issues = []) {
  if (!issues.length) {
    return '';
  }
  return `<details class="suppressed">
    <summary>${issues.length} suppressed issue${issues.length === 1 ? '' : 's'}</summary>
    <div class="suppressed-list">
      ${issues.map((issue) => `<div>
        <span class="status suppressed-pill">suppressed</span>
        <code>${escapeHtml(issue.code)}</code>
        <span>${escapeHtml(issue.label || issue.selector)}</span>
        <small>${escapeHtml(issue.suppression?.reason)}</small>
      </div>`).join('')}
    </div>
  </details>`;
}

function resolvedRows(result) {
  const resolved = result.baseline?.resolved ?? [];
  if (!resolved.length) {
    return '';
  }
  return `<details class="baseline-resolved">
    <summary>${resolved.length} resolved baseline issue${resolved.length === 1 ? '' : 's'}</summary>
    <div class="resolved-list">
      ${resolved.map((issue) => `<div>
        <span class="status resolved">resolved</span>
        <code>${escapeHtml(issue.code)}</code>
        <span>${escapeHtml(issue.selector)}</span>
      </div>`).join('')}
    </div>
  </details>`;
}

function stepRows(steps) {
  return steps.map((step) => `<tr id="step-${step.index}">
    <td><a href="#step-${step.index}">${step.index}</a></td>
    <td><code>${escapeHtml(step.tag)}</code></td>
    <td>${escapeHtml(step.label || step.text || step.href || '(no obvious label)')}</td>
    <td><code>${escapeHtml(step.selector)}</code></td>
    <td>${step.visible ? 'yes' : 'no'}</td>
    <td>${step.hasVisibleFocus ? 'yes' : 'maybe no'}</td>
    <td><code>${escapeHtml(step.focusStyle?.outlineStyle)} ${escapeHtml(step.focusStyle?.outlineWidth)}</code>${step.tabPress !== step.index ? `<br><small>Tab press ${step.tabPress}</small>` : ''}</td>
  </tr>`).join('');
}

function overlays(steps) {
  return steps.map((step) => {
    const { x, y, width, height } = step.rect;
    const hidden = step.visible ? '' : ' hidden-focus';
    return `<a class="focus-box${hidden}" href="#step-${step.index}" data-step="${step.index}" style="left:${x}px;top:${y}px;width:${Math.max(width, 18)}px;height:${Math.max(height, 18)}px;">
      <span>${step.index}</span>
    </a>`;
  }).join('');
}

function serializedResult(result) {
  const axeViolations = result.axe?.enabled ? result.axe.violations?.length || 0 : null;
  return escapeHtml(JSON.stringify({
    target: result.target,
    scannedAt: result.scannedAt,
    steps: result.steps.length,
    issues: result.issues.length,
    axeViolations,
    baseline: result.baseline?.counts ?? null
  }, null, 2));
}

export async function writeHtmlReport(result, outPath) {
  await mkdir(dirname(outPath), { recursive: true });
  const docBase = relative(dirname(outPath), resolve('.')).replaceAll('\\', '/') || '.';
  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>a11y-flow report</title>
  <style>
    :root {
      color-scheme: light;
      --paper: #f4f1ea;
      --panel: #fffdfa;
      --ink: #171717;
      --muted: #686057;
      --line: #d7d0c4;
      --rail: #28231d;
      --accent: #006c67;
      --accent-2: #c94824;
      --danger: #b42318;
      --warn: #966400;
      --info: #175cd3;
      --resolved: #237a3b;
      --shadow: 0 18px 44px rgba(40, 35, 29, 0.12);
    }
    * { box-sizing: border-box; }
    html { scroll-behavior: smooth; }
    body {
      margin: 0;
      background:
        linear-gradient(90deg, rgba(23,23,23,0.035) 1px, transparent 1px) 0 0 / 24px 24px,
        var(--paper);
      color: var(--ink);
      font: 14px/1.5 Charter, "Iowan Old Style", Georgia, serif;
    }
    code, th, .metric span, .metric small, .pill, .status, button, .meta {
      font-family: "SF Mono", ui-monospace, Menlo, Consolas, monospace;
    }
    header {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
      gap: 20px;
      padding: 28px 32px;
      border-bottom: 3px solid var(--rail);
      background: var(--panel);
    }
    h1 { margin: 0 0 8px; font-size: 32px; letter-spacing: 0; line-height: 1.05; }
    h2 { margin: 0 0 14px; font-size: 18px; letter-spacing: 0; }
    .meta { color: var(--muted); margin: 0; overflow-wrap: anywhere; font-size: 12px; }
    .summary {
      display: grid;
      grid-template-columns: repeat(4, minmax(150px, 1fr));
      gap: 12px;
      padding: 20px 32px 0;
    }
    .metric {
      background: var(--panel);
      border: 1px solid var(--line);
      border-top: 4px solid var(--rail);
      padding: 14px;
      min-height: 104px;
    }
    .metric span, .metric small { display: block; color: var(--muted); font-size: 12px; }
    .metric strong { display: block; margin: 6px 0 4px; font-size: 28px; line-height: 1.1; }
    main {
      display: grid;
      grid-template-columns: minmax(330px, 440px) minmax(0, 1fr);
      gap: 18px;
      padding: 20px 32px 40px;
      align-items: start;
    }
    section {
      background: var(--panel);
      border: 1px solid var(--line);
      box-shadow: var(--shadow);
      overflow: hidden;
    }
    .panel-pad { padding: 18px; }
    .controls {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin-bottom: 14px;
    }
    .filter {
      min-height: 34px;
      border: 1px solid var(--line);
      background: #f8f5ef;
      color: var(--ink);
      padding: 0 10px;
      cursor: pointer;
    }
    .filter[aria-pressed="true"] {
      background: var(--rail);
      color: white;
      border-color: var(--rail);
    }
    .issue-list {
      display: grid;
      gap: 8px;
      max-height: 680px;
      overflow: auto;
      padding-right: 4px;
    }
    .issue-row {
      border: 1px solid var(--line);
      background: #fffaf2;
    }
    .issue-jump {
      display: grid;
      grid-template-columns: auto minmax(0, 1fr);
      gap: 10px;
      width: 100%;
      border: 0;
      background: transparent;
      color: inherit;
      text-align: left;
      padding: 12px;
      cursor: pointer;
    }
    .issue-jump:hover, .issue-jump:focus-visible {
      outline: 3px solid var(--accent);
      outline-offset: 2px;
    }
    .issue-row.is-hidden { display: none; }
    .issue-main { display: grid; gap: 4px; min-width: 0; }
    .issue-main strong { font-size: 14px; }
    .issue-main span { color: var(--muted); }
    .issue-main code { color: var(--rail); overflow-wrap: anywhere; font-size: 11px; }
    .issue-detail {
      border-top: 1px solid var(--line);
      padding: 10px 12px 12px 50px;
    }
    .issue-detail summary {
      cursor: pointer;
      color: var(--muted);
      font-family: "SF Mono", ui-monospace, Menlo, Consolas, monospace;
      font-size: 12px;
    }
    .issue-detail dl {
      display: grid;
      grid-template-columns: 72px minmax(0, 1fr);
      gap: 8px 12px;
      margin: 10px 0 0;
    }
    .issue-detail dt {
      color: var(--muted);
      font-family: "SF Mono", ui-monospace, Menlo, Consolas, monospace;
      font-size: 12px;
    }
    .issue-detail dd { margin: 0; overflow-wrap: anywhere; }
    .issue-detail a { color: var(--accent); font-weight: 700; }
    .issue-meta {
      grid-column: 2;
      display: flex;
      gap: 8px;
      align-items: center;
      color: var(--muted);
      font-size: 12px;
    }
    .pill, .status {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-height: 24px;
      padding: 2px 8px;
      border-radius: 999px;
      font-size: 11px;
      font-weight: 700;
      color: white;
      white-space: nowrap;
    }
    .error { background: var(--danger); }
    .warning { background: var(--warn); }
    .info { background: var(--info); }
    .new { background: var(--accent-2); }
    .existing { background: #62584c; }
    .unbaselined { background: var(--rail); }
    .resolved { background: var(--resolved); }
    .suppressed-pill { background: #6b4e16; }
    .viewer {
      display: grid;
      gap: 18px;
    }
    .shot-wrap {
      overflow: auto;
      max-height: 760px;
      background: #24211d;
      border-top: 4px solid var(--rail);
    }
    .shot {
      position: relative;
      display: inline-block;
      margin: 18px;
      background: white;
    }
    .shot img { display: block; max-width: none; }
    .focus-box {
      position: absolute;
      border: 3px solid var(--accent);
      outline: 2px solid white;
      text-decoration: none;
      pointer-events: auto;
    }
    .focus-box.hidden-focus {
      border-color: var(--danger);
      border-style: dashed;
      background: rgba(180, 35, 24, 0.12);
    }
    .focus-box.is-active {
      border-color: var(--accent-2);
      box-shadow: 0 0 0 6px rgba(201, 72, 36, 0.28);
      z-index: 4;
    }
    .focus-box span {
      position: absolute;
      top: -14px;
      left: -14px;
      display: grid;
      place-items: center;
      width: 28px;
      height: 28px;
      border-radius: 50%;
      background: var(--accent);
      color: white;
      font-weight: 800;
      font-size: 12px;
    }
    .focus-box.hidden-focus span, .focus-box.is-active span { background: var(--accent-2); }
    .table-wrap { overflow: auto; max-height: 540px; }
    table { width: 100%; border-collapse: collapse; background: var(--panel); }
    th, td {
      padding: 10px 8px;
      border-bottom: 1px solid var(--line);
      text-align: left;
      vertical-align: top;
    }
    th {
      position: sticky;
      top: 0;
      background: #eee8dc;
      color: var(--muted);
      font-size: 11px;
      text-transform: uppercase;
      z-index: 1;
    }
    td code { font-size: 11px; overflow-wrap: anywhere; }
    tr:target { background: #fff0cc; }
    .empty { color: var(--muted); margin: 0; }
    .baseline-resolved {
      margin-top: 14px;
      border-top: 1px solid var(--line);
      padding-top: 12px;
    }
    .baseline-resolved summary { cursor: pointer; color: var(--muted); }
    .resolved-list { display: grid; gap: 8px; margin-top: 10px; }
    .resolved-list div { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
    .suppressed {
      margin-top: 14px;
      border-top: 1px solid var(--line);
      padding-top: 12px;
    }
    .suppressed summary { cursor: pointer; color: var(--muted); }
    .suppressed-list { display: grid; gap: 8px; margin-top: 10px; }
    .suppressed-list div { display: grid; gap: 4px; border: 1px solid var(--line); padding: 10px; }
    .suppressed-list small { color: var(--muted); }
    .axe-panel {
      display: grid;
      gap: 12px;
      margin-top: 18px;
      border-top: 1px solid var(--line);
      padding-top: 16px;
    }
    .axe-list { display: grid; gap: 10px; }
    .axe-row {
      display: grid;
      gap: 8px;
      border: 1px solid var(--line);
      background: #fffaf2;
      padding: 12px;
    }
    .axe-head {
      display: grid;
      grid-template-columns: auto minmax(0, 1fr);
      gap: 10px;
      align-items: start;
    }
    .axe-row p { margin: 0; color: var(--muted); }
    .axe-row details summary, .axe-incomplete summary {
      cursor: pointer;
      color: var(--muted);
      font-family: "SF Mono", ui-monospace, Menlo, Consolas, monospace;
      font-size: 12px;
    }
    .axe-row ol { margin: 8px 0 0; padding-left: 18px; }
    .axe-row li { margin: 0 0 8px; }
    .axe-row small { display: block; margin-top: 4px; color: var(--muted); white-space: pre-wrap; }
    .axe-row a { color: var(--accent); font-weight: 700; }
    .axe-incomplete {
      border-top: 1px solid var(--line);
      padding-top: 12px;
    }
    .axe-incomplete .axe-list div { display: grid; gap: 4px; border: 1px solid var(--line); padding: 10px; }
    pre {
      margin: 0;
      padding: 14px;
      background: #24211d;
      color: #f8f5ef;
      overflow: auto;
      font-size: 12px;
    }
    @media (max-width: 980px) {
      header, main { grid-template-columns: 1fr; }
      .summary { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    }
    @media (max-width: 620px) {
      header, .summary, main { padding-left: 16px; padding-right: 16px; }
      .summary { grid-template-columns: 1fr; }
      h1 { font-size: 26px; }
    }
  </style>
</head>
<body>
  <header>
    <div>
      <h1>a11y-flow focus report</h1>
      <p class="meta">${escapeHtml(result.routeName || 'page')} / ${escapeHtml(result.viewportName || `${result.viewport.width}x${result.viewport.height}`)} · ${escapeHtml(result.target)} · ${escapeHtml(result.scannedAt)}</p>
    </div>
    <pre>${serializedResult(result)}</pre>
  </header>
  <div class="summary">${summaryCards(result)}</div>
  <main>
    <section class="panel-pad">
      <h2>Issues</h2>
      <div class="controls" aria-label="Issue filters">
        ${filterButtons(result)}
      </div>
      <div class="issue-list">${issueRows(result.issues, docBase)}</div>
      ${suppressedRows(result.suppressed)}
      ${resolvedRows(result)}
      ${axeRows(result.axe)}
    </section>
    <div class="viewer">
      <section>
        <div class="panel-pad">
          <h2>Focus Path</h2>
          <p class="meta">Click an issue or numbered overlay to jump between the table and screenshot.</p>
        </div>
        <div class="shot-wrap">
          <div class="shot">
            <img src="data:image/png;base64,${result.screenshot}" alt="Page screenshot with focus path overlays">
            ${overlays(result.steps)}
          </div>
        </div>
      </section>
      <section>
        <div class="panel-pad">
          <h2>Focus Steps</h2>
        </div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>#</th><th>Tag</th><th>Label/Text</th><th>Selector</th><th>Visible</th><th>Focus</th><th>Style</th></tr></thead>
            <tbody>${stepRows(result.steps)}</tbody>
          </table>
        </div>
      </section>
      <section>
        <div class="panel-pad">
          <h2>Reverse Steps</h2>
          <p class="meta">Collected with Shift+Tab from the final forward focus position.</p>
        </div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>#</th><th>Tag</th><th>Label/Text</th><th>Selector</th><th>Visible</th><th>Focus</th><th>Style</th></tr></thead>
            <tbody>${stepRows(result.reverseSteps || [])}</tbody>
          </table>
        </div>
      </section>
    </div>
  </main>
  <script>
    const filters = [...document.querySelectorAll('.filter')];
    const rows = [...document.querySelectorAll('.issue-row')];
    const boxes = [...document.querySelectorAll('.focus-box')];
    const setActiveStep = (step) => {
      boxes.forEach((box) => box.classList.toggle('is-active', box.dataset.step === String(step)));
    };
    document.querySelectorAll('.issue-jump').forEach((row) => {
      row.addEventListener('click', () => {
        const step = row.dataset.step;
        setActiveStep(step);
        if (Number(step) > 0) {
          document.querySelector('#step-' + step)?.scrollIntoView({ block: 'center' });
        }
      });
    });
    boxes.forEach((box) => {
      box.addEventListener('click', () => setActiveStep(box.dataset.step));
    });
    filters.forEach((filter) => {
      filter.addEventListener('click', () => {
        const value = filter.dataset.filter;
        filters.forEach((item) => item.setAttribute('aria-pressed', String(item === filter)));
        rows.forEach((row) => {
          const match = value === 'all' || row.dataset.severity === value || row.dataset.status === value;
          row.classList.toggle('is-hidden', !match);
        });
      });
    });
  </script>
</body>
</html>`;

  await writeFile(outPath, html, 'utf8');
}
