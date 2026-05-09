import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, relative } from 'node:path';
import { countAxe, countIssues } from './results.js';

function escapeMarkdown(value) {
  return String(value ?? '').replaceAll('|', '\\|').replaceAll('\n', ' ');
}

export function buildMarkdownSummary({ results, cwd = process.cwd() }) {
  const counts = countIssues(results);
  const axeCounts = countAxe(results);
  const lines = [
    '# a11y-flow summary',
    '',
    `Scanned ${results.length} page/viewport combinations.`,
    '',
    `Issues: ${counts.total} total, ${counts.error} error, ${counts.warning} warning, ${counts.info} info.`,
    `Baseline: ${counts.new || 0} new, ${counts.existing || 0} existing. Suppressed: ${counts.suppressed || 0}.`,
    axeCounts.enabled
      ? `Axe: ${axeCounts.violations} violations across ${axeCounts.nodes} nodes, ${axeCounts.incomplete} incomplete checks.`
      : 'Axe: disabled.',
    '',
    '| Route | Viewport | Steps | Reverse | Issues | New | Axe | Report |',
    '|---|---:|---:|---:|---:|---:|---:|---|'
  ];

  for (const result of results) {
    const issueCounts = countIssues([result]);
    const report = result.reportPath ? relative(cwd, result.reportPath) : '';
    lines.push([
      escapeMarkdown(result.routeName),
      escapeMarkdown(result.viewportName),
      result.steps.length,
      result.reverseSteps?.length || 0,
      result.issues.length,
      issueCounts.new || 0,
      result.axe?.enabled ? result.axe.violations?.length || 0 : '',
      report ? `[HTML](${escapeMarkdown(report)})` : ''
    ].join(' | ').replace(/^/, '| ').replace(/$/, ' |'));
  }

  const visibleIssues = results.flatMap((result) => result.issues.map((issue) => ({ result, issue })));
  if (visibleIssues.length) {
    lines.push('', '## Issues', '');
    lines.push('| Status | Severity | Route | Step | Code | Target | Evidence |');
    lines.push('|---|---|---|---:|---|---|---|');
    for (const { result, issue } of visibleIssues) {
      lines.push([
        escapeMarkdown(issue.status),
        escapeMarkdown(issue.severity),
        escapeMarkdown(`${result.routeName}/${result.viewportName}`),
        issue.step,
        escapeMarkdown(issue.code),
        escapeMarkdown(issue.label || issue.selector),
        escapeMarkdown(JSON.stringify(issue.evidence || {}))
      ].join(' | ').replace(/^/, '| ').replace(/$/, ' |'));
    }
  }

  const axeViolations = results.flatMap((result) => (result.axe?.violations || []).map((violation) => ({ result, violation })));
  if (axeViolations.length) {
    lines.push('', '## Axe', '');
    lines.push('axe-core results are reported separately from focus-flow baseline and CI failure counts.', '');
    lines.push('| Impact | Route | Rule | Nodes | Help |');
    lines.push('|---|---|---|---:|---|');
    for (const { result, violation } of axeViolations) {
      lines.push([
        escapeMarkdown(violation.impact),
        escapeMarkdown(`${result.routeName}/${result.viewportName}`),
        escapeMarkdown(`axe/${violation.id}`),
        violation.nodes?.length || 0,
        violation.helpUrl ? `[${escapeMarkdown(violation.help || violation.id)}](${escapeMarkdown(violation.helpUrl)})` : escapeMarkdown(violation.help || violation.description)
      ].join(' | ').replace(/^/, '| ').replace(/$/, ' |'));
    }
  }

  const suppressed = results.flatMap((result) => (result.suppressed || []).map((issue) => ({ result, issue })));
  if (suppressed.length) {
    lines.push('', '## Suppressed', '');
    lines.push('| Severity | Route | Step | Code | Target | Reason |');
    lines.push('|---|---|---:|---|---|---|');
    for (const { result, issue } of suppressed) {
      lines.push([
        escapeMarkdown(issue.severity),
        escapeMarkdown(`${result.routeName}/${result.viewportName}`),
        issue.step,
        escapeMarkdown(issue.code),
        escapeMarkdown(issue.label || issue.selector),
        escapeMarkdown(issue.suppression?.reason)
      ].join(' | ').replace(/^/, '| ').replace(/$/, ' |'));
    }
  }

  return `${lines.join('\n')}\n`;
}

export async function writeMarkdownSummary({ results, outPath, cwd = process.cwd() }) {
  await mkdir(dirname(outPath), { recursive: true });
  await writeFile(outPath, buildMarkdownSummary({ results, cwd }), 'utf8');
}
