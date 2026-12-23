import { describe, expect, it } from 'vitest';

import { allergenWatch, saysNothing } from './allergens';

const warnings = (allergy: string, content: string) =>
  allergenWatch([{ name: 'Plat du jour', contains: [content] }])([allergy]);

describe('allergenWatch', () => {
  it.each([
    ['Arachides', 'arachide'],
    ['ALLERGIE SÉVÈRE AUX ARACHIDES (choc)', 'Arachides'],
    ['Cacahuètes', 'arachide'],
    ['Œufs', 'oeuf'],
    ['œuf', 'Omelette aux herbes'],
    ['Intolérance au lactose', 'lait'],
    ['Fruits à coque', 'Noisettes'],
    ['Allergique aux noix de cajou', 'fruits à coque'],
    ['Gluten', 'semoule'],
    ['Poisson', 'Salade de thon'],
    ['Fraise', 'fraises'],
    ['Fruits rouges', 'Coulis de fruits rouges'],
    ['Pas de porc', 'Rôti de porc'],
    ['Sans gluten', 'Couscous'],
    ['Ne mange pas de viande rouge', 'viande rouge'],
    ['فول سوداني', 'فول سوداني'],
    ['حليب', 'الحليب'],
    ['حساسية من الحليب', 'lait'],
  ])('warns that a pupil with "%s" is served "%s"', (allergy, content) => {
    expect(warnings(allergy, content)).toEqual([
      { dish: 'Plat du jour', contains: content, allergy },
    ]);
  });

  it.each([
    ['Fruits à coque', 'Fruits de saison'],
    ['Arachides', 'semoule'],
    ['Lait', 'laitue'],
    ['Œufs', 'bœuf'],
    ['Pollen, poils de chat', 'poulet'],
    ['Aucune allergie connue', 'lait'],
    ['', 'lait'],
    ['Allergie alimentaire', 'Repas'],
  ])('says nothing of a pupil with "%s" who is served "%s"', (allergy, content) => {
    expect(warnings(allergy, content)).toEqual([]);
  });

  it('names each allergy of a list and each dish concerned', () => {
    const watch = allergenWatch([
      { name: 'Couscous', contains: ['gluten', 'pois chiches'] },
      { name: 'Crème caramel', contains: ['lait', 'œufs'] },
    ]);

    expect(watch(['Lactose, œufs et kiwi', 'gluten'])).toEqual([
      { dish: 'Crème caramel', contains: 'lait', allergy: 'Lactose' },
      { dish: 'Crème caramel', contains: 'œufs', allergy: 'œufs' },
      { dish: 'Couscous', contains: 'gluten', allergy: 'gluten' },
    ]);
  });

  it('warns once of an allergy written in two places, and of a dish named twice', () => {
    const watch = allergenWatch([
      { name: 'Couscous', contains: ['gluten', 'semoule'] },
      { name: 'Couscous', contains: ['Couscous'] },
    ]);

    expect(watch(['Gluten', 'allergie au gluten'])).toEqual([
      { dish: 'Couscous', contains: 'gluten', allergy: 'Gluten' },
    ]);
  });
});

describe('saysNothing', () => {
  it.each(['', '  ', '-', 'Aucune', 'aucune allergie connue', 'Néant', 'RAS', 'Rien à signaler'])(
    'is true for "%s"',
    (text) => {
      expect(saysNothing(text)).toBe(true);
    },
  );

  it.each(['Arachides', 'Aucune sauf le lait', 'Asthme'])('is false for "%s"', (text) => {
    expect(saysNothing(text)).toBe(false);
  });
});
