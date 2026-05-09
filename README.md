# a11y-flow

`a11y-flow` visualizes keyboard focus flow on real pages and catches focus
regressions in CI. It is intentionally narrower than axe, pa11y, or Lighthouse:
the first goal is to make Tab and Shift+Tab navigation visible, report obvious
focus issues, and produce HTML/Markdown/JSON/SARIF artifacts.

It does not replace axe, manual audits, or screen reader testing. It focuses on
keyboard focus-flow regressions that are hard to understand from static rule
scans alone.

## Install

```bash
npm install
```

## Run the demo

```bash
npm run demo
```

The command writes `reports/demo.html`. It exits with code `2` when prototype
rules find issues.

## Scan a page

```bash
npx a11y-flow scan https://example.com --out reports/example.html --max-tabs 60
```

Local files work too:

```bash
npx a11y-flow scan ./examples/demo.html
```

Add `--axe` when you also want a standard axe-core pass in the same browser
session:

```bash
npx a11y-flow scan ./examples/demo.html --axe --out reports/demo.html
```

axe-core findings are written to HTML, Markdown, JSON, and SARIF outputs, but
they are kept separate from focus-flow issues. They do not affect baseline
matching or CI exit codes unless you build your own policy around the JSON or
SARIF artifacts.

## Initialize a project

Generate a starter config and GitHub Actions workflow:

```bash
npx a11y-flow init
```

Use `--force` to overwrite existing generated files.

## Baseline mode

Use baseline mode when a project already has known focus issues and CI should
only fail on newly introduced regressions.

```bash
npx a11y-flow scan ./examples/demo.html \
  --baseline reports/demo-baseline.json \
  --out reports/demo.html \
  --fail-on new
```

Approve the current issue set:

```bash
npx a11y-flow scan ./examples/demo.html \
  --baseline reports/demo-baseline.json \
  --update-baseline \
  --fail-on none
```

Machine-readable output is available with `--json reports/focus-flow.json`.

## Config mode

Use config mode for real projects with multiple routes and viewports:

```js
export default {
  outDir: 'reports/a11y-flow',
  markdown: 'reports/a11y-flow-summary.md',
  json: 'reports/a11y-flow.json',
  sarif: 'reports/a11y-flow.sarif',
  index: 'reports/a11y-flow/index.html',
  baseline: '.a11y-flow-baseline.json',
  failOn: 'new',
  failSeverity: 'error,warning',
  maxTabs: 80,
  axe: true,
  axeOptions: {
    runOnly: ['wcag2a', 'wcag2aa']
  },
  ignore: [
    {
      code: 'focus-cycle',
      reason: 'Full-page scans intentionally continue until focus cycles.'
    }
  ],
  viewports: [
    { name: 'desktop', width: 1440, height: 1000 },
    { name: 'mobile', width: 390, height: 844 }
  ],
  routes: [
    { name: 'home', url: 'http://localhost:3000' },
    {
      name: 'settings-dialog',
      url: 'http://localhost:3000/settings',
      flow: './flows/open-settings-dialog.js'
    }
  ]
};
```

Run it:

```bash
npx a11y-flow scan --config ./a11y-flow.config.js --fail-on new
```

The config scan writes one HTML report per route/viewport plus a Markdown
summary that can be pasted into a PR or uploaded as a CI artifact.
It can also write SARIF for GitHub code scanning and an `index.html` report
landing page for uploaded artifacts.

If `axe: true` is set, each route report also includes an axe section and the
index gains an axe violation count. This is useful for co-locating evidence, not
for turning the project into an axe wrapper.

For GitHub Actions, write directly to the job summary and optionally emit
workflow annotations:

```bash
npx a11y-flow scan --config ./a11y-flow.config.js \
  --annotation github \
  --markdown reports/a11y-flow-summary.md \
  --sarif reports/a11y-flow.sarif \
  --fail-on new \
  --fail-severity error,warning
```

If `GITHUB_STEP_SUMMARY` is present, config scans append the Markdown summary to
it automatically. You can also pass `--step-summary path` locally.

Suppressions must include a reason. Suppressed issues are shown in the report
but do not count toward baseline or CI failure.

## Current checks

- focus moved to an invisible or offscreen element
- focused element may not show a visible focus indicator
- focus returned to an earlier element
- focusable interactive element has no obvious label
- positive `tabindex`
- focus leaks outside an open modal dialog
- Escape does not close an open modal dialog
- focus moves outside an open menu
- Escape does not close an open menu
- expanded combobox has no visible listbox
- combobox active descendant points to a missing element
- Escape does not collapse an expanded combobox

## Axe integration

`a11y-flow` can run `axe-core` after the optional route flow opens a state such
as a dialog, menu, or combobox. That makes the axe output line up with the same
state used for focus-flow scanning.

Enable it with either `--axe` or `axe: true` in config. Pass `axeOptions` in the
config to control tags, rules, or selectors using the regular `axe.run`
options. The built-in focus-flow rules remain the source of baseline and exit
status decisions.

## Rule docs

Rules are documented in `docs/rules` and each issue links to stable metadata in
the rule registry.

## Next useful pieces

- richer state recipes for tabs, disclosure widgets, toasts, and skip links
- diff-friendly screenshots for changed focus paths
