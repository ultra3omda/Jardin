# ADR 0018 — Money: one place says each amount

**Status:** Accepted
**Date:** 2026-12-25
**Wave:** Improvement, finances

## Context

What a family owed was written in several places: the state of an invoice, the
state of its instalments, the state of the fee, the lines of the till. Each
screen changed one of them and trusted the others. Two payments recorded at the
same moment, or an invoice cancelled in one place only, left them in
disagreement, and a family that had paid was still asked for money.

## Decision

**What is owed is computed, not kept.**

- An invoice comes to the sum of its lines, to the millime (`createInvoices`).
  The first ones were kept without any: their title stands for the only one, on
  their page as on paper (`linesOf`). The state of an invoice follows its payments
  (`invoiceStateOf`). "Late" is never stored: it depends on the day it is at the
  school.
- An instalment follows the invoice it is on (`duesOf`). What was received on a
  partly paid invoice settles its instalments from the oldest to the latest. An
  invoice written by hand is on none and settles none: its form says so of a
  pupil who has some to invoice.
- Every invoice and every instalment that is shown, printed or reminded starts
  from these two functions. The totals, and the filters of the list of invoices,
  do not: they are computed by the database, where the rule of `invoiceStateOf`
  is written a second time (`invoice-figures.ts`, `invoice-queries.ts`). Whoever
  changes one changes the other: `invoice-one-rule.e2e-spec.ts` compares both on
  the same invoices, drawn at random.

**Everything that must agree changes in one transaction, under locks taken in one
order:** the invoices by id, then the till of the school, then the fees by id.
An expense comes before the till as an invoice does, and the counter of the
numbers comes last. Whoever comes second waits, reads again, and is refused if it
no longer makes sense. Nobody waits in a circle.

**Money is entered once.** A payment never exceeds what is left to pay. The same
amount by the same means within ten seconds is a second click, and is refused as
such (`DUPLICATE_PAYMENT`). After a cut, the screen reads the invoice again
instead of sending again. A browser that lost the answer does send again by
itself: the refusal says which payment is there already, and the screen shows that
one as received, counted once. When the screen knew that one before, somebody is
entering a second payment of the same amount: it is refused, and said to be.

**A payment is undone, never edited.** It is taken back with a reason, an expense
by the direction only, and an invoice cannot be cancelled while it holds a
payment. The journal keeps who, when and how much. If the till was closed
meanwhile, the cash comes back in the open one.

**What moves no money can be corrected**, and the journal keeps what it was: the
category, the day and the supplier of an expense, but neither its amount nor its
means, with which the till was counted; the due day of an invoice, but neither
its lines nor its total; the amount of a fee, for what is not invoiced yet.

**An invoice has a number**, `2026-000123`, one series for each school and
calendar year. The counter is a row locked until the end of the transaction: no
number is given twice, and none is lost when an invoice is not written in the
end. A cancelled invoice keeps its number.

**Nothing leaves by itself.** A family is reminded when the direction asks for it,
once for each child in 24 hours, and only for what is late and unpaid. The 24
hours start with a reminder that got to a parent: a family that nothing gets to
can be reminded as soon as its address is corrected, and reads each instalment
once in its app until then.

**A subscription starts when the bank says that the order is paid**, asked for by
the API. What the browser brings back is never believed.

## Alternatives

- Keeping the balance on the invoice: quicker to read, but a second truth, which
  is what had to be repaired.
- A key sent with each payment, to recognise the same request whenever it comes
  back: stronger than ten seconds, but the applications already installed do not
  send one. It can still be added.
- A PostgreSQL sequence for the numbers: one for each school to create, and a gap
  each time a transaction is given up.

## Consequences

- Any new write goes through `lockInvoice`, `till.ts`, `lockAssignments`,
  `createInvoices` and `cancelInvoice`, never through the tables directly, and
  takes the locks in the order above. One that took the fees before the till
  would stop somebody who is recording a payment in cash.
- The migration `20261224100000_invoice_numbers` numbers the invoices that exist
  and brings their states back in line with their payments. It changes no amount.
- This is not yet an invoice in the legal sense: fiscal stamp, credit notes and
  VAT wait for the answers of an accountant.
