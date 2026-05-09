function matchesText(actual, expected) {
  if (!expected) {
    return true;
  }
  return String(actual ?? '').includes(String(expected));
}

function matchesSuppression(issue, suppression) {
  return matchesText(issue.code, suppression.code)
    && matchesText(issue.selector, suppression.selector)
    && matchesText(issue.routeName, suppression.route)
    && matchesText(issue.viewportName, suppression.viewport)
    && matchesText(issue.label, suppression.label);
}

export function validateSuppressions(suppressions = []) {
  for (const suppression of suppressions) {
    if (!suppression.reason || !String(suppression.reason).trim()) {
      throw new Error(`Suppression for ${suppression.code || suppression.selector || 'issue'} must include a reason.`);
    }
    if (!suppression.code && !suppression.selector && !suppression.route && !suppression.viewport && !suppression.label) {
      throw new Error('Suppression must include at least one matcher: code, selector, route, viewport, or label.');
    }
  }
}

export function applySuppressions(result, suppressions = []) {
  const active = [];
  const suppressed = [];

  for (const issue of result.issues) {
    const match = suppressions.find((suppression) => matchesSuppression(issue, suppression));
    if (match) {
      suppressed.push({
        ...issue,
        status: 'suppressed',
        suppression: {
          reason: match.reason,
          code: match.code || '',
          selector: match.selector || '',
          route: match.route || '',
          viewport: match.viewport || '',
          label: match.label || ''
        }
      });
    } else {
      active.push(issue);
    }
  }

  result.issues = active;
  result.suppressed = [...(result.suppressed || []), ...suppressed];
  return result;
}
