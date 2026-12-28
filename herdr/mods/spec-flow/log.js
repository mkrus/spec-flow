// Reads a spec-flow progress log into runs and stage boxes. Pure: no herdr or gpui import.
// A time is a number of milliseconds, or null when a `ts` it needs is blank. It is never NaN.

const STATUSES = new Set(["pending", "in_progress", "completed", "deleted"]);
const SEPARATORS = "-–:,·";
const LATE = new Set(["review", "verify", "report"]);

const isObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const idOf = (v) => ((typeof v === "string" && v !== "") || typeof v === "number" ? String(v) : null);
const textOf = (v) => (typeof v === "string" && v !== "" ? v : null);
const duration = (from, to) => Math.max(0, to - from);
const MAIN_EVENTS = new Set(["turn_start", "turn_end", "task_create", "task_update", "agent_call", "wait_start", "wait_end"]);

// The line's `ts` as milliseconds, or null when it is missing or `Date.parse` cannot read it.
export function readTs(line) {
  if (typeof line?.ts !== "string") return null;
  const t = Date.parse(line.ts);
  return Number.isNaN(t) ? null : t;
}

export function parseLines(text) {
  const lines = [];
  for (const raw of String(text ?? "").split("\n")) {
    if (raw.trim() === "") continue;
    try {
      const line = JSON.parse(raw);
      if (isObject(line)) lines.push(line);
    } catch {}
  }
  return lines;
}

// Takes the first "round N" out of a subject with one adjacent separator.
// A lone parenthesis counts only when it touches the match.
// A subject that is only "round N" stays as logged and has no round.
export function splitRound(subject) {
  const m = /\bround\s*(\d+)/i.exec(subject);
  if (!m) return { text: subject, round: null, only: false };
  let before = subject.slice(0, m.index).trimEnd();
  let after = subject.slice(m.index + m[0].length).trimStart();
  if (before.endsWith("(") && after.startsWith(")")) {
    before = before.slice(0, -1).trimEnd();
    after = after.slice(1).trimStart();
  } else if (after && SEPARATORS.includes(after[0])) {
    after = after.slice(1).trimStart();
  } else if (before && SEPARATORS.includes(before.at(-1))) {
    before = before.slice(0, -1).trimEnd();
  } else if (subject[m.index + m[0].length] === ")") {
    after = after.slice(1).trimStart();
  } else if (subject[m.index - 1] === "(") {
    before = before.slice(0, -1).trimEnd();
  }
  const text = [before, after].filter(Boolean).join(" ");
  return text === "" ? { text: subject, round: null, only: true } : { text, round: m[1], only: false };
}

// An open span's time against the clock, never below zero. Null when the start is blank.
export function openElapsed(startMs, nowMs) {
  if (startMs === null || startMs === undefined || !Number.isFinite(nowMs)) return null;
  return duration(startMs, nowMs);
}

// The time of closed spans, plus the open span while `live`.
// Null for no span to count, or a blank `ts` that a counted span needs.
function spanTotal({ spans, open, live }, nowMs) {
  let sum = 0;
  let any = false;
  for (const s of spans) {
    if (s.start === null || s.end === null) return null;
    sum += duration(s.start, s.end);
    any = true;
  }
  if (open && live) {
    const t = openElapsed(open.start, nowMs);
    if (t === null) return null;
    sum += t;
    any = true;
  }
  return any ? sum : null;
}

// The side of a log line: "main", "a:<id>" for one agent, or null for a line on no side.
// An `in_agent_id` puts any line on that agent's side.
// An `agent_call` is a main line even though it carries an `agent_id`.
export function sideOf(line) {
  const inAgent = idOf(line.in_agent_id);
  if (inAgent !== null) return `a:${inAgent}`;
  if (MAIN_EVENTS.has(line.event)) return "main";
  if (line.event !== "subagent_start" && line.event !== "subagent_stop") return null;
  const id = idOf(line.agent_id);
  return id === null ? null : `a:${id}`;
}

// A span is open at line `i` when it started before `i` and has not closed before it.
const openAt = (span, i) => span.startIndex < i && (span.endIndex === null || i <= span.endIndex);

const cut = (span, from, to) => {
  const lo = Math.max(span.start, from);
  const hi = Math.min(span.end, to);
  return hi > lo ? [lo, hi] : null;
};

function unionLength(parts) {
  let sum = 0;
  let end = -Infinity;
  for (const [lo, hi] of parts.sort((a, b) => a[0] - b[0])) {
    sum += Math.max(0, hi - Math.max(lo, end));
    end = Math.max(end, hi);
  }
  return sum;
}

// Overlapping spans become one, so a moment counts once.
// A merged span takes the widest range of line indexes, and is open when any part is.
function mergeSpans(spans) {
  const merged = [];
  for (const s of spans.sort((a, b) => a.start - b.start)) {
    const last = merged.at(-1);
    if (last && s.start < last.end) {
      last.end = Math.max(last.end, s.end);
      last.startIndex = Math.min(last.startIndex, s.startIndex);
      last.endIndex = last.endIndex === null || s.endIndex === null ? null : Math.max(last.endIndex, s.endIndex);
      last.open = Boolean(last.open || s.open);
    } else {
      merged.push(s);
    }
  }
  return merged;
}

const BLANK = { work: null, waiting: null, ticks: false, covered: false };

// A box's times, or null for a pending or skipped box.
// `work` is the time of its spans less its waiting time, `waiting` is the union of the waits cut to its spans.
// Both are null when a `ts` that a counted span or wait needs is blank, or when the box has no span to count.
// A live open span counts against `nowMs`; any open span of a run that is not live adds nothing.
// `covered` is true when an open wait covers the live open span.
// `ticks` is true for a live open span with a readable start that no open wait covers.
export function boxTimes(box, nowMs) {
  if (box.status === "pending" || box.skipped) return null;
  const all = box.spans.map((s) => ({ ...s }));
  if (box.open && box.live) all.push({ start: box.open.start, end: nowMs, startIndex: box.open.startIndex, endIndex: null, open: true });
  if (all.length === 0) return BLANK;
  if (all.some((s) => s.start === null || s.end === null || !Number.isFinite(s.end))) return BLANK;
  const spans = mergeSpans(all);
  const parts = spans.map(() => []);
  const whole = spans.map(() => false);
  let covered = false;
  for (const w of box.waits ?? []) {
    if (w.startMs === null || w.endMs === null) {
      for (const [i, s] of spans.entries()) {
        if (openAt(s, w.startIndex) || openAt(s, w.endIndex)) return BLANK;
        if (s.startIndex > w.startIndex && s.endIndex !== null && s.endIndex < w.endIndex) whole[i] = true;
      }
    } else if (w.endMs > w.startMs) {
      for (const [i, s] of spans.entries()) {
        const c = cut(s, w.startMs, w.endMs);
        if (c) parts[i].push(c);
      }
    }
  }
  for (const o of box.openWaits ?? []) {
    if (o.startMs === null) {
      for (const [i, s] of spans.entries()) {
        if (openAt(s, o.startIndex)) return BLANK;
        if (s.startIndex > o.startIndex) {
          whole[i] = true;
          if (s.open) covered = true;
        }
      }
    } else {
      for (const [i, s] of spans.entries()) {
        const c = cut(s, o.startMs, nowMs);
        if (!c) continue;
        parts[i].push(c);
        if (s.open) covered = true;
      }
    }
  }
  let work = 0;
  let waiting = 0;
  for (const [i, s] of spans.entries()) {
    const span = duration(s.start, s.end);
    const wait = whole[i] ? span : Math.min(span, unionLength(parts[i]));
    waiting += wait;
    work += span - wait;
  }
  return { work, waiting, ticks: Boolean(box.open && box.live) && !covered, covered };
}

// An agent's time. Null for a row with no start.
export function agentElapsed(row, nowMs) {
  return row.hasStart ? spanTotal(row, nowMs) : null;
}

function endSpan(task, ts, index) {
  if (!task.open) return;
  task.spans.push({ start: task.open.start, end: ts, startIndex: task.open.startIndex, endIndex: index });
  task.open = null;
}

function setStatus(task, status, ts, index) {
  if (status === "in_progress" && task.stage) task.lastIn = index;
  if (status === task.status) return;
  if (!task.stage) {
    task.status = status;
    task.open = null;
    return;
  }
  endSpan(task, ts, index);
  task.status = status;
  if (status === "in_progress") {
    task.open = { start: ts, startIndex: index };
    task.starts.push({ index, ts });
  } else if (status === "completed") {
    task.dones.push({ index, ts });
  }
}

function mergeMetadata(into, metadata) {
  for (const [key, value] of Object.entries(metadata)) {
    if (value === null) delete into[key];
    else into[key] = value;
  }
}

function roundOf(task, split) {
  if (split.only) return null;
  const r = task.metadata.round;
  const fromMetadata = typeof r === "number" && Number.isFinite(r) ? String(r) : textOf(r)?.trim() || null;
  return fromMetadata ?? split.round;
}

const stepOf = (task) => idOf(task.metadata.step);
const isSkipped = (task) => task.status === "completed" && /skipped/i.test(task.subject);
const openOf = (task) => (task.open ? { start: task.open.start, startIndex: task.open.startIndex } : null);

// A task with no step is a box of its own, and its status is the task's.
function taskFields(task) {
  const split = splitRound(task.subject);
  return {
    id: task.id,
    subject: split.text,
    round: roundOf(task, split),
    status: task.status,
    skipped: isSkipped(task),
    spans: task.spans.slice(),
    open: openOf(task),
  };
}

// The tasks of one step, in creation order, are one box.
// The box is in progress from the first task that started until every task is done.
// Its open span is the earliest one, and a blank start comes first.
function stepFields(group) {
  const build = group.find((t) => t.metadata.stage === "build") ?? group[0];
  const review = [...group].reverse().find((t) => t.metadata.stage === "review");
  const allDone = group.every((t) => t.status === "completed");
  const skipped = allDone && group.every(isSkipped);
  const started = group.some((t) => t.starts.length > 0);
  const opens = group.map(openOf).filter(Boolean);
  const earliest = (a, b) => {
    if (a.start === null || b.start === null) return a.start === null ? a : b;
    return b.start < a.start ? b : a;
  };
  return {
    id: group[0].id,
    subject: splitRound(build.subject).text,
    round: review ? roundOf(review, splitRound(review.subject)) : null,
    status: allDone ? "completed" : started ? "in_progress" : "pending",
    skipped,
    spans: group.flatMap((t) => t.spans),
    open: opens.length > 0 ? opens.reduce(earliest) : null,
  };
}

// `live` is true while a Herdr agent runs the session.
// A run that a later run follows is finished, so it is never live.
export function buildModel(input, live = false) {
  const lines = Array.isArray(input) ? input.filter(isObject) : parseLines(input);
  const tasks = new Map();
  const runs = [];
  const agents = new Map();
  const rows = [];
  const waits = [];
  const openWaits = new Map();
  const dropped = new Map();
  let current = null;

  const resolve = (run) => {
    let r = run;
    while (r && dropped.has(r)) r = dropped.get(r);
    return r;
  };

  const stageTasksOf = (run, except) =>
    [...tasks.values()].filter((o) => o !== except && o.stage && !o.deleted && o.run === run);
  const matches = (run, task) => stageTasksOf(run, task).some((o) => stepOf(o) !== null && stepOf(o) === stepOf(task));
  const mayLateJoin = (task) => LATE.has(task.metadata.stage) && stepOf(task) !== null;

  const startStage = (task, ts) => {
    if (current && mayLateJoin(task) && matches(current, task)) {
      task.run = current;
      return;
    }
    const earlier = [...tasks.values()].filter((o) => o !== task && o.stage && !o.deleted);
    if (!current || earlier.every((o) => o.status === "completed")) {
      current = { id: runs.length, startMs: ts };
      runs.push(current);
      task.opened = true;
    }
    task.run = current;
  };

  // A late task that opened the newest run moves to the run before it when its step matches there.
  // An emptied own run is dropped, and its open waits go with the task.
  // A span placed by the dropped run resolves to the run the task joined.
  const moveBack = (task) => {
    if (!task.stage || !task.opened || !mayLateJoin(task) || task.run !== runs.at(-1) || runs.length < 2) return;
    const prev = runs.at(-2);
    if (!matches(prev, task)) return;
    const own = task.run;
    task.run = prev;
    task.opened = false;
    if (stageTasksOf(own, task).length > 0) return;
    runs.pop();
    current = prev;
    dropped.set(own, prev);
    for (const w of openWaits.values()) if (w.run === own) w.run = prev;
  };

  const checkStage = (task, ts, index) => {
    const has = task.metadata.stage !== undefined;
    if (has && !task.stage) {
      task.stage = true;
      startStage(task, ts);
      if (task.status === "in_progress" && !task.open) {
        task.open = { start: ts, startIndex: index };
        task.starts.push({ index, ts });
      }
    } else if (!has && task.stage) {
      task.stage = false;
      task.opened = false;
      task.open = null;
    }
  };

  const rowFor = (id, index) => {
    const row = {
      order: index, type: null, description: null,
      startSeen: false, callStamp: null,
      callSeen: false, callRun: null, stopSeen: false, stopRun: null,
      spans: [], open: null, onlyStops: true,
    };
    rows.push(row);
    if (id !== null) agents.set(id, row);
    return row;
  };

  lines.forEach((line, index) => {
    const ts = readTs(line);
    const side = sideOf(line);
    if (side !== null) {
      const wait = openWaits.get(side);
      if (wait) {
        waits.push({ startMs: wait.startMs, endMs: ts, startIndex: wait.startIndex, endIndex: index });
        openWaits.delete(side);
      }
      if (line.event === "wait_start") openWaits.set(side, { startMs: ts, startIndex: index, run: current });
    }
    switch (line.event) {
      case "task_create": {
        const id = idOf(line.task_id);
        if (id === null || tasks.has(id)) break;
        const task = {
          id, order: index, subject: textOf(line.subject) ?? "", metadata: Object.create(null), status: "pending",
          deleted: false, stage: false, opened: false, run: null, spans: [], open: null, starts: [], dones: [], lastIn: -1,
        };
        if (isObject(line.metadata)) mergeMetadata(task.metadata, line.metadata);
        tasks.set(id, task);
        checkStage(task, ts, index);
        break;
      }
      case "task_update": {
        const task = tasks.get(idOf(line.task_id));
        if (!task || task.deleted) break;
        if (typeof line.subject === "string") task.subject = line.subject;
        if (isObject(line.metadata)) mergeMetadata(task.metadata, line.metadata);
        checkStage(task, ts, index);
        if (isObject(line.metadata) && "step" in line.metadata) moveBack(task);
        if (STATUSES.has(line.status)) {
          setStatus(task, line.status, ts, index);
          if (line.status === "deleted") task.deleted = true;
        }
        break;
      }
      case "agent_call":
      case "subagent_start":
      case "subagent_stop": {
        const id = idOf(line.agent_id);
        if (id === null && line.event !== "agent_call") break;
        const row = (id !== null && agents.get(id)) || rowFor(id, index);
        row.type ??= textOf(line.agent_type);
        if (line.event !== "subagent_stop") row.onlyStops = false;
        if (line.event === "agent_call") {
          if (!row.callSeen) {
            row.callSeen = true;
            row.callRun = current;
          }
          row.description ??= textOf(line.description);
          row.callStamp ??= idOf(line.stamped_task_id);
        } else if (line.event === "subagent_start") {
          row.startSeen = true;
          row.open ??= { start: ts, stamp: idOf(line.stamped_task_id), run: current }; // a start inside an open span adds no span
        } else {
          if (!row.stopSeen) {
            row.stopSeen = true;
            row.stopRun = current;
          }
          if (row.open) {
            row.spans.push({ start: row.open.start, end: ts, stamp: row.open.stamp, run: row.open.run });
            row.open = null;
          }
        }
        break;
      }
    }
  });

  const boxesOf = (run) =>
    [...tasks.values()].filter((t) => t.stage && !t.deleted && t.run === run).sort((a, b) => a.order - b.order);

  // Each span, or a row's call when it has no start, goes to the run of the task its stamp names.
  // Else it goes to the run current at its line.
  const runOf = (stamp, fallback) => {
    const t = tasks.get(stamp);
    return t?.stage && !t.deleted && t.run ? t.run : resolve(fallback);
  };
  // Claude Code's own helpers log a stop with no start and no type.
  const placed = rows
    .filter((x) => !(x.onlyStops && x.type === null))
    .map((row) => {
      if (!row.startSeen) {
        const fallback = row.callSeen ? row.callRun : row.stopRun;
        return { row, items: [{ stamp: row.callStamp, run: runOf(row.callStamp, fallback) }] };
      }
      const spans = [...row.spans, ...(row.open ? [{ start: row.open.start, end: null, stamp: row.open.stamp, run: row.open.run, open: true }] : [])];
      return {
        row,
        items: spans.map((it) => {
          const stamp = it.stamp ?? row.callStamp;
          return { start: it.start, end: it.end, open: it.open, stamp, run: runOf(stamp, it.run) };
        }),
      };
    });

  const listed = runs.filter((r) => boxesOf(r).length > 0);
  const result = listed.map((run) => {
    const runLive = Boolean(live) && run.id === runs.length - 1;
    const tasksOfRun = boxesOf(run);
    const groups = new Map();
    for (const t of tasksOfRun) {
      const step = stepOf(t);
      const key = step === null ? `task:${t.id}` : `step:${step}`;
      if (!groups.has(key)) groups.set(key, { step, tasks: [] });
      groups.get(key).tasks.push(t);
    }
    const openWaitsOfRun = runLive ? [...openWaits.values()].filter((w) => w.run === run).map((w) => ({ startMs: w.startMs, startIndex: w.startIndex })) : [];
    const byTask = new Map();
    const boxes = [...groups.values()].map(({ step, tasks: group }) => {
      const box = {
        ...(step === null ? taskFields(group[0]) : stepFields(group)),
        live: runLive,
        waits,
        openWaits: openWaitsOfRun.slice(),
        agents: [],
      };
      for (const t of group) byTask.set(t.id, box);
      return box;
    });
    const others = [];
    const place = (stamp) => {
      const b = byTask.get(stamp);
      return b && b.status !== "pending" && !b.skipped ? b : null;
    };
    const mine = [];
    for (const { row: r, items } of placed) {
      const make = (target, spans, open, startMs, hasStart) => ({
        target, type: r.type, description: r.description, hasStart, startMs, spans, open, live: runLive, order: r.order,
        state: !hasStart ? "no-start" : !open ? "stopped" : runLive ? "running" : "no-end",
      });
      const here = items.filter((it) => it.run === run);
      if (!r.startSeen) {
        for (const it of here) mine.push(make(place(it.stamp), [], null, null, false));
        continue;
      }
      const groups = new Map();
      for (const it of here) {
        const target = place(it.stamp);
        if (!groups.has(target)) groups.set(target, { spans: [], open: null, startMs: it.start });
        const g = groups.get(target);
        if (it.open) g.open = { start: it.start };
        else g.spans.push({ start: it.start, end: it.end });
      }
      for (const [target, g] of groups) {
        const timed = g.startMs !== null;
        mine.push(make(target, timed ? g.spans : [], timed ? g.open : null, g.startMs, timed));
      }
    }
    mine.sort((a, b) => {
      if (a.hasStart !== b.hasStart) return a.hasStart ? -1 : 1;
      return a.hasStart && a.startMs !== b.startMs ? a.startMs - b.startMs : a.order - b.order;
    });
    for (const row of mine) {
      const { target } = row;
      delete row.target;
      (target ? target.agents : others).push(row);
    }
    const starts = tasksOfRun.flatMap((t) => t.starts);
    const dones = tasksOfRun.flatMap((t) => t.dones);
    let totalMs = null;
    if (starts.length && dones.length) {
      const first = starts.reduce((a, b) => (b.index < a.index ? b : a));
      const last = dones.reduce((a, b) => (b.index > a.index ? b : a));
      if (first.ts !== null && last.ts !== null) totalMs = duration(first.ts, last.ts);
    }
    return { id: run.id, startMs: run.startMs, stageCount: boxes.length, totalMs, boxes, others };
  });

  const all = listed.flatMap((r) => boxesOf(r));
  let picked = all[0];
  let latest = -1;
  for (const t of all) {
    if (t.lastIn > latest) {
      latest = t.lastIn;
      picked = t;
    }
  }
  return {
    runs: result,
    last: result.at(-1) ?? null,
    hasStageTask: result.length > 0,
    pickerSubject: picked ? splitRound(picked.subject).text : null,
  };
}
