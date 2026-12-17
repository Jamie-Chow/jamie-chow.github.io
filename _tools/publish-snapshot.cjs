// Publish only the reviewed index. Never attach the previous website as a parent.
const { execFileSync } = require('node:child_process');
const path = require('node:path');

function git(...args) {
  return execFileSync('git', args, {
    cwd: path.resolve(__dirname, '..'), encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit']
  }).trim();
}

const branch = 'refs/heads/main';
if (git('symbolic-ref', 'HEAD') !== branch) throw new Error('Publish from main.');
const base = git('rev-parse', '--verify', branch);
if (base !== git('rev-parse', '--verify', 'refs/remotes/origin/main')) {
  throw new Error('Local and remote snapshots differ. Review them before publishing.');
}

const tree = git('write-tree');
if (tree === git('rev-parse', base + '^{tree}') && !git('show', '-s', '--format=%P', base)) {
  console.log('No staged changes.');
  process.exit(0);
}

const snapshot = git('commit-tree', tree, '-m', 'Publish current website');
git('push', '--no-follow-tags', '--force-with-lease=' + branch + ':' + base,
  'origin', snapshot + ':' + branch);
// Advance the local branch only after the push succeeds. Keep all unstaged work.
git('update-ref', '-m', 'Publish current website', branch, snapshot, base);
console.log('Published website snapshot ' + snapshot.slice(0, 10));
