// Runs the actions that plan.js gives. It owns the timer, the sleeps and the folder watch.

import { watchFolder, window } from "herdr";
import { initial, step } from "./plan.js";

const CHECK_MS = 500;

// `host` gives:
//   snapshot()             -> { tab, key, taken, sig } or null when the panel follows no Claude agent
//   clear()                -> drop the view
//   begin(snap)            -> a new view key starts to load
//   load(cx, snap)         -> { view, dir, poll, warn }, or throws
//   show(cx, result)       -> `result` is { ok, loaded, snap }
export class Refresh {
  constructor(host) {
    this.host = host;
    this.s = initial();
    this.snap = null;
    this.watch = null;
  }

  start(cx) {
    this.cx = cx;
    cx.timer.every(CHECK_MS, (cx) => this.tick(cx, false));
    this.tick(cx, true);
  }

  tick(cx, first) {
    const snap = this.host.snapshot();
    this.snap = snap;
    const taken = snap?.taken ?? [];
    if (!snap) this.host.clear();
    this.dispatch(cx, {
      type: "tick",
      first,
      key: snap?.key ?? null,
      sig: snap?.sig ?? "",
      local: taken.some((t) => !t.machine),
      remote: taken.some((t) => t.machine),
    });
  }

  dispatch(cx, event, result = null) {
    const { s, acts } = step(this.s, { now: Date.now(), visible: window()?.visible !== false, ...event });
    this.s = s;
    for (const act of acts) this.act(cx, act, result);
  }

  act(cx, act, result) {
    if (act.do === "show") this.host.show(cx, result);
    else if (act.do === "load") this.load(cx, act);
    else if (act.do === "arm") this.arm(cx, act);
    else if (act.do === "cancel") this.disarm();
    else if (act.do === "after") cx.spawn(async (cx) => {
      await cx.sleep(act.ms);
      this.dispatch(cx, { type: act.event });
    });
  }

  load(cx, act) {
    const snap = this.snap;
    if (act.fresh) this.host.begin(snap);
    cx.spawn(async (cx) => {
      let result;
      try {
        result = { ok: true, loaded: await this.host.load(cx, snap), snap };
      } catch {
        result = { ok: false, loaded: null, snap };
      }
      this.dispatch(cx, { type: "loaded", run: act.run, ok: result.ok, dir: result.loaded?.dir ?? null, poll: Boolean(result.loaded?.poll), warn: Boolean(result.loaded?.warn) }, result);
    });
  }

  // A watch that throws or rejects gives `failed`: plan.js tries again only every 10 s.
  arm(cx, act) {
    cx.spawn(async (cx) => {
      let paths = [];
      let failed = false;
      try {
        this.watch = watchFolder(act.dir);
        paths = await this.watch;
      } catch {
        failed = true;
      }
      this.dispatch(cx, { type: "watch", id: act.id, paths, failed });
    });
  }

  disarm() {
    this.watch?.cancel();
    this.watch = null;
  }
}
