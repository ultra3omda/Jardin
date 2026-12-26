# ADR 0019 — Pictures and short films drawn for Klasso

**Status:** Accepted
**Date:** 2026-12-26
**Supersedes:** points 4 (photos) and 6 (list of sections) of ADR 0008

## Context

Klasso is used by schools, teachers and parents of young children, and looked like any
management tool: grey icons on the empty pages, no picture of a school anywhere, nothing that
moves. ADR 0008 asked for Unsplash photos on the public site and forbade illustrations; the
photos were never sourced, and the site shipped without any picture.

A flat vector style and a 3D style were tried and discarded. The style kept is **kawaii**:
round characters and objects with a small face, in the colours of the brand (teal, coral,
cream), in a Tunisian school (white walls, blue doors, zellige, bougainvillea). The brief is
`design-system/klasso/assets/ASSETS.md`: 35 pictures and four short films.

## Decision

- **One style everywhere.** The pictures of the brief are the only illustrations of the site and
  of the app. No stock photo, no other illustration library.
- **Empty pages show a picture** in place of the grey icon, where one was drawn for the page. A
  search that finds nothing, a filter that leaves nothing and a page without a picture keep the
  icon: the picture says "there is nothing here yet", not "nothing matches".
- **The public site shows people.** The family film stands at the top of the home page, in place
  of the mock-up of a screen (the dashboard section below still shows the product), and a
  section shows the classroom and the office of the direction. The home page has thirteen
  sections (ADR 0021 brings it to eight).
- **Films are plain `mp4` files**, silent, of a few seconds, under 800 KB, each with its first
  frame as a picture. No Lottie and no animation library: point 5 of ADR 0008 stands.
- **A film never forces itself on anybody.** It starts when it comes on the screen, never by
  itself under `prefers-reduced-motion`, and has a button to stop it (WCAG 2.2.2: it loops for
  as long as the page is open).
- **Small pictures are for light backgrounds only**: their soft shadow turns into a pale blotch
  on navy. A navy surface takes a full picture, in a frame.
- **Pictures are decorative** beside a title that says the same thing (`alt=""`, hidden from
  screen readers on mobile). A picture that stands alone, as on the public site, is described.
- **Files are shipped at their final size**: two widths on the site (the browser chooses), one in
  the app. Tests hold every file to the weights of paragraph 6 of the brief and refuse a file
  that no page shows.

## Consequences

- The pictures are Klasso's, not the school's: they keep their colours under a school's own
  colours, on the pages of a school as elsewhere.
- The app grows by the weight of its pictures (about 1.3 MB for the empty screens) and of its three
  films (about 1.7 MB, each under 800 KB).
- The app plays its films with `expo-video`, a native library: they reach the phones with a new
  build for the stores, not with an over-the-air update. In the browser the same screen plays
  them at once.
- The first time the app is opened on a phone, three films say what Klasso does
  (`app/(auth)/welcome.tsx`); the phone remembers it and goes to the login every other time.
- A new empty page gets its picture only if one is drawn for it: the brief is the list, and
  nothing is generated outside it.
- `components/landing/atoms/hero-mockup.tsx`, the drawn screen the film replaced, was removed on
  2026-12-26.

## Where

| | Site | App |
|---|---|---|
| Files | `apps/web/public/illustrations/` | `apps/mobile/assets/illustrations/` |
| List | `apps/web/lib/illustrations/catalogue.ts` | `apps/mobile/lib/illustrations.ts` |
| Picture | `components/ui/illustration.tsx` | `picture` of `EmptyState` (`@klasso/ui-mobile`) |
| Film | `components/ui/film.tsx` | `components/ui/film.tsx`, played by `expo-video` |
