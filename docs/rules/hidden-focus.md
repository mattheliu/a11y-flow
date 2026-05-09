# hidden-focus

Focus moved to an element that is outside the viewport or not visibly rendered.

## Why it matters

Keyboard users need to see where focus is. If focus lands on content that is
offscreen, hidden, transparent, or otherwise not perceivable, the user can lose
their place and may not know how to continue.

## Common causes

- offscreen skip links that never become visible on focus
- hidden menu or drawer items that remain tabbable
- inactive carousel slides with focusable controls
- visually hidden links or buttons that should use `tabindex="-1"`

## Fix

- Make the element visible when focused, for example skip links.
- Remove inactive hidden content from the tab order with `tabindex="-1"`.
- Use `hidden`, `inert`, or conditional rendering for inactive regions.
- When opening hidden UI, move focus into the visible active region.

## Possible false positives

Some skip links are intentionally offscreen until focus. If they become visible
only after a transition longer than the scan delay, this rule may report them.
