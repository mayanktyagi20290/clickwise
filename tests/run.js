#!/usr/bin/env node
// Runs every test suite: node tests/run.js   (add --no-browser to skip the browser test)
'use strict';
const { spawnSync } = require('child_process');
const path = require('path');
const suites = ['unit.test.js', 'today.test.js', 'decide.test.js', 'aio.test.js', 'opportunities.test.js', 'goals.test.js', 'content.test.js', 'fixes.test.js', 'titles.test.js', 'report.test.js', 'surfaces.test.js', 'growth.test.js', 'forecast.test.js', 'genai.test.js', 'regression.test.js', 'rootcause.test.js', 'revisit.test.js', 'draft.test.js', 'cannibal.test.js', 'years.test.js', 'decay.test.js', 'seasons.test.js', 'blog.test.js'].concat(process.argv.includes('--no-browser') ? [] : ['browser.test.js']);
let failed = 0;
for (const s of suites) {
  const r = spawnSync(process.execPath, [path.join(__dirname, s)], { stdio: 'inherit' });
  if (r.status !== 0) failed++;
}
console.log(failed ? `\n${failed} suite(s) failed` : '\nAll suites passed');
process.exit(failed ? 1 : 0);
