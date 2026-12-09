import { agents, focused } from "herdr";

export const isClaude = (a) => a.app === "claude-code" || a.program?.key === "claude";

// What the panel follows in the shown tab: { tab, kind: "none" | "other" | "claude", agents }.
// The focused pane's agent wins if it is Claude, else all of the tab's Claude agents.
export function followed() {
  const now = focused();
  const tab = now?.tab ?? null;
  const here = agents().filter((a) => a.tab === tab);
  const claude = here.filter(isClaude);
  const focus = claude.find((a) => a.pane === now?.pane);
  const kind = here.length === 0 ? "none" : claude.length === 0 ? "other" : "claude";
  return { tab, kind, agents: focus ? [focus] : claude };
}
