// PROTOTYPE, throwaway. Fetches the reference images into `private/reference/`.
//
//   node fetch-reference.mjs <empty work folder>
//
// Pictures: Pokebip's public copy. Pair list: SyncPairsTracker. Both at the commits that the research of
// "Which reference images cover every look a tile can take?" used.
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { REFERENCE } from './paths.mjs';

const POKEBIP = { repo: 'https://github.com/Pokebip-com/Pokebip-com.github.io.git', commit: '7034721648798a44d7f84be5b9165d3431e6788a' };
const TRACKER = 'https://raw.githubusercontent.com/pomasters/SyncPairsTracker/5a58e93ddaca6dddf4fb71127691c8ea409b2085/js/syncpairs.json';

const work = process.argv[2];
if (!work) throw new Error('usage: node fetch-reference.mjs <empty work folder>');
mkdirSync(work, { recursive: true });
mkdirSync(REFERENCE, { recursive: true });

// Hooks are turned off: nothing from the downloaded repository may run.
const git = (args, options = {}) =>
  execFileSync('git', ['-c', 'core.hooksPath=/dev/null', ...args], { cwd: work, encoding: 'utf8', maxBuffer: 1 << 28, ...options });

if (!existsSync(join(work, '.git'))) {
  git(['init', '-q', '.']);
  git(['remote', 'add', 'origin', POKEBIP.repo]);
}
git(['fetch', '-q', '--depth', '1', '--filter=blob:none', 'origin', POKEBIP.commit]);

const actors = new Set(
  git(['ls-tree', '-r', '--name-only', POKEBIP.commit, 'masters/data/actor/Trainer', 'masters/data/actor/Monster'])
    .split('\n')
    .filter((path) => path.endsWith('_128.png')),
);
const table = (name) => JSON.parse(git(['cat-file', '-p', `${POKEBIP.commit}:masters/data/proto/${name}.json`])).entries;

// ---- The pair list, with the keys a tracker save uses ----
const response = await fetch(TRACKER);
if (!response.ok) throw new Error(`pair list: ${response.status}`);
const list = (await response.json()).SYNCPAIRS;

const seen = new Map();
const keyed = list.map((pair) => {
  const base = `${pair.dexNumber}|${pair.pokemonNumber}`;
  const nth = (seen.get(base) ?? 0) + 1;
  seen.set(base, nth);
  return { key: nth > 1 ? `${base}|${nth}` : base, ...pair };
});

// ---- Which picture shows each look ----
const replacements = new Map(table('ReplaceActorKeyword').map((r) => [r.replacedActorId, r.replacingActorId]));
const dresses = new Map(table('ActorDress').map((d) => [String(d.id), d.actorDress]));
const dressOfTrainer = new Map(table('TrainerDress').map((d) => [String(d.trainerId), dresses.get(String(d.actorDressId))]));
const monsterBase = new Map(table('MonsterBase').map((m) => [String(m.monsterBaseId), m.actorId]));
const monsterActor = new Map(table('Monster').map((m) => [String(m.monsterId), monsterBase.get(String(m.monsterBaseId))]));
const evolutions = table('MonsterEvolution');

// The tracker has two Player & Alcremie entries with the same ids, and a picture that matches neither. The game has
// seven such pairs, one per form, and the form does not tell the two entries apart. So both get the seven pictures.
const heroBases = new Set(table('TrainerBase').filter((b) => b.actorId === 'hero').map((b) => String(b.id)));
const heroPokemon = table('Trainer').filter((t) => heroBases.has(String(t.trainerBaseId))).map((t) => monsterActor.get(String(t.monsterId)));
const sharedIds = new Set(keyed.map((p) => p.trainerId).filter((id, i, all) => all.indexOf(id) !== i));
/** The tracker writes the Pokemon's number of a second entry as `0869|2`. */
const playerForms = (pair) => heroPokemon.filter((actor) => actor?.startsWith(`pm${pair.pokemonNumber.split('|')[0]}_`));

const trainerPath = (id) => `masters/data/actor/Trainer/${id}/${id}_128.png`;
const pokemonPath = (id) => `masters/data/actor/Monster/${id}/${id}_128.png`;
const wanted = new Set();
const problems = [];

/** Returns the actor id whose picture exists, following the game's own replacement table. */
function trainerActor(id) {
  for (const candidate of [id, replacements.get(id)]) if (candidate && actors.has(trainerPath(candidate))) return candidate;
  return undefined;
}

const pairs = keyed.map((pair) => {
  const looks = [];
  const add = (look, id) => {
    const found = trainerActor(id);
    if (!found) return problems.push(`${pair.key} ${pair.trainerName} & ${pair.pokemonName}: no ${look} picture (${id})`);
    looks.push({ look, file: `${found}.png` });
    wanted.add(trainerPath(found));
  };
  if (pair.trainerActorId) {
    const base = trainerActor(pair.trainerActorId) ?? pair.trainerActorId;
    add('normal', pair.trainerActorId);
    if (pair.syncPairEXPose) add('ex-pose', `${base}_expose`);
    if (pair.syncPairEXColor) add('ex-outfit', `${dressOfTrainer.get(pair.trainerId) ?? `${base}_01`}_expose`);
  }

  const forms = !pair.trainerActorId && sharedIds.has(pair.trainerId) ? playerForms(pair) : [];
  const stages = forms.length ? forms : [pair.pokemonActorId];
  for (const e of evolutions) {
    if (String(e.trainerId) !== pair.trainerId) continue;
    for (const id of [e.monsterIdCurrent, e.monsterIdNext]) {
      const actor = monsterActor.get(String(id));
      if (actor && !stages.includes(actor)) stages.push(actor);
    }
  }
  const pokemon = [];
  for (const id of stages) {
    const found = [id, replacements.get(id)].find((candidate) => candidate && actors.has(pokemonPath(candidate)));
    if (!found) problems.push(`${pair.key} ${pair.trainerName} & ${pair.pokemonName}: no Pokemon picture (${id})`);
    else {
      pokemon.push({ file: `${found}.png` });
      wanted.add(pokemonPath(found));
    }
  }

  return {
    key: pair.key,
    name: `${pair.trainerName}${pair.trainerAlt ? ` (${pair.trainerAlt})` : ''} & ${pair.pokemonName}`,
    player: pair.trainerActorId === '',
    role: pair.syncPairRole,
    roleEX: pair.syncPairRoleEX,
    type: pair.pokemonType,
    rarity: Number(pair.syncPairRarity),
    superawakening: pair.syncPairSuperawakening,
    released: pair.releaseDate,
    tera: pair.pokemonForm.includes('Terastallization'),
    looks,
    pokemon,
  };
});

// ---- Only the wanted files are downloaded ----
git(['sparse-checkout', 'set', '--no-cone', '--stdin'], { input: [...wanted].map((path) => `/${path}`).join('\n') });
git(['checkout', '-q', '--force', POKEBIP.commit]);

for (const folder of ['trainer', 'pokemon']) mkdirSync(join(REFERENCE, folder), { recursive: true });
let bytes = 0;
for (const path of wanted) {
  const folder = path.includes('/Trainer/') ? 'trainer' : 'pokemon';
  const id = path.split('/').at(-2);
  const source = join(work, path);
  bytes += readFileSync(source).length;
  copyFileSync(source, join(REFERENCE, folder, `${id}.png`));
}
writeFileSync(join(REFERENCE, 'pairs.json'), JSON.stringify({ pokebip: POKEBIP.commit, tracker: TRACKER, pairs }, null, 1));

const count = (look) => pairs.filter((pair) => pair.looks.some((l) => l.look === look)).length;
console.log(`${pairs.length} pairs, ${wanted.size} pictures, ${(bytes / 1e6).toFixed(1)} MB in ${REFERENCE}`);
console.log(`normal ${count('normal')}, EX pose ${count('ex-pose')}, EX outfit ${count('ex-outfit')}, Player ${pairs.filter((p) => p.player).length}`);
console.log(`pairs whose Pokemon evolves: ${pairs.filter((pair) => pair.pokemon.length > 1).length}`);
for (const p of pairs.filter((x) => x.player && x.pokemon.length > 1 || x.key.startsWith('001|0869'))) console.log(`${p.name} [${p.key}]: ${p.pokemon.map((x) => x.file.replace('.png', '')).join(', ')}`);
console.log(problems.length ? problems.join('\n') : 'no picture missing');
