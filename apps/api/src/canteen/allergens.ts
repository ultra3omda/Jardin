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
  'gluten, blé, froment, seigle, orge, avoine, épeautre, farine, semoule, couscous, boulgour, frik, pain, sandwich, pizza, pâte, spaghetti, macaroni, nouille, vermicelle, lasagne, brik, biscuit, gâteau, crêpe, cœliaque, wheat, rye, barley, oat, spelt, flour, semolina, bread, pasta, noodle, cake, cookie, trigo, centeno, cebada, avena, espelta, harina, sémola, cuscús, pan, fideo, espagueti, macarrón, macarrones, galleta, bizcocho, غلوتين, جلوتين, قمح, شعير, دقيق, فرينة, سميد, كسكسي, كسكس, برغل, فريك, خبز, بيتزا, مقرونة, مكرونة, معكرونة, سباغيتي, بريك, بسكويت, كعك',
  'lait, lactose, laitier, laitière, laitage, fromage, yaourt, beurre, crème, béchamel, ricotta, mozzarella, flan, glace, milk, dairy, cheese, yogurt, yoghurt, butter, cream, leche, lácteo, láctea, lactosa, queso, yogur, mantequilla, nata, crema, helado, حليب, لاكتوز, لكتوز, لبن, ألبان, رايب, ياغرت, ياغورت, زبادي, جبن, جبنة, أجبان, زبدة, كريمة, قشطة, بشاميل',
  'œuf, omelette, mayonnaise, meringue, flan, crêpe, quiche, brik, ojja, egg, huevo, tortilla, mayonesa, بيض, بيضة, عظم, عظمة, مايونيز, عجة, بريك',
  'arachide, cacahuète, cacahouète, peanut, maní, فول سوداني, كاكاوية, كاكاويه, كاكويت',
  'fruit coque, fruit sec, noix, noisette, amande, pistache, cajou, pécan, macadamia, nougat, praliné, nut, walnut, hazelnut, almond, pistachio, cashew, fruto seco, nuez, nueces, avellana, almendra, pistacho, anacardo, مكسرات, فواكه جافة, لوز, جوز, بندق, بوفريوة, فستق, كاجو',
  'poisson, thon, sardine, saumon, merlan, merlu, cabillaud, anchois, dorade, daurade, maquereau, fish, tuna, salmon, cod, hake, anchovy, anchovies, mackerel, pescado, atún, sardina, salmón, merluza, bacalao, anchoa, caballa, سمك, أسماك, حوت, تونة, تن, سردين, سردينة, سلمون',
  'crustacé, crevette, crabe, homard, langouste, langoustine, fruit mer, crustacean, shrimp, prawn, crab, lobster, shellfish, seafood, crustáceo, gamba, camarón, camarones, langostino, cangrejo, langosta, marisco, قشريات, جمبري, قمرون, كروفات, غلال بحر, فواكه بحر',
  'mollusque, moule, huître, calamar, poulpe, seiche, escargot, fruit mer, mollusc, mussel, oyster, squid, octopus, snail, shellfish, seafood, molusco, mejillón, mejillones, ostra, pulpo, sepia, caracol, marisco, حبار, كلمار, سبيا, قرنيط, أخطبوط, محار, غلال بحر, فواكه بحر',
  'soja, tofu, soy, soya, soybean, صويا, صوجا',
  'sésame, tahiné, sesame, hummus, sésamo, tahini, houmous, halva, chamia, سمسم, جلجلان, طحينة, شامية',
  'moutarde, mustard, mostaza, خردل',
  'céleri, celery, apio, كرفس, كلافس',
  'lupin, altramuz, ترمس',
  'sulfite, bisulfite, sulphite, sulfito',
].map((line) => line.split(', ').map((name) => lettersOf(name).map(inTheSingular)));

/** Words that say nothing of what the pupil may not eat (singular, without accents). */
const SMALL_WORDS = new Set(
  lettersOf(
    'a au aux avec d dan de des du en et la l le les ne ou par pour san sur un une ' +
      'eviter interdit interdite mange manger ' +
      'allergie allergique intolerance intolerant intolerante severe grave leger legere trace ' +
      'risque choc anaphylactique connu connue alimentaire tout toute tou produit base ' +
      'the an and any or of to for from with without all avoid eat cannot can food product ' +
      'allergy allergic intolerance intolerant severe mild trace known ' +
      'el los las del al con sin para por y o una uno todo toda evitar come comer puede ' +
      'alergia alergico alergica intolerancia leve conocida conocido alimento producto derivado ' +
      'من في على ضد مع أو دون بدون أي كل جميع لديه لديها عنده عندها ' +
      'حساسية حساس حساسة تحسس شديد شديدة حادة مفرطة خفيفة بسيطة غذائية ' +
      'منتجات مشتقات مشتقاته مشتقاتها أنواع يأكل تأكل يتناول تتناول ممنوع ممنوعة يمنع تجنب',
  ),
);

const NO_ALLERGY = new Set(
  lettersOf(
    'aucun aucune neant non pas ras rien signaler no not none nothing ningun ninguna ninguno nada ' +
      'لا ليس ليست يوجد توجد شيء',
  ),
);

/** Small words that also deny what follows: « sans allergie connue ». */
const WITHOUT = new Set(lettersOf('sans without sin بدون دون').map(inTheSingular));

/** Words as they are typed, without accents nor case. Arabic writes some letters in two ways. */
function lettersOf(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/œ/g, 'oe')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/ـ/g, '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
}

function inTheSingular(word: string): string {
  return word.length > 3 ? word.replace(/[sx]$/, '') : word;
}

/** The ways to read one word of a text. */
type Word = readonly string[];

/**
 * Arabic writes « and », « with », « for » and « the » as the first letters of the word that
 * follows. Some of them may also be its own: every reading is kept.
 */
function readingsOf(word: string): Word {
  if (!/^[\u0621-\u064a]/.test(word)) return [inTheSingular(word)];
  const alone = word.startsWith('و') ? [word, word.slice(1)] : [word];
  return alone
    .flatMap((one) => [
      one,
      ...(one.startsWith('ال') ? [one.slice(2)] : []),
      ...(one.startsWith('بال') ? [one.slice(3)] : []),
      ...(one.startsWith('لل') ? [one.slice(1), one.slice(2)] : []),
    ])
    .filter((reading) => reading.length > 1);
}

const isOneOf = (names: ReadonlySet<string>, word: Word): boolean =>
  word.some((reading) => names.has(reading));

const wordsOf = (text: string): Word[] =>
  lettersOf(text)
    .map(readingsOf)
    .filter((word) => word.length > 0);

const tellingWordsOf = (text: string): Word[] =>
  wordsOf(text).filter((word) => !isOneOf(SMALL_WORDS, word));

/**
 * True for an empty field, a dash, « Aucune allergie connue », « RAS »… but not for
 * « Allergie sévère »: there is one, even if nobody wrote to what.
 */
export function saysNothing(text: string): boolean {
  const words = wordsOf(text);
  const isDenied = words.some((word) => isOneOf(NO_ALLERGY, word) || isOneOf(WITHOUT, word));
  return (
    words.length === 0 ||
    (isDenied && tellingWordsOf(text).every((word) => isOneOf(NO_ALLERGY, word)))
  );
}

interface Reading {
  /** Lines of `SAME_ALLERGEN` it names. */
  allergens: number[];
  /** The other words. */
  words: readonly Word[];
}

/** The words that are left once a name is taken out; the same list when it is not there. */
function without(words: readonly Word[], name: readonly string[]): readonly Word[] {
  const at = words.findIndex((_, start) =>
    name.every((part, index) => words[start + index]?.includes(part)),
  );
  return at < 0 ? words : without([...words.slice(0, at), ...words.slice(at + name.length)], name);
}

function read(text: string): Reading {
  const told = tellingWordsOf(text).filter((word) => !isOneOf(NO_ALLERGY, word));
  return {
    allergens: SAME_ALLERGEN.flatMap((names, line) =>
      names.some((name) => without(told, name) !== told) ? [line] : [],
    ),
    words: SAME_ALLERGEN.flat().reduce(without, told as readonly Word[]),
  };
}

const areAllIn = (words: readonly Word[], others: readonly Word[]): boolean =>
  words.length > 0 &&
  words.every((word) => others.some((other) => other.some((reading) => word.includes(reading))));

function nameTheSame(a: Reading, b: Reading): boolean {
  return (
    a.allergens.some((line) => b.allergens.includes(line)) ||
    areAllIn(a.words, b.words) ||
    areAllIn(b.words, a.words)
  );
}

/** « Arachides, lait et œufs » is three allergies. */
const allergiesIn = (text: string): string[] =>
  text
    .split(/\s*(?:[,;/\n•+|،؛]|\b(?:et|ou|and|or)\b|\s(?:y|o|أو)\s)\s*/i)
    .filter((part) => !saysNothing(part));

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
