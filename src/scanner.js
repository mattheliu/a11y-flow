import { chromium } from 'playwright';
import { PNG } from 'pngjs';
import { createRequire } from 'node:module';
import { getRule } from './rules.js';

const require = createRequire(import.meta.url);
const axeCorePath = require.resolve('axe-core/axe.min.js');

const FOCUS_SCRIPT = () => {
  const element = document.activeElement;
  if (!element || element === document.body) {
    return null;
  }

  const textFromIds = (ids) => ids
    .split(/\s+/)
    .map((id) => document.getElementById(id)?.innerText?.trim() || '')
    .filter(Boolean)
    .join(' ');

  const labelFor = (target) => {
    const ariaLabelledBy = target.getAttribute('aria-labelledby');
    if (ariaLabelledBy) {
      return textFromIds(ariaLabelledBy);
    }
    if (target.getAttribute('aria-label')) {
      return target.getAttribute('aria-label');
    }
    if (target.id) {
      const explicit = document.querySelector(`label[for="${CSS.escape(target.id)}"]`);
      if (explicit) {
        return explicit.innerText.trim();
      }
    }
    const wrappingLabel = target.closest('label');
    if (wrappingLabel) {
      return wrappingLabel.innerText.trim();
    }
    if (target.getAttribute('alt')) {
      return target.getAttribute('alt');
    }
    if (target.getAttribute('title')) {
      return target.getAttribute('title');
    }
    return '';
  };

  const rect = element.getBoundingClientRect();
  const style = window.getComputedStyle(element);
  const outlineWidth = Number.parseFloat(style.outlineWidth || '0');
  const boxShadow = style.boxShadow || '';
  const inViewport = rect.bottom > 0
    && rect.right > 0
    && rect.left < window.innerWidth
    && rect.top < window.innerHeight;
  const visible = rect.width > 0
    && rect.height > 0
    && inViewport
    && style.visibility !== 'hidden'
    && style.display !== 'none'
    && Number.parseFloat(style.opacity || '1') > 0.01;

  const hasVisibleFocus = visible && (
    outlineWidth >= 2
    || style.outlineStyle === 'auto'
    || boxShadow !== 'none'
  );

  const role = element.getAttribute('role') || '';
  const openDialog = Array.from(document.querySelectorAll('dialog[open], [role="dialog"][aria-modal="true"]'))
    .find((item) => {
      const itemStyle = window.getComputedStyle(item);
      const itemRect = item.getBoundingClientRect();
      return !item.hidden
        && itemStyle.display !== 'none'
        && itemStyle.visibility !== 'hidden'
        && itemRect.width > 0
        && itemRect.height > 0;
    });
  const openMenu = Array.from(document.querySelectorAll('[role="menu"]'))
    .find((item) => {
      const itemStyle = window.getComputedStyle(item);
      const itemRect = item.getBoundingClientRect();
      return !item.hidden
        && item.getAttribute('aria-hidden') !== 'true'
        && itemStyle.display !== 'none'
        && itemStyle.visibility !== 'hidden'
        && itemRect.width > 0
        && itemRect.height > 0;
    });
  const tabIndex = element.tabIndex;
  const label = (labelFor(element) || element.innerText || element.value || element.getAttribute('placeholder') || '').trim();
  const clickable = element.matches('a[href], button, input, select, textarea, summary, [role="button"], [role="link"], [role="menuitem"], [role="tab"], [onclick]');

  const parts = [];
  let current = element;
  while (current && current.nodeType === Node.ELEMENT_NODE && current !== document.body) {
    const tag = current.tagName.toLowerCase();
    const id = current.id ? `#${CSS.escape(current.id)}` : '';
    const cls = current.classList.length
      ? `.${Array.from(current.classList).slice(0, 2).map((item) => CSS.escape(item)).join('.')}`
      : '';
    const parent = current.parentElement;
    const siblings = parent ? Array.from(parent.children).filter((item) => item.tagName === current.tagName) : [];
    const nth = siblings.length > 1 ? `:nth-of-type(${siblings.indexOf(current) + 1})` : '';
    parts.unshift(`${tag}${id}${cls}${nth}`);
    current = current.parentElement;
  }

  return {
    tag: element.tagName.toLowerCase(),
    selector: parts.join(' > '),
    text: (element.innerText || '').trim().slice(0, 120),
    label: label.slice(0, 120),
    role,
    ariaLabel: element.getAttribute('aria-label') || '',
    type: element.getAttribute('type') || '',
    href: element.getAttribute('href') || '',
    tabIndex,
    clickable,
    modalOpen: Boolean(openDialog),
    insideModal: openDialog ? openDialog.contains(element) : false,
    menuOpen: Boolean(openMenu),
    insideMenu: openMenu ? openMenu.contains(element) : false,
    visible,
    hasVisibleFocus,
    focusStyle: {
      outlineStyle: style.outlineStyle,
      outlineWidth: style.outlineWidth,
      boxShadow
    },
    rect: {
      x: Math.round(rect.x),
      y: Math.round(rect.y),
      width: Math.round(rect.width),
      height: Math.round(rect.height)
    }
  };
};

const OPEN_WIDGET_STATE_SCRIPT = () => {
  const isVisible = (item) => {
    if (!item) {
      return false;
    }
    const style = window.getComputedStyle(item);
    const rect = item.getBoundingClientRect();
    return !item.hidden
      && item.getAttribute('aria-hidden') !== 'true'
      && style.display !== 'none'
      && style.visibility !== 'hidden'
      && rect.width > 0
      && rect.height > 0;
  };
  return {
    modalOpen: Array.from(document.querySelectorAll('dialog[open], [role="dialog"][aria-modal="true"]')).some(isVisible),
    menuOpen: Array.from(document.querySelectorAll('[role="menu"]')).some(isVisible),
    comboboxOpen: Array.from(document.querySelectorAll('[role="combobox"][aria-expanded="true"]')).some(isVisible)
  };
};

const COMBOBOX_STATE_SCRIPT = () => {
  const isVisible = (item) => {
    if (!item) {
      return false;
    }
    const style = window.getComputedStyle(item);
    const rect = item.getBoundingClientRect();
    return !item.hidden
      && item.getAttribute('aria-hidden') !== 'true'
      && style.display !== 'none'
      && style.visibility !== 'hidden'
      && rect.width > 0
      && rect.height > 0;
  };
  const selectorFor = (element) => {
    const parts = [];
    let current = element;
    while (current && current.nodeType === Node.ELEMENT_NODE && current !== document.body) {
      const tag = current.tagName.toLowerCase();
      const id = current.id ? `#${CSS.escape(current.id)}` : '';
      const cls = current.classList.length
        ? `.${Array.from(current.classList).slice(0, 2).map((item) => CSS.escape(item)).join('.')}`
        : '';
      const parent = current.parentElement;
      const siblings = parent ? Array.from(parent.children).filter((item) => item.tagName === current.tagName) : [];
      const nth = siblings.length > 1 ? `:nth-of-type(${siblings.indexOf(current) + 1})` : '';
      parts.unshift(`${tag}${id}${cls}${nth}`);
      current = current.parentElement;
    }
    return parts.join(' > ');
  };
  return Array.from(document.querySelectorAll('[role="combobox"][aria-expanded="true"]')).filter(isVisible).map((combobox) => {
    const controls = combobox.getAttribute('aria-controls') || '';
    const controlledListbox = controls ? document.getElementById(controls) : null;
    const visibleListbox = isVisible(controlledListbox)
      || Array.from(document.querySelectorAll('[role="listbox"]')).some(isVisible);
    const activeDescendant = combobox.getAttribute('aria-activedescendant') || '';
    const activeElement = activeDescendant ? document.getElementById(activeDescendant) : null;
    const rect = combobox.getBoundingClientRect();
    return {
      selector: selectorFor(combobox),
      label: combobox.getAttribute('aria-label') || combobox.getAttribute('placeholder') || combobox.value || combobox.innerText || 'combobox',
      tag: combobox.tagName.toLowerCase(),
      role: combobox.getAttribute('role') || '',
      controls,
      visibleListbox,
      activeDescendant,
      activeDescendantExists: Boolean(activeElement),
      activeDescendantRole: activeElement?.getAttribute('role') || '',
      rect: {
        x: Math.round(rect.x),
        y: Math.round(rect.y),
        width: Math.round(rect.width),
        height: Math.round(rect.height)
      }
    };
  });
};

function fingerprint(step) {
  return `${step.selector}|${step.label || step.text}|${step.rect.x},${step.rect.y},${step.rect.width},${step.rect.height}`;
}

function clipFromRect(rect, viewport) {
  const x = Math.max(0, Math.floor(rect.x) - 6);
  const y = Math.max(0, Math.floor(rect.y) - 6);
  const right = Math.min(viewport.width, Math.ceil(rect.x + rect.width) + 6);
  const bottom = Math.min(viewport.height, Math.ceil(rect.y + rect.height) + 6);
  const width = Math.max(1, right - x);
  const height = Math.max(1, bottom - y);
  return { x, y, width, height };
}

function pixelDiffRatio(beforeBuffer, afterBuffer) {
  const before = PNG.sync.read(beforeBuffer);
  const after = PNG.sync.read(afterBuffer);
  const width = Math.min(before.width, after.width);
  const height = Math.min(before.height, after.height);
  let changed = 0;
  const total = width * height;

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const beforeIndex = (before.width * y + x) << 2;
      const afterIndex = (after.width * y + x) << 2;
      const delta = Math.abs(before.data[beforeIndex] - after.data[afterIndex])
        + Math.abs(before.data[beforeIndex + 1] - after.data[afterIndex + 1])
        + Math.abs(before.data[beforeIndex + 2] - after.data[afterIndex + 2])
        + Math.abs(before.data[beforeIndex + 3] - after.data[afterIndex + 3]);
      if (delta > 32) {
        changed += 1;
      }
    }
  }

  return total ? changed / total : 0;
}

async function measureFocusVisualDelta(page, step, viewport) {
  if (!step.visible || step.rect.width <= 0 || step.rect.height <= 0) {
    return null;
  }

  const clip = clipFromRect(step.rect, viewport);
  try {
    const focused = await page.screenshot({ clip, type: 'png' });
    await page.evaluate(() => document.activeElement?.blur());
    await page.waitForTimeout(40);
    const blurred = await page.screenshot({ clip, type: 'png' });
    await page.evaluate((selector) => {
      const element = document.querySelector(selector);
      if (element && typeof element.focus === 'function') {
        element.focus();
      }
    }, step.selector);
    await page.waitForTimeout(40);
    return {
      ratio: Number(pixelDiffRatio(blurred, focused).toFixed(4)),
      clip
    };
  } catch (error) {
    return {
      ratio: null,
      error: error.message
    };
  }
}

function issueFingerprint(issue) {
  return [
    issue.routeName,
    issue.viewportName,
    issue.code,
    issue.direction,
    issue.selector,
    issue.label,
    issue.stepTag,
    issue.target
  ].map((part) => String(part ?? '').trim()).join('|');
}

function makeIssue(step, issue) {
  const rule = getRule(issue.code);
  const fullIssue = {
    title: rule.title,
    docs: rule.docs,
    help: rule.help,
    severity: rule.severity,
    ...issue,
    step: step.index,
    direction: step.direction || 'forward',
    routeName: step.routeName,
    viewportName: step.viewportName,
    selector: step.selector,
    label: step.label || step.text || step.href || '',
    stepTag: step.tag,
    target: step.href || step.type || step.role || '',
    evidence: issue.evidence || {},
    status: 'unbaselined'
  };
  fullIssue.fingerprint = issueFingerprint(fullIssue);
  return fullIssue;
}

function buildIssues(steps) {
  const issues = [];
  const seen = new Map();

  for (const step of steps) {
    const reverseOnly = step.direction === 'reverse';
    if (!reverseOnly && !step.visible) {
      issues.push(makeIssue(step, {
        code: 'hidden-focus',
        severity: 'error',
        message: 'Focus moved to an element that is outside the viewport or not visibly rendered.',
        evidence: {
          rect: step.rect,
          visible: step.visible,
          tabPress: step.tabPress,
          direction: step.direction
        }
      }));
    }
    if (!reverseOnly && step.visible && !step.hasVisibleFocus) {
      issues.push(makeIssue(step, {
        code: 'weak-focus-indicator',
        severity: 'warning',
        message: 'Focused element may not have a visible focus indicator.',
        evidence: {
          outlineStyle: step.focusStyle.outlineStyle,
          outlineWidth: step.focusStyle.outlineWidth,
          boxShadow: step.focusStyle.boxShadow,
          visualDelta: step.focusStyle.visualDelta,
          tabPress: step.tabPress,
          direction: step.direction
        }
      }));
    }
    if (!reverseOnly && step.clickable && !step.label) {
      issues.push(makeIssue(step, {
        code: 'missing-focus-label',
        severity: 'warning',
        message: 'Focusable interactive element has no obvious accessible label.',
        evidence: {
          tag: step.tag,
          role: step.role,
          ariaLabel: step.ariaLabel,
          text: step.text,
          tabPress: step.tabPress,
          direction: step.direction
        }
      }));
    }
    if (!reverseOnly && step.tabIndex > 0) {
      issues.push(makeIssue(step, {
        code: 'positive-tabindex',
        severity: 'warning',
        message: 'Positive tabindex can create a keyboard order that diverges from the DOM and visual flow.',
        evidence: {
          tabIndex: step.tabIndex,
          tabPress: step.tabPress,
          direction: step.direction
        }
      }));
    }
    if (step.modalOpen && !step.insideModal) {
      issues.push(makeIssue(step, {
        code: 'dialog-focus-leak',
        message: 'Focus moved outside an open modal dialog.',
        evidence: {
          modalOpen: step.modalOpen,
          insideModal: step.insideModal,
          tabPress: step.tabPress,
          direction: step.direction
        }
      }));
    }
    if (step.menuOpen && !step.insideMenu) {
      issues.push(makeIssue(step, {
        code: 'menu-focus-outside',
        message: 'Focus moved outside an open menu.',
        evidence: {
          menuOpen: step.menuOpen,
          insideMenu: step.insideMenu,
          tabPress: step.tabPress,
          direction: step.direction
        }
      }));
    }

    const key = fingerprint(step);
    const previous = seen.get(key);
    if (step.direction !== 'reverse' && previous && step.index - previous.index > 1) {
      issues.push(makeIssue(step, {
        code: 'focus-cycle',
        severity: 'info',
        message: `Focus returned to the same element first seen at step ${previous.index}.`,
        evidence: {
          firstStep: previous.index,
          currentStep: step.index,
          tabPress: step.tabPress,
          direction: step.direction
        }
      }));
    } else {
      seen.set(key, step);
    }
  }

  return issues;
}

async function collectFocusSteps(page, {
  key,
  direction,
  maxTabs,
  routeName,
  viewportName,
  viewport,
  startIndex = 0
}) {
  const steps = [];
  const seenInARow = new Set();

  for (let index = 1; index <= maxTabs; index += 1) {
    await page.keyboard.press(key);
    await page.waitForTimeout(80);
    const snapshot = await page.evaluate(FOCUS_SCRIPT);

    if (!snapshot) {
      continue;
    }

    const step = {
      index: startIndex + steps.length + 1,
      localIndex: steps.length + 1,
      tabPress: index,
      direction,
      ...snapshot
    };
    step.routeName = routeName;
    step.viewportName = viewportName;
    if (direction === 'forward' && step.visible) {
      step.focusStyle.visualDelta = await measureFocusVisualDelta(page, step, viewport);
      if (step.focusStyle.visualDelta?.ratio >= 0.01) {
        step.hasVisibleFocus = true;
      }
    }
    steps.push(step);

    const keyValue = fingerprint(step);
    if (seenInARow.has(keyValue) && steps.length > 2) {
      break;
    }
    seenInARow.add(keyValue);
  }

  return steps;
}

async function buildEscapeIssues(page, steps) {
  const before = await page.evaluate(OPEN_WIDGET_STATE_SCRIPT);
  if (!before.modalOpen && !before.menuOpen && !before.comboboxOpen) {
    return [];
  }

  const lastStep = steps.at(-1);
  if (!lastStep) {
    return [];
  }

  await page.keyboard.press('Escape');
  await page.waitForTimeout(120);
  const after = await page.evaluate(OPEN_WIDGET_STATE_SCRIPT);
  const issues = [];

  if (before.modalOpen && after.modalOpen) {
    issues.push(makeIssue(lastStep, {
      code: 'dialog-escape-not-close',
      message: 'Escape did not close the open modal dialog.',
      evidence: {
        before,
        after,
        step: lastStep.index
      }
    }));
  }
  if (before.menuOpen && after.menuOpen) {
    issues.push(makeIssue(lastStep, {
      code: 'menu-escape-not-close',
      message: 'Escape did not close the open menu.',
      evidence: {
        before,
        after,
        step: lastStep.index
      }
    }));
  }
  if (before.comboboxOpen && after.comboboxOpen) {
    issues.push(makeIssue(lastStep, {
      code: 'combobox-escape-not-close',
      message: 'Escape did not collapse the expanded combobox.',
      evidence: {
        before,
        after,
        step: lastStep.index
      }
    }));
  }

  return issues;
}

async function buildComboboxIssues(page, routeName, viewportName) {
  const states = await page.evaluate(COMBOBOX_STATE_SCRIPT);
  const issues = [];
  for (const state of states) {
    const step = {
      index: 0,
      direction: 'state',
      routeName,
      viewportName,
      selector: state.selector,
      label: state.label,
      text: state.label,
      href: '',
      type: '',
      role: state.role,
      tag: state.tag,
      rect: state.rect
    };
    if (!state.visibleListbox) {
      issues.push(makeIssue(step, {
        code: 'combobox-expanded-without-listbox',
        message: 'The combobox is expanded but no visible listbox was found.',
        evidence: state
      }));
    }
    if (state.activeDescendant && !state.activeDescendantExists) {
      issues.push(makeIssue(step, {
        code: 'combobox-active-descendant-missing',
        message: 'The combobox aria-activedescendant points to an element that does not exist.',
        evidence: state
      }));
    }
  }
  return issues;
}

async function runAxe(page, options) {
  if (!options.axe) {
    return {
      enabled: false,
      violations: [],
      incomplete: []
    };
  }

  try {
    await page.addScriptTag({ path: axeCorePath });
    const result = await page.evaluate(async (axeOptions) => window.axe.run(document, axeOptions || {}), options.axeOptions || {});
    return {
      enabled: true,
      violations: result.violations.map((violation) => ({
        id: violation.id,
        impact: violation.impact || 'unknown',
        description: violation.description,
        help: violation.help,
        helpUrl: violation.helpUrl,
        tags: violation.tags,
        nodes: violation.nodes.map((node) => ({
          target: node.target,
          html: node.html,
          failureSummary: node.failureSummary || ''
        }))
      })),
      incomplete: result.incomplete.map((item) => ({
        id: item.id,
        impact: item.impact || 'unknown',
        description: item.description,
        help: item.help,
        helpUrl: item.helpUrl,
        tags: item.tags,
        nodes: item.nodes.map((node) => ({
          target: node.target,
          html: node.html,
          failureSummary: node.failureSummary || ''
        }))
      }))
    };
  } catch (error) {
    return {
      enabled: true,
      error: error.message,
      violations: [],
      incomplete: []
    };
  }
}

export async function scanFocusFlow(target, options) {
  const browser = await chromium.launch({ headless: !options.headed });
  const page = await browser.newPage({ viewport: options.viewport });

  try {
    await page.goto(target, { waitUntil: options.waitUntil || 'networkidle' });
    await page.keyboard.press('Escape');
    if (options.flow) {
      await options.flow({ page });
    }

    const routeName = options.routeName || 'page';
    const viewportName = options.viewportName || `${options.viewport.width}x${options.viewport.height}`;
    const axe = await runAxe(page, options);
    const stateIssues = await buildComboboxIssues(page, routeName, viewportName);
    const steps = await collectFocusSteps(page, {
      key: 'Tab',
      direction: 'forward',
      maxTabs: options.maxTabs,
      routeName,
      viewportName,
      viewport: options.viewport
    });
    const reverseSteps = options.reverse === false ? [] : await collectFocusSteps(page, {
      key: 'Shift+Tab',
      direction: 'reverse',
      maxTabs: Math.min(options.reverseMaxTabs ?? 8, options.maxTabs),
      routeName,
      viewportName,
      viewport: options.viewport,
      startIndex: steps.length
    });

    const screenshot = await page.screenshot({ fullPage: true, type: 'png' });
    const issues = buildIssues([...steps, ...reverseSteps]);
    issues.push(...stateIssues);
    issues.push(...await buildEscapeIssues(page, [...steps, ...reverseSteps]));
    return {
      target,
      scannedAt: new Date().toISOString(),
      viewport: options.viewport,
      viewportName,
      routeName,
      maxTabs: options.maxTabs,
      steps,
      reverseSteps,
      issues,
      axe,
      screenshot: screenshot.toString('base64')
    };
  } finally {
    await browser.close();
  }
}
