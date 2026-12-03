import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { lstatSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { buildDossier, htmlFacts, readGameTree, resolveGamePath, sourceImports } from '../vendor/makefun-game.ts';

const [, , first, repeat] = process.argv;
assert(first && repeat, 'Usage: node review/verify.mjs <first output> <second output>');
const hash = path => createHash('sha256').update(readFileSync(path)).digest('hex');
assert.equal(hash(new URL('../vendor/makefun-game.ts', import.meta.url)), 'dc67187521b24025ff952f8c231485a6eb92d6d71d29edd2a08154ffb4376129');

function listing(root, path = '') {
  return readdirSync(join(root, path)).sort().flatMap(name => {
    const rel = join(path, name), full = join(root, rel), stat = lstatSync(full);
    if (stat.isDirectory()) return [{ rel, size: 0, hash: null }, ...listing(root, rel)];
    assert(stat.isFile(), `Special file in output: ${rel}`);
    return [{ rel, size: stat.size, hash: hash(full) }];
  });
}
const out = resolve(first), entries = listing(out), total = entries.reduce((n, f) => n + f.size, 0);
assert.deepEqual(listing(resolve(repeat)), entries, 'Two runs produce different output files');
assert.deepEqual(readdirSync(out).sort(), ['dossier.json', 'game', 'screenshots']);
assert(entries.length <= 1000 && total <= 64 * 1024 ** 2);
const game = join(out, 'game');
const tree = readGameTree(game, { game_max_files: 993, game_max_bytes: 48 * 1024 ** 2, game_path_max_bytes: 1000 });
const index = readFileSync(join(game, 'index.html'));
assert(index.length <= 1024 ** 2);
const paths = new Set(tree.files.map(f => f.path));
const page = htmlFacts(index.toString('utf8'));
assert.equal(page.importMaps.length, 0);
function local(ref, source = 'index.html') {
  assert(ref.startsWith('data:') || paths.has(resolveGamePath(ref, source)), `${source}: ${ref} isn't local`);
}
for (const script of page.scripts) {
  assert(script.src, 'Unexpected inline script');
  local(script.src);
  const path = resolveGamePath(script.src, 'index.html');
  const code = readFileSync(join(game, path), 'utf8');
  for (const ref of sourceImports(code)) local(ref, path);
  assert(!/\bimport\s*\(/.test(code), `${path}: unexpected dynamic import`);
}
for (const link of page.links) local(link.href);
for (const resource of page.resources) local(resource.src);
const captures = readdirSync(join(out, 'screenshots')).sort();
assert(captures.length >= 3 && captures.length <= 4);
for (const file of captures) {
  assert(/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(file));
  assert(lstatSync(join(out, 'screenshots', file)).size <= 256 * 1024);
}
const dossier = readFileSync(join(out, 'dossier.json'));
assert(dossier.length <= 1536 * 1024);
assert.deepEqual(dossier, Buffer.from(buildDossier(out, { text_max_bytes: 163840 })), 'Dossier differs from a fresh kit build');
console.log(JSON.stringify({ output:out, outputEntries:entries.length, outputBytes:total, gameEntries:tree.count, gameBytes:tree.totalBytes,
  indexBytes:index.length, dossierBytes:dossier.length, dossierSha256:hash(join(out,'dossier.json')), screenshots:captures, deterministic:true }, null, 2));
