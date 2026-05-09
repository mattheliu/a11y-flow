# focus-cycle

Focus returned to an element that appeared earlier in the scan.

## Why it matters

A focus cycle can be expected, such as when the browser reaches the end of the
page and returns to the first tabbable element. It can also indicate a keyboard
trap in a widget, dialog, or custom component.

## Fix

Review the report and decide whether the cycle is expected:

- Expected page-end cycle: suppress it with a reason.
- Dialog/menu cycle: ensure the cycle is intentional and Escape/close works.
- Unexpected repeated element: inspect event handlers or dynamic DOM updates.

## Possible false positives

This rule is informational by default because repeated focus can be normal page
behavior. It should generally not fail CI by itself.
