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

Design system V8 « Liaison » (ADR 0020). The whole rule, with its reasons, is
`design-system/klasso/MASTER.md`; the rule of one view is `design-system/klasso/pages/<view>.md`.
This section is the summary a developer needs.

### Colours

> **Where the values live:** `packages/shared/src/design-tokens.ts` (one set for both platforms),
> `apps/web/app/globals.css` + `tailwind.config.ts` (web), `packages/ui-mobile/src/tokens/colors.ts`
> (mobile). Tests fail when they drift apart, and when a text cannot be read on its background.

**One identity on the site and in the app, and one job per colour.**

| Job | Value | Web | Mobile |
|---|---|---|---|
| Page | paper `#F8F6F1` | `bg-page` | `semantic.page` |
| Card, field, sheet | white | `bg-card`, `bg-background` | `semantic.card` |
| Table header, tab track, skeleton | `#F1EEE6` | `bg-sunken`, `bg-muted` | `semantic.sunken` |
| Side menu, dark block, toast | night `#0F2A32` | `bg-night`, `text-on-night` | `semantic.night` |
| Text | ink `#14262E` | `text-foreground` | `semantic.text` |
| Hint, date | `#4A5A63` | `text-muted-foreground` | `semantic.textMuted` |
| Outline of a card / of a field | `#E5E0D5` / `#7B878C` | `border-hairline` / `border-control` | `semantic.hairline` / `semantic.control` |
| **What acts**: button, link, focus, chosen item | teal `#0B7375` | `bg-primary`, `text-primary` | `useTheme().primary`, `.primaryText` |
| Decoration: logo, pictures | coral `#F2683F` | `bg-spark` | `semantic.spark` |

- **Teal is the only colour a school replaces** (`Tenant.brand`, `brandOf`, `brand-style-tag.ts`,
  `buildTheme`). Never write it by its value: use `primary` on the site and `useTheme()` in the app.
- **Coral never acts**: not a button, not a link, not a state, not a counter.
- **A status has one of six meanings**, always with a shape and a word (`StatusChip`):

| Meaning | Web classes | Shape |
|---|---|---|
| Done | `text-positive`, `bg-positive-soft` | check |
| To watch | `text-caution`, `bg-caution-soft` | clock |
| Needs an action | `text-negative`, `bg-negative-soft` | triangle |
| Planned | `text-info`, `bg-info-soft` | « i » |
| Rest | `text-rest`, `bg-rest-soft` | moon |
| No follow-up | `text-neutral`, `bg-neutral-soft` | dash |

  Each also has `-dot` (dot, bar, gauge) and `-solid` with `-on-solid` (filled, rare). On mobile:
  `statusColors.<meaning>.{fg,bg,dot,solid,onSolid}`. Where each state of the database stands is
  `packages/shared/src/status-roles.ts` (`statusRoleOf(domain, value)`), checked against the schema.
- **A category is not a status** (a subject, a kind of activity, a diet): an icon and a word on the
  sunken background, or one of the eight pale tints `bg-category-1 … 8` (`CATEGORY_TINTS`) where
  things must be told apart, as in the timetable.
- **A mark out of 20 is written in ink.** A meal and a nap are quantities: never red.
- An unread counter is in the colour that acts: a message that is not read is not an error.
- Nothing is said by an opacity: « inactive » has its own colours.

Guard tests refuse, in what is converted, a colour outside these names
(`apps/web/lib/ui/converted/`, `apps/mobile/lib/test-utils/converted/`). The money pages (invoices,
payments, fees, till) are not converted yet: until they are, the names of V7 (`navy-*`, `ambre-*`,
`ink-*`, `paper-*`) and the colour families of Tailwind (`slate`, `green`, `red`…) stay as aliases of
the values above (`apps/web/lib/ui/palette-aliases.ts`). New code never uses them.

### Typography

| Use | Font | Size / line |
|---|---|---|
| Title of a page | Fraunces 600 | 30 / 38 on the site (24 / 32 under 640 px), 28 / 34 in the app |
| Title of a section, of a card | Public Sans 600 | 18 / 26, 16 / 24 |
| Text | Public Sans 400 | 16 / 24 (14 / 20 in a table) |
| Hint, date | Public Sans 400 | 14 / 20 |
| Chip, tab of the bottom bar | Public Sans 600 | 12 / 16 |

Fraunces writes the title of a page and nothing else (on the public site, the title of each
section too). Figures are tabular. Nothing a parent reads
is under 14 px; 12 px is for chips and tab labels. No label in capitals. Arabic: Markazi Text for
the title, IBM Plex Sans Arabic for the rest, no letter spacing. In the app every text goes through
`Text` of `@klasso/ui-mobile`, which sets the font; the Arabic faces are fetched only when the app is
in Arabic, along with the Latin ones when it starts so. The first page of a phone, which has the files
in the app, waits for them for a second at most; a browser does not wait. Until they are there, Arabic
is written with the font of the phone. What sets a family without `Text` (a field, the bar of a page)
asks `useFace`.

### Spacing, radii, shadows

4 px grid. The radius says what the object is: 6 px a mark (`rounded-sm`), 10 px a control
(`rounded-md`), 14 px a container (`rounded-lg`), 20 px what floats (`rounded-2xl`), full for a chip.
What lies on the page has a hairline and no shadow; a shadow says « I float » (`shadow-raised`,
`shadow-floating`, `shadow-modal`). Targets: 44 px on the site, 48 px in the app (the
language switcher of the public bar is 36 px: at 44 the bar does not fit). Logical sides only
(`ms-`, `pe-`, `marginStart`): Arabic mirrors by itself.

### Motion

Nothing moves by itself (one exception on the public site: its film rises once when the page
opens, and not under « reduce motion »). 120 ms for a press, 180 ms for what appears, 240 ms for a dialog or a sheet,
120 ms to leave (`duration-press|reveal|surface`). A skeleton shows after 150 ms
(`useDelayedFlag`). In the app, `haptic('selection')` when a state changes and `haptic('success')`
when a save succeeds. Nothing moves under « reduce motion ».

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
| Tabs, page title | `ui/tabs.tsx`, `ui/page-header.tsx` (the one head of a page) |
| A status | `ui/status-chip.tsx` (`StatusChip domain value`, or `role`) |
| A note, a warning, an error above a form | `ui/notice.tsx` (`Notice`) |
| A list to choose from | `ui/select.tsx` (`Select`) |
| A table | `ui/data-table.tsx` (`Table`, `Th`, `Tr href` or `onOpen`: the row opens, no « Voir » link) |
| A card, a plain surface | `ui/card.tsx` (`Card`, `Surface`): flat, with a hairline |
| The day of a child | `journal/day-thread.tsx` (`DayThread`) |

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
| Top of a screen, card, button | `ScreenHeader`, `Card`, `Button` (`loading`), `Fab` |
| A text, an icon | `Text` (variants and tones), `Icon` (one table of drawings) |
| What is pressed | `Tap` (answers the press on iPhone and Android), `Card onPress` |
| The day of a child | `components/school-life/day-thread.tsx` (`DayThread`) |
| A form | `FormSheet`, `FormField`, `Picker` |
| Nothing to show, loading failed | `EmptyState`, `ErrorState` |
| Loading | `Skeleton`, shown after 150 ms (`useDelayedFlag`) |
| Said it worked, or not | `useToast()`, `Notice`, `components/ui/refusal.tsx` |
| A status | `StatusChip` of `@klasso/ui-mobile` (`domain` + `value`, or `role`) |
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

**Loading** — a skeleton in the shape of what comes, not a spinner in the middle. In a button
(`loading`): a spinner in place of its words, which keep their width; the button keeps the focus and
answers neither a click nor Enter.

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
