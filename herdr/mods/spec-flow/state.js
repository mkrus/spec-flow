// Which logs are candidates, which one shows, and what the panel says about the switch.
// Pure: no herdr or gpui import.
import { ticking } from "./box-text.js";

// A log over this many bytes is not read. The check uses the listed size.
export const LIMIT = 1048576;

// The switch is on only for a line that is exactly `- Progress log: on`, trailing white space ignored.
export function profileOn(text) {
  return String(text ?? "").split("\n").some((line) => line.replace(/\s+$/, "") === "- Progress log: on");
}

const machineOf = (t) => t.machine ?? "";
const idOf = (machine, entry) => `${machine}|${entry.file}`;

// Targets are the agents taken, in order: { key, machine, cwd }.
// `probes`: key -> { sessionId, cwd }; `listings`: machine -> { exists, dir, files }.
// An agent whose probe found a session id uses that session. Any other agent matches logs by exact folder.
// A probed log is live. Of an agent's folder-matched logs, the newest by last write is live.
export function findCandidates(targets, probes, listings) {
  const found = new Map();
  const add = (machine, listing, entry, live) => {
    const id = idOf(machine, entry);
    const have = found.get(id);
    if (have) have.live ||= live;
    else found.set(id, { id, machine, dir: listing.dir, entry, over: entry.size > LIMIT, live });
  };
  for (const t of targets) {
    const machine = machineOf(t);
    const listing = listings.get(machine);
    if (!listing) continue;
    const sessionId = probes.get(t.key)?.sessionId;
    if (sessionId) {
      const entry = listing.files.find((f) => f.session === sessionId);
      if (entry) add(machine, listing, entry, true);
      continue;
    }
    if (!t.cwd) continue;
    const matches = listing.files.filter((f) => f.project === t.cwd);
    const newest = matches.reduce((a, b) => (a && a.mtimeMs >= b.mtimeMs ? a : b), null);
    for (const entry of matches) add(machine, listing, entry, entry === newest);
  }
  return [...found.values()];
}

export const readable = (candidates) => candidates.filter((c) => !c.over);

// Keeps a candidate with a stage task that is not deleted, and one over the limit.
export const keep = (candidates, modelOf) => candidates.filter((c) => c.over || modelOf(c)?.hasStageTask);

// Newest by last write first; the session id breaks a tie.
export const byNewest = (a, b) => b.entry.mtimeMs - a.entry.mtimeMs || (a.entry.session < b.entry.session ? -1 : 1);

// What shows of the kept candidates, newest first, given the choice kept for the tab.
// One candidate shows alone. Two or more show the picker until one is chosen, then `Sessions` opens it again.
// `close` is false while the picker is the first view.
export function arrange(items, chosenId, picking) {
  if (items.length < 2) return { shown: items[0] ?? null, picker: false, control: false, close: false };
  const shown = items.find((i) => i.id === chosenId) ?? null;
  const picker = !shown || picking;
  return { shown, picker, control: !picker, close: picker && Boolean(shown) };
}

// The folder whose profile is read, never a parent, with the machine it is on: { folder, machine } or null.
// A shown log's `project`, else the first probed session file's `cwd`, else the focused agent pane's `cwd`, else the first one's.
export function profileFolder({ shown, targets, probes }) {
  if (shown?.entry.project) return { folder: shown.entry.project, machine: shown.machine };
  const probed = targets.find((t) => probes.get(t.key)?.cwd);
  if (probed) return { folder: probes.get(probed.key).cwd, machine: machineOf(probed) };
  const pane = targets.find((t) => t.focused && t.cwd) ?? targets.find((t) => t.cwd);
  return pane ? { folder: pane.cwd, machine: machineOf(pane) } : null;
}

// What the loaded view is for: the tab and each agent taken, with its pid, folder and machine.
export const viewKey = (tab, targets) => [tab, ...targets.map((t) => `${t.key}|${t.machine ?? ""}|${t.pid ?? ""}|${t.cwd}`)].join(",");

// The six switch-state checks, in order. `note` is true when the note shows above the view.
export function decide({ candidates, shown, model, exists, on }) {
  if (shown) return shown.over ? { kind: "over", shown, note: !on } : { kind: "log", shown, model, note: !on };
  if (candidates.length > 0) return { kind: "message", text: "noStage", note: !on };
  if (!on) return { kind: "message", text: "logOff", note: false };
  return { kind: "message", text: exists ? "noLog" : "noFolder", note: false };
}

// True while the shown session has a clock on screen. The picker has none.
// `isOpen(itemId, box)` says whether a done box is open. `now` is the clock in ms.
// `showWaits` is the waiting toggle.
export function clockShown(items, chosenId, picking, isOpen, now, showWaits) {
  const a = arrange(items, chosenId, picking);
  if (a.picker || a.shown?.view.kind !== "log") return false;
  return ticking(a.shown.view.model.last, (b) => isOpen(a.shown.id, b), now, showWaits);
}
