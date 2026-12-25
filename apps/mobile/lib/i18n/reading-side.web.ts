import { createSheet } from 'react-native-web/dist/exports/StyleSheet/dom';

/**
 * In a browser each text takes the direction of its own letters. On an Arabic page, the name of a
 * child in Latin letters then left its picture for the other end of the card, and a number typed in
 * a field was far from its label. They still read from left to right, but start on the side the page
 * is read from, as on a phone.
 */
const SIDE = ':where(html[dir="rtl"]) [dir="auto"]{text-align:right;}';

/** An empty field has no letters to follow: its example reads in the direction of its own. */
const EXAMPLE = ':where(html[dir="rtl"]) ::placeholder{unicode-bidi:plaintext;}';

/** After the rule that every text has (1), before what a screen asks for (2 and more). */
const AFTER_EVERY_TEXT = 1.5;

for (const rule of [SIDE, EXAMPLE]) createSheet().insert(rule, AFTER_EVERY_TEXT);
