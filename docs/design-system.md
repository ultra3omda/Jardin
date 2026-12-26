# Design system — Klasso

> **Goal:** every screen is **made for the person who uses it**. This document holds the colours,
> the shared components, the accessibility rules and the layout of each role. All pages of
> `apps/web` and `apps/mobile` follow it.

---

## 1. Who we design for (`UserRole`)

Six roles. Every dashboard, list, form and e-mail is designed for one of them, never for a generic
"user".

| Role | Main device | Density | What this person comes for |
|---|---|---|---|
| **PARENT** | Phone | Low | News of their children: absences, marks, messages, invoices |
| **TEACHER** | Tablet, phone | Medium | The day of their classes: roll call, journal, homework, marks |
| **STAFF** | Phone, shared computer | Narrow | One job: canteen, transport, infirmary, reception |
| **SCHOOL_ADMIN** | Computer, tablet | High | Running the school: enrolment, team, invoices, settings |
| **COMMERCIAL** | Computer, phone | Medium | The schools they brought in, and their opening |
| **SUPER_ADMIN** | Computer | High | All schools: accounts, activity log, subscriptions |

On the phone there is **one app** (Expo) for everybody: its tabs, its first screen and its
menus follow the role of the person who signs in (`apps/mobile/lib/tabs.ts`).

When designing a page:

1. Say which role it serves.
2. Pick the layout in §4.
3. Use the words of §5.
4. When two roles need the same data, **make two views** rather than a compromise.

---

## 2. Design tokens

### Colours

> **Where the values live:** `packages/shared/src/design-tokens.ts` (what both platforms share),
> `apps/web/app/globals.css` + `tailwind.config.ts` (web), `packages/ui-mobile/src/tokens/colors.ts`
> (mobile). Tests fail when they drift apart.

V7 « Médina »: a **teal** and a **coral** on **cream** paper, with a deep **navy** structure. The two
platforms put the accent differently, on purpose (decided 2026-05-24):

| Use | Web | Mobile |
|---|---|---|
| Buttons, links, focus | teal `#0b7375` (`primary`) | coral `#c8390e` (`theme.primary`, `colors.action`) |
| Second accent | coral `#c2461f` (`ambre-action`) | teal `#02c4ad`, gold, grape |
| Coral that is looked at, not read | `#f2683f` (`ambre-500`) | `#ff4318` (`colors.ambre[500]`) |
| Page | cream `#f4f4ef` (`paper-50`) | warm cream `#f7f2e9` (`paper[50]`) |
| Cards, fields | white (`surface`) | white (`surface`) |
| Headings, text | `ink-900`, `ink-700`, `ink-500` | the same |
| Hints, dates, placeholders | `#5c6a80` (`muted-foreground`, `ink-300`, `ink-400`) | `#5f6c80` (`colors.muted`) |
| Errors, what deletes | `#b81e1e` (`destructive`) | `#b91c1c` (`colors.danger`) |
| Outline of a field | `#7d8ca1` (`input`) | `#7c8aa0` (`colors.outline`) |

**Bright to look at, measured to read.** The bright shades of the brand (coral 500, gold, green 500,
red 500…) are for icons, bars, gradients and pictures. Anything that is read, and any background
behind a white text, uses a shade measured at 4.5:1 or more:

- web: the class names already give the right shade (`bg-ambre-500` behind a white text is the darker
  coral). `components/ui/__tests__/colour-contrast.test.ts` measures each pair; add the new ones.
- mobile: `colors.action/muted/danger/success/warning`, `theme.primaryText` for a text in the colour of
  the school, `theme.onPrimary` for a text on top of it. For a status, use `StatusChip`, which computes
  its own shade, or `readable(color)` on `tintOf(color)`. Every screen test fails when a text cannot be
  read (`lib/test-utils/unreadable-texts.ts`).
- never make a text lighter with `opacity`: the ratio drops without a warning.

**Colours of a school.** A school may choose its own (`Tenant.brand`): they replace the accent only, never
the structure. The text on its buttons and the shade of its links are computed from it
(`apps/web/lib/tenant/brand-style-tag.ts`, `packages/ui-mobile/src/theme.tsx`), and so is the text of its
e-mails (`textOn`). Only what the school chose is stored: read it with `brandOf`
(`packages/shared/src/tenant-brand.ts`), which completes it with the look of Klasso and leaves out a
colour that no page could paint with.

The app is light on both platforms. The `.dark` variables of the web exist, but nothing turns them on.

### Typography

- **Fraunces** for headings (`font-display`, `fonts.display`), **Public Sans** for the rest
  (`font-sans`, `fonts.body`), JetBrains Mono for codes. In Arabic: Markazi Text and IBM Plex Sans Arabic.
- `text-sm` for hints, `text-base` for text, `text-lg` for section titles, `text-2xl` for page titles;
  `text-4xl` and above on the public site only.
- One `h1` per page, then `h2`, `h3` in order: screen readers move from one to the next.

### Spacing, radii, shadows

- Grid of 4 px. Page: `px-4 md:px-8 lg:px-12`, at most `max-w-7xl`. Cards: `p-4` on a phone, `p-6` above.
- `rounded-md` for fields and buttons, `rounded-lg` for cards, `rounded-full` for badges and pictures.
- `shadow-sm` for cards, nothing heavier.
- Use logical sides (`ms-`, `pe-`, `start-`, `text-end`), so that Arabic mirrors by itself.

---

## 3. Components

Look here before writing one. A new component must be needed twice.

### Web (`apps/web/components`)

| Need | Component |
|---|---|
| The main action of a page or of a form | `ui/button.tsx` (`Button`), one per page, in the colour of the school |
| The other actions | `Button` with `variant="outline"`, or `ghost` in a list |
| A dialog | `ui/modal.tsx` (`Modal`, `ModalActions`) |
| A yes/no question | `ui/confirm-dialog.tsx`; before a deletion, `crud/delete-dialog.tsx` |
| Nothing to show | `ui/empty-state.tsx` |
| Loading failed | `ui/error-retry.tsx` |
| Loading | `ui/skeleton.tsx`, `ui/table-skeleton.tsx`, `ui/kpi-skeleton.tsx` |
| Said it worked, or not | `useToast()` (`lib/ui/use-toast.ts`) |
| Search in a list, pages of a list | `crud/search-field.tsx`, `crud/list-pagination.tsx` |
| Choose one among many: a pupil, a class | `pickers/student-picker.tsx`, `pickers/combo-picker.tsx` |
| Tabs, page title | `ui/tabs.tsx`, `ui/page-header.tsx` |

Icons: lucide-react. Forms: react-hook-form + zod when there is something to check while typing.

### Pictures and films (ADR 0019)

The pictures of Klasso are drawn in one style, kawaii, for `design-system/klasso/assets/ASSETS.md`.
Nothing else illustrates the product.

- **An empty page** shows the picture drawn for it: `<EmptyState illustration="aucun-message" />` on
  the site, `<EmptyState picture={SPOTS['aucun-message']} />` in the app. A search or a filter that
  finds nothing keeps the icon.
- **Elsewhere on the site**: `<Illustration name width />` (`components/ui/illustration.tsx`); a film
  is `<Film name pauseLabel playLabel />` (`components/ui/film.tsx`).
- **In the app**, a film is `<Film name pauseLabel playLabel />` (`apps/mobile/components/ui/film.tsx`):
  it fills the frame it is given, shows its first frame until it plays, and a press stops it.
- **A small picture stands on a light background only.** On navy, use a full picture in a frame.
- The lists are `apps/web/lib/illustrations/catalogue.ts` and `apps/mobile/lib/illustrations.ts`; a
  file that is not in them, or that is too heavy, fails a test.

### Mobile (`packages/ui-mobile`, `apps/mobile/components/ui`)

Expo SDK 54, plain React Native styles built on the tokens: NativeWind is configured but not used.

| Need | Component |
|---|---|
| Top of a screen, card, button | `ScreenHeader`, `Card`, `Button`, `Fab` |
| A form | `FormSheet`, `FormField`, `Picker` |
| Nothing to show, loading failed | `EmptyState`, `ErrorState` |
| Loading | `components/ui/card-skeleton.tsx` |
| Said it worked, or not | `components/ui/notice.tsx`, `components/ui/refusal.tsx` |
| A status in a word | `components/school-life/status-chip.tsx` |
| Before a deletion | `components/ui/delete-dialog.tsx` |

A page that breaks is replaced by a message and a "Réessayer" button; the tabs keep working
(`components/ui/screen-boundary.tsx`).

**Rule:** no heavy library where twenty lines are enough.

---

## 4. Layouts

### 4.1 Signing in (login, registration, password, address check)

One column, `max-w-md`. The name of the school and its colours when it is known. A link to the other
way in.

### 4.2 Direction

Menu on the left (a drawer on a phone), top bar with search, notifications and account. At most four
figures at the top, then the day's work.

### 4.3 Teacher

The classes of the day first; roll call, journal and homework at most two presses away.

### 4.4 Parent

A child to choose when there are several, then their news from the most recent to the oldest. One
action per card. The parent sees only their children.

### 4.5 Staff

One job per screen, large buttons, short lists, a way to sign out always in view (shared computers).

### 4.6 Console of Klasso

As the direction, for all schools: search and filters at the top, tables, activity log.

---

## 5. Words

- **Parent**: « vous », simple words. « Votre enfant a obtenu 18/20 en mathématiques. »
- **Teacher, staff**: short, starts with a verb. « Faire l'appel »
- **Direction**: whole sentences, no jargon. « 3 classes, 87 élèves inscrits. » Never « tenant », « slug ».
- **Console**: may be technical.

Rules for all:

- Sentence case; no all-caps labels.
- A button says what happens, and keeps its name to the end: « Publier » → « Annonce publiée ».
- An error says what happened, then what to do. « Cette adresse est déjà utilisée. Connectez-vous, ou
  choisissez-en une autre. » Never a code or an English sentence: give each code of the API its sentence,
  under `errors` in the four catalogues (`apps/web/messages/<langue>/errors.json`, `packages/shared/src/refusals`).
- An empty page says what to do next. « Aucun élève pour l'instant. Importez votre liste, ou ajoutez
  le premier. »
- A failure is never shown as an empty list: « Aucune absence » must be true.
- Dates and hours in the language of the reader and in the time zone of the school.
- Every new text exists in French, English, Arabic and Spanish.

---

## 6. States

**Loading** — a skeleton in the shape of what comes, not a spinner in the middle. In a button: a
spinner, and the button is disabled.

**Error** — under the field for a form; on top of the page with « Réessayer » for a list.

**Success** — a toast that leaves after 6 s, and waits while the pointer or the focus is on it.
A failure told by a toast stays until it is closed or until the action succeeds. When a form is
open, the failure shows inside its dialog, and the form keeps what was typed.

---

## 7. Accessibility — WCAG 2.1 AA, on every page

- Text at 4.5:1, outline of a field at 3:1 (§2).
- Everything works with the keyboard; the focus is always visible. `<button>`, not `<div onClick>`.
- A button with an icon only has an `aria-label` (`accessibilityLabel` on mobile).
- Every field has a `<label>`; a placeholder is not one. Its error is tied to it (`aria-describedby`).
- A table that scrolls sideways can be reached with the keyboard (`tabIndex={0}` and a name).
- Nothing moves under `prefers-reduced-motion`.
- A film that loops has a button to stop it, and never starts by itself under `prefers-reduced-motion`.
- A picture beside a title that says the same thing is decorative (`alt=""`); one that stands alone is described.
- The page carries its language and its direction (`lang`, `dir`).

---

## 8. Speed

- Lighthouse on a phone ≥ 90 on `/`, `/login`, `/dashboard`.
- Lists are paginated by the server; a search asks the server, not the page already loaded.
- Pictures are resized before they are sent, and have a width and a height.
- A picture of Klasso is shipped at its final size (two widths on the site); a film weighs under 800 KB and downloads only when it plays.

---

## 9. Keeping this document true

A new layout (§4) or colour (§2) is described here in the same commit. This file says how things
**are**: no history, no plans.
