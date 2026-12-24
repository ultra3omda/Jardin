import { createSheet } from 'react-native-web/dist/exports/StyleSheet/dom';

/**
 * In a browser each text takes the direction of its own letters. On an Arabic page, the name of a
 * child in Latin letters then left its picture for the other end of the card. It still reads from
 * left to right, but starts on the side the page is read from, as on a phone.
 */
const SIDE = ':where(html[dir="rtl"]) :where(:not(input,textarea))[dir="auto"]{text-align:right;}';

/** After the rule that every text has (1), before what a screen asks for (2 and more). */
const AFTER_EVERY_TEXT = 1.5;

createSheet().insert(SIDE, AFTER_EVERY_TEXT);
