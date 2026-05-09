# menu-focus-outside

Focus moved outside an open element with `role="menu"`.

## Why it matters

ARIA menus are composite widgets. When a menu opens, users expect keyboard
interaction to happen inside the menu, usually with arrow keys, Escape, and
Enter. If focus stays on the trigger or continues into page content while the
menu remains open, keyboard users may not understand which interaction model is
active.

## Current heuristic

The prototype looks for a visibly rendered `[role="menu"]`. If focus lands
outside that menu while it remains open, this rule reports a warning.

## Fix

- Move focus to the first or selected menu item when the menu opens.
- Support arrow-key navigation between menu items.
- Close the menu when focus intentionally leaves it.
- Use a simpler button/list pattern instead of `role="menu"` if the control is
  regular navigation rather than an application menu.

## Possible false positives

Some navigation dropdowns use `role="menu"` even though they are not true ARIA
application menus. In those cases, either fix the pattern or suppress the rule
with a reason while migrating.
