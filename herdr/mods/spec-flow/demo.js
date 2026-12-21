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
    create: (ago, id, subject, stage, round, extra = {}) =>
      add(ago, "task_create", { task_id: id, subject, metadata: stage ? { stage, ...(round ? { round } : {}), ...extra } : undefined }),
    update: (ago, id, status, rest = {}) => add(ago, "task_update", { task_id: id, status, ...rest }),
    call: (ago, agent, type, description, stamp) =>
      add(ago, "agent_call", { agent_id: agent, agent_type: type, description, stamped_task_id: stamp }),
    start: (ago, agent, type, stamp) => add(ago, "subagent_start", { agent_id: agent, agent_type: type, stamped_task_id: stamp }),
    stop: (ago, agent, type, stamp) => add(ago, "subagent_stop", { agent_id: agent, agent_type: type, stamped_task_id: stamp }),
    wait: (ago, kind, agent) => add(ago, "wait_start", { wait: kind, in_agent_id: agent }),
    waitEnd: (ago, agent) => add(ago, "wait_end", { in_agent_id: agent }),
    raw: (text) => lines.push(text),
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
  w.call(30 * MIN, "a10", type, "Check the form, then the sync job, one resume after another", "t5");
  for (const [from, to, box] of [[30, 28, "t5"], [20, 17, "t5"], [12, 11, "t6"]]) {
    w.start(from * MIN, "a10", type, box);
    w.stop(to * MIN, "a10", type, box);
  }
  w.call(14 * MIN, "a11", type, "Polish the form's labels, resumed and working again", "t5");
  w.start(14 * MIN, "a11", type, "t5");
  w.stop(13 * MIN, "a11", type, "t5");
  w.start(3 * MIN, "a11", type, "t5");
  w.stop(2 * MIN, "a12", undefined, "t5"); // a helper's stop: no row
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
  w.update(BAD, "u2", "in_progress");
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
  // b5 is resumed and never stops again; a repeated start and an extra stop add no span.
  w.call(5.04 * HOUR, "b5", type, "Check the export, then resume it", "u4");
  w.start(5.04 * HOUR, "b5", type, "u4");
  w.start(5.035 * HOUR, "b5", type, "u4");
  w.stop(5.03 * HOUR, "b5", type, "u4");
  w.stop(5.025 * HOUR, "b5", type, "u4");
  w.start(5.02 * HOUR, "b5", type, "u4");
  // b6 works in two boxes; its second span has an unreadable stop.
  w.call(5.04 * HOUR, "b6", type, "Check both boxes", "u4");
  w.start(5.04 * HOUR, "b6", type, "u4");
  w.stop(5.035 * HOUR, "b6", type, "u4");
  w.start(5.02 * HOUR, "b6", type, "u3");
  w.stop(BAD, "b6", type, "u3");
  // b7 starts with an unreadable time, then works again in the same box.
  w.call(5.04 * HOUR, "b7", type, "Check the export again", "u4");
  w.start(BAD, "b7", type, "u4");
  w.stop(5.03 * HOUR, "b7", type, "u4");
  w.start(5.02 * HOUR, "b7", type, "u4");
  w.stop(5.01 * HOUR, "b7", type, "u4");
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

// The stage names of a long run. `tag` gives the task ids, so a run can have its own.
const STAGES = [
  ["Clarify the request", "clarify"], ["Write the spec", "spec"], ["Review the spec", "spec-review"], ["Design the screens", "design"],
  ["Review the design", "design-review"], ["Plan the work", "plan"], ["Review the plan", "plan-review"], ["Build step 1: the model", "build"],
  ["Build step 2: the storage", "build"], ["Build step 3: the screens", "build"], ["Build step 4: the sync job", "build"],
  ["Build step 5: the settings form", "build"], ["Review the build", "build-review"], ["Fix the review findings", "fix"],
  ["Document the change", "docs"], ["Review the docs", "docs-review"],
];

const longRun = () => Array.from({ length: 30 }, (_, i) => STAGES[i] ?? [`Build step ${i - 5}: part ${i - 5}`, "build"]);

// A live session of 30 stages whose 24th is active, far below the fold of a panel of normal height.
function tower(now) {
  const w = writer(now, "tower-main", `${ROOT}/tower`);
  longRun().forEach(([subject, stage], i) => w.create(2 * HOUR, `w${i + 1}`, subject, stage));
  for (let i = 0; i < 23; i++) {
    w.update(2 * HOUR - (i * 4 + 1) * MIN, `w${i + 1}`, "in_progress");
    w.update(2 * HOUR - (i * 4 + 3) * MIN, `w${i + 1}`, "completed");
  }
  w.update(30 * MIN, "w24", "in_progress");
  w.call(29 * MIN, "v1", "spec-flow:coding", "Build the settings form with its field checks", "w24");
  w.start(29 * MIN, "v1", "spec-flow:coding", "w24");
  w.call(8 * MIN, "v2", "spec-flow:review", "Check the form against the screen design", "w24");
  w.start(8 * MIN, "v2", "spec-flow:review", "w24");
  return w.lines;
}

// A live session whose active box has 14 agents, so the box is taller than the list.
function giant(now) {
  const w = writer(now, "giant-main", `${ROOT}/giant`);
  STAGES.slice(0, 6).forEach(([subject, stage], i) => w.create(2 * HOUR, `g${i + 1}`, subject, stage));
  for (let i = 0; i < 3; i++) {
    w.update(2 * HOUR - (i * 8 + 1) * MIN, `g${i + 1}`, "in_progress");
    w.update(2 * HOUR - (i * 8 + 7) * MIN, `g${i + 1}`, "completed");
  }
  w.update(40 * MIN, "g4", "in_progress");
  for (let i = 0; i < 14; i++) {
    const id = `q${i + 1}`;
    w.call((39 - i) * MIN, id, "spec-flow:coding", `Check screen ${i + 1} of the design against the build, and write down each part that does not match`, "g4");
    w.start((39 - i) * MIN, id, "spec-flow:coding", "g4");
    if (i < 8) w.stop((30 - i) * MIN, id, "spec-flow:coding", "g4");
  }
  return w.lines;
}

// A session that grows by one stage every read. The lines come in `cuts` steps: a step ends the active stage and starts the next, with agents.
// `lines` holds every step's lines, and `cuts[k]` is how many show at step k.
function spiral(now) {
  const w = writer(now, "spiral-main", `${ROOT}/spiral`);
  const STEPS = 5;
  const at = (k) => (STEPS - k) * 10000;
  longRun().forEach(([subject, stage], i) => w.create(HOUR, `s${i + 1}`, subject, stage));
  for (let i = 0; i < 20; i++) {
    w.update(HOUR - (i * 2 + 1) * MIN, `s${i + 1}`, "in_progress");
    w.update(HOUR - (i * 2 + 2) * MIN, `s${i + 1}`, "completed");
  }
  const cuts = [w.lines.length];
  w.update(at(0) + 3000, "s21", "in_progress");
  cuts.push(w.lines.length);
  for (let k = 1; k < STEPS; k++) {
    const box = `s${20 + k}`;
    const next = `s${21 + k}`;
    w.call(at(k), `p${k}a`, "spec-flow:coding", `Build part ${k} of the screens`, box);
    w.start(at(k), `p${k}a`, "spec-flow:coding", box);
    w.call(at(k) - 1000, `p${k}b`, "spec-flow:review", `Check part ${k} against the design`, box);
    w.start(at(k) - 1000, `p${k}b`, "spec-flow:review", box);
    cuts.push(w.lines.length);
    w.stop(at(k) - 2000, `p${k}a`, "spec-flow:coding", box);
    w.stop(at(k) - 2000, `p${k}b`, "spec-flow:review", box);
    w.update(at(k) - 2000, box, "completed");
    w.update(at(k) - 2000, next, "in_progress");
    cuts.push(w.lines.length);
  }
  return { lines: w.lines, cuts };
}

// A live session with the lines the panel must read with care, and one box of each time format.
// Before the first stage task: an agent that is not shown. Lines the panel ignores: a non-JSON line,
// an update for a task it never saw, and a task_create with no task_id.
function gallery(now) {
  const w = writer(now, "gallery-main", `${ROOT}/gallery`);
  const type = "spec-flow:coding";
  w.call(31 * HOUR, "p0", "spec-flow:clarification", "Asked before any stage task", null);
  w.start(31 * HOUR, "p0", "spec-flow:clarification");
  w.stop(30.9 * HOUR, "p0", "spec-flow:clarification");
  w.raw("this line is not JSON");
  w.update(30 * HOUR, "ghost", "completed");
  w.create(30 * HOUR, undefined, "Nameless task", "build");
  w.create(30 * HOUR, "g1", "Clarify the request", "clarify");
  w.create(30 * HOUR, "g2", "Write the spec");
  w.create(30 * HOUR, "g3", "Round 2: Review the spec", "spec-review", 2);
  w.create(30 * HOUR, "g4", "round 4", "review");
  w.create(30 * HOUR, "g5", "Spike a prototype", "spike");
  w.create(30 * HOUR, "g6", "Build step 1: the importer", "build");
  w.create(30 * HOUR, "g7", "Review the build", "build-review", 1);
  w.create(30 * HOUR, "g8", "Document the change", "docs", 2);
  w.create(30 * HOUR, "g9", "Build step 2: the exporter", "build");
  w.create(30 * HOUR, "g10", "Build step 3: the settings form", "build");
  w.create(30 * HOUR, "g11", "Draft the notes", "check");
  w.update(29.9 * HOUR, "g2", undefined, { metadata: { stage: "spec" } });
  w.update(29.8 * HOUR, "g5", undefined, { metadata: { stage: null } });
  w.update(29 * HOUR, "g1", "in_progress");
  w.update(3 * HOUR, "g1", "completed");
  w.update(2.9 * HOUR, "g6", "in_progress");
  w.update(2.8 * HOUR, "g6", "completed");
  w.update(60 * MIN, "g7", "in_progress");
  w.update(58 * MIN, "g7", "completed");
  w.update(50 * MIN, "g7", "in_progress");
  w.update(47.8 * MIN, "g7", "completed");
  w.update(47 * MIN, "g7", undefined, { metadata: { round: 2 } });
  w.update(46 * MIN, "g8", "in_progress");
  w.update(45 * MIN + 19000, "g8", "completed");
  w.update(46 * MIN, "g8", undefined, { metadata: { round: null } });
  w.update(40 * MIN, "g9", "in_progress");
  w.update(BAD, "g9", "in_progress");
  w.update(30 * MIN, "g9", "completed");
  w.update(25 * MIN, "g2", "in_progress");
  w.update(24 * MIN, "g2", "completed");
  w.update(20 * MIN, "g3", "in_progress");
  w.update(19 * MIN, "g3", "completed");
  w.update(18 * MIN, "g4", "completed");
  w.update(10 * MIN, "g10", "in_progress");
  w.update(9 * MIN, "g11", "in_progress");
  w.update(9 * MIN, "g11", undefined, { subject: "Check the release notes" });
  w.call(9 * MIN, "q1", "spec-flow:a-very-long-agent-type-name-that-cannot-fit-on-one-line", "Check the form against the screen design", "g10");
  w.start(9 * MIN, "q1", "spec-flow:a-very-long-agent-type-name-that-cannot-fit-on-one-line");
  w.start(8 * MIN, "q2", type, "g10");
  w.stop(2 * MIN, "q2", type, "g10");
  return w.lines;
}

// Six stage tasks: the first two done, the third active with agents, the rest pending.
function six(now) {
  const w = writer(now, "six-main", `${ROOT}/six`);
  STAGES.slice(0, 6).forEach(([subject, stage], i) => w.create(HOUR, `k${i + 1}`, subject, stage));
  for (const [i, id] of ["k1", "k2"].entries()) {
    w.update(HOUR - (i * 10 + 1) * MIN, id, "in_progress");
    w.update(HOUR - (i * 10 + 9) * MIN, id, "completed");
  }
  w.update(30 * MIN, "k3", "in_progress");
  w.call(29 * MIN, "m1", "spec-flow:review", "Review the spec against the request", "k3");
  w.start(29 * MIN, "m1", "spec-flow:review", "k3");
  w.call(5 * MIN, "m2", "spec-flow:specification", "Fix what the review found", "k3");
  w.start(5 * MIN, "m2", "spec-flow:specification", "k3");
  return w.lines;
}

// One review stage for each separator next to "round N": every box shows "Review the spec" with "round 2" under it.
function separators(now) {
  const w = writer(now, "marks-main", `${ROOT}/marks`);
  ["Review the spec round 2", "Review the spec - round 2", "Review the spec \u2013 round 2", "round 2: Review the spec",
    "Review the spec, round 2", "Review the spec \u00b7 round 2", "Review the spec (round 2)", "Round 2 \u2013 Review the spec"]
    .forEach((subject, i) => w.create(HOUR, `v${i + 1}`, subject, "spec-review"));
  return w.lines;
}

// A resumed agent with no stamp stays in its call's box, also while its resumed span is open.
// One resumed with a skipped box's stamp goes to "Other agents".
function resumed(now) {
  const w = writer(now, "resume-main", `${ROOT}/resume`);
  const type = "spec-flow:coding";
  STAGES.slice(0, 2).forEach(([subject, stage], i) => w.create(HOUR, `n${i + 1}`, subject, stage));
  w.create(HOUR, "n3", "Design the screens (skipped)", "design");
  w.update(55 * MIN, "n1", "in_progress");
  w.update(30 * MIN, "n1", "completed");
  w.update(29 * MIN, "n3", "completed");
  w.update(28 * MIN, "n2", "in_progress");
  w.call(54 * MIN, "p1", type, "Write the first draft, then fix it twice", "n1");
  for (const [from, to, box] of [[54, 52.4, "n1"], [46, 45.6, undefined], [44, 43.8, undefined]]) {
    w.start(from * MIN, "p1", type, box);
    w.stop(to * MIN, "p1", type, box);
  }
  w.call(40 * MIN, "p2", type, "Check the draft, then try the skipped stage", "n1");
  w.start(40 * MIN, "p2", type, "n1");
  w.stop(36 * MIN, "p2", type, "n1");
  w.start(35 * MIN, "p2", type, "n3");
  w.stop(34 * MIN, "p2", type, "n3");
  w.call(12 * MIN, "p3", type, "Try the second stage, then resume it", "n2");
  w.start(12 * MIN, "p3", type, "n2");
  w.stop(9 * MIN, "p3", type, "n2");
  w.start(4 * MIN, "p3", type);
  return w.lines;
}

// A live session with waits: a closed wait, two that overlap, one inside another, one that counts in two boxes, and an open one.
// An earlier run has a closed wait too.
function waits(now) {
  const w = writer(now, "waits-main", `${ROOT}/waits`);
  w.create(5 * HOUR, "e1", "Write the spec", "spec");
  w.create(5 * HOUR, "e2", "Build step 1: the parser", "build");
  w.update(5 * HOUR - MIN, "e1", "in_progress");
  w.wait(4.8 * HOUR, "AskUserQuestion");
  w.waitEnd(4.5 * HOUR);
  w.update(4.2 * HOUR, "e1", "completed");
  w.update(4.2 * HOUR - MIN, "e2", "in_progress");
  w.update(3.9 * HOUR, "e2", "completed");

  [["c1", "Clarify the request", "clarify"], ["c2", "Write the spec", "spec"], ["c3", "Build step 1: the importer", "build"],
    ["c4", "Build step 2: the exporter", "build"], ["c5", "Document the change", "docs"]]
    .forEach(([id, subject, stage]) => w.create(2 * HOUR, id, subject, stage));
  w.update(110 * MIN, "c1", "in_progress");
  w.wait(100 * MIN, "AskUserQuestion");
  w.waitEnd(90 * MIN);
  w.update(80 * MIN, "c1", "completed");
  w.update(79 * MIN, "c2", "in_progress");
  w.update(79 * MIN, "c3", "in_progress");
  w.call(78 * MIN, "w1", "spec-flow:coding", "Build the importer", "c3");
  w.start(78 * MIN, "w1", "spec-flow:coding", "c3");
  w.wait(70 * MIN, "ExitPlanMode");
  w.wait(62 * MIN, "Elicitation", "w1");
  w.waitEnd(55 * MIN);
  w.waitEnd(50 * MIN, "w1");
  w.wait(48 * MIN, "AskUserQuestion");
  w.wait(47 * MIN, "Elicitation", "w1");
  w.waitEnd(46 * MIN, "w1");
  w.waitEnd(45.5 * MIN);
  w.update(45 * MIN, "c2", "completed");
  w.wait(12 * MIN, "AskUserQuestion");
  return w.lines;
}

// A live session whose build steps have review and report tasks made later, so one box holds a step's tasks.
// s1 is done, s2 is between its build and review, s3 is skipped, s4 was set back to pending, and two tasks have no step.
function steps(now) {
  const w = writer(now, "steps-main", `${ROOT}/steps`);
  const type = "spec-flow:coding";
  w.create(3 * HOUR, "c1", "Write the spec", "spec");
  for (const [id, subject, step] of [["b1", "Build step 1: the parser", "s1"], ["b2", "Build step 2: the lexer", "s2"],
    ["b3", "Build step 3: the exporter (skipped)", "s3"], ["b4", "Build step 4: the loader", "s4"]]) {
    w.create(3 * HOUR, id, subject, "build", null, { step });
  }
  w.create(3 * HOUR, "d1", "Document the change", "docs");
  w.create(3 * HOUR, "d2", "Tidy the notes", "docs");
  w.create(3 * HOUR, "r1", "Review step 1", "review", 2, { step: "s1" });
  w.create(3 * HOUR, "r2", "Review step 2", "review", 1, { step: "s2" });
  w.create(3 * HOUR, "p2", "Report step 2", "report", null, { step: "s2" });
  w.create(3 * HOUR, "r3", "Review step 3 (skipped)", "review", null, { step: "s3" });
  w.create(3 * HOUR, "r4", "Review step 4", "review", null, { step: "s4" });
  w.update(170 * MIN, "c1", "in_progress");
  w.update(160 * MIN, "c1", "completed");
  w.update(150 * MIN, "b1", "in_progress");
  w.update(120 * MIN, "b1", "completed");
  w.update(125 * MIN, "r1", "in_progress");
  w.update(100 * MIN, "r1", "completed");
  w.call(149 * MIN, "k1", type, "Build the parser, then check it in review", "b1");
  w.start(149 * MIN, "k1", type, "b1");
  w.stop(130 * MIN, "k1", type, "b1");
  w.start(124 * MIN, "k1", type, "r1");
  w.stop(110 * MIN, "k1", type, "r1");
  w.update(95 * MIN, "b3", "completed");
  w.update(95 * MIN, "r3", "completed");
  w.update(94 * MIN, "b2", "in_progress");
  w.update(60 * MIN, "b2", "completed");
  w.update(50 * MIN, "r2", "in_progress");
  w.call(93 * MIN, "k2", type, "Build the lexer", "b2");
  w.start(93 * MIN, "k2", type, "b2");
  w.stop(70 * MIN, "k2", type, "b2");
  w.call(49 * MIN, "k3", "spec-flow:review", "Check the lexer", "r2");
  w.start(49 * MIN, "k3", "spec-flow:review", "r2");
  w.call(45 * MIN, "k4", "spec-flow:documentation", "Draft the report early", "p2");
  w.start(45 * MIN, "k4", "spec-flow:documentation", "p2");
  w.stop(40 * MIN, "k4", "spec-flow:documentation", "p2");
  w.update(90 * MIN, "b4", "in_progress");
  w.update(80 * MIN, "b4", "pending");
  w.update(70 * MIN, "d1", "in_progress");
  w.update(65 * MIN, "d1", "pending");
  w.call(20 * MIN, "k5", "spec-flow:documentation", "Tidy the notes", "d2");
  w.start(20 * MIN, "k5", "spec-flow:documentation", "d2");
  w.stop(18 * MIN, "k5", "spec-flow:documentation", "d2");
  return w.lines;
}

// A session that is not live: s1 has an open span in its review, s2 has its build done and its review pending.
function stepsOld(now) {
  const w = writer(now, "cellar-old", `${ROOT}/cellar`);
  const type = "spec-flow:coding";
  w.create(5 * HOUR, "x0", "Write the spec", "spec");
  w.create(5 * HOUR, "x1", "Build step 1: the cache", "build", null, { step: "s1" });
  w.create(5 * HOUR, "x2", "Build step 2: the index", "build", null, { step: "s2" });
  w.create(5 * HOUR, "x3", "Review step 1", "review", 1, { step: "s1" });
  w.create(5 * HOUR, "x4", "Review step 2", "review", null, { step: "s2" });
  w.update(290 * MIN, "x0", "in_progress");
  w.update(280 * MIN, "x0", "completed");
  w.update(270 * MIN, "x1", "in_progress");
  w.update(240 * MIN, "x1", "completed");
  w.update(235 * MIN, "x3", "in_progress");
  w.update(230 * MIN, "x2", "in_progress");
  w.update(200 * MIN, "x2", "completed");
  w.call(234 * MIN, "y1", "spec-flow:review", "Check the cache", "x3");
  w.start(234 * MIN, "y1", "spec-flow:review", "x3");
  w.call(229 * MIN, "y2", type, "Build the index", "x2");
  w.start(229 * MIN, "y2", type, "x2");
  w.stop(205 * MIN, "y2", type, "x2");
  return w.lines;
}

// A newer session of the same folder: it makes the older one not live.
function stepsNew(now) {
  const w = writer(now, "cellar-new", `${ROOT}/cellar`);
  w.create(30 * MIN, "n1", "Write the spec", "spec");
  w.update(25 * MIN, "n1", "in_progress");
  return w.lines;
}

// A live session with a late review, verify and report task that join the box of their step.
// The second run is a new milestone that reuses s1 and s2.
// Its review opens a third run, then moves back to the second run while a docs task keeps the third run open.
function late(now) {
  const w = writer(now, "late-main", `${ROOT}/late`);
  const coding = "spec-flow:coding";
  const review = "spec-flow:review";
  const docs = "spec-flow:documentation";
  w.create(330 * MIN, "a1", "Build step 1: the parser", "build", null, { step: "s1" });
  w.create(330 * MIN, "a2", "Build step 2: the lexer", "build", null, { step: "s2" });
  w.update(325 * MIN, "a1", "in_progress");
  w.call(324 * MIN, "k1", coding, "Build the parser", "a1");
  w.start(324 * MIN, "k1", coding, "a1");
  w.stop(305 * MIN, "k1", coding, "a1");
  w.update(300 * MIN, "a1", "completed");
  w.update(299 * MIN, "a2", "in_progress");
  w.call(298 * MIN, "k2", coding, "Build the lexer", "a2");
  w.start(298 * MIN, "k2", coding, "a2");
  w.stop(275 * MIN, "k2", coding, "a2");
  w.update(270 * MIN, "a2", "completed");
  w.create(265 * MIN, "r1", "Review step 1", "review", 1, { step: "s1" });
  w.update(264 * MIN, "r1", "in_progress");
  w.call(263 * MIN, "k3", review, "Check the parser", "r1");
  w.start(263 * MIN, "k3", review, "r1");
  w.stop(252 * MIN, "k3", review, "r1");
  w.update(250 * MIN, "r1", "completed");
  w.create(245 * MIN, "v2", "Verify step 2", "verify");
  w.update(244 * MIN, "v2", undefined, { metadata: { step: "s2" } });
  w.update(243 * MIN, "v2", "in_progress");
  w.update(235 * MIN, "v2", "completed");
  w.create(230 * MIN, "p1", "Report step 1", "report");
  w.update(229 * MIN, "p1", undefined, { metadata: { step: "s1" } });
  w.update(228 * MIN, "p1", "in_progress");
  w.call(227 * MIN, "k4", docs, "Report the parser", "p1");
  w.start(227 * MIN, "k4", docs, "p1");
  w.stop(222 * MIN, "k4", docs, "p1");
  w.update(220 * MIN, "p1", "completed");
  w.create(200 * MIN, "b3", "Build step 1: the importer", "build", null, { step: "s1" });
  w.create(200 * MIN, "b4", "Build step 2: the exporter", "build", null, { step: "s2" });
  w.update(199 * MIN, "b3", "in_progress");
  w.call(198 * MIN, "k5", coding, "Build the importer", "b3");
  w.start(198 * MIN, "k5", coding, "b3");
  w.stop(172 * MIN, "k5", coding, "b3");
  w.update(170 * MIN, "b3", "completed");
  w.update(169 * MIN, "b4", "in_progress");
  w.call(168 * MIN, "k6", coding, "Build the exporter", "b4");
  w.start(168 * MIN, "k6", coding, "b4");
  w.stop(142 * MIN, "k6", coding, "b4");
  w.update(140 * MIN, "b4", "completed");
  w.create(135 * MIN, "rr", "Review step 1", "review");
  w.create(134 * MIN, "d", "Update the notes", "docs");
  w.update(133 * MIN, "rr", "in_progress");
  w.call(132 * MIN, "k7", review, "Check the importer", "rr");
  w.start(132 * MIN, "k7", review, "rr");
  w.update(120 * MIN, "rr", undefined, { metadata: { step: "s1" } });
  w.update(30 * MIN, "d", "in_progress");
  return w.lines;
}

// A live session whose agents are resumed after a new run opened, so one agent has spans in several runs.
// Each agent's description names its case.
// Run 2 opens when run 1 is done, and a late review opens a run 3 that moves back into run 2.
function resumedRuns(now) {
  const w = writer(now, "again-main", `${ROOT}/again`);
  const coding = "spec-flow:coding";
  const review = "spec-flow:review";
  const docs = "spec-flow:documentation";
  w.call(300 * MIN, "c5", review, "Call before any stage task, stop in run 1");
  w.create(290 * MIN, "a1", "Build step 1: the parser", "build", null, { step: "s1" });
  w.create(290 * MIN, "a2", "Build step 2: the lexer", "build", null, { step: "s2" });
  w.create(290 * MIN, "a3", "Build step 3: the exporter (skipped)", "build", null, { step: "s3" });
  w.create(290 * MIN, "t1", "Draft the notes");
  w.create(290 * MIN, "g1", "Build step 3: the loader");
  w.update(285 * MIN, "a1", "in_progress");
  w.call(284 * MIN, "m5", coding, "Open span in run 1", "a1");
  w.start(284 * MIN, "m5", coding, "a1");
  w.call(283 * MIN, "m3", coding, "Resumed in run 2, rows in both runs", "a1");
  w.start(283 * MIN, "m3", coding, "a1");
  w.stop(270 * MIN, "m3", coding, "a1");
  w.call(282 * MIN, "m1", coding, "Stamp names a task with no stage", "t1");
  w.start(282 * MIN, "m1", coding, "t1");
  w.stop(275 * MIN, "m1", coding, "t1");
  w.call(281 * MIN, "m2", coding, "Stamp names a task that gets its stage in run 2", "g1");
  w.start(281 * MIN, "m2", coding, "g1");
  w.stop(276 * MIN, "m2", coding, "g1");
  w.call(280 * MIN, "m4", coding, "No stamp, spans in two runs");
  w.start(280 * MIN, "m4", coding);
  w.stop(277 * MIN, "m4", coding);
  w.stop(279 * MIN, "m7", docs);
  w.stop(279 * MIN, "m8");
  w.call(278 * MIN, "c4", coding, "Call only, no stamp, stop in run 2");
  w.stop(270 * MIN, "c5", review);
  w.update(260 * MIN, "a1", "completed");
  w.update(259 * MIN, "a2", "in_progress");
  w.update(240 * MIN, "a2", "completed");
  w.update(240 * MIN, "a3", "completed");

  w.create(230 * MIN, "b1", "Build step 1: the importer", "build", null, { step: "s1" });
  w.create(230 * MIN, "b2", "Build step 2: the exporter", "build", null, { step: "s2" });
  w.update(228 * MIN, "b1", "in_progress");
  w.start(226 * MIN, "m3", coding, "b1");
  w.stop(215 * MIN, "m3", coding, "b1");
  w.start(225 * MIN, "m4", coding);
  w.stop(220 * MIN, "m4", coding);
  w.stop(224 * MIN, "c4", coding);
  w.call(223 * MIN, "m6", coding, "Run 2 stamp names a skipped box of run 1", "a3");
  w.start(223 * MIN, "m6", coding, "a3");
  w.stop(218 * MIN, "m6", coding, "a3");
  w.call(222 * MIN, "c1", coding, "Call only, no stamp");
  w.call(221 * MIN, "c2", coding, "Call only, stamp names a task of run 1", "a2");
  w.call(220 * MIN, "c3", coding, "Call only, stamp names a skipped box of run 1", "a3");
  w.update(214 * MIN, "g1", undefined, { metadata: { stage: "build", step: "s3" } });
  w.update(213 * MIN, "g1", "in_progress");
  w.call(212 * MIN, "bl", coding, "First start has a bad time, then another box", "b1");
  w.start(BAD, "bl", coding, "b1");
  w.stop(BAD, "bl", coding, "b1");
  w.update(211 * MIN, "b2", "in_progress");
  w.start(210 * MIN, "bl", coding, "b2");
  w.stop(205 * MIN, "bl", coding, "b2");
  w.update(207 * MIN, "b1", "completed");
  w.update(196 * MIN, "g1", "completed");
  w.update(195 * MIN, "b2", "completed");

  w.create(185 * MIN, "rv", "Review step 1", "review");
  w.update(184 * MIN, "rv", "in_progress");
  w.call(183 * MIN, "u1", review, "Unstamped span in a run that moves back");
  w.start(183 * MIN, "u1", review);
  w.stop(178 * MIN, "u1", review);
  w.call(182 * MIN, "u2", review, "Unstamped call in a run that moves back");
  w.update(175 * MIN, "rv", undefined, { metadata: { step: "s1" } });
  w.update(170 * MIN, "rv", "completed");
  return w.lines;
}

// One stage task: a picker row of that session.
// `how` is "started" (the task is in progress), "none" (no task went in progress) or "done" (a later task started and finished).
function mini(now, name, ago, subject, how = "started") {
  const w = writer(now, `${name}-main`, `${ROOT}/${name}`);
  w.create(ago, "x1", subject, "build");
  if (how === "done") w.create(ago, "x2", "Document the change", "docs");
  if (how !== "none") w.update(ago, "x1", "in_progress");
  if (how === "done") {
    w.update(ago, "x2", "in_progress");
    w.update(ago, "x2", "completed");
  }
  return w.lines;
}

// Runs: a task that lost its stage and a deleted task leave their run, so the next stage task starts a new run.
// A run whose tasks were all deleted is not listed. An earlier run with an unreadable last `completed` has no total.
// With `gone`, the newest run has only deleted tasks, so the run before it shows open.
function runs(now, gone) {
  const w = writer(now, "relay-main", `${ROOT}/relay`);
  const DAY = 24 * HOUR;
  const done = (ago, id, subject, stage, minutes, end = null) => {
    w.create(ago, id, subject, stage);
    w.update(ago, id, "in_progress");
    w.update(end ?? ago - minutes * MIN, id, "completed");
  };
  done(3 * DAY, "p1", "Write the spec", "spec", 10);
  w.create(3 * DAY, "p2", "Spike a prototype", "spike");
  w.update(3 * DAY - HOUR, "p2", undefined, { metadata: { stage: null } });
  done(2 * DAY, "p3", "Build step 1: the relay", "build", 40);
  w.create(DAY, "p4", "Quick fix", "build");
  w.update(DAY, "p4", "deleted");
  done(10 * HOUR, "p5", "Write the spec again", "spec", 15, BAD);
  if (gone) {
    w.create(2 * HOUR, "p6", "Spike again", "spike");
    w.update(2 * HOUR, "p6", "deleted");
    return w.lines;
  }
  w.create(HOUR, "p6", "Build step 2: the relay", "build");
  w.create(HOUR, "p7", "Document the change", "docs");
  w.update(30 * MIN, "p6", "in_progress");
  w.call(29 * MIN, "r1", "spec-flow:coding", "Build the relay", "p6");
  w.start(29 * MIN, "r1", "spec-flow:coding", "p6");
  return w.lines;
}

const text = (lines) => lines.map((l) => (typeof l === "string" ? l : JSON.stringify(l))).join("\n") + "\n";

// One listed file: `ago` is the last write; `lines` give the text, `size` the listed size when it is not the text's.
// `cuts` makes the log grow: each list call shows `cuts[k]` lines, one more step than the call before, up to the last.
function file(session, project, ago, lines, size = null, cuts = null) {
  return { session, project, ago, lines, size, cuts };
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
  tower: (now) => ({
    files: [file("tower-main", `${ROOT}/tower`, MIN, tower(now))],
    targets: [{ key: "demo-a", pid: "9001", cwd: `${ROOT}/tower`, focused: true, probe: "tower-main" }],
  }),
  giant: (now) => ({
    files: [file("giant-main", `${ROOT}/giant`, MIN, giant(now))],
    targets: [{ key: "demo-a", pid: "9001", cwd: `${ROOT}/giant`, focused: true, probe: "giant-main" }],
  }),
  spiral: (now) => {
    const grown = spiral(now);
    return {
      files: [file("spiral-main", `${ROOT}/spiral`, MIN, grown.lines, null, grown.cuts)],
      targets: [{ key: "demo-a", pid: "9001", cwd: `${ROOT}/spiral`, focused: true, probe: "spiral-main" }],
    };
  },
  gallery: (now) => ({
    files: [file("gallery-main", `${ROOT}/gallery`, MIN, gallery(now))],
    targets: [{ key: "demo-a", pid: "9001", cwd: `${ROOT}/gallery`, focused: true, probe: "gallery-main" }],
  }),
  six: (now) => ({
    files: [file("six-main", `${ROOT}/six`, MIN, six(now))],
    targets: [{ key: "demo-a", pid: "9001", cwd: `${ROOT}/six`, focused: true, probe: "six-main" }],
  }),
  separators: (now) => ({
    files: [file("marks-main", `${ROOT}/marks`, MIN, separators(now))],
    targets: [{ key: "demo-a", pid: "9001", cwd: `${ROOT}/marks`, focused: true, probe: "marks-main" }],
  }),
  resumed: (now) => ({
    files: [file("resume-main", `${ROOT}/resume`, MIN, resumed(now))],
    targets: [{ key: "demo-a", pid: "9001", cwd: `${ROOT}/resume`, focused: true, probe: "resume-main" }],
  }),
  waits: (now) => ({
    files: [file("waits-main", `${ROOT}/waits`, MIN, waits(now))],
    targets: [{ key: "demo-a", pid: "9001", cwd: `${ROOT}/waits`, focused: true, probe: "waits-main" }],
  }),
  relay: (now) => ({
    files: [file("relay-main", `${ROOT}/relay`, MIN, runs(now, false))],
    targets: [{ key: "demo-a", pid: "9001", cwd: `${ROOT}/relay`, focused: true, probe: "relay-main" }],
  }),
  relayGone: (now) => ({
    files: [file("relay-main", `${ROOT}/relay`, MIN, runs(now, true))],
    targets: [{ key: "demo-a", pid: "9001", cwd: `${ROOT}/relay`, focused: true, probe: "relay-main" }],
  }),
  steps: (now) => ({
    files: [file("steps-main", `${ROOT}/steps`, MIN, steps(now))],
    targets: [{ key: "demo-a", pid: "9001", cwd: `${ROOT}/steps`, focused: true, probe: "steps-main" }],
  }),
  stepsDead: (now) => ({
    files: [file("cellar-new", `${ROOT}/cellar`, 20 * MIN, stepsNew(now)), file("cellar-old", `${ROOT}/cellar`, 5 * HOUR, stepsOld(now))],
    targets: [{ key: "demo-a", pid: null, cwd: `${ROOT}/cellar`, focused: true }],
  }),
  late: (now) => ({
    files: [file("late-main", `${ROOT}/late`, MIN, late(now))],
    targets: [{ key: "demo-a", pid: "9001", cwd: `${ROOT}/late`, focused: true, probe: "late-main" }],
  }),
  resumedRuns: (now) => ({
    files: [file("again-main", `${ROOT}/again`, MIN, resumedRuns(now))],
    targets: [{ key: "demo-a", pid: "9001", cwd: `${ROOT}/again`, focused: true, probe: "again-main" }],
  }),
  ages: (now) => ({
    files: [
      file("alder-main", `${ROOT}/alder`, 30000, mini(now, "alder", HOUR, "Build step 4: a subject that is much too long to fit on one line of a picker row")),
      file("birch-main", `${ROOT}/birch`, 45 * MIN, mini(now, "birch", 2 * HOUR, "Build step 1: the importer", "none")),
      file("cedar-main", `${ROOT}/cedar`, 7 * HOUR, mini(now, "cedar", 8 * HOUR, "Write the spec", "done")),
      file("elm-main", `${ROOT}/elm`, 72 * HOUR, mini(now, "elm", 73 * HOUR, "Document the change")),
    ],
    targets: ["alder", "birch", "cedar", "elm"].map((n, i) => ({ key: `demo-${i}`, pid: null, cwd: `${ROOT}/${n}`, focused: i === 0 })),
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
  { name: "active box below the fold", world: "tower" },
  { name: "box taller than the list", world: "giant" },
  { name: "log that grows, one step each read", world: "spiral" },
  { name: "odd log lines and time formats", world: "gallery" },
  { name: "stage 3 of 6", world: "six" },
  { name: "picker ages and a long subject", world: "ages" },
  { name: "runs after a lost stage, and a deleted run", world: "relay" },
  { name: "newest run deleted", world: "relayGone" },
  { name: "over-limit log, log off", world: "many", choose: "quarry-big", on: false },
  { name: "no progress folder, log off", world: "nofolder", on: false },
  { name: "newer of two folder-matched logs", world: "many", choose: "lantern-new" },
  { name: "round separators in a subject", world: "separators" },
  { name: "resumed agents, with and without a stamp", world: "resumed", unfold: true },
  { name: "waits in a log, for the waiting toggle", world: "waits" },
  { name: "tasks of one step in one box", world: "steps", unfold: true },
  { name: "tasks of one step, no end recorded", world: "stepsDead", choose: "cellar-old" },
  { name: "late tasks join the box of their step", world: "late", unfold: true, openRuns: true },
  { name: "resumed agents across runs", world: "resumedRuns", unfold: true, openRuns: true },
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
    if (!this.data.files) return { exists: false, dirs: [], files: [] };
    const files = this.data.files.map((f) => ({
      session: f.session, file: `${f.session}.jsonl`, dir: DIR, path: `${DIR}/${f.session}.jsonl`, size: f.size ?? text(this.shown(f)).length, mtimeMs: f.at + this.step(f) * 1000, project: f.project,
    }));
    return { exists: true, dirs: [DIR], files };
  }

  async log(_cx, _machine, entry) {
    const f = this.byFile.get(entry.file);
    return f ? text(this.shown(f)) : null;
  }

  // A growing log is at step `lists - 1`, up to its last cut.
  step(f) {
    return f.cuts ? Math.min(this.lists - 1, f.cuts.length - 1) : 0;
  }

  shown(f) {
    return f.cuts ? f.lines.slice(0, f.cuts[this.step(f)]) : f.lines;
  }

  model(_machine, _file, _text, _live, build) {
    return build();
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
