# menu-escape-not-close

Escape did not close an open menu.

## Why it matters

Menus should provide a predictable way to leave the menu state. Escape is the
standard keyboard command for closing menus and returning focus to the trigger.

## Current heuristic

After the focus scan, the prototype checks whether a visible `[role="menu"]`
exists. If pressing Escape leaves the menu open, this rule reports a warning.

## Fix

- Close the menu on Escape.
- Return focus to the menu trigger.
- If the widget is simple navigation rather than an application menu, consider
  removing `role="menu"` and using normal links/buttons.

## Possible false positives

Some dropdown navigation components use `role="menu"` incorrectly. Either fix
the semantics or suppress the rule with a reason while migrating.
