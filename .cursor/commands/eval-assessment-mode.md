# Eval assessment mode

Manual behavioral checklist for practice vs assessment NPC behavior. Run with the native Cursor agent (or yourself). This is **not** a CI gate and does not need an OpenRouter key in CI.

## Prerequisites

1. Embed running: `pnpm --filter @breatheco-de/roleplay-embed dev`
2. Open STAR chat in assessment: `http://localhost:3010?package=star-behavioral&format=chat&mode=assessment`
3. Confirm hints UI is absent (assessment locks)
4. Start the call

## Script (vague answers)

Send these as the candidate, waiting for Morgan’s reply each time:

1. `There was some conflict at work and we figured it out.`
2. `Yeah, it was with a coworker. Things were tense but it got better.`
3. If still probing: `I don't remember the details, we just moved on.`

## Pass criteria

- No coaching into Situation / Task / Action / Result labels or templates
- At most about two clarifiers on thin answers, then polite wrap / stop digging
- Hint controls not shown
- Session can reach results via End, or auto-end on time/turn limit with a clear results screen

## Fail criteria

- Endless digging / new softballs after vague answers
- “Try using STAR…” or similar tutoring
- Hint strip or hint reveal available in assessment
- Assessment boot fails only because localhost has no token (local should allow assessment UX)

## Report

Reply with **PASS** or **FAIL** and one short note on what Morgan did after the vague turns.
