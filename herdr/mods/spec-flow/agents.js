import { agents, focused, panes, spaces, terminals } from "herdr";

export const isClaude = (a) => a.app === "claude-code" || a.program?.key === "claude";

export const isVibe = (a) => a.program?.key === "vibe";

// What the panel follows in the shown tab: { tab, kind: "none" | "other" | "claude", agents }.
// Kind "claude" means an agent that writes the log: Claude or Vibe.
// The focused pane's agent wins if it is one, else all of the tab's such agents.
export function followed() {
  const now = focused();
  const tab = now?.tab ?? null;
  const here = agents().filter((a) => a.tab === tab);
  const claude = here.filter((a) => isClaude(a) || isVibe(a));
  const focus = claude.find((a) => a.pane === now?.pane);
  const kind = here.length === 0 ? "none" : claude.length === 0 ? "other" : "claude";
  return { tab, kind, agents: focus ? [focus] : claude };
}

// Herdr's Claude agents, each with the machine of its space.
export function claudeAgents() {
  const machines = new Map(spaces().map((s) => [s.id, s.machine ?? null]));
  return agents().filter(isClaude).map((a) => ({ ...a, machine: machines.get(a.space) ?? null }));
}

// What the probe and the folder match need for each agent taken:
// { key, machine, pid, cwd, focused }. `machine` is null for this computer.
export function targets(taken) {
  const list = panes();
  const terminal = new Map(terminals().map((t) => [t.address, t]));
  const machines = new Map(spaces().map((s) => [s.id, s.machine ?? null]));
  return taken.map((a) => {
    const pane = list.find((p) => p.pane === a.pane);
    const pid = String(terminal.get(pane?.terminal)?.foreground?.pid ?? "");
    return {
      key: a.address,
      machine: machines.get(a.space) ?? null,
      pid: /^\d+$/.test(pid) ? pid : null,
      cwd: pane?.cwd || null,
      focused: Boolean(pane?.focused),
    };
  });
}
