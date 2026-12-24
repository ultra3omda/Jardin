/** What `lib/i18n/reading-side.web.ts` uses of react-native-web, which has no types. */
declare module 'react-native-web/dist/exports/StyleSheet/dom' {
  interface OrderedSheet {
    getTextContent(): string;
    /** The rules of a lower group come first, whenever they are written. */
    insert(rule: string, group: number): void;
  }
  export function createSheet(): OrderedSheet;
}
