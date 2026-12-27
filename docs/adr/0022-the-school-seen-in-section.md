# ADR 0022 — The home page opens on the school that Klasso runs

**Status:** Accepted
**Date:** 2026-12-27
**Amends:** ADR 0021 (the door, the modules without icons), ADR 0019 (the film of the public site)

## Context

The top of the home page showed a film of a mother and her child walking through a gate. It is a
kind picture, and it says nothing of what Klasso does: it could open the page of an insurer. The
owner asked for pictures of a school and a nursery being run, and was not convinced by the rest:
below the top, the page and the first screens of the application were white boxes on paper.

## Decision

- **The school in section** opens the page: classroom, direction, nursery room, parents at the
  door, infirmary, canteen, bus. Every room carries the mark of its module; touching it tells in
  one sentence what Klasso does there, and so does touching the room itself. The names and the sentences are those of the list of
  modules, so they cannot drift apart. No film on the page.
- **The marks are tabs** (one stop of the Tab key, then the arrows). The picture and its marks
  keep their side in Arabic: a drawing is not a text.
- **Colour names a domain, never a state.** The four groups of modules, the figures and the
  shortcuts of a first screen use the category tints; the six status colours keep their meaning.
- **The first screens of a school are cards** with the sign of what they count, under a tinted
  band with a scene of the place where that person works. The console of Klasso keeps its band of
  figures between hairlines: it is read by people who count, not by a school.
- **The plan of the visitor's school is marked** when the slider moves. Prices are unchanged.

## Consequences

- Six pictures more in the repository. A visitor downloads one school, in the shape of their
  screen: 90 to 340 KB, above the limit of the other pictures because its rooms are small.
- `components/ui/film.tsx` and `scene-famille` are not used by any page any more. They stay until
  the owner decides.
- `public/captures/tableau-*` are photographed again: the first screen of the direction changed.
