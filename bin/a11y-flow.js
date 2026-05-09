#!/usr/bin/env node
import { appendFile, mkdir, writeFile } from 'node:fs/promises';
import { dirname, extname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { compareBaseline, loadBaseline, writeBaseline } from '../src/baseline.js';
import { expandConfig, loadConfig, normalizeTarget, slugify } from '../src/config.js';
import { writeIndexReport } from '../src/index-report.js';
import { buildMarkdownSummary, writeMarkdownSummary } from '../src/markdown.js';
import { writeHtmlReport } from '../src/report.js';
import { countAxe, countFailingIssues, githubAnnotationLines, parseSeverityList } from '../src/results.js';
import { writeSarif } from '../src/sarif.js';
import { scanFocusFlow } from '../src/scanner.js';
import { applySuppressions, validateSuppressions } from '../src/suppression.js';

function usage() {
  return `Usage:
  a11y-flow scan <url-or-file> [--out reports/focus-flow.html] [--json reports/focus-flow.json]
    [--baseline .a11y-flow-baseline.json] [--update-baseline] [--fail-on all|new|none]
    [--fail-severity error,warning] [--annotation github] [--step-summary path]
    [--max-tabs 80] [--reverse-max-tabs 8] [--viewport 1440x1000] [--axe] [--headed]

  a11y-flow scan --config a11y-flow.config.js [--out-dir reports/a11y-flow]
    [--markdown reports/a11y-flow-summary.md] [--json reports/a11y-flow.json]
    [--annotation github] [--fail-severity error,warning]

  a11y-flow init [--force]

Examples:
  a11y-flow scan https://example.com
  a11y-flow scan ./examples/demo.html --max-tabs 24 --out reports/demo.html
  a11y-flow scan --config ./a11y-flow.config.js --baseline .a11y-flow-baseline.json --fail-on new
  a11y-flow init`;
}

function parseArgs(argv) {
  const [command, maybeTarget, ...rest] = argv;
  const options = {
    out: 'reports/focus-flow.html',
    outDir: '',
    markdown: '',
    json: '',
    sarif: '',
    index: '',
    baseline: '',
    config: '',
    annotation: '',
    stepSummary: '',
    failSeverity: '',
    updateBaseline: false,
    failOn: '',
    maxTabs: undefined,
    reverseMaxTabs: undefined,
    viewport: { width: 1440, height: 1000 },
    headed: false
  };

  let target = maybeTarget;
  const args = [...rest];
  if (maybeTarget?.startsWith('--')) {
    target = '';
    args.unshift(maybeTarget);
  }

  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (arg === '--out') {
      options.out = args[++index];
    } else if (arg === '--out-dir') {
      options.outDir = args[++index];
    } else if (arg === '--markdown') {
      options.markdown = args[++index];
    } else if (arg === '--json') {
      options.json = args[++index];
    } else if (arg === '--sarif') {
      options.sarif = args[++index];
    } else if (arg === '--index') {
      options.index = args[++index];
    } else if (arg === '--baseline') {
      options.baseline = args[++index];
    } else if (arg === '--config') {
      options.config = args[++index];
    } else if (arg === '--annotation') {
      options.annotation = args[++index];
    } else if (arg === '--step-summary') {
      options.stepSummary = args[++index];
    } else if (arg === '--fail-severity') {
      options.failSeverity = args[++index];
    } else if (arg === '--update-baseline') {
      options.updateBaseline = true;
    } else if (arg === '--fail-on') {
      options.failOn = args[++index];
    } else if (arg === '--max-tabs') {
      options.maxTabs = Number(args[++index]);
    } else if (arg === '--reverse-max-tabs') {
      options.reverseMaxTabs = Number(args[++index]);
    } else if (arg === '--viewport') {
      const [width, height] = args[++index].split('x').map(Number);
      options.viewport = { width, height };
    } else if (arg === '--headed') {
      options.headed = true;
    } else if (arg === '--axe') {
      options.axe = true;
    } else if (arg === '--force') {
      options.force = true;
    } else if (arg === '--help' || arg === '-h') {
      options.help = true;
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }

  if (options.maxTabs !== undefined && (!Number.isFinite(options.maxTabs) || options.maxTabs < 1)) {
    throw new Error('--max-tabs must be a positive number');
  }
  if (options.reverseMaxTabs !== undefined && (!Number.isFinite(options.reverseMaxTabs) || options.reverseMaxTabs < 0)) {
    throw new Error('--reverse-max-tabs must be zero or a positive number');
  }
  if (!Number.isFinite(options.viewport.width) || !Number.isFinite(options.viewport.height)) {
    throw new Error('--viewport must use WIDTHxHEIGHT, for example 1440x1000');
  }
  if (!['', 'all', 'new', 'none'].includes(options.failOn)) {
    throw new Error('--fail-on must be one of: all, new, none');
  }

  return { command, target, options };
}

async function writeStarterFile(path, content, force) {
  try {
    if (!force) {
      await import('node:fs/promises').then(({ access }) => access(path));
      throw new Error(`${path} already exists. Re-run with --force to overwrite.`);
    }
  } catch (error) {
    if (error.code !== 'ENOENT') {
      throw error;
    }
  }
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, content, 'utf8');
}

async function initProject(options) {
  await writeStarterFile('a11y-flow.config.js', `export default {
  outDir: 'reports/a11y-flow',
  markdown: 'reports/a11y-flow-summary.md',
  json: 'reports/a11y-flow.json',
  sarif: 'reports/a11y-flow.sarif',
  index: 'reports/a11y-flow/index.html',
  baseline: '.a11y-flow-baseline.json',
  failOn: 'new',
  failSeverity: 'error,warning',
  maxTabs: 80,
  axe: false,
  ignore: [
    {
      code: 'focus-cycle',
      reason: 'Full-page scans intentionally continue until focus cycles.'
    }
  ],
  viewports: [
    { name: 'desktop', width: 1440, height: 1000 },
    { name: 'mobile', width: 390, height: 844 }
  ],
  routes: [
    { name: 'home', url: 'http://localhost:3000' }
  ]
};
`, options.force);

  await writeStarterFile('.github/workflows/a11y-flow.yml', `name: a11y-flow

on:
  pull_request:
  workflow_dispatch:

jobs:
  focus-flow:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: npm
      - run: npm ci
      - run: npx playwright install --with-deps chromium
      - name: Run a11y-flow
        run: |
          npx a11y-flow scan --config ./a11y-flow.config.js \\
            --annotation github \\
            --fail-on new \\
            --fail-severity error,warning
      - uses: github/codeql-action/upload-sarif@v3
        if: always()
        with:
          sarif_file: reports/a11y-flow.sarif
      - uses: actions/upload-artifact@v4
        if: always()
        with:
          name: a11y-flow-report
          path: |
            reports/a11y-flow
            reports/a11y-flow-summary.md
            reports/a11y-flow.json
            reports/a11y-flow.sarif
`, options.force);

  console.log('Created a11y-flow.config.js and .github/workflows/a11y-flow.yml');
}

function looksLikeConfig(path) {
  return ['.js', '.mjs', '.cjs', '.json'].includes(extname(path || ''));
}

function omitScreenshots(result) {
  const { screenshot, ...jsonResult } = result;
  return jsonResult;
}

async function applyBaseline(results, options, baselinePath) {
  if (!baselinePath) {
    return { newIssueCount: results.reduce((count, result) => count + result.issues.length, 0) };
  }

  const aggregate = {
    target: 'aggregate',
    issues: results.flatMap((result) => result.issues)
  };
  const baseline = await loadBaseline(baselinePath);
  const comparison = compareBaseline(aggregate, baseline, baselinePath);

  for (const result of results) {
    const counts = result.issues.reduce((next, issue) => {
      next[issue.status] = (next[issue.status] || 0) + 1;
      return next;
    }, { new: 0, existing: 0, resolved: 0 });
    result.baseline = {
      path: baselinePath,
      updated: false,
      counts,
      resolved: []
    };
  }

  if (options.updateBaseline) {
    await writeBaseline(aggregate, baselinePath);
    for (const result of results) {
      for (const issue of result.issues) {
        issue.status = 'existing';
      }
      result.baseline.updated = true;
      result.baseline.counts = {
        new: 0,
        existing: result.issues.length,
        resolved: 0
      };
    }
    comparison.updated = true;
    comparison.counts.new = 0;
    comparison.counts.existing = aggregate.issues.length;
  }

  return { newIssueCount: comparison.counts.new, comparison };
}

async function writeJson(path, payload) {
  if (!path) {
    return;
  }
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
}

async function appendStepSummary(path, markdown) {
  if (!path) {
    return;
  }
  await mkdir(dirname(path), { recursive: true });
  await appendFile(path, `\n${markdown}`, 'utf8');
}

function emitAnnotations(results, options) {
  if (options.annotation !== 'github') {
    return;
  }
  const failSeverity = parseSeverityList(options.failSeverity);
  const onlyNew = (options.failOn || 'all') === 'new';
  for (const line of githubAnnotationLines(results, { failSeverity, onlyNew })) {
    console.log(line);
  }
}

async function scanSingle(target, options) {
  const result = await scanFocusFlow(normalizeTarget(target), {
    ...options,
    maxTabs: options.maxTabs ?? 80,
    reverseMaxTabs: options.reverseMaxTabs ?? 8,
    routeName: 'page',
    viewportName: `${options.viewport.width}x${options.viewport.height}`
  });
  applySuppressions(result, []);

  const reportPath = resolve(options.out);
  await mkdir(dirname(reportPath), { recursive: true });
  await applyBaseline([result], options, options.baseline ? resolve(options.baseline) : '');
  await writeHtmlReport(result, reportPath);
  await writeJson(options.json ? resolve(options.json) : '', omitScreenshots(result));
  const results = [result];
  if (options.sarif) {
    await writeSarif(results, resolve(options.sarif));
  }
  emitAnnotations(results, options);
  if (options.stepSummary) {
    await appendStepSummary(resolve(options.stepSummary), buildMarkdownSummary({ results }));
  } else if (process.env.GITHUB_STEP_SUMMARY) {
    await appendStepSummary(process.env.GITHUB_STEP_SUMMARY, buildMarkdownSummary({ results }));
  }

  const issueCount = result.issues.length;
  const newIssueCount = result.baseline?.counts.new ?? issueCount;
  const axeCounts = countAxe(results);
  console.log(`Scanned ${result.steps.length} focus steps.`);
  console.log(`Found ${issueCount} issue${issueCount === 1 ? '' : 's'}${options.baseline ? ` (${newIssueCount} new)` : ''}.`);
  if (axeCounts.enabled) {
    console.log(`Axe: ${axeCounts.violations} violation${axeCounts.violations === 1 ? '' : 's'} across ${axeCounts.nodes} node${axeCounts.nodes === 1 ? '' : 's'}.`);
  }
  console.log(`Report: ${reportPath}`);
  if (options.json) {
    console.log(`JSON: ${resolve(options.json)}`);
  }
  if (options.sarif) {
    console.log(`SARIF: ${resolve(options.sarif)}`);
  }
  if (options.baseline) {
    console.log(`Baseline: ${resolve(options.baseline)}${options.updateBaseline ? ' updated' : ''}`);
  }
  const failSeverity = parseSeverityList(options.failSeverity);
  const failOn = options.failOn || (options.baseline ? 'new' : 'all');
  return {
    issueCount,
    newIssueCount,
    failingIssueCount: countFailingIssues(results, { failOn, failSeverity })
  };
}

async function scanConfig(configPath, cliOptions) {
  const { config, configDir } = await loadConfig(configPath);
  const expanded = expandConfig(config, configDir, cliOptions);
  validateSuppressions(expanded.ignore);
  for (const route of expanded.routes) {
    validateSuppressions(route.ignore);
  }
  await mkdir(expanded.outDir, { recursive: true });

  const results = [];
  for (const route of expanded.routes) {
    const flow = route.flow
      ? (await import(`${pathToFileURL(route.flow).toString()}?t=${Date.now()}`)).default
      : null;
    if (route.flow && typeof flow !== 'function') {
      throw new Error(`Route flow must export a default function: ${route.flow}`);
    }
    for (const viewport of expanded.viewports) {
      const viewportName = viewport.name || `${viewport.width}x${viewport.height}`;
      const result = await scanFocusFlow(route.url, {
        ...expanded,
        maxTabs: route.maxTabs,
        reverse: route.reverse,
        reverseMaxTabs: route.reverseMaxTabs,
        viewport,
        routeName: route.name,
        viewportName,
        flow
      });
      applySuppressions(result, route.ignore);
      const htmlName = `${slugify(route.name)}-${slugify(viewportName)}.html`;
      result.reportPath = resolve(expanded.outDir, htmlName);
      results.push(result);
    }
  }

  const baselinePath = expanded.baseline ? resolve(expanded.baseline) : '';
  const { newIssueCount } = await applyBaseline(results, expanded, baselinePath);

  for (const result of results) {
    await writeHtmlReport(result, result.reportPath);
  }

  await writeMarkdownSummary({ results, outPath: expanded.markdown, cwd: configDir });
  await writeIndexReport({
    results,
    outPath: expanded.index || resolve(expanded.outDir, 'index.html'),
    cwd: expanded.outDir
  });
  if (expanded.stepSummary || process.env.GITHUB_STEP_SUMMARY) {
    await appendStepSummary(expanded.stepSummary || process.env.GITHUB_STEP_SUMMARY, buildMarkdownSummary({ results, cwd: configDir }));
  }
  await writeJson(expanded.json, {
    scannedAt: new Date().toISOString(),
    results: results.map(omitScreenshots)
  });
  await writeSarif(results, expanded.sarif);
  emitAnnotations(results, expanded);

  const issueCount = results.reduce((count, result) => count + result.issues.length, 0);
  const stepCount = results.reduce((count, result) => count + result.steps.length, 0);
  const axeCounts = countAxe(results);
  console.log(`Scanned ${results.length} page/viewport combinations (${stepCount} focus steps).`);
  console.log(`Found ${issueCount} issue${issueCount === 1 ? '' : 's'}${baselinePath ? ` (${newIssueCount} new)` : ''}.`);
  if (axeCounts.enabled) {
    console.log(`Axe: ${axeCounts.violations} violation${axeCounts.violations === 1 ? '' : 's'} across ${axeCounts.nodes} node${axeCounts.nodes === 1 ? '' : 's'}.`);
  }
  console.log(`Reports: ${expanded.outDir}`);
  console.log(`Markdown: ${expanded.markdown}`);
  console.log(`Index: ${expanded.index || resolve(expanded.outDir, 'index.html')}`);
  if (expanded.json) {
    console.log(`JSON: ${expanded.json}`);
  }
  if (expanded.sarif) {
    console.log(`SARIF: ${expanded.sarif}`);
  }
  if (baselinePath) {
    console.log(`Baseline: ${baselinePath}${expanded.updateBaseline ? ' updated' : ''}`);
  }

  const failOn = expanded.failOn || (baselinePath ? 'new' : 'all');
  const failSeverity = parseSeverityList(expanded.failSeverity);
  return {
    issueCount,
    newIssueCount,
    failOn,
    failingIssueCount: countFailingIssues(results, { failOn, failSeverity })
  };
}

async function main() {
  const { command, target, options } = parseArgs(process.argv.slice(2));
  if (options.help || !command) {
    console.log(usage());
    return;
  }
  if (command === 'init') {
    await initProject(options);
    return;
  }
  if (command !== 'scan') {
    console.error(usage());
    process.exitCode = 1;
    return;
  }

  let outcome;
  const configTarget = options.config || (target && looksLikeConfig(target) ? target : '');
  if (configTarget) {
    outcome = await scanConfig(configTarget, options);
  } else if (target) {
    outcome = await scanSingle(target, options);
    outcome.failOn = options.failOn || (options.baseline ? 'new' : 'all');
  } else {
    console.error(usage());
    process.exitCode = 1;
    return;
  }

  if (outcome.failOn === 'none') {
    process.exitCode = 0;
  } else if (outcome.failOn === 'new') {
    process.exitCode = outcome.failingIssueCount > 0 ? 2 : 0;
  } else {
    process.exitCode = outcome.failingIssueCount > 0 ? 2 : 0;
  }
}

main().catch((error) => {
  console.error(error.stack || error.message);
  process.exitCode = 1;
});
