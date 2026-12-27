# ADR 0024 — The back-office looks like a school, and greets a person it does not picture

**Status:** Accepted
**Date:** 2026-12-28
**Extends:** ADR 0020 (V8 « Liaison »), ADR 0022, ADR 0023
**Replaces:** the two-level menu on a night ground, the adult in the greeting of ADR 0022

## Context

The owner looked at the back-office in production and named four faults:

- « Bonjour, Hatem », a man, stood beside the picture of a headmistress. Klasso does not know what
  a person looks like: accounts have no gender, and a first name does not tell it.
- The side menu was a dark column of thin signs that all looked alike, with a second column that
  opened over the page.
- The signs were those of any software: thin, of one colour, the same size everywhere.
- Every block was a white rectangle, so nothing on the first screen came before anything else.

## Decision

- **No adult in the greeting.** The band shows the courtyard, the pupils or the workshop, through
  three arches (one on a phone). A picture never stands for the person who reads the page.
- **The greeting knows the hour and the day.** « Bonjour » until six in the evening, « Bonsoir »
  after, on the colours of the night; under it, the day in a sentence made from the figures already
  read (« 1 absence ou retard aujourd'hui. 9 factures en retard. »). No new request.
- **One menu, in one column, on a light ground.** The domains, each with its sign and its colour;
  under the one that is open, its pages, the current one filled. It keeps its width on every page
  and never opens over it. One domain is open at a time, that of the page to begin with.
- **Signs drawn for Klasso** (`components/pictos/`): 33 of them, in full colours, in the door of a
  school (`PictoArch`). They name a subject: a domain, a figure, a shortcut, a class. The title of
  a page carries the sign of its domain. What is pressed keeps the thin signs of Lucide.
- **A figure that is a part of a whole shows it**: the edge of its door fills as the share grows
  (`ArchGauge`). The number is always written beside it. An amount or a count has no gauge.
- **The first screen has an order**: the greeting, what is to be handled with the shortcuts beside
  it, the figures on the tint of their subject, then the lists.

## Consequences

- The menu needs a scroll when a long domain is open on a small screen.
- The signs weigh about 4 KB in the page once compressed, and no request.
- A sign is only drawn in `components/pictos/` (`drawn-domains.ts`, `drawn-subjects.ts`). A new one
  is made of the nine `picto` colours, in at least two of them, and a test checks that it differs from the others.
- `public/captures/tableau-*` are photographed again: the first screen of the direction changed.
- On a holiday, the greeting still says that the register waits: the figures do not say whether
  the school is open that day.
- `scene-direction` and `accueil-journee` are no longer shown on the site. They are kept.
- The mobile application keeps its own signs and menu.
- To greet somebody with a picture of their own, an account would need a photograph: a change of
  the database, for later and only if it is asked for.
