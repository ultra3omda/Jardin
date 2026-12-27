# ADR 0020 — Design system V8 « Liaison »: one identity for the site and the mobile app

**Status:** Accepted
**Date:** 2026-12-26
**Wave:** Redesign, wave 1 (foundations)
**Supersedes:** the colour and brand parts of ADR 0013 and ADR 0014

## Context

The audit of 25 December 2026 (`design-system/klasso/MASTER.md` § 1) found two
brands for one product: teal buttons on the site, coral buttons in the mobile
app, two papers, two title fonts. Colours were written by hand in 70 files of
the site and in most screens of the app, with one "status to colour" table per
file (44 in all), so the same state was green on one page and emerald on the
next. The coral of the links sat next to the red of the late payments.

## Decision

**One identity, two platforms.** The site and the mobile app share colours,
fonts, shapes and words. This goes back on the decision of 24 May 2026 (teal on
the site, coral in the app). The owner agreed on 26 December 2026.

- **A colour has one job.** Teal acts (buttons, links, focus, the chosen item)
  and is the only colour a school can replace. Six status meanings inform
  (done, to watch, needs an action, planned, rest, no follow-up), each with a
  shape and a word as well as a colour. Coral decorates (logo, pictures) and
  never carries a link, a button or a state.
- **One paper, one ink.** Warm paper `#F8F6F1`, white cards, ink `#14262E`,
  warm greys. The pure black of the side menu becomes a very dark teal.
- **One contract.** `packages/shared/src/design-tokens.ts` holds one set of
  values for both platforms. The CSS variables of the site and the tokens of
  the app are checked against it by guard tests.
- **Fraunces writes the title of a page and nothing else**; Public Sans writes
  the rest, with tabular figures.
- **Pictures and films are those of ADR 0019** (kawaii style, chosen by the
  owner on 26 December 2026). Their pastels stay inside the pictures;
  interface icons stay line icons.

`design-system/klasso/MASTER.md` is the rule, `pages/<view>.md` the rule of one
view, `PLAN.md` the order of the waves.

## How it lands without breaking a screen

The old names stay as aliases of the new values until the last wave:

- the variables and classes of V7 (`navy-*`, `ambre-*`, `ink-*`, `paper-*`)
  now carry V8 values, so every screen takes the new paper, ink and action
  colour at once;
- the colour families of Tailwind that pages used directly (`slate`, `green`,
  `emerald`, `red`, `amber`, `blue`, `violet`…) are redefined as the ramps of
  the six status meanings and of the warm greys, so the 44 hand-made tables
  already agree before each one is replaced by `StatusChip`;
- on mobile, `colors.ambre`, `colors.action` and the default theme become
  teal; `gold` and `grape` become the "to watch" and "rest" ramps.

The last wave removes the aliases and adds a test that refuses a colour
outside the tokens. Done on 2026-12-26: `V7_ALIASES`, `palette-aliases.ts`,
the variables of V7 and `colors` of the mobile tokens no longer exist.

## What does not change

Routes, calls to the API, role rules, the database, existing translation keys,
and the colour a school chose (`brandOf`, `brand-style-tag.ts`, `buildTheme`).
`docs/design-system.md` (V7) stays as the record of what the code still
contains until the last wave replaces it.

## Consequences

- A screen converted in a later wave must use the new names (`bg-page`,
  `text-positive`, `StatusChip`), not the aliases.
- The mobile app loses its coral buttons: users will see the change at the
  first update after wave 1.
- No dark mode: the `.dark` variables, which nothing turns on, go with the
  last wave.
