// One load: probe, list, read, then settle what to show. It reads only.

import { buildModel } from "./log.js";
import { byNewest, findCandidates, keep, profileFolder, profileOn, readable, decide } from "./state.js";

const READ_AT_ONCE = 8;

const local = (machine) => machine || null;

// Runs `fn` over `list`, `READ_AT_ONCE` at a time.
async function inBatches(list, fn) {
  for (let i = 0; i < list.length; i += READ_AT_ONCE) await Promise.all(list.slice(i, i + READ_AT_ONCE).map(fn));
}

// `source` is a Source and `targets` come from agents.js `targets()`.
// It gives `{ view, dir, warn }`: a settled view, or `sessions` with an item for each kept candidate, newest first,
// the local progress folder, or null when it is missing or no agent is local,
// and `warn`, true when a probe call failed and the folder match stood in.
// It throws when the listing or a read fails.
export async function load(cx, source, targets) {
  const machines = [...new Set(targets.map((t) => t.machine ?? ""))];
  const probes = new Map();
  const listings = new Map();
  let warn = false;
  await Promise.all(machines.map(async (machine) => {
    const here = targets.filter((t) => (t.machine ?? "") === machine);
    const [probe, listing] = await Promise.all([source.probe(local(machine), here.map((t) => t.pid).filter(Boolean)), source.list(local(machine))]);
    listings.set(machine, listing);
    if (probe.failed) warn = true;
    for (const t of here) if (t.pid && probe.found.has(t.pid)) probes.set(t.key, probe.found.get(t.pid));
  }));

  const candidates = findCandidates(targets, probes, listings);
  const built = new Map();
  await inBatches(readable(candidates), async (c) => {
    const text = await source.log(cx, local(c.machine), c.dir, c.entry);
    if (text === null) throw new Error("A listed log could not be read");
    built.set(c.id, source.model(local(c.machine), c.entry.file, text, c.live, () => buildModel(text, c.live)));
  });

  const kept = keep(candidates, (c) => built.get(c.id)).sort(byNewest);
  const exists = [...listings.values()].some((l) => l.exists);
  const dir = listings.get("")?.dir ?? null;
  const shown = kept.length === 0 ? [null] : kept;
  const where = shown.map((c) => profileFolder({ shown: c, targets, probes }));
  const folders = new Map(where.filter(Boolean).map((w) => [`${w.machine ?? ""}|${w.folder}`, w]));
  const ons = new Map();
  await inBatches([...folders], async ([at, w]) => ons.set(at, profileOn(await source.profile(cx, local(w.machine), w.folder))));
  const onAt = (i) => (where[i] ? ons.get(`${where[i].machine ?? ""}|${where[i].folder}`) : profileOn(null));
  if (kept.length === 0) return { view: decide({ candidates, shown: null, model: null, exists, on: onAt(0) }), dir, warn };
  const items = kept.map((c, i) => {
    const model = built.get(c.id) ?? null;
    return { id: c.id, c, subject: model?.pickerSubject ?? null, view: decide({ candidates, shown: c, model, exists, on: onAt(i) }) };
  });
  return { view: { kind: "sessions", items }, dir, warn };
}
