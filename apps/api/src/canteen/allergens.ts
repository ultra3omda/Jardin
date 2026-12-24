/**
 * Compares what was written about a pupil with what a dish contains. Both are
 * free text, so this points at dishes to check and never says that one is safe:
 * the allergies themselves are always shown next to the meal.
 */

export interface ServedDish {
  name: string;
  /** Allergens and ingredients typed in the catalogue, or the words of the menu. */
  contains: string[];
}

export interface AllergyWarning {
  dish: string;
  /** What the dish contains… */
  contains: string;
  /** …and what was written about the pupil. */
  allergy: string;
}

/**
 * Names of the same allergen, one line each: the fourteen that European labels
 * must declare, with the foods a canteen serves most.
 */
const SAME_ALLERGEN = [
  'gluten, blé, froment, seigle, orge, avoine, épeautre, farine, semoule, couscous, boulgour, pain, pizza, spaghetti, macaroni, cœliaque, غلوتين, قمح, سميد, كسكسي, خبز',
  'lait, lactose, laitier, laitière, laitage, fromage, yaourt, beurre, crème, béchamel, ricotta, mozzarella, حليب, لبن, جبن, زبدة',
  'œuf, omelette, mayonnaise, meringue, بيض',
  'arachide, cacahuète, cacahouète, فول سوداني, كاكاوية',
  'fruit coque, noix, noisette, amande, pistache, cajou, pécan, macadamia, مكسرات, لوز, جوز, بندق, فستق',
  'poisson, thon, sardine, saumon, merlan, merlu, cabillaud, anchois, dorade, daurade, سمك, حوت, تونة',
  'crustacé, crevette, crabe, homard, langouste, langoustine, جمبري, قمرون',
  'mollusque, moule, huître, calamar, poulpe, seiche, escargot',
  'soja, tofu, صويا, صوجا',
  'sésame, tahiné, tahini, halva, chamia, سمسم, جلجلان',
  'moutarde, خردل',
  'céleri, كرفس',
  'lupin, ترمس',
  'sulfite, bisulfite',
].map((line) => line.split(', ').map((name) => wordsOf(name).join(' ')));

/** Words that say nothing of what the pupil may not eat (singular, without accents). */
const SMALL_WORDS = new Set(
  (
    'a au aux avec d dan de des du en et la l le les ne ou par pour san sur un une من في ' +
    'eviter interdit interdite mange manger ' +
    'allergie allergique intolerance intolerant intolerante severe grave leger legere trace ' +
    'risque choc anaphylactique connu connue alimentaire tout toute tou produit base حساسية'
  ).split(' '),
);

const NO_ALLERGY = new Set('aucun aucune neant non pas ras rien signaler لا يوجد'.split(' '));

/** Words in the singular, without accents, case nor the Arabic article. */
function wordsOf(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/œ/g, 'oe')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .split(/[^\p{L}\p{N}]+/u)
    .map((word) => (word.length > 3 ? word.replace(/[sx]$/, '').replace(/^ال/, '') : word))
    .filter(Boolean);
}

const tellingWordsOf = (text: string): string[] =>
  wordsOf(text).filter((word) => !SMALL_WORDS.has(word));

/** True for an empty field, a dash, « Aucune allergie connue », « RAS »… */
export function saysNothing(text: string): boolean {
  return tellingWordsOf(text).every((word) => NO_ALLERGY.has(word));
}

interface Reading {
  /** Lines of `SAME_ALLERGEN` it names. */
  allergens: number[];
  /** The other words. */
  words: string[];
}

function read(text: string): Reading {
  const told = tellingWordsOf(text).filter((word) => !NO_ALLERGY.has(word));
  let rest = ` ${told.join(' ')} `;
  const allergens = SAME_ALLERGEN.flatMap((names, line) => {
    const named = names.filter((name) => rest.includes(` ${name} `));
    for (const name of named) rest = rest.replaceAll(` ${name} `, ' ');
    return named.length > 0 ? [line] : [];
  });
  return { allergens, words: rest.split(' ').filter(Boolean) };
}

const areAllIn = (words: string[], others: string[]): boolean =>
  words.length > 0 && words.every((word) => others.includes(word));

function nameTheSame(a: Reading, b: Reading): boolean {
  return (
    a.allergens.some((line) => b.allergens.includes(line)) ||
    areAllIn(a.words, b.words) ||
    areAllIn(b.words, a.words)
  );
}

/** « Arachides, lait et œufs » is three allergies. */
const allergiesIn = (text: string): string[] =>
  text.split(/\s*(?:[,;/\n•+|]|\bet\b|\bou\b)\s*/i).filter((part) => !saysNothing(part));

/** Reads the dishes of a day once, then tells for each pupil the ones to check. */
export function allergenWatch(dishes: ServedDish[]): (written: string[]) => AllergyWarning[] {
  const served = dishes.map(({ name, contains }) => ({
    name,
    contents: contains.map((text) => ({ text, reading: read(text) })),
  }));

  return (written) => {
    const warnings = new Map<string, AllergyWarning>();
    for (const allergy of written.flatMap(allergiesIn)) {
      const reading = read(allergy);
      for (const { name, contents } of served) {
        const found = contents.find((content) => nameTheSame(content.reading, reading));
        const key = `${name}|${tellingWordsOf(allergy).join(' ')}`;
        if (!found || warnings.has(key)) continue;
        warnings.set(key, { dish: name, contains: found.text, allergy });
      }
    }
    return [...warnings.values()];
  };
}
