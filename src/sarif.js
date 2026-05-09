import { mkdir, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { createHash } from 'node:crypto';
import { rules } from './rules.js';

function sarifLevel(severity) {
  if (severity === 'error') {
    return 'error';
  }
  if (severity === 'warning') {
    return 'warning';
  }
  return 'note';
}

function ruleEntries(results = []) {
  const focusRules = Object.values(rules).map((rule) => ({
    id: rule.code,
    name: rule.title,
    shortDescription: { text: rule.title },
    fullDescription: { text: rule.help },
    helpUri: rule.docs,
    defaultConfiguration: {
      level: sarifLevel(rule.severity)
    }
  }));
  const axeRules = new Map();
  for (const scanResult of results) {
    for (const violation of scanResult.axe?.violations || []) {
      const id = `axe/${violation.id}`;
      if (axeRules.has(id)) {
        continue;
      }
      axeRules.set(id, {
        id,
        name: violation.help || violation.id,
        shortDescription: { text: violation.help || violation.id },
        fullDescription: { text: violation.description || violation.help || violation.id },
        helpUri: violation.helpUrl,
        properties: {
          tags: violation.tags || []
        },
        defaultConfiguration: {
          level: axeLevel(violation.impact)
        }
      });
    }
  }
  return [...focusRules, ...axeRules.values()];
}

function resultEntries(results) {
  const focusResults = results.flatMap((scanResult) => scanResult.issues.map((issue) => ({
    ruleId: issue.code,
    level: sarifLevel(issue.severity),
    message: {
      text: `${issue.message} ${issue.help || ''}`.trim()
    },
    fingerprints: {
      'a11y-flow/v1': issue.fingerprint
    },
    properties: {
      route: scanResult.routeName,
      viewport: scanResult.viewportName,
      selector: issue.selector,
      step: issue.step,
      status: issue.status,
      evidence: issue.evidence
    },
    locations: [
      {
        physicalLocation: {
          artifactLocation: {
            uri: scanResult.target
          },
          region: {
            startLine: 1,
            snippet: {
              text: issue.selector
            }
          }
        },
        logicalLocations: [
          {
            name: `${scanResult.routeName}/${scanResult.viewportName}`,
            kind: 'function'
          }
        ]
      }
    ]
  })));
  const axeResults = results.flatMap((scanResult) => (scanResult.axe?.violations || []).flatMap((violation) => (
    violation.nodes || []
  ).map((node) => ({
    ruleId: `axe/${violation.id}`,
    level: axeLevel(violation.impact),
    message: {
      text: `${violation.help || violation.description || violation.id}${node.failureSummary ? ` ${node.failureSummary}` : ''}`.trim()
    },
    fingerprints: {
      'a11y-flow/axe/v1': stableFingerprint([
        scanResult.routeName,
        scanResult.viewportName,
        violation.id,
        (node.target || []).join(','),
        node.html
      ])
    },
    properties: {
      source: 'axe-core',
      route: scanResult.routeName,
      viewport: scanResult.viewportName,
      impact: violation.impact,
      tags: violation.tags,
      target: node.target,
      html: node.html
    },
    locations: [
      {
        physicalLocation: {
          artifactLocation: {
            uri: scanResult.target
          },
          region: {
            startLine: 1,
            snippet: {
              text: (node.target || []).join(', ')
            }
          }
        },
        logicalLocations: [
          {
            name: `${scanResult.routeName}/${scanResult.viewportName}`,
            kind: 'function'
          }
        ]
      }
    ]
  }))));
  return [...focusResults, ...axeResults];
}

function stableFingerprint(parts) {
  return createHash('sha256')
    .update(parts.map((part) => String(part ?? '').trim()).join('|'))
    .digest('hex');
}

function axeLevel(impact) {
  if (impact === 'critical' || impact === 'serious') {
    return 'error';
  }
  if (impact === 'moderate') {
    return 'warning';
  }
  return 'note';
}

export function buildSarif(results) {
  return {
    version: '2.1.0',
    $schema: 'https://json.schemastore.org/sarif-2.1.0.json',
    runs: [
      {
        tool: {
          driver: {
            name: 'a11y-flow',
            informationUri: 'https://github.com/a11y-flow/a11y-flow',
            rules: ruleEntries(results)
          }
        },
        results: resultEntries(results)
      }
    ]
  };
}

export async function writeSarif(results, outPath) {
  if (!outPath) {
    return;
  }
  await mkdir(dirname(outPath), { recursive: true });
  await writeFile(outPath, `${JSON.stringify(buildSarif(results), null, 2)}\n`, 'utf8');
}
