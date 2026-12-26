# ADR 0021 — The home page shows the product, in eight sections

**Status:** Accepted
**Date:** 2026-12-27
**Supersedes:** the list of sections in ADR 0019 (thirteen sections)

## Context

The home page had fourteen blocks: 9 700 px on a computer and 17 screens on a phone. The
product came fifth, as a grey drawing that did not look like the application. Three grids of
icons said much the same thing, the last call to action stood right above the form it led to,
and a school had to work out its own price.

In the back-office, the menu kept an empty column beside the first page, the person was named
twice, and the first screen of the direction was the only one without a greeting.

## Decision

- **Show, then tell.** The page follows one day at school, with the real screens of the
  teacher, the direction and the parent. They are photographed in the four languages, with the
  data of a demonstration school (`lib/illustrations/captures.ts`), and never drawn.
- **Eight sections**: top, the day, the types of school, the modules, the prices, the data, the
  questions, the demo. The figures, the reasons, the drawn dashboard and the last call are gone;
  what they said that mattered is in the day, the prices and the steps beside the form.
- **One memorable shape**: the horseshoe arch of a Tunisian school door, at the top only.
- **The title says what Klasso is**: « Toute l'école dans un seul cahier ». The tagline of the
  brand (D25), « L'école à l'ère numérique », stays under it in both languages of the country,
  in the footer and in the title that search engines read.
- **A school reads its own price** with a slider. Prices are unchanged. The texts stay the
  source of what is read; a test compares them with the figures that work out the price.
- **In the back-office**, a domain of one page is a link under the name of that
  page; the menu has no empty column; what belongs to the person is under their name in the
  top bar; every first screen of a school greets.

## Consequences

- The captures go out of date with the application: photograph them again when the roll call,
  the journal, the messages or the first screen of the direction change.
- 975 KB of captures in the repository, of which a visitor downloads one language and one size.
- `CountUp`, `Eyebrow`, `ZelligePattern` and three icons are removed: nothing uses them.
