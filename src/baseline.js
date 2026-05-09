import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';

const BASELINE_VERSION = 1;

function stableIssueFingerprint(issue) {
  return [
    issue.routeName,
    issue.viewportName,
    issue.code,
    issue.selector,
    issue.label,
    issue.stepTag,
    issue.target
  ].map((part) => String(part ?? '').trim()).join('|');
}

export async function loadBaseline(path) {
  try {
    const raw = await readFile(path, 'utf8');
    const parsed = JSON.parse(raw);
    return {
      version: parsed.version ?? BASELINE_VERSION,
      fingerprints: new Set(parsed.issues?.map((issue) => issue.fingerprint) ?? []),
      issues: parsed.issues ?? []
    };
  } catch (error) {
    if (error.code === 'ENOENT') {
      return {
        version: BASELINE_VERSION,
        fingerprints: new Set(),
        issues: []
      };
    }
    throw error;
  }
}

export function compareBaseline(result, baseline, baselinePath) {
  const nextFingerprints = new Set(result.issues.map((issue) => issue.fingerprint));
  let newCount = 0;
  let existingCount = 0;

  for (const issue of result.issues) {
    if (baseline.fingerprints.has(issue.fingerprint)) {
      issue.status = 'existing';
      existingCount += 1;
    } else {
      issue.status = 'new';
      newCount += 1;
    }
  }

  const resolved = baseline.issues
    .filter((issue) => !nextFingerprints.has(issue.fingerprint))
    .map((issue) => ({ ...issue, status: 'resolved' }));

  return {
    path: baselinePath,
    updated: false,
    counts: {
      new: newCount,
      existing: existingCount,
      resolved: resolved.length
    },
    resolved
  };
}

export async function writeBaseline(result, path) {
  const baseline = {
    version: BASELINE_VERSION,
    target: result.target,
    updatedAt: new Date().toISOString(),
    issues: result.issues.map((issue) => ({
      fingerprint: issue.fingerprint || stableIssueFingerprint(issue),
      code: issue.code,
      severity: issue.severity,
      selector: issue.selector,
      routeName: issue.routeName,
      viewportName: issue.viewportName,
      label: issue.label,
      stepTag: issue.stepTag,
      target: issue.target,
      evidence: issue.evidence
    })).sort((a, b) => a.fingerprint.localeCompare(b.fingerprint))
  };
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, `${JSON.stringify(baseline, null, 2)}\n`, 'utf8');
}
