// Made-up data for demo mode, for screenshots and for trying each state of the panel.
// Pure: no herdr or gpui import. It holds fake log lines, fake candidates and a fake `Source`.
// The real model reads the lines, so the panel draws them as it draws a real log.
// Nothing here comes from the spec-flow data folder, and no text names a real project.
//
// `spec-flow.demo` toggles demo mode and shows scenario 1.
// `spec-flow.demo7` shows scenario 7, and so on up to `COUNT`.

const MIN = 60000;
const HOUR = 60 * MIN;
const MACHINE = "demo";
const DIR = "/demo/progress";
const ROOT = "/Users/demo/code";
const BAD = "later today";

const iso = (ms) => new Date(ms).toISOString().replace(/\.\d+Z$/, "Z");

// `ago` is a number of ms before now, a string for an unreadable `ts`, or null for no `ts`.
function writer(now, session, project) {
  const lines = [];
  const add = (ago, event, rest) => {
    const ts = ago === null ? undefined : typeof ago === "string" ? ago : iso(now - ago);
    lines.push({ ts, session, project, event, ...rest });
  };
  return {
    lines,
    create: (ago, id, subject, stage, round) =>
      add(ago, "task_create", { task_id: id, subject, metadata: stage ? { stage, ...(round ? { round } : {}) } : undefined }),
    update: (ago, id, status, rest = {}) => add(ago, "task_update", { task_id: id, status, ...rest }),
    call: (ago, agent, type, description, stamp) =>
      add(ago, "agent_call", { agent_id: agent, agent_type: type, description, stamped_task_id: stamp }),
    start: (ago, agent, type, stamp) => add(ago, "subagent_start", { agent_id: agent, agent_type: type, stamped_task_id: stamp }),
    stop: (ago, agent, type, stamp) => add(ago, "subagent_stop", { agent_id: agent, agent_type: type, stamped_task_id: stamp }),
  };
}

// A live session with an earlier run and a current run that has most of the cases:
// done, skipped, pending and two active boxes; a deleted task named again; agents of each state.
function orchard(now) {
  const w = writer(now, "orchard-main", `${ROOT}/orchard`);
  w.create(3 * HOUR, "r1", "Clarify the request", "clarify");
  w.create(3 * HOUR, "r2", "Write the spec", "spec");
  w.create(3 * HOUR, "r3", "Review the spec", "spec-review");
  for (const [i, id] of ["r1", "r2", "r3"].entries()) {
    w.update(3 * HOUR - (i * 20 + 1) * MIN, id, "in_progress");
    w.update(3 * HOUR - (i * 20 + 18) * MIN, id, "completed");
  }
  w.call(2.9 * HOUR, "g1", "spec-flow:clarification", "Ask what the first request needs", "r1");
  w.start(2.9 * HOUR, "g1", "spec-flow:clarification", "r1");
  w.stop(2.8 * HOUR, "g1", "spec-flow:clarification", "r1");

  const run = [
    ["t1", "Clarify the request", "clarify"],
    ["t2", "Write the spec", "spec"],
    ["t3", "Design the screens (skipped)", "design"],
    ["t4", "Review the spec", "spec-review", 2],
    ["t5", "Build step 1: the settings form", "build"],
    ["t6", "Build step 2: the sync job", "build"],
    ["t7", "Document the change", "docs"],
    ["d1", "Spike a prototype", "spike"],
  ];
  for (const [id, subject, stage, round] of run) w.create(60 * MIN, id, subject, stage, round);
  w.create(59 * MIN, "t8", "Review the build (round 3)", "build-review");
  w.update(59 * MIN, "d1", "deleted");
  w.update(58 * MIN, "t1", "in_progress");
  w.update(50 * MIN, "t1", "completed");
  w.update(BAD, "t2", "in_progress");
  w.update(36 * MIN, "t2", "completed");
  w.update(35 * MIN, "t3", "completed");
  w.update(35 * MIN, "t4", "in_progress");
  w.update(BAD, "t4", "completed");
  w.update(25 * MIN, "t5", "in_progress");
  w.update(BAD, "t6", "in_progress");
  w.update(20 * MIN, "d1", "in_progress");
  w.create(19 * MIN, "d1", "Spike again", "spike");

  const type = "spec-flow:coding";
  w.call(58 * MIN, "a1", "spec-flow:clarification", "Ask what the settings form needs", "t1");
  w.start(58 * MIN, "a1", "spec-flow:clarification", "t1");
  w.stop(52 * MIN, "a1", "spec-flow:clarification", "t1");
  w.call(49 * MIN, "a2", "spec-flow:specification", "Write the spec for the settings form", "t2");
  w.start(49 * MIN, "a2", "spec-flow:specification", "t2");
  w.stop(40 * MIN, "a2", "spec-flow:specification", "t2");
  w.call(24 * MIN, "a3", type, "Build the settings form with its tests, and then check it in the running app on a narrow screen", "t5");
  w.start(24 * MIN, "a3", type, "t5");
  w.stop(9 * MIN, "a3", type, "t5");
  w.call(20 * MIN, "a7", type, "Write the form's field checks", "t5");
  w.start(20 * MIN, "a7", type, "t5");
  w.stop(BAD, "a7", type, "t5");
  w.call(6 * MIN, "a4", type, "Fix the checks that failed", "t5");
  w.start(6 * MIN, "a4", type, "t5");
  w.call(18 * MIN, "a5", type, "Build the sync job", "t6");
  w.start(null, "a5", type, "t6");
  w.call(17 * MIN, "a6", type, "Add the retry rules", "t6");
  w.start(BAD, "a6", type, "t6");
  w.call(16 * MIN, null, type, "Draft the job's log text", "t6");
  w.call(5 * MIN, "a8", "spec-flow:review", "Check the whole change", null);
  w.start(5 * MIN, "a8", "spec-flow:review");
  w.call(4 * MIN, "a9", "spec-flow:documentation", "Draft the notes early", "t7");
  w.start(4 * MIN, "a9", "spec-flow:documentation", "t7");
  w.stop(3 * MIN, "a9", "spec-flow:documentation", "t7");
  return w.lines;
}

// An older session of a folder that has a newer one: it is not live.
// Closed spans plus one open span, a box with no end, and bad times on spans.
function lanternOld(now) {
  const w = writer(now, "lantern-old", `${ROOT}/lantern`);
  const ids = [["u1", "Clarify the request", "clarify"], ["u2", "Write the spec", "spec"], ["u3", "Review the spec", "spec-review", 1],
    ["u4", "Build step 1: the export", "build"], ["u5", "Build step 2: the import", "build"], ["u6", "Document the change", "docs"]];
  for (const [id, subject, stage, round] of ids) w.create(5.6 * HOUR, id, subject, stage, round);
  w.update(5.5 * HOUR, "u1", "in_progress");
  w.update(5.4 * HOUR, "u1", "completed");
  w.update(5.4 * HOUR, "u2", "in_progress");
  w.update(5.3 * HOUR, "u2", "pending");
  w.update(5.2 * HOUR, "u2", "in_progress");
  w.update(5.1 * HOUR, "u3", "in_progress");
  w.update(BAD, "u4", "in_progress");
  w.update(5 * HOUR, "u5", "in_progress");
  w.update(BAD, "u5", "pending");
  const type = "spec-flow:coding";
  w.call(5.19 * HOUR, "b1", "spec-flow:specification", "Write the spec again", "u2");
  w.start(5.19 * HOUR, "b1", "spec-flow:specification", "u2");
  w.call(5.18 * HOUR, "b2", "spec-flow:specification", "Check the spec's examples", "u2");
  w.start(null, "b2", "spec-flow:specification", "u2");
  w.call(5.09 * HOUR, "b3", "spec-flow:review", "Review the spec", "u3");
  w.start(5.09 * HOUR, "b3", "spec-flow:review", "u3");
  w.stop(BAD, "b3", "spec-flow:review", "u3");
  w.call(5.05 * HOUR, "b4", type, "Build the export", "u4");
  w.start(5.05 * HOUR, "b4", type, "u4");
  return w.lines;
}

// A newer session of the same folder: live while its agent is open.
function lanternNew(now) {
  const w = writer(now, "lantern-new", `${ROOT}/lantern`);
  w.create(30 * MIN, "n1", "Clarify the request", "clarify");
  w.create(30 * MIN, "n2", "Write the spec", "spec");
  w.update(25 * MIN, "n1", "in_progress");
  w.call(25 * MIN, "c1", "spec-flow:clarification", "Ask about the export format", "n1");
  w.start(25 * MIN, "c1", "spec-flow:clarification", "n1");
  return w.lines;
}

// A session with tasks that are not stage tasks.
function notes(now) {
  const w = writer(now, "notes-chat", `${ROOT}/notes`);
  w.create(10 * MIN, "k1", "Reply to the team");
  w.update(9 * MIN, "k1", "completed");
  return w.lines;
}

// A live session with one box of each look: times, rounds, a long subject, skipped, never started and a blank time.
function crates(now) {
  const w = writer(now, "crates-main", `${ROOT}/crates`);
  const boxes = [
    ["x1", "Clarify the request", "clarify"],
    ["x2", "Write the spec", "spec"],
    ["x3", "Review the spec", "spec-review", 2],
    ["x4", "Design the screens (skipped)", "design"],
    ["x5", "Build step 1: the importer for old exports", "build"],
    ["x6", "Review the build (round 3)", "build-review"],
    ["x7", "Build step 2: add the retry rules to the sync job, then check the whole job against the narrow screen and the large text size", "build"],
    ["x8", "Check the notes", "check"],
    ["x9", "Build step 3: the settings form", "build", 2],
    ["x10", "Review the whole change (round 4)", "review"],
    ["x11", "Document the change", "docs"],
  ];
  for (const [id, subject, stage, round] of boxes) w.create(3 * HOUR, id, subject, stage, round);
  const span = (id, from, to) => {
    w.update(from, id, "in_progress");
    w.update(to, id, "completed");
  };
  span("x1", 150 * MIN, 150 * MIN);
  span("x2", 148 * MIN, 145 * MIN - 2000);
  span("x3", 140 * MIN, 70 * MIN - 5000);
  w.update(70 * MIN, "x4", "completed");
  w.update(69 * MIN, "x5", "completed");
  w.update(BAD, "x6", "in_progress");
  w.update(60 * MIN, "x6", "completed");
  span("x7", 55 * MIN, 5 * MIN);
  w.update(4 * MIN, "x8", "completed");
  w.update(3 * MIN, "x9", "in_progress");
  return w.lines;
}

// A live session whose log times run ahead of the clock: an open span and a running agent that start in the future.
// Neither time shows below zero. One done box has an agent, to open.
function ahead(now) {
  const w = writer(now, "ahead-main", `${ROOT}/ahead`);
  w.create(30 * MIN, "y1", "Write the spec", "spec");
  w.create(30 * MIN, "y2", "Build step 1: the clock", "build");
  w.create(30 * MIN, "y3", "Document the change", "docs");
  w.update(20 * MIN, "y1", "in_progress");
  w.update(10 * MIN, "y1", "completed");
  w.call(19 * MIN, "z1", "spec-flow:specification", "Write the spec for the clock", "y1");
  w.start(19 * MIN, "z1", "spec-flow:specification", "y1");
  w.stop(11 * MIN, "z1", "spec-flow:specification", "y1");
  w.update(-10 * MIN, "y2", "in_progress");
  w.call(-5 * MIN, "z2", "spec-flow:coding", "Build the clock with a start time ahead of this computer", "y2");
  w.start(-5 * MIN, "z2", "spec-flow:coding", "y2");
  return w.lines;
}

// A live session with six earlier runs: one from last year, one with a long total, one with a deleted task and an agent,
// one with a blank start time, and two with no total and a single stage.
function history(now) {
  const w = writer(now, "harbor-main", `${ROOT}/harbor`);
  const DAY = 24 * HOUR;
  const run = (ago, tag, stages, spans) => {
    stages.forEach(([subject, stage], i) => w.create(ago, `${tag}${i + 1}`, subject, stage));
    spans.forEach(([id, from, to]) => {
      w.update(from, `${tag}${id}`, "in_progress");
      w.update(to, `${tag}${id}`, "completed");
    });
  };
  run(400 * DAY, "a", [["Write the spec", "spec"], ["Build step 1: the importer", "build"]], [[1, 400 * DAY - MIN, 400 * DAY - 30 * MIN], [2, 400 * DAY - 31 * MIN, 400 * DAY - 70 * MIN]]);
  w.call(400 * DAY - 40 * MIN, "h1", "spec-flow:review", "Check the importer", null);
  w.start(400 * DAY - 40 * MIN, "h1", "spec-flow:review");
  w.stop(400 * DAY - 35 * MIN, "h1", "spec-flow:review");
  run(5 * DAY, "e", [["Write the spec", "spec"], ["Build step 1: the exporter", "build"], ["Document the change", "docs"]],
    [[1, 5 * DAY, 5 * DAY - HOUR], [2, 5 * DAY - 2 * HOUR, 5 * DAY - 20 * HOUR], [3, 5 * DAY - 25 * HOUR, 5 * DAY - 26 * HOUR]]);
  run(30 * HOUR, "b", [["Clarify the request", "clarify"], ["Write the spec", "spec"], ["Spike a prototype", "spike"], ["Build step 1: the cache", "build"], ["Review the build", "build-review"]],
    [[1, 30 * HOUR - MIN, 30 * HOUR - 9 * MIN], [2, 30 * HOUR - 10 * MIN, 30 * HOUR - 50 * MIN], [4, 29 * HOUR, 28 * HOUR], [5, 27 * HOUR, 26.5 * HOUR]]);
  w.update(29.5 * HOUR, "b3", "deleted");
  w.call(29 * HOUR, "h2", "spec-flow:coding", "Build the cache with its eviction rules", "b4");
  w.start(29 * HOUR, "h2", "spec-flow:coding", "b4");
  w.stop(28.2 * HOUR, "h2", "spec-flow:coding", "b4");
  w.call(28 * HOUR, "h3", "spec-flow:documentation", "Draft the notes with no box", null);
  w.start(28 * HOUR, "h3", "spec-flow:documentation");
  w.stop(27.9 * HOUR, "h3", "spec-flow:documentation");
  run(null, "c", [["Clarify the request", "clarify"], ["Write the spec", "spec"], ["Review the spec", "spec-review"]],
    [[1, 20 * HOUR, 19.8 * HOUR], [2, 19.7 * HOUR, 19 * HOUR], [3, 18.9 * HOUR, 18.5 * HOUR]]);
  w.create(10 * HOUR, "d1", "Write the spec", "spec");
  w.update(10 * HOUR, "d1", "completed");
  w.create(10 * HOUR, "f1", "Quick fix", "build");
  w.update(9 * HOUR, "f1", "completed");
  w.create(HOUR, "g1", "Write the spec", "spec");
  w.create(HOUR, "g2", "Build step 1: the harbor map", "build");
  w.create(HOUR, "g3", "Document the change", "docs");
  w.update(59 * MIN, "g1", "in_progress");
  w.update(40 * MIN, "g1", "completed");
  w.update(39 * MIN, "g2", "in_progress");
  w.call(38 * MIN, "h4", "spec-flow:coding", "Build the harbor map", "g2");
  w.start(38 * MIN, "h4", "spec-flow:coding", "g2");
  return w.lines;
}

const text = (lines) => lines.map((l) => JSON.stringify(l)).join("\n") + "\n";

// One listed file: `ago` is the last write; `lines` give the text, `size` the listed size when it is not the text's.
function file(session, project, ago, lines, size = null) {
  return { session, project, ago, lines, size };
}

const WORLDS = {
  single: (now) => ({
    files: [file("orchard-main", `${ROOT}/orchard`, MIN, orchard(now))],
    targets: [{ key: "demo-a", pid: "9001", cwd: `${ROOT}/orchard`, focused: true, probe: "orchard-main" }],
  }),
  many: (now) => ({
    files: [
      file("orchard-main", `${ROOT}/orchard`, MIN, orchard(now)),
      file("lantern-new", `${ROOT}/lantern`, 20 * MIN, lanternNew(now)),
      file("lantern-old", `${ROOT}/lantern`, 5 * HOUR, lanternOld(now)),
      file("quarry-big", `${ROOT}/quarry`, 49 * HOUR, [], 2500000),
    ],
    targets: [
      { key: "demo-a", pid: "9001", cwd: `${ROOT}/orchard`, focused: true, probe: "orchard-main" },
      { key: "demo-b", pid: null, cwd: `${ROOT}/lantern`, focused: false },
      { key: "demo-c", pid: null, cwd: `${ROOT}/quarry`, focused: false },
    ],
  }),
  boxes: (now) => ({
    files: [file("crates-main", `${ROOT}/crates`, MIN, crates(now))],
    targets: [{ key: "demo-a", pid: "9001", cwd: `${ROOT}/crates`, focused: true, probe: "crates-main" }],
  }),
  history: (now) => ({
    files: [file("harbor-main", `${ROOT}/harbor`, MIN, history(now))],
    targets: [{ key: "demo-a", pid: "9001", cwd: `${ROOT}/harbor`, focused: true, probe: "harbor-main" }],
  }),
  ahead: (now) => ({
    files: [file("ahead-main", `${ROOT}/ahead`, MIN, ahead(now))],
    targets: [{ key: "demo-a", pid: "9001", cwd: `${ROOT}/ahead`, focused: true, probe: "ahead-main" }],
  }),
  plain: (now) => ({
    files: [file("notes-chat", `${ROOT}/notes`, 5 * MIN, notes(now))],
    targets: [{ key: "demo-a", pid: "9001", cwd: `${ROOT}/notes`, focused: true, probe: "notes-chat" }],
  }),
  empty: () => ({ files: [], targets: [{ key: "demo-a", pid: null, cwd: `${ROOT}/orchard`, focused: true }] }),
  nofolder: () => ({ files: null, targets: [{ key: "demo-a", pid: null, cwd: `${ROOT}/orchard`, focused: true }] }),
  none: () => ({ files: [], targets: [], kind: "none" }),
  other: () => ({ files: [], targets: [], kind: "other" }),
};

// `world` is a key of WORLDS. `on` is the profile switch. `choose` is a session the picker choice starts on.
// `unfold` opens each done box that has agents, in every run. `openRuns` opens each earlier run. `fail` is "always" or "after": every read fails, or each read after the first.
const SCENARIOS = [
  { name: "live session", world: "single" },
  { name: "live session, log off", world: "single", on: false },
  { name: "picker as the first view", world: "many" },
  { name: "picker with Close", world: "many", choose: "lantern-old", picking: true },
  { name: "dead session", world: "many", choose: "lantern-old" },
  { name: "live session of several", world: "many", choose: "orchard-main" },
  { name: "over-limit log", world: "many", choose: "quarry-big" },
  { name: "old view with note and Sessions", world: "many", choose: "orchard-main", on: false, fail: "after" },
  { name: "old view over the picker", world: "many", on: false, fail: "after" },
  { name: "no good view", world: "many", fail: "always" },
  { name: "no agent in the tab", world: "none" },
  { name: "other agent in the tab", world: "other" },
  { name: "log off", world: "empty", on: false },
  { name: "no progress folder", world: "nofolder" },
  { name: "no log yet", world: "empty" },
  { name: "no stage task", world: "plain" },
  { name: "no stage task, log off", world: "plain", on: false },
  { name: "stage boxes", world: "boxes" },
  { name: "log times ahead of the clock", world: "ahead" },
  { name: "done boxes open", world: "single", unfold: true },
  { name: "earlier runs", world: "history" },
  { name: "earlier runs open", world: "history", openRuns: true, unfold: true },
];

export const COUNT = SCENARIOS.length;

// A fake `Source`: the same calls, answered from one scenario's data.
export class DemoSource {
  constructor(data, fail, on) {
    this.data = data;
    this.fail = fail;
    this.on = on;
    this.lists = 0;
    this.byFile = new Map((data.files ?? []).map((f) => [`${f.session}.jsonl`, f]));
  }

  async probe(_machine, pids) {
    const found = new Map();
    for (const t of this.data.targets) {
      if (t.probe && pids.includes(t.pid)) found.set(t.pid, { sessionId: t.probe, cwd: t.cwd });
    }
    return { found, failed: false };
  }

  async list() {
    this.lists += 1;
    if (this.fail === "always" || (this.fail === "after" && this.lists > 1)) throw new Error("The demo listing fails");
    if (!this.data.files) return { exists: false, dir: null, files: [] };
    const files = this.data.files.map((f) => ({
      session: f.session, file: `${f.session}.jsonl`, size: f.size ?? text(f.lines).length, mtimeMs: f.at, project: f.project,
    }));
    return { exists: true, dir: DIR, files };
  }

  async log(_cx, _machine, _dir, entry) {
    const f = this.byFile.get(entry.file);
    return f ? text(f.lines) : null;
  }

  async profile() {
    return `- Progress log: ${this.on ? "on" : "off"}\n`;
  }
}

// Scenario `n` (from 1) at time `now`, or null.
// It gives what the panel needs in place of Herdr's agents and `Source`:
// `{ tab, kind, taken, sig, source, choose, picking, unfold }`.
export function scenario(n, now) {
  const s = SCENARIOS[n - 1];
  if (!s) return null;
  const world = WORLDS[s.world](now);
  const files = world.files?.map((f) => ({ ...f, at: now - f.ago }));
  const data = { files, targets: world.targets };
  const taken = world.targets.map((t) => ({ key: t.key, machine: MACHINE, pid: t.pid, cwd: t.cwd, focused: t.focused }));
  return {
    tab: `demo-${n}`,
    kind: world.kind ?? "claude",
    taken,
    sig: "",
    source: new DemoSource(data, s.fail ?? null, s.on !== false),
    choose: s.choose ? `${MACHINE}|${s.choose}.jsonl` : null,
    picking: Boolean(s.picking),
    unfold: Boolean(s.unfold),
    openRuns: Boolean(s.openRuns),
  };
}
