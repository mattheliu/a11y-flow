export const rules = {
  'hidden-focus': {
    code: 'hidden-focus',
    severity: 'error',
    title: 'Focus moves to hidden content',
    docs: 'docs/rules/hidden-focus.md',
    help: 'Remove hidden elements from the tab order or make the focused control visible.'
  },
  'weak-focus-indicator': {
    code: 'weak-focus-indicator',
    severity: 'warning',
    title: 'Weak or missing focus indicator',
    docs: 'docs/rules/weak-focus-indicator.md',
    help: 'Provide a clear visual focus style using outline, box-shadow, border, background, or another visible state change.'
  },
  'missing-focus-label': {
    code: 'missing-focus-label',
    severity: 'warning',
    title: 'Focusable control has no obvious label',
    docs: 'docs/rules/missing-focus-label.md',
    help: 'Give the control visible text, a label element, aria-label, aria-labelledby, alt, or title as appropriate.'
  },
  'positive-tabindex': {
    code: 'positive-tabindex',
    severity: 'warning',
    title: 'Positive tabindex changes keyboard order',
    docs: 'docs/rules/positive-tabindex.md',
    help: 'Prefer DOM order and tabindex="0"; avoid positive tabindex values.'
  },
  'focus-cycle': {
    code: 'focus-cycle',
    severity: 'info',
    title: 'Focus returned to an earlier element',
    docs: 'docs/rules/focus-cycle.md',
    help: 'Review whether the cycle is expected page-end behavior or a keyboard trap.'
  },
  'dialog-focus-leak': {
    code: 'dialog-focus-leak',
    severity: 'error',
    title: 'Focus leaves an open modal dialog',
    docs: 'docs/rules/dialog-focus-leak.md',
    help: 'Keep keyboard focus inside the modal dialog until it is closed, then return focus to the trigger.'
  },
  'dialog-escape-not-close': {
    code: 'dialog-escape-not-close',
    severity: 'error',
    title: 'Escape does not close an open modal dialog',
    docs: 'docs/rules/dialog-escape-not-close.md',
    help: 'Support Escape to close modal dialogs when it is safe to dismiss them.'
  },
  'menu-focus-outside': {
    code: 'menu-focus-outside',
    severity: 'warning',
    title: 'Focus is outside an open menu',
    docs: 'docs/rules/menu-focus-outside.md',
    help: 'When a menu is open, move focus to a menu item or close the menu before focus continues through the page.'
  },
  'menu-escape-not-close': {
    code: 'menu-escape-not-close',
    severity: 'warning',
    title: 'Escape does not close an open menu',
    docs: 'docs/rules/menu-escape-not-close.md',
    help: 'Support Escape to close open menus and return focus to the menu trigger.'
  },
  'combobox-expanded-without-listbox': {
    code: 'combobox-expanded-without-listbox',
    severity: 'warning',
    title: 'Expanded combobox has no visible listbox',
    docs: 'docs/rules/combobox-expanded-without-listbox.md',
    help: 'When a combobox is expanded, expose a visible listbox with options and connect it with aria-controls when possible.'
  },
  'combobox-active-descendant-missing': {
    code: 'combobox-active-descendant-missing',
    severity: 'warning',
    title: 'Combobox active descendant is missing',
    docs: 'docs/rules/combobox-active-descendant-missing.md',
    help: 'Ensure aria-activedescendant points to an existing option when it is set.'
  },
  'combobox-escape-not-close': {
    code: 'combobox-escape-not-close',
    severity: 'warning',
    title: 'Escape does not collapse an expanded combobox',
    docs: 'docs/rules/combobox-escape-not-close.md',
    help: 'Support Escape to collapse the combobox popup without moving focus away from the input.'
  }
};

export function getRule(code) {
  const rule = rules[code];
  if (!rule) {
    throw new Error(`Unknown rule code: ${code}`);
  }
  return rule;
}
