export default {
  outDir: 'reports/config',
  markdown: 'reports/config-summary.md',
  json: 'reports/config-results.json',
  sarif: 'reports/config-results.sarif',
  index: 'reports/config/index.html',
  baseline: 'reports/config-baseline.json',
  failOn: 'new',
  failSeverity: 'error,warning',
  axe: true,
  maxTabs: 24,
  reverseMaxTabs: 8,
  ignore: [
    {
      code: 'focus-cycle',
      reason: 'The demo scan intentionally continues until focus cycles so the report can show the full path.'
    }
  ],
  viewports: [
    { name: 'desktop', width: 1440, height: 1000 },
    { name: 'mobile', width: 390, height: 844 }
  ],
  routes: [
    {
      name: 'demo',
      url: './examples/demo.html'
    },
    {
      name: 'dialog-open',
      url: './examples/dialog.html',
      flow: './flows/open-dialog.js',
      maxTabs: 12
    },
    {
      name: 'menu-open',
      url: './examples/menu.html',
      flow: './flows/open-menu.js',
      maxTabs: 10
    },
    {
      name: 'combobox-open',
      url: './examples/combobox.html',
      flow: './flows/open-combobox.js',
      maxTabs: 8
    }
  ]
};
