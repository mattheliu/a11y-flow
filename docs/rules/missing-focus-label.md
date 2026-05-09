# missing-focus-label

Focusable interactive element has no obvious accessible label.

## Why it matters

Screen reader and voice control users need a stable accessible name for each
interactive element. Keyboard-only users also benefit when focus reports show a
meaningful target.

## Common causes

- icon-only buttons without `aria-label`
- empty links
- custom controls with `role="button"` but no text
- image links without `alt`

## Fix

Use the appropriate labeling mechanism:

- visible text inside the control
- `<label for="...">` for form controls
- `aria-label` for icon-only controls
- `aria-labelledby` when another visible element names the control
- `alt` for image-only links

## Possible false positives

This prototype does not yet compute the full accessible name algorithm, so some
complex labeling patterns may need suppression until accessible-name support is
expanded.
