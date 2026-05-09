# combobox-expanded-without-listbox

The combobox has `aria-expanded="true"` but no visible listbox was found.

## Why it matters

When a combobox is expanded, keyboard and screen reader users need access to the
available options. If the popup is missing or hidden while the state says it is
expanded, users receive contradictory information.

## Fix

- Render a visible popup when `aria-expanded="true"`.
- Use `role="listbox"` for list-style suggestions.
- Connect the combobox to the popup with `aria-controls` when possible.
- Set `aria-expanded="false"` when the popup is not visible.

## Possible false positives

Some autocomplete implementations use a popup role other than `listbox`. If the
pattern is valid, suppress this rule with a reason while support is expanded.
