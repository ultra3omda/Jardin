# ADR 0023 — In the management pages, a line is read before it is acted upon

**Status:** Accepted
**Date:** 2026-12-27
**Extends:** ADR 0020 (V8 « Liaison »), ADR 0022 (the first screens of a school)

## Context

The first screens of a school had been redrawn; the pages behind them had not. Seen by a director
who opens twenty of them in a day, they shared the same faults:

- « Modifier » and « Supprimer » were written on every line. A list of fifteen assessments held
  thirty buttons, and the eye read the buttons before the names.
- On a page made of tabs, the tabs stood above the title, so the title changed with each tab.
- The menu of Finance listed nine entries in one column, and the canteen four entries of its own.
- On a phone, tables were wider than the screen: what can be done with a line was out of sight.
- A class was a line of a table, with no way to the roll call or to the marks of that class.
- The page of a pupil was one long column, with a dash for everything nobody had filled in, and
  what matters in an emergency at its end.

## Decision

- **One menu a line.** What can be done with a line stands behind one button, `⋯`, called
  « Actions : {name} » (`RowMenu`, and `EditMenu` for what is corrected or deleted). What takes
  something away comes last, in red, under a line. **An action done every day keeps a button of
  its own**: « Encaisser », « Écrire », the roll call.
- **The title of a page stands above its tabs** and does not change with them. A tab has a title
  of the second level (`PagePartProvider`).
- **A long menu is cut by subject** (« Familles », « Caisse et dépenses »), and pages about one
  thing share one entry: the canteen has one, its five pages are links under its title
  (`LinkTabs`), each with the address it always had.
- **On a phone, a table keeps what names the line, one thing that matters today, and its menu.**
  The other columns (`WIDE_ONLY`) are written under the name (`UnderName`). Nothing is lost, and
  the menu is always on the screen.
- **A class is a card** that leads to what is done for it every day. The address of a page may ask
  for a class (`?class=`); it is only followed if the person may choose that class.
- **The page of a pupil starts with their health**, then whom to call. What nobody filled in is
  named in one line.

## Consequences

- One click more to correct or delete. These are rare; reading the list is not.
- Tests reach an action through `lib/test-utils/row-menu.ts` (`inMenu`, `named`).
- Texts under a name are in the page twice, one of them hidden by the width of the screen: a test
  that looks for such a text must say in which cell.
- The pages about money changed in what they show, not in what they do: same amounts, same
  requests, same confirmations.
- No address was removed.
