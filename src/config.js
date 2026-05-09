import { readFile } from 'node:fs/promises';
import { dirname, isAbsolute, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export function normalizeTarget(input, baseDir = process.cwd()) {
  if (/^https?:\/\//i.test(input) || /^file:\/\//i.test(input)) {
    return input;
  }
  return pathToFileURL(resolve(baseDir, input)).toString();
}

export function slugify(value) {
  return String(value)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'scan';
}

export async function loadConfig(path) {
  const configPath = resolve(path);
  if (configPath.endsWith('.json')) {
    const raw = await readFile(configPath, 'utf8');
    return { config: JSON.parse(raw), configDir: dirname(configPath), configPath };
  }
  const imported = await import(`${pathToFileURL(configPath).toString()}?t=${Date.now()}`);
  return { config: imported.default ?? imported, configDir: dirname(configPath), configPath };
}

export function resolvePathMaybe(path, baseDir) {
  if (!path) {
    return '';
  }
  return isAbsolute(path) ? path : resolve(baseDir, path);
}

export function normalizeViewport(viewport, fallbackName = 'desktop') {
  if (typeof viewport === 'string') {
    const [width, height] = viewport.split('x').map(Number);
    return validateViewport({ name: viewport, width, height });
  }
  return validateViewport({
    name: viewport.name || fallbackName,
    width: Number(viewport.width),
    height: Number(viewport.height)
  });
}

function validateViewport(viewport) {
  if (!Number.isFinite(viewport.width) || viewport.width < 1 || !Number.isFinite(viewport.height) || viewport.height < 1) {
    throw new Error(`Viewport ${viewport.name || ''} must include positive numeric width and height.`);
  }
  return viewport;
}

function positiveNumber(value, name) {
  const next = Number(value);
  if (!Number.isFinite(next) || next < 1) {
    throw new Error(`${name} must be a positive number.`);
  }
  return next;
}

function nonNegativeNumber(value, name) {
  const next = Number(value);
  if (!Number.isFinite(next) || next < 0) {
    throw new Error(`${name} must be zero or a positive number.`);
  }
  return next;
}

function normalizeWaitUntil(value = 'networkidle') {
  if (!['load', 'domcontentloaded', 'networkidle', 'commit'].includes(value)) {
    throw new Error('waitUntil must be one of: load, domcontentloaded, networkidle, commit.');
  }
  return value;
}

export function expandConfig(config, configDir, cliOptions) {
  const routes = config.routes ?? [];
  if (!Array.isArray(routes) || routes.length === 0) {
    throw new Error('Config must include a non-empty routes array.');
  }

  const viewports = (config.viewports ?? [config.viewport ?? cliOptions.viewport])
    .map((viewport, index) => normalizeViewport(viewport, `viewport-${index + 1}`));

  return {
    outDir: resolvePathMaybe(cliOptions.outDir || config.outDir || 'reports/a11y-flow', configDir),
    markdown: resolvePathMaybe(cliOptions.markdown || config.markdown || 'reports/a11y-flow-summary.md', configDir),
    json: resolvePathMaybe(cliOptions.json || config.json || '', configDir),
    sarif: resolvePathMaybe(cliOptions.sarif || config.sarif || '', configDir),
    index: resolvePathMaybe(cliOptions.index || config.index || '', configDir),
    baseline: resolvePathMaybe(cliOptions.baseline || config.baseline || '', configDir),
    annotation: cliOptions.annotation || config.annotation || '',
    stepSummary: cliOptions.stepSummary || config.stepSummary || '',
    failSeverity: cliOptions.failSeverity || config.failSeverity || 'error,warning',
    updateBaseline: cliOptions.updateBaseline || Boolean(config.updateBaseline),
    failOn: cliOptions.failOn || config.failOn || '',
    headed: cliOptions.headed || Boolean(config.headed),
    axe: cliOptions.axe || Boolean(config.axe),
    axeOptions: config.axeOptions || {},
    maxTabs: positiveNumber(cliOptions.maxTabs ?? config.maxTabs ?? 80, 'maxTabs'),
    reverse: config.reverse !== false,
    reverseMaxTabs: nonNegativeNumber(cliOptions.reverseMaxTabs ?? config.reverseMaxTabs ?? 8, 'reverseMaxTabs'),
    waitUntil: normalizeWaitUntil(config.waitUntil || 'networkidle'),
    ignore: config.ignore || config.suppressions || [],
    viewports,
    routes: routes.map((route, index) => ({
      name: route.name || `route-${index + 1}`,
      url: normalizeTarget(route.url, configDir),
      flow: route.flow ? resolvePathMaybe(route.flow, configDir) : '',
      maxTabs: positiveNumber(route.maxTabs ?? cliOptions.maxTabs ?? config.maxTabs ?? 80, `routes[${index}].maxTabs`),
      reverse: route.reverse ?? config.reverse ?? true,
      reverseMaxTabs: nonNegativeNumber(route.reverseMaxTabs ?? cliOptions.reverseMaxTabs ?? config.reverseMaxTabs ?? 8, `routes[${index}].reverseMaxTabs`),
      ignore: [...(config.ignore || config.suppressions || []), ...(route.ignore || route.suppressions || [])],
      waitUntil: normalizeWaitUntil(route.waitUntil || config.waitUntil || 'networkidle')
    }))
  };
}
