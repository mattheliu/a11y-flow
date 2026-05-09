# positive-tabindex

Positive `tabindex` can create a keyboard order that diverges from DOM and
visual order.

## Why it matters

Positive tabindex values force custom keyboard ordering. This often becomes
hard to maintain and can make focus jump in surprising ways as the page changes.

## Fix

- Put interactive elements in the correct DOM order.
- Use `tabindex="0"` only when a custom element must be keyboard focusable.
- Use `tabindex="-1"` for programmatic focus targets that should not be in the
  normal Tab order.

## Possible false positives

There are rare legacy widgets that intentionally use positive tabindex, but the
pattern should be reviewed and documented.
