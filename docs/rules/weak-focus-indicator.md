# weak-focus-indicator

Focused element may not have a visible focus indicator.

## Why it matters

Keyboard users rely on a visible focus indicator to understand which control
will activate when they press Enter or Space.

## Current heuristic

The scanner checks for an outline, browser `auto` outline, box shadow, or a
measurable visual pixel delta between the focused and blurred element crop. The
report evidence includes `visualDelta.ratio` when the crop comparison succeeds.

## Fix

Provide a clear `:focus-visible` style:

```css
.button:focus-visible {
  outline: 3px solid #005fcc;
  outline-offset: 2px;
}
```

Other visible changes can work too, such as border, background, underline, or a
high-contrast ring, as long as the focused state is obvious.

## Possible false positives

Very subtle focus states can still be reported when the pixel delta is too small
to be useful to keyboard users. Animated or layout-shifting controls may need
manual review.
