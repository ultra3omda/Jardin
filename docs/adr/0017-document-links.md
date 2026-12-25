# ADR 0017 — Documents opened by a link

**Status:** Accepted
**Date:** 2026-12-24
**Wave:** Improvement, wave 2

## Context

Report cards and activity reports are PDFs that the API makes on demand, for
somebody signed in. The web app fetches them with the access token and saves
them. A phone cannot: the app has no PDF reader and no way to write a file, so
parents were sent back to the website for their children's report cards.

The browser of the phone can show a PDF, but the app can only give it an
address, never a header with the token.

## Decision

`POST /api/document-links { path }` answers the address of one PDF with a link:
`/api/bulletins/<pupil>/<term>/pdf?link=<token>`. The app adds the address of the
API and hands it over to the browser.

- **One document, two minutes.** The token holds the path and the id of its
  owner, nothing else. It opens no other address.
- **A key of its own**, derived from `JWT_ACCESS_SECRET`. A link is worth nothing
  as a session, and an access token in an address opens nothing. No check has to
  tell them apart: the signature does.
- **Only where the route says so**, with `@OpenedByLink()`. Everywhere else the
  parameter is ignored.
- **No shortcut.** The owner of the link is read from the database at each
  opening, then goes through the same guards as anybody: closed account, role,
  school, own children, count of requests. Asking for a link to a document one
  may not read answers a link that opens nothing.
- **Nothing left behind.** `Cache-Control: private, no-store` on the document; the
  logs keep the path without its parameters.
- **A page, not JSON, once it is over**, in the language of the browser: phones
  load again the pages they had put aside.

## Alternatives

- `expo-file-system` + `expo-sharing`, to save the file and open it from the app:
  two native modules, hence a new version of the app in both stores for each fix.
  Still possible later without changing the API.
- Storing each PDF on R2 behind a signed address: it would keep copies of report
  cards that then have to be erased with the pupil.
- The access token in the address: it opens everything for fifteen minutes and
  stays in the history of the browser.

## Consequences

- To make another PDF available on a phone: `@OpenedByLink()` on its route, which
  must return a `StreamableFile`, then `openDocument(path, name)` in the app.
- Whoever receives the address within two minutes sees the document, as if they
  had been sent the file.
