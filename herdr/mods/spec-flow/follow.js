// When the list follows the active box, and when it stops. Pure: no herdr or gpui import.
//
// `step(state, input)` runs once for each new line in the shown session's log and once for each session change.
// It gives the next state, the child to reveal (or null), and whether to record the offset after layout.
// A user scroll shows as an offset that differs from the one recorded after the panel's own scroll.
// `pending` is true from a request, or a layout change, until the offset has been read after a layout that has run.
// While it is set, the offset is not the user's, so a step adopts it and does not compare.

// An offset within this many px of the recorded one is the same offset.
export const SAME = 0.5;

export const initial = () => ({ session: null, sig: null, active: [], paused: false, recorded: null, pending: false });

// `input` is null while no log is on the list (a picker, a message, an error).
// Otherwise: { session, sig, active, index, offset }.
//   session  the shown log's identity: the view key and the session id
//   sig      the log's size and write time, so it differs after a new line
//   active   the ids of the active boxes
//   index    the first active box's place among the list's children, or -1
//   offset   the list's vertical offset now
export function step(s, input) {
  if (!input) return { s: initial(), reveal: null, record: false };
  const changed = input.session !== s.session;
  if (!changed && input.sig === s.sig) return { s, reveal: null, record: false };
  const turned = input.active.some((id) => !s.active.includes(id));
  const recorded = s.pending ? input.offset : s.recorded;
  const next = { session: input.session, sig: input.sig, active: input.active, paused: s.paused, recorded, pending: s.pending };
  if (changed || turned) {
    next.paused = false;
    next.recorded = input.offset;
  } else if (Math.abs(input.offset - recorded) > SAME) {
    next.paused = true;
  }
  let reveal = null;
  if (!next.paused) reveal = input.index >= 0 ? input.index : changed ? 0 : null;
  next.pending = !next.paused;
  return { s: next, reveal, record: !next.paused };
}

// A fold or unfold of a box or an earlier-run line, by click or key.
export const folded = (s) => ({ ...s, paused: true });

// A zoom, text size or panel size change can clamp the offset: the next read after layout is not the user's.
export const moved = (s) => ({ ...s, pending: true });

// The offset read after a layout that has run the panel's own scroll or a layout change.
// A paused list keeps what it has: the next resume records again.
export const settled = (s, offset) => (s.paused || s.session === null ? { ...s, pending: false } : { ...s, recorded: offset, pending: false });
