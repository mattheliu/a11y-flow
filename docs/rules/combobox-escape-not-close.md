# combobox-escape-not-close

Escape did not collapse an expanded combobox.

## Why it matters

Escape is the expected keyboard command for closing an expanded combobox popup
while keeping focus on the input.

## Fix

- On Escape, hide the popup.
- Set `aria-expanded="false"`.
- Keep focus on the combobox input.

## Possible false positives

Some application-specific pickers intentionally reserve Escape for another
action. Suppress with a reason only when that behavior is deliberate and
documented.
