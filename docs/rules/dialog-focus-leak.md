# dialog-focus-leak

Focus moved outside an open modal dialog.

## Why it matters

When a modal dialog is open, keyboard users expect Tab and Shift+Tab to stay
inside the dialog until it is closed. If focus leaks to the page behind the
dialog, users can interact with obscured or inactive content and lose context.

## Current heuristic

The prototype treats `dialog[open]` and `[role="dialog"][aria-modal="true"]` as
open modal dialogs when they are visibly rendered. Each focused element is
checked to see whether it is contained by that dialog.

## Fix

- Move focus into the dialog when it opens.
- Keep Tab and Shift+Tab inside the dialog while it is open.
- Close the dialog with Escape when appropriate.
- Return focus to the trigger when the dialog closes.
- Consider using the native `<dialog>` element or a proven dialog component.

## Possible false positives

Non-modal dialogs should not use `aria-modal="true"`. If a dialog intentionally
allows background interaction, remove `aria-modal` and document the behavior.
