# Font of the PDF documents

`KlassoArabic-*.ttf` writes any text that holds Arabic on report cards, invoices
and activity reports. The built-in fonts of a PDF have no Arabic letter.

It is IBM Plex Sans Arabic 1.101 under another name: its licence (`OFL.txt`)
keeps the name "Plex" for the original. `build-fonts.py` makes it from the files
Google Fonts serves to the site, found in `apps/web/.next/static/media` after a
build (the `@font-face` rules of the CSS tell which is which).

What differs from the original:

- Arabic, Latin and accented Latin sit in one file. `@react-pdf` draws the wrong
  letters when a line changes font in the middle of right-to-left text.
- No rule draws several letters as one glyph. `@react-pdf` loses the second
  lam-alef of a line, and repeats one next to a number: a pupil's name would be
  misspelled. `src/common/pdf/arabic-text.ts` writes that ligature itself.
- The zero-width joiner, which that file uses, has an empty glyph.
