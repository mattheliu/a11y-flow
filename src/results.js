const DEFAULT_FAIL_SEVERITIES = ['error', 'warning'];

export function parseSeverityList(value, fallback = DEFAULT_FAIL_SEVERITIES) {
  if (!value) {
    return fallback;
  }
  return String(value)
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

export function countIssues(results, predicate = () => true) {
  return results.reduce((counts, result) => {
    for (const issue of result.issues) {
      if (!predicate(issue, result)) {
        continue;
      }
      counts.total += 1;
      counts[issue.severity] = (counts[issue.severity] || 0) + 1;
      counts[issue.status] = (counts[issue.status] || 0) + 1;
    }
    counts.suppressed += result.suppressed?.length || 0;
    return counts;
  }, { total: 0, error: 0, warning: 0, info: 0, new: 0, existing: 0, unbaselined: 0, suppressed: 0 });
}

export function countAxe(results) {
  return results.reduce((counts, result) => {
    if (!result.axe?.enabled) {
      return counts;
    }
    counts.enabled += 1;
    counts.violations += result.axe.violations?.length || 0;
    counts.incomplete += result.axe.incomplete?.length || 0;
    counts.nodes += (result.axe.violations || []).reduce((total, violation) => total + (violation.nodes?.length || 0), 0);
    if (result.axe.error) {
      counts.errors += 1;
    }
    return counts;
  }, { enabled: 0, violations: 0, incomplete: 0, nodes: 0, errors: 0 });
}

export function countFailingIssues(results, { failOn = 'all', failSeverity = DEFAULT_FAIL_SEVERITIES } = {}) {
  const severities = new Set(failSeverity);
  if (failOn === 'none') {
    return 0;
  }
  return countIssues(results, (issue) => {
    if (!severities.has(issue.severity)) {
      return false;
    }
    if (failOn === 'new') {
      return issue.status === 'new' || issue.status === 'unbaselined';
    }
    return true;
  }).total;
}

function escapeAnnotation(value) {
  return String(value ?? '')
    .replaceAll('%', '%25')
    .replaceAll('\r', '%0D')
    .replaceAll('\n', '%0A')
    .replaceAll(':', '%3A')
    .replaceAll(',', '%2C');
}

export function githubAnnotationLines(results, { failSeverity = DEFAULT_FAIL_SEVERITIES, onlyNew = false } = {}) {
  const severities = new Set(failSeverity);
  const lines = [];
  for (const result of results) {
    for (const issue of result.issues) {
      if (!severities.has(issue.severity)) {
        continue;
      }
      if (onlyNew && issue.status !== 'new' && issue.status !== 'unbaselined') {
        continue;
      }
      const level = issue.severity === 'error' ? 'error' : 'warning';
      const title = `${issue.code} in ${result.routeName}/${result.viewportName}`;
      const message = `${issue.message} ${issue.help || ''} Selector: ${issue.selector}`;
      lines.push(`::${level} title=${escapeAnnotation(title)}::${escapeAnnotation(message)}`);
    }
  }
  return lines;
}
