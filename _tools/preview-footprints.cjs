// Build with Jekyll. The local preview also works when opening _site/index.html directly.
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const site = path.resolve(__dirname, '..');
const tools = path.join(site, '..', '.site-tools');
const build = path.join(tools, 'footprints-native');
const output = path.join(site, '_site');
const hostRuby = path.join(tools, 'rubyinstaller-3.3.14-1-x64/bin/ruby.exe');
fs.mkdirSync(build, { recursive: true });
if (fs.existsSync(hostRuby) && fs.existsSync(path.join(tools, 'build-jekyll.rb'))) {
  const env = { ...process.env, GEM_HOME: path.join(tools, 'gems'), GEM_SPEC_CACHE: path.join(tools, 'gem-spec-cache'),
    XDG_CACHE_HOME: path.join(tools, 'cache'), PATH: path.dirname(hostRuby) + path.delimiter + process.env.PATH };
  execFileSync(hostRuby, ['-EUTF-8:UTF-8', path.join(tools, 'build-jekyll.rb'), site, build], { cwd: site, env, stdio: 'inherit' });
} else {
  execFileSync('ruby', ['-S', 'bundle', 'exec', 'jekyll', 'build', '--destination', build], { cwd: site, stdio: 'inherit' });
}

for (const dir of ['assets', 'images', 'files']) {
  fs.cpSync(path.join(build, dir), path.join(output, dir), { recursive: true, filter(from, to) {
    if (!fs.existsSync(to) || fs.statSync(from).isDirectory()) return true;
    return fs.statSync(from).size !== fs.statSync(to).size || !fs.readFileSync(from).equals(fs.readFileSync(to));
  } });
}
const pages = [];
for (const file of fs.readdirSync(path.join(site, '_pages'))) {
  if (!/\.(md|html)$/.test(file)) continue;
  const text = fs.readFileSync(path.join(site, '_pages', file), 'utf8');
  const match = /^permalink:\s*(\/[^\s]*)\s*$/m.exec(text);
  if (match && match[1].endsWith('/')) pages.push(match[1].slice(1) + 'index.html');
}
for (const route of [...pages, 'about.html', 'about/index.html']) {
  const name = route.startsWith('about') ? 'index.html' : route;
  const file = path.join(output, route);
  const original = fs.readFileSync(path.join(build, name), 'utf8');
  const html = original.replace(/(\s(?:src|href)=)(["'])(\/(?!\/)[^"']*)\2/g, (full, attr, quote, value) => {
    const url = new URL(value, 'http://localhost');
    const target = path.join(output, decodeURIComponent(url.pathname).slice(1), url.pathname.endsWith('/') ? 'index.html' : '');
    const relative = path.relative(path.dirname(file), target).split(path.sep).join('/');
    return attr + quote + relative + url.search + url.hash + quote;
  });
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const temp = file + '.' + process.pid + '.tmp';
  fs.writeFileSync(temp, html);
  fs.renameSync(temp, file);
}
console.log('Local preview ready at ' + path.join(output, 'footprints/index.html'));
