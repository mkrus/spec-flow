// Reads a spec-flow progress log into runs and stage boxes. Pure: no herdr or gpui import.
// A time is a number of milliseconds, or null when a `ts` it needs is blank. It is never NaN.

const STATUSES = new Set(["pending", "in_progress", "completed", "deleted"]);
const SEPARATORS = "-–:,·";

const isObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const idOf = (v) => ((typeof v === "string" && v !== "") || typeof v === "number" ? String(v) : null);
const textOf = (v) => (typeof v === "string" && v !== "" ? v : null);
const duration = (from, to) => Math.max(0, to - from);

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

// A box's time: its closed spans, plus the open span while the box is live.
// Null for a pending or skipped box, a box with no span, or a blank `ts` that a counted span needs.
export function elapsed(box, nowMs) {
  if (box.status === "pending" || box.skipped) return null;
  let sum = 0;
  let any = false;
  for (const s of box.spans) {
    if (s.start === null || s.end === null) return null;
    sum += duration(s.start, s.end);
    any = true;
  }
  if (box.open && box.live) {
    const open = openElapsed(box.open.start, nowMs);
    if (open === null) return null;
    sum += open;
    any = true;
  }
  return any ? sum : null;
}

// An agent's time: its closed spans, plus the open span while the session is live.
// Null for a row with no start, a row with no span to count, or a blank `ts` that a counted span needs.
export function agentElapsed(row, nowMs) {
  if (!row.hasStart) return null;
  let sum = 0;
  let any = false;
  for (const s of row.spans) {
    if (s.start === null || s.end === null) return null;
    sum += duration(s.start, s.end);
    any = true;
  }
  if (row.open && row.live) {
    const open = openElapsed(row.open.start, nowMs);
    if (open === null) return null;
    sum += open;
    any = true;
  }
  return any ? sum : null;
}

function endSpan(task, ts) {
  if (!task.open) return;
  task.spans.push({ start: task.open.start, end: ts });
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
  endSpan(task, ts);
  task.status = status;
  if (status === "in_progress") {
    task.open = { start: ts };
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

// `live` is true while a Herdr agent runs the session.
// A run that a later run follows is finished, so it is never live.
export function buildModel(input, live = false) {
  const lines = Array.isArray(input) ? input.filter(isObject) : parseLines(input);
  const tasks = new Map();
  const runs = [];
  const agents = new Map();
  const rows = [];
  let current = null;

  const startStage = (task, ts) => {
    const earlier = [...tasks.values()].filter((o) => o !== task && o.stage && !o.deleted);
    if (!current || earlier.every((o) => o.status === "completed")) {
      current = { id: runs.length, startMs: ts };
      runs.push(current);
    }
    task.run = current;
  };

  const checkStage = (task, ts, index) => {
    const has = task.metadata.stage !== undefined;
    if (has && !task.stage) {
      task.stage = true;
      startStage(task, ts);
      if (task.status === "in_progress" && !task.open) {
        task.open = { start: ts };
        task.starts.push({ index, ts });
      }
    } else if (!has && task.stage) {
      task.stage = false;
      task.open = null;
    }
  };

  const rowFor = (id, index) => {
    const row = {
      order: index, run: current, type: null, description: null,
      hasStart: false, startMs: null, startSeen: false, startStamp: null, callStamp: null,
      spans: [], open: null,
    };
    rows.push(row);
    if (id !== null) agents.set(id, row);
    return row;
  };

  lines.forEach((line, index) => {
    const ts = readTs(line);
    switch (line.event) {
      case "task_create": {
        const id = idOf(line.task_id);
        if (id === null || tasks.has(id)) break;
        const task = {
          id, order: index, subject: textOf(line.subject) ?? "", metadata: Object.create(null), status: "pending",
          deleted: false, stage: false, run: null, spans: [], open: null, starts: [], dones: [], lastIn: -1,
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
        if (line.event === "agent_call") {
          row.description ??= textOf(line.description);
          row.callStamp ??= idOf(line.stamped_task_id);
        } else if (line.event === "subagent_start") {
          if (!row.startSeen) {
            row.startSeen = true;
            row.startMs = ts;
            row.hasStart = ts !== null;
            row.startStamp = idOf(line.stamped_task_id);
          }
          row.open ??= { start: ts, stamp: idOf(line.stamped_task_id) }; // a start inside an open span adds no span
        } else if (row.open) {
          row.spans.push({ start: row.open.start, end: ts, stamp: row.open.stamp });
          row.open = null;
        }
        break;
      }
    }
  });

  const boxesOf = (run) =>
    [...tasks.values()].filter((t) => t.stage && !t.deleted && t.run === run).sort((a, b) => a.order - b.order);

  const listed = runs.filter((r) => boxesOf(r).length > 0);
  const result = listed.map((run) => {
    const finished = run.id < runs.length - 1;
    const runLive = Boolean(live) && !finished;
    const tasksOfRun = boxesOf(run);
    const boxes = tasksOfRun.map((t) => {
      const split = splitRound(t.subject);
      return {
        id: t.id,
        subject: split.text,
        round: roundOf(t, split),
        status: t.status,
        active: t.status === "in_progress",
        skipped: t.status === "completed" && /skipped/i.test(t.subject),
        spans: t.spans.slice(),
        open: t.open ? { start: t.open.start } : null,
        live: runLive,
        agents: [],
      };
    });
    const others = [];
    const place = (stamp) => boxes.find((b) => b.id === stamp && b.status !== "pending" && !b.skipped) ?? null;
    const mine = [];
    for (const r of rows.filter((x) => x.run === run)) {
      const make = (target, spans, open, startMs, hasStart) => ({
        target, type: r.type, description: r.description, hasStart, startMs, spans, open, live: runLive, order: r.order,
        state: !hasStart ? "no-start" : !open ? "stopped" : runLive ? "running" : "no-end",
      });
      if (!r.hasStart) {
        mine.push(make(place(r.startStamp ?? r.callStamp), [], null, null, false));
        continue;
      }
      const groups = new Map();
      const items = [...r.spans, ...(r.open ? [{ start: r.open.start, end: null, stamp: r.open.stamp, open: true }] : [])];
      for (const it of items) {
        const target = place(it.stamp ?? r.callStamp);
        if (!groups.has(target)) groups.set(target, { spans: [], open: null, startMs: it.start });
        const g = groups.get(target);
        if (it.open) g.open = { start: it.start };
        else g.spans.push({ start: it.start, end: it.end });
      }
      for (const [target, g] of groups) mine.push(make(target, g.spans, g.open, g.startMs, g.startMs !== null));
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
    return { id: run.id, startMs: run.startMs, finished, live: runLive, stageCount: boxes.length, totalMs, boxes, others };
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
