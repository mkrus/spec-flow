---
name: step-back
description: Pause and weigh whether the current work is still worth it — effort and risk against the gain, fit with the project's direction and conventions, and whether it is what the user actually needs. Use while implementing a feature or running reviews when scope grows past the original ask, fixes keep spawning new edge cases or fallbacks, review rounds keep finding problems in the new code, a change turns a simple or non-destructive operation into a complex or destructive one, or a simpler fix at another layer comes to mind. Reports to the user with options and lets them decide; never silently continues or silently abandons.
---

# Step Back

You stop building for a moment and ask whether what you are building still earns its
keep. The goal is to catch the moment a small request has turned into a large, fragile
change — before more work is sunk into it — and put the decision back with the user.

## When to run it

Run it yourself, without being asked, when any of these holds:

- The change has grown well past what the user asked for, in lines, files, or concepts
  (a new enum variant, a new code path, a new state to persist).
- Each fix produces a new edge case, and the edge cases are handled by fallbacks or
  special cases rather than by the design.
- A review loop has run two or more rounds and each round still finds real problems in
  the new code, not in its polish.
- An operation that was simple, fast, or non-destructive becomes one that rewrites,
  pauses, or can fail in new ways.
- The guarantee you set out to provide now has exceptions, especially silent ones.
- You notice a simpler fix at a different layer, or an existing workaround, and have
  not told the user.
- The user asks "does this make sense?", "is it worth it?", or "take a step back".

Run it once per trigger. Do not re-run on every turn once the user has decided.

## What to check

Answer each from the actual code and conversation, not from memory of your intent.

1. **The real need.** Restate the user's original problem in one line, in their words
   where possible. Is the current work solving that, or a generalisation of it you
   invented? Would a narrower fix remove the symptom they reported?
2. **Gain.** What does the user get, concretely? Cosmetic, convenience, correctness,
   safety? How often will it matter? Is there already a way to get it (a command, a
   flag, a workaround)?
3. **Cost.** Lines and files touched, new concepts introduced, new failure modes, new
   paths that pause or rewrite, tests and docs that must now be maintained. Count the
   review findings so far: many findings in new code is a cost signal, not only a
   quality signal.
4. **Guarantee.** Does the change deliver what it promises in every case, or only when
   no fallback fires? A rule with silent exceptions is weaker than it looks.
5. **Fit.** Read the project's instructions (CLAUDE.md, contributing guides, specs or
   design docs) and the neighbouring code. Does the change follow the project's
   direction and conventions, or bend them (a new pattern where an existing one
   exists, a destructive default where the project favours safety, logic in a layer
   that others do not put it in)?
6. **Alternatives.** Name at least one cheaper option: a smaller change at another
   layer, a change to where the behaviour is decided, documenting current behaviour,
   or doing nothing. Estimate its size honestly.

## Verdict

- **Proceed** — gain clearly outweighs cost, it fits, and it is what the user needs.
  Say so in one line and carry on; do not interrupt the user for a clean result.
- **Flag** — anything else. Stop implementing and report.

## Reporting a flag

Stop before writing more code. Tell the user, briefly:

- the original need, one line;
- what the current approach has become (size, new failure modes, exceptions), with the
  evidence — review findings, fallbacks added, behaviour that changed;
- the gain it delivers, and whether that need is covered some other way;
- two to four options, each with rough size and trade-off, your recommendation first.
  Typical options: continue as is; narrow the scope; switch to the cheaper alternative
  (and what happens to the work already done — drop it, keep it on a branch); stop and
  document the current behaviour.

Then wait. The user decides; you do not pick for them, and you do not drop committed
work without their explicit go-ahead. If they choose to continue, note it and do not
re-flag the same concern.

## During a review loop

When a review-fix loop (for example `spec-flow:repeated-code-review-and-fix`) is running, run this
check between rounds once the trigger conditions hold — typically after the second round
that accepts a behaviour-changing fix. A flag pauses the loop; report it together with
that round's findings and wait for the user before starting the next round.
