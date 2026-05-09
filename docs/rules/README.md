# Rules

`a11y-flow` rules are intentionally focused on keyboard focus flow and related
interactive states.

| Rule | Severity | Purpose |
|---|---|---|
| `hidden-focus` | error | Focus lands on content that is not visibly rendered. |
| `weak-focus-indicator` | warning | Focused element may not show a visible focus indicator. |
| `missing-focus-label` | warning | Focusable interactive element has no obvious label. |
| `positive-tabindex` | warning | Positive tabindex may create unexpected keyboard order. |
| `focus-cycle` | info | Focus returned to an earlier element. |
| `dialog-focus-leak` | error | Focus escaped an open modal dialog. |
| `dialog-escape-not-close` | error | Escape did not close an open modal dialog. |
| `menu-focus-outside` | warning | Focus moved outside an open menu. |
| `menu-escape-not-close` | warning | Escape did not close an open menu. |
| `combobox-expanded-without-listbox` | warning | Expanded combobox has no visible listbox. |
| `combobox-active-descendant-missing` | warning | Combobox active descendant points to a missing element. |
| `combobox-escape-not-close` | warning | Escape did not collapse an expanded combobox. |

Each rule page explains the check, common causes, fixes, and possible false
positives.
