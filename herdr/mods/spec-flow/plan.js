// When the panel loads again. Pure: no herdr import, and refresh.js runs the actions.
// `step(state, event)` gives `{ s, acts }`. An event always carries `now` and `visible`.
//
// Events: `tick` { first, key, sig, local, remote }, `loaded` { run, ok, dir, poll, warn },
// `watch` { id, paths, failed }, `burst` and `rearm`.
// Actions: `load` { run, fresh }, `show` { ok }, `arm` { dir, id }, `cancel`, `after` { ms, event }.

export const POLL_MS = 10000;
export const BURST_MS = 300;
export const REARM_MS = 2000;

export const initial = () => ({
  key: null,
  run: 0,
  busy: false,
  stale: false,
  due: Infinity,
  sig: "",
  local: false,
  remote: false,
  dir: null,
  watchId: null,
  watchSeq: 0,
  waiting: false,
  burst: false,
});

// A load is due. One in flight blocks it, and a hidden window holds it, so it waits as stale.
// A new view key never waits for the old load.
function ask(s, acts, visible, fresh = false) {
  if (s.key === null) return;
  if (!visible || (s.busy && !fresh)) {
    s.stale = true;
    return;
  }
  s.busy = true;
  s.stale = false;
  s.due = Infinity;
  s.run += 1;
  acts.push({ do: "load", run: s.run, fresh });
}

// Every watch start is followed by a load, since a reclaimed watch may have missed changes.
function arm(s, acts, visible) {
  s.watchSeq += 1;
  s.watchId = s.watchSeq;
  acts.push({ do: "arm", dir: s.dir, id: s.watchId });
  ask(s, acts, visible);
}

export function step(prev, e) {
  const s = { ...prev };
  const acts = [];
  switch (e.type) {
    case "tick": {
      s.local = e.local;
      s.remote = e.remote;
      if (e.key === null) {
        s.key = null;
        s.busy = false;
        s.stale = false;
        s.due = Infinity;
        s.run += 1;
        break;
      }
      if (!e.visible && !e.first) break;
      if (e.key !== s.key) {
        s.key = e.key;
        s.sig = e.sig;
        ask(s, acts, true, true);
        break;
      }
      const changed = s.remote && e.sig !== s.sig;
      s.sig = e.sig;
      if (changed || e.now >= s.due || s.stale) ask(s, acts, true);
      break;
    }
    case "loaded": {
      if (e.run !== s.run) break;
      s.busy = false;
      acts.push({ do: "show", ok: e.ok });
      if (!e.ok) {
        s.stale = false;
        s.due = e.now + POLL_MS;
        break;
      }
      s.due = s.remote || e.warn || e.poll || (s.local && !e.dir) ? e.now + POLL_MS : Infinity;
      if (s.local && e.dir) {
        if (s.watchId !== null && s.dir !== e.dir) {
          s.watchId = null;
          acts.push({ do: "cancel" });
        }
        s.dir = e.dir;
        if (s.watchId === null && !s.waiting) arm(s, acts, e.visible);
      } else if (s.watchId !== null) {
        s.watchId = null;
        acts.push({ do: "cancel" });
      }
      if (s.stale) ask(s, acts, e.visible);
      break;
    }
    case "watch": {
      if (e.id !== s.watchId) break;
      if (!s.local) {
        s.watchId = null;
        break;
      }
      if (e.failed) {
        s.watchId = null;
        s.waiting = true;
        acts.push({ do: "after", ms: POLL_MS, event: "rearm" });
        break;
      }
      if (e.paths.length === 0) {
        s.watchId = null;
        s.waiting = true;
        ask(s, acts, e.visible);
        acts.push({ do: "after", ms: REARM_MS, event: "rearm" });
        break;
      }
      s.watchSeq += 1;
      s.watchId = s.watchSeq;
      acts.push({ do: "arm", dir: s.dir, id: s.watchId });
      if (!s.burst) {
        s.burst = true;
        acts.push({ do: "after", ms: BURST_MS, event: "burst" });
      }
      break;
    }
    case "burst":
      s.burst = false;
      ask(s, acts, e.visible);
      break;
    case "rearm":
      s.waiting = false;
      if (s.local && s.dir && s.watchId === null) arm(s, acts, e.visible);
      break;
  }
  return { s, acts };
}
