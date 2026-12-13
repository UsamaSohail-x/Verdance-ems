import assert from 'node:assert/strict';
import { readFile, readdir, stat } from 'node:fs/promises';

const html = await readFile('dist/index.html', 'utf8');
const assets = [...html.matchAll(/(?:src|href)="\/(assets\/[^"]+)"/g)].map(match => match[1]);
assert(assets.some(path => path.endsWith('.js')), 'Missing JavaScript entry');
assert(assets.some(path => path.endsWith('.css')), 'Missing stylesheet');
for (const path of assets) {
  assert((await stat('dist/' + path)).size > 0, 'Empty asset: ' + path);
}

const config = JSON.parse(await readFile('vercel.json', 'utf8'));
const spa = config.rewrites.find(rule => rule.destination === '/index.html');
assert(spa, 'Missing React Router fallback');
const routes = new RegExp('^' + spa.source + '$');
assert(routes.test('/settings/notifications') && routes.test('/reports'), 'Deep links need the app entry');
assert(!routes.test('/' + assets[0]), 'The fallback must exclude static assets');

// CI supplies a non-routable public URL to check that Vite uses the build setting.
const api = process.env.VITE_API_URL?.replace(/\/$/, '');
if (api) {
  const files = await readdir('dist/assets');
  const chunks = await Promise.all(files.filter(name => name.endsWith('.js'))
    .map(name => readFile('dist/assets/' + name, 'utf8')));
  assert(chunks.some(chunk => chunk.includes(api)), 'Configured API URL missing from the build');
}
console.log('PASS: built assets, SPA fallback' + (api ? ' and public API setting.' : '.'));
