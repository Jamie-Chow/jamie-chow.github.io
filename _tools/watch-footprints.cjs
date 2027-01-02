// Watch the source application's SQLite database. Default mode only updates local files.
// --publish is for use after the footprints page has been approved and deployed.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { execFileSync } = require('node:child_process');
const { parseArgs } = require('node:util');
const { setTimeout: delay } = require('node:timers/promises');

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { publish: { type: 'boolean' }, once: { type: 'boolean' }, preview: { type: 'string' } }
});
if (positionals.length !== 1) throw new Error('Pass the Cyber Footprints project directory.');
const source = path.resolve(positionals[0]);
const site = path.resolve(__dirname, '..');
const { dataFiles } = require('./atlas-data.cjs');
const database = path.join(source, 'data/footprints.sqlite');
const env = { ...process.env, GIT_TERMINAL_PROMPT: '0', GIT_SSH_COMMAND: process.env.GIT_SSH_COMMAND || 'ssh -o BatchMode=yes -o ConnectTimeout=12' };
let scratchGit;
let assetRevision = 0;
if (!values.once) {
  for (const relative of ['assets/covers', 'assets/map', 'app']) {
    const dir = path.join(source, relative);
    if (!fs.existsSync(dir)) continue;
    try {
      const watcher = fs.watch(dir, {recursive:true}, () => { assetRevision++; });
      watcher.on('error', () => { assetRevision++; });
    } catch { /* The periodic rescan also checks these files. */ }
  }
}

function run(executable, args, cwd = site) {
  try {
    return execFileSync(executable, args, {
      cwd, env, windowsHide: true, encoding: 'utf8', timeout: executable===process.execPath ? 660000 : 120000, stdio: ['ignore', 'pipe', 'pipe']
    }).trim();
  } catch (error) {
    const action = executable === 'git' ? args.find(a => ['fetch', 'push', 'commit-tree', 'var', 'read-tree', 'write-tree', 'rev-parse', 'ls-tree', 'update-index', 'init', 'remote'].includes(a)) : path.basename(args[0]);
    throw new Error(path.basename(executable) + ' ' + (action || '') + ' failed (' + (error.code || error.status || 'interrupted') + ').');
  }
}
function sourceStamp() {
  return ['', '-wal', '-journal'].map(suffix => {
    try {
      const s = fs.statSync(database + suffix, { bigint: true });
      return [s.size, s.mtimeNs, s.ino].join('/');
    } catch (e) { if (e.code === 'ENOENT' && suffix) return ''; throw e; }
  }).join(':') + ':' + assetRevision;
}
function readPayload() {
  const files = dataFiles.map(name => {
    const bytes=fs.readFileSync(path.join(site,name));
    const oid=createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
    return {name,bytes,oid};
  });
  const hash = createHash('sha256');
  for (const file of files) hash.update(file.name).update('\0').update(file.oid);
  return { files, digest: hash.digest('hex') };
}

// Compose a commit on the current remote tree. A separate index means the user's
// branch, staged files and other local commits never participate in this push.
function publish(payload, stamp) {
  if (!scratchGit) {
    scratchGit = fs.mkdtempSync(path.join(os.tmpdir(), 'jiayi-footprints-git-'));
    run('git', ['init', '--bare', '--quiet', scratchGit]);
  }
  const git = (...args) => run('git', args, scratchGit);
  const remote = run('git', ['remote', 'get-url', 'origin']);
  git('fetch', '--quiet', '--no-tags', '--depth=1', '--filter=blob:none', remote, 'refs/heads/main');
  const base = git('rev-parse', 'FETCH_HEAD');
  if (!git('ls-tree', '--name-only', base, '--', '_pages/footprints.html')) {
    throw new Error('The main branch does not yet contain the footprints page. Review and deploy the initial site first.');
  }
  git('read-tree', base);
  const baseFiles=new Map(git('ls-tree','-r',base,'--','_data','assets/footprints/data','assets/footprints/land.js').split('\n').filter(Boolean).map(line=>{
    const [meta,name]=line.split('\t'); return [name,meta.split(' ')[2]];
  }));
  const changes=[];
  for(const {name,bytes,oid} of payload.files) {
    if(baseFiles.get(name)===oid) continue;
    const blob=execFileSync('git',['hash-object','-w','--stdin'],{cwd:scratchGit,input:bytes,env,windowsHide:true,encoding:'utf8'}).trim();
    changes.push('100644 '+blob+'\t'+name+'\n');
  }
  if (!changes.length) return true;
  execFileSync('git',['update-index','--index-info'],{cwd:scratchGit,input:changes.join(''),env,windowsHide:true});
  const tree = git('write-tree');
  if (tree === git('rev-parse', base + '^{tree}')) return true;
  const identity = /^(.+) <([^>]+)> \d+ [+-]\d{4}$/.exec(run('git', ['var', 'GIT_COMMITTER_IDENT']));
  if (!identity) throw new Error('Configure a Git identity in the website repository.');
  const commit = git('-c', 'user.name=' + identity[1], '-c', 'user.email=' + identity[2],
    'commit-tree', tree, '-m', 'Publish current website');
  if (sourceStamp() !== stamp) return false;
  git('push', '--quiet', '--no-follow-tags', '--force-with-lease=refs/heads/main:' + base, remote, commit + ':refs/heads/main');
  console.log('Published public footprints at ' + commit.slice(0, 10));
  return true;
}

async function watch() {
  let stamp, payload, built, pushed, lastRead = 0, publishAfter = 0, backoff = 5000, lastError;
  do {
    try {
      const latest = sourceStamp();
      if (latest !== stamp || Date.now() - lastRead >= 300000) {
        run(process.execPath, [path.join(__dirname, 'sync-footprints.cjs'), source, '--data-only']);
        payload = readPayload();
        stamp = latest;
        lastRead = Date.now();
      }
      let previewError;
      if (built !== payload.digest) {
        try {
          if (values.preview) run(process.execPath, [path.resolve(values.preview), site]);
          built = payload.digest;
          console.log(new Date().toISOString() + '  Local footprints ready.');
        } catch (error) { previewError = error; }
      }
      if (values.publish && pushed !== payload.digest && (Date.now() >= publishAfter || values.once)) {
        try {
          if (publish(payload, stamp)) pushed = payload.digest;
          backoff = 5000;
        } catch (error) {
          publishAfter = Date.now() + backoff;
          backoff = Math.min(backoff * 2, 300000);
          throw error;
        }
      }
      if (previewError) throw previewError;
      if (!values.publish || pushed === payload.digest) lastError = '';
    } catch (error) {
      // Log the failure and retry with a fresh source snapshot. Never queue old
      // snapshots: a withdrawal made while offline must supersede pending additions.
      // Do not print raw Git errors, which can include authenticated remote URLs.
      const message = error.message;
      if (message !== lastError) console.error(new Date().toISOString() + '  ' + message);
      lastError = message;
      if (values.once) { process.exitCode = 1; break; }
    }
    if (!values.once) await delay(5000);
  } while (!values.once);
}
watch().catch(error => { console.error(error.message); process.exitCode = 1; });
function cleanScratch() {
  if (scratchGit && path.dirname(scratchGit) === os.tmpdir() && path.basename(scratchGit).startsWith('jiayi-footprints-git-')) {
    fs.rmSync(scratchGit, { recursive: true, force: true, maxRetries: 2 });
  }
}
process.on('exit', cleanScratch);
process.on('SIGINT', () => process.exit());
process.on('SIGTERM', () => process.exit());
