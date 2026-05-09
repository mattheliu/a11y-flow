# Contributing

`a11y-flow` is focused on keyboard focus-flow regressions. Contributions should
keep that scope clear and avoid turning the project into a generic WCAG scanner.

## Development

```bash
npm install
npm run check
npm test
npm run demo:config
```

## Adding a rule

1. Add stable rule metadata in `src/rules.js`.
2. Add detection logic in `src/scanner.js`.
3. Add a rule document in `docs/rules`.
4. Add a minimal fixture and assertion in `scripts/test-fixtures.js`.
5. Include evidence in the issue so reports explain why the rule fired.

Rule IDs are part of the public contract because users baseline and suppress by
rule ID. Do not rename a rule unless there is a migration path.

## Suppressions

Suppressions must include a reason. This is intentional: teams need an audit
trail when known issues are ignored.
