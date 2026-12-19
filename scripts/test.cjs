// Local fixtures only. No API key, live course, login or real submission.
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const root = path.resolve(__dirname, '..');
function run(program, args, cwd = root) {
  const result = spawnSync(program, args, {cwd, stdio:'inherit'});
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status || 1);
}
run('python', ['OCS-Windows/prepare.py']);
run(process.execPath, ['--check','OCS-Windows/panel.js']);
const suites = [['search-test'], ['course-evidence-test'], ['single-tab-test']];
if (!process.argv.includes('--quick')) {
  suites.push(['deferred-test'], ['quiz-flow-test'], ['module-flow-test'],
    ['module-flow-test','--user'], ['continuation-test'], ['test']);
}
for (const [suite, ...options] of suites) {
  console.log('Running '+suite+' '+options.join(' '));
  run(process.execPath, [suite+'.cjs',...options],path.join(root,'OCS-DeepSeek'));
}
console.log('Local tests passed.');
