// One load: probe, list, read, then settle what to show. It reads only.

import { buildModel } from "./log.js";
import { byNewest, findCandidates, keep, profileFolder, profileOn, readable, decide } from "./state.js";

const READ_AT_ONCE = 8;

const local = (machine) => machine || null;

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
  const models = new Map();
  const todo = readable(candidates);
  for (let i = 0; i < todo.length; i += READ_AT_ONCE) {
    await Promise.all(todo.slice(i, i + READ_AT_ONCE).map(async (c) => {
      const text = await source.log(cx, local(c.machine), c.dir, c.entry);
      if (text === null) throw new Error("A listed log could not be read");
      models.set(c.id, buildModel(text, c.live));
    }));
  }

  const kept = keep(candidates, (c) => models.get(c.id)).sort(byNewest);
  const exists = [...listings.values()].some((l) => l.exists);
  const profiles = new Map();
  const onFor = async (shown) => {
    const where = profileFolder({ shown, targets, probes });
    if (!where) return profileOn(null);
    const at = `${where.machine ?? ""}|${where.folder}`;
    if (!profiles.has(at)) profiles.set(at, profileOn(await source.profile(cx, local(where.machine), where.folder)));
    return profiles.get(at);
  };
  const dir = listings.get("")?.dir ?? null;
  if (kept.length === 0) return { view: decide({ candidates, shown: null, model: null, exists, on: await onFor(null) }), dir, warn };
  const items = [];
  for (const c of kept) {
    const model = models.get(c.id) ?? null;
    items.push({ id: c.id, c, subject: model?.pickerSubject ?? null, view: decide({ candidates, shown: c, model, exists, on: await onFor(c) }) });
  }
  return { view: { kind: "sessions", items }, dir, warn };
}
