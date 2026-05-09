# combobox-active-descendant-missing

The combobox `aria-activedescendant` value does not point to an existing
element.

## Why it matters

Comboboxes often keep DOM focus on the input while moving the active option with
`aria-activedescendant`. If that ID is stale or missing, assistive technologies
cannot identify the active option.

## Fix

- Ensure `aria-activedescendant` references an existing option element.
- Remove `aria-activedescendant` when no option is active.
- Keep option IDs stable while the popup is open.

## Possible false positives

This rule only checks ID existence. It does not yet validate the full combobox
keyboard interaction model.
