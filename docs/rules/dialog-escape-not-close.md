# dialog-escape-not-close

Escape did not close an open modal dialog.

## Why it matters

Keyboard users expect Escape to dismiss most modal dialogs. If Escape does
nothing, users may need to Tab through the dialog to find a close button, or may
not know how to leave the modal state.

## Current heuristic

After the focus scan, the prototype checks whether a visible `dialog[open]` or
`[role="dialog"][aria-modal="true"]` exists. If pressing Escape leaves a modal
dialog open, this rule reports an error.

## Fix

- Close dismissible dialogs on Escape.
- Return focus to the control that opened the dialog.
- If Escape is intentionally disabled for a destructive or blocking workflow,
  provide an obvious keyboard-accessible close or cancel path and document the
  reason for suppression.

## Possible false positives

Some critical dialogs intentionally block Escape. Suppress this rule with a
reason only when the behavior is deliberate and accessible.
