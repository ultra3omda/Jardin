# ADR 0025 — The pay is computed from dated legal values, by a pure engine

**Status:** Accepted for the engine; its use on a real payslip waits for the accountant of the owner
**Date:** 2027-01-01
**Design:** `docs/superpowers/specs/2027-01-01-paie-rh-conformes-design.md` (§4, §6)

## Context

A payslip in Klasso is a base salary and lines typed by hand. Social contributions, income tax and the
solidarity contribution are left to the school, so a payslip can be wrong in law while it looks right.

The law moves by dates, and not by the same one: on 1 January 2027 the minimum wage changes for the
months worked from then on, and the solidarity contribution for what is paid from then on. December
2026 paid in January 2027 takes the old minimum wage and the new contribution.

No official text could be opened while the values were gathered. They come from extracts, searched twice.

## Decision

- **Values are dated, never constants.** Each one carries its day, what chooses it (the month of the pay
  or the day of the payment), its text, its source and its status: confirmed by a second search, or still
  to confirm. A file per date holds what changes that day; the first holds the whole state of the law.
- **The engine is pure.** `computePayslip` reads neither the clock nor the database. It is given the month,
  the day of the payment, the legal values, the employer, the employee and the pay, and gives back each
  line with its base, its rate and its amount. It lives in `packages/shared/src/payroll/`.
- **Amounts are whole millimes, rates whole ten-thousandths.** No product is made with decimals. An amount
  is rounded when it becomes a line, and a total is a sum of lines: what is printed adds up.
- **Lines are codes.** The engine writes no word: the four languages belong to what shows the payslip.
- **The rules have a version** (`RULES_VERSION`). A value cannot change without a new one: a test keeps
  the values of each version. An issued payslip will keep the version that computed it.
- **It refuses rather than guesses.** A month before January 2026, a deduction that lowers the bases and
  an unreadable amount are errors. A missing work accident rate is reported, never replaced.
- **The accountant signs a table that the code must match**: `docs/payroll/table-a-valider.md`, compared
  with the values by a test.

## Consequences

- No payslip comes from the engine yet. Only the simulator of the direction calls it, through the API
  (`POST /hr/payslip-simulations`): it keeps nothing, and lets the accountant compare. The engine is
  connected with the legal payslip (wave V3), which needs a migration and the signature of the accountant.
- A new finance law or decree is a new file, a new version, new lines in the table and a new signature.
- Overtime, absences, the supplementary pension, aid paid by the State, apprentices, non-residents and
  the settlement at the end of the year are not computed.
- Where no text was found (rounding, an incomplete year, the order of the children), the engine follows
  a convention that the table lists.
