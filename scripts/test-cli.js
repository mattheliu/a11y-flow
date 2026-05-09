import { strict as assert } from 'node:assert';
import { existsSync, readFileSync } from 'node:fs';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const bin = join(repoRoot, 'bin/a11y-flow.js');
const tempRoot = await mkdtemp(join(tmpdir(), 'a11y-flow-cli-'));

function run(args, options = {}) {
  const result = spawnSync(process.execPath, [bin, ...args], {
    cwd: options.cwd || repoRoot,
    encoding: 'utf8'
  });
  return {
    code: result.status,
    stdout: result.stdout,
    stderr: result.stderr
  };
}

function fixtureUrl(path) {
  return pathToFileURL(join(repoRoot, path)).toString();
}

try {
  {
    const result = run([
      'scan',
      fixtureUrl('fixtures/weak-focus.html'),
      '--max-tabs',
      '3',
      '--reverse-max-tabs',
      '0',
      '--fail-severity',
      'error'
    ]);
    assert.equal(result.code, 0, `warning-only scan should pass with --fail-severity error\n${result.stdout}\n${result.stderr}`);
    console.log('ok cli fail-severity');
  }

  {
    const json = join(tempRoot, 'no-reverse.json');
    const result = run([
      'scan',
      fixtureUrl('examples/demo.html'),
      '--max-tabs',
      '3',
      '--reverse-max-tabs',
      '0',
      '--json',
      json,
      '--fail-on',
      'none'
    ]);
    assert.equal(result.code, 0, `reverse-max-tabs 0 scan should pass\n${result.stdout}\n${result.stderr}`);
    const parsed = JSON.parse(readFileSync(json, 'utf8'));
    assert.equal(parsed.reverseSteps.length, 0, '--reverse-max-tabs 0 should disable reverse sampling');
    console.log('ok cli reverse-max-tabs 0');
  }

  {
    const baseline = join(tempRoot, 'baseline.json');
    const target = fixtureUrl('fixtures/hidden-focus.html');
    const first = run(['scan', target, '--max-tabs', '4', '--reverse-max-tabs', '0', '--baseline', baseline, '--fail-on', 'new']);
    assert.equal(first.code, 2, 'new baseline issue should fail');

    const approve = run(['scan', target, '--max-tabs', '4', '--reverse-max-tabs', '0', '--baseline', baseline, '--update-baseline', '--fail-on', 'none']);
    assert.equal(approve.code, 0, `baseline approval should pass\n${approve.stdout}\n${approve.stderr}`);
    assert.ok(existsSync(baseline), 'baseline file should be written');

    const second = run(['scan', target, '--max-tabs', '4', '--reverse-max-tabs', '0', '--baseline', baseline, '--fail-on', 'new']);
    assert.equal(second.code, 0, `existing baseline issue should not fail\n${second.stdout}\n${second.stderr}`);
    console.log('ok cli baseline');
  }

  {
    const config = join(tempRoot, 'bad-suppression.config.js');
    await writeFile(config, `export default {
  outDir: ${JSON.stringify(join(tempRoot, 'bad-suppression-reports'))},
  routes: [{ name: 'hidden', url: ${JSON.stringify(fixtureUrl('fixtures/hidden-focus.html'))} }],
  ignore: [{ code: 'hidden-focus' }]
};\n`);
    const result = run(['scan', '--config', config, '--fail-on', 'none']);
    assert.equal(result.code, 1, 'suppression without reason should fail');
    assert.match(result.stderr, /must include a reason/);
    console.log('ok cli suppression validation');
  }

  {
    const sarif = join(tempRoot, 'result.sarif');
    const result = run([
      'scan',
      fixtureUrl('fixtures/weak-focus.html'),
      '--max-tabs',
      '3',
      '--reverse-max-tabs',
      '0',
      '--sarif',
      sarif,
      '--fail-on',
      'none'
    ]);
    assert.equal(result.code, 0, `sarif scan should pass\n${result.stdout}\n${result.stderr}`);
    const parsed = JSON.parse(readFileSync(sarif, 'utf8'));
    assert.equal(parsed.version, '2.1.0');
    assert.ok(parsed.runs[0].results.length >= 1, 'sarif should contain at least one result');
    console.log('ok cli sarif');
  }

  {
    const json = join(tempRoot, 'axe.json');
    const result = run([
      'scan',
      fixtureUrl('examples/demo.html'),
      '--max-tabs',
      '3',
      '--reverse-max-tabs',
      '0',
      '--axe',
      '--json',
      json,
      '--fail-on',
      'none'
    ]);
    assert.equal(result.code, 0, `axe scan should pass\n${result.stdout}\n${result.stderr}`);
    const parsed = JSON.parse(readFileSync(json, 'utf8'));
    assert.equal(parsed.axe.enabled, true);
    assert.ok(Array.isArray(parsed.axe.violations), 'axe violations should be serialized');
    console.log('ok cli axe');
  }

  {
    const sarif = join(tempRoot, 'axe.sarif');
    const result = run([
      'scan',
      fixtureUrl('examples/demo.html'),
      '--max-tabs',
      '3',
      '--reverse-max-tabs',
      '0',
      '--axe',
      '--sarif',
      sarif,
      '--fail-on',
      'none'
    ]);
    assert.equal(result.code, 0, `axe sarif scan should pass\n${result.stdout}\n${result.stderr}`);
    const parsed = JSON.parse(readFileSync(sarif, 'utf8'));
    assert.ok(parsed.runs[0].tool.driver.rules.some((rule) => rule.id.startsWith('axe/')), 'sarif should include axe rules');
    assert.ok(parsed.runs[0].results.some((item) => item.ruleId.startsWith('axe/')), 'sarif should include axe results');
    console.log('ok cli axe sarif');
  }

  {
    const config = join(tempRoot, 'wait-until.config.js');
    await writeFile(config, `export default {
  outDir: ${JSON.stringify(join(tempRoot, 'wait-until-reports'))},
  waitUntil: 'domcontentloaded',
  routes: [{ name: 'demo', url: ${JSON.stringify(fixtureUrl('examples/demo.html'))}, maxTabs: 2, reverseMaxTabs: 0 }]
};\n`);
    const result = run(['scan', '--config', config, '--fail-on', 'none']);
    assert.equal(result.code, 0, `waitUntil config should pass\n${result.stdout}\n${result.stderr}`);
    console.log('ok cli waitUntil');
  }

  {
    const config = join(tempRoot, 'config-max-tabs.config.js');
    const json = join(tempRoot, 'config-max-tabs.json');
    await writeFile(config, `export default {
  json: ${JSON.stringify(json)},
  outDir: ${JSON.stringify(join(tempRoot, 'config-max-tabs-reports'))},
  maxTabs: 2,
  reverseMaxTabs: 0,
  routes: [{ name: 'demo', url: ${JSON.stringify(fixtureUrl('examples/demo.html'))} }]
};\n`);
    const result = run(['scan', '--config', config, '--fail-on', 'none']);
    assert.equal(result.code, 0, `config maxTabs should pass\n${result.stdout}\n${result.stderr}`);
    const parsed = JSON.parse(readFileSync(json, 'utf8'));
    assert.equal(parsed.results[0].maxTabs, 2);
    assert.ok(parsed.results[0].steps.length <= 2, 'config maxTabs should not be overwritten by CLI defaults');
    console.log('ok cli config maxTabs');
  }

  {
    const config = join(tempRoot, 'config-reverse-override.config.js');
    const json = join(tempRoot, 'config-reverse-override.json');
    await writeFile(config, `export default {
  json: ${JSON.stringify(json)},
  outDir: ${JSON.stringify(join(tempRoot, 'config-reverse-override-reports'))},
  maxTabs: 3,
  reverseMaxTabs: 5,
  routes: [{ name: 'demo', url: ${JSON.stringify(fixtureUrl('examples/demo.html'))} }]
};\n`);
    const result = run(['scan', '--config', config, '--reverse-max-tabs', '0', '--fail-on', 'none']);
    assert.equal(result.code, 0, `CLI reverse override should pass\n${result.stdout}\n${result.stderr}`);
    const parsed = JSON.parse(readFileSync(json, 'utf8'));
    assert.equal(parsed.results[0].reverseSteps.length, 0, 'CLI --reverse-max-tabs should override global config');
    console.log('ok cli config reverse override');
  }

  {
    const config = join(tempRoot, 'bad-viewport.config.js');
    await writeFile(config, `export default {
  viewports: [{ name: 'bad', width: 0, height: 800 }],
  routes: [{ name: 'demo', url: ${JSON.stringify(fixtureUrl('examples/demo.html'))} }]
};\n`);
    const result = run(['scan', '--config', config, '--fail-on', 'none']);
    assert.equal(result.code, 1, 'invalid config viewport should fail before scanning');
    assert.match(result.stderr, /Viewport bad must include positive numeric width and height/);
    console.log('ok cli config validation');
  }

  {
    const cwd = join(tempRoot, 'init');
    await mkdtemp(cwd);
    await rm(cwd, { recursive: true, force: true });
    await import('node:fs/promises').then(({ mkdir }) => mkdir(cwd, { recursive: true }));

    const init = run(['init'], { cwd });
    assert.equal(init.code, 0, `init should pass\n${init.stdout}\n${init.stderr}`);
    assert.ok(existsSync(join(cwd, 'a11y-flow.config.js')), 'init should create config');
    assert.ok(existsSync(join(cwd, '.github/workflows/a11y-flow.yml')), 'init should create workflow');

    const second = run(['init'], { cwd });
    assert.equal(second.code, 1, 'init should not overwrite without --force');

    const force = run(['init', '--force'], { cwd });
    assert.equal(force.code, 0, 'init --force should overwrite');
    console.log('ok cli init');
  }
} finally {
  await rm(tempRoot, { recursive: true, force: true });
}
