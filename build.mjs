// Build a single file which also opens over file:// without a development server.
import { build } from 'esbuild';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const src = join(root, 'src');
const read = name => readFileSync(join(src, name), 'utf8');
const book = JSON.parse(read('data/content.json'));
const notes = JSON.parse(read('data/reading-support.json'));

assert.equal(book.ritual.length, 4);
assert.deepEqual(book.lots.map(l => l.id), Array.from({length:49}, (_,i) => i+1));
const sections = ['聖意', ...notes.categories.map(c => c.label)];
assert.equal(new Set(sections).size, 8);
let poems = 0;
for (const lot of book.lots) {
  assert(lot.title && lot.number && lot.rank && lot.explanation, 'Incomplete lot '+lot.id);
  // The printed edition has no separate traveller poem for lot 21.
  const expected = sections.filter(s => lot.id !== 21 || s !== '行人');
  assert.deepEqual(Object.keys(lot.fields).sort(), expected.sort());
  for (const {lines} of Object.values(lot.fields)) {
    assert(lines.length === 4 && lines.every(s => [...s].length === 7), 'Verse in lot '+lot.id);
    poems++;
  }
}
assert.equal(poems, 391);
assert(book.lots[20].explanation.includes('行人立至'));
let bindings = 0;
for (const entry of notes.entries) {
  assert(entry.term && entry.text && entry.occurrences.length);
  for (const {lotId,field,matchedText} of entry.occurrences) {
    const lot = book.lots[lotId-1];
    const passage = field === '解曰' ? lot.explanation : lot.fields[field].lines.join('');
    assert(matchedText && passage.includes(matchedText), entry.term+' / '+lotId+' / '+field);
    bindings++;
  }
}

const bundle = await build({
  absWorkingDir: src, entryPoints: ['material.js'], bundle: true, write: false,
  format: 'iife', minify: true, legalComments: 'inline', loader: {'.png': 'dataurl'},
});
const generated = new Map([
  ['content.js', 'window.OracleContent = '+JSON.stringify(book)+';\n'],
  ['reading-support.js', 'window.OracleReadingSupport = '+JSON.stringify(notes)+';\n'],
  ['material.bundle.js',bundle.outputFiles[0].text],
]);
const scripts = [];
const imageTypes = { '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' };
let html = read('index.source.html')
  .replace(/<link rel="stylesheet" href="([^"]+)">/g, (_,name) => '<style>\n'+read(name)+'\n</style>')
  .replace(/<script src="([^"]+)" defer><\/script>/g, (_,name) => {
    const js = generated.get(name) ?? read(name);
    scripts.push('<script>\n'+js.replaceAll('</script','<\\/script')+'\n</script>');
    return '';
  })
  .replace(/<img([^>]*?)src="(assets\/[^"]+)"/g, (_,before,name) => {
    const mime = imageTypes[extname(name).toLowerCase()];
    assert(mime, 'Unsupported image type: '+name);
    return '<img'+before+'src="data:'+mime+';base64,'+readFileSync(join(src,name)).toString('base64')+'"';
  });
assert.equal(scripts.length,7);
assert.match(html, /<img id="deity"[^>]* src="data:image\/svg\+xml;base64,/);
const credits = [
  'XHIP data converted by d3-celestial\n'+read('data/LICENSE-d3-celestial.txt'),
  'Beidou reference line from Stellarium Chinese sky culture. CC BY-SA 4.0.\nhttps://creativecommons.org/licenses/by-sa/4.0/\nhttps://github.com/Stellarium/stellarium-skycultures/blob/master/chinese/description.md\nOnly the Beidou HIP sequence was extracted.',
  'Three.js\n'+readFileSync(join(root,'node_modules/three/LICENSE'),'utf8'),
];
scripts.push('<script type="text/plain" id="third-party-licenses">\n'+credits.join('\n\n').replaceAll('</script','<\\/script')+'\n</script>');
html = html.replace('</body>', () => scripts.join('\n')+'\n</body>');
assert(html.includes('id="third-party-licenses"'));
assert(!/<(?:img|script)\b[^>]*\bsrc="(?!data:)|<link rel="stylesheet"/.test(html));
const target = join(root,'docs/index.html');
if (process.argv.includes('--check')) {
  assert(readFileSync(target).equals(Buffer.from(html)), 'docs/index.html is stale. Run npm run build.');
} else {
  mkdirSync(dirname(target), {recursive:true});
  writeFileSync(target,html);
  writeFileSync(join(root,'docs/.nojekyll'),'\n');
}
console.log(book.lots.length+' lots, '+poems+' poems, '+notes.entries.length+' terms, '+bindings+' bindings');
console.log('docs/index.html  '+createHash('sha256').update(html).digest('hex'));
