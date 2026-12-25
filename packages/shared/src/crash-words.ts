/** Enough to recognise an error. */
export const MAX_CRASH_WORDS = 300;

/** `firstName`, `pupil.lastName`: a person's name has a capital, a space or an accent. */
const CODE_NAME = /^[a-z_$][\w$]*(?:\.[\w$]+)*$/;
/**
 * A mark that follows a letter, as in « can't », opens nothing. Otherwise, all there is up to the
 * next one. Looking behind would say it in fewer words, but an iPhone from before iOS 16.4 then
 * refuses the whole app.
 */
const QUOTED = /\w["'`]|(["'`])(.*?)\1(?!\w)/gs;
/** React Native tells which text it met outside of a <Text>. */
const LOOSE_TEXT = /(text node: ).*?(?=\. A text node|$)/gis;

/**
 * The words of an error met while a screen was drawn, without the text of the
 * page they may quote: they leave the phone for whoever maintains Klasso.
 */
export function crashWords(message: string): string {
  return message
    .replace(LOOSE_TEXT, '$1…')
    .replace(QUOTED, (words, mark: string | undefined, quoted: string) =>
      mark === undefined || CODE_NAME.test(quoted) ? words : `${mark}…${mark}`,
    )
    .slice(0, MAX_CRASH_WORDS);
}
