// Dependency-free static build. Source paths are relative to this checkout.
import fs from 'node:fs';
import path from 'node:path';
import {
  fileURLToPath
} from 'node:url';
const root = path.dirname(fileURLToPath(import.meta.url));
const read = p => fs.readFileSync(path.join(root, p), 'utf8');
const data = JSON.parse(read('data/snapshot.json'));
if (data.schema !== 'real-alignment-relevance-criteria-v2') throw new Error('Unexpected dashboard data schema');
const safe = JSON.stringify(data).replaceAll('<', '\\u003c').replaceAll('\u2028', '\\u2028').replaceAll('\u2029', '\\u2029');
const css = read('src/style.css'),
  js = read('src/app.js');
const html = read('src/index.html').replace('/* DASHBOARD_CSS */', () => css).replace('/* DASHBOARD_JS */', () => js).replace('DASHBOARD_DATA', () => safe);
if (!html.includes(js)) throw new Error('Embedded JavaScript must match its source exactly');
if (html.includes('data-page="method"')) throw new Error('Removed rubric/settings tab must not reappear');
fs.mkdirSync(path.join(root, 'dist'), {
  recursive: true
});
for (const [file, value] of Object.entries({
    'index.html': html,
    'data.json': JSON.stringify(data),
    'app.js': js,
    'style.css': css
  })) fs.writeFileSync(path.join(root, 'dist', file), value, 'utf8');
console.log(JSON.stringify({
  pairs: data.cases.length,
  projects: data.summary.projects,
  output: 'dist'
}));
