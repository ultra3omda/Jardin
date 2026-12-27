import i18n from '@/lib/i18n';

import { hourText, weekdayIn } from '../hours';

afterEach(() => i18n.changeLanguage('fr'));

describe('an hour of the timetable', () => {
  it.each([
    ['08:00', '8 h'],
    ['08:30', '8 h 30'],
    ['14:05', '14 h 05'],
  ])('%s reads « %s » in French', (clock, text) => {
    expect(hourText(clock)).toBe(text);
  });

  it.each(['en', 'es', 'ar'])('stays as the clock shows it in %s', async (language) => {
    await i18n.changeLanguage(language);

    expect(hourText('08:30')).toBe('08:30');
  });
});

describe('the day of the week', () => {
  it('is the one of the school, wherever the phone is', () => {
    // Half past midnight on Monday in Tunis, still Sunday evening in universal time.
    const at = new Date('2026-03-15T23:30:00.000Z');

    expect(weekdayIn('Africa/Tunis', at)).toBe(1);
    expect(weekdayIn('UTC', at)).toBe(7);
  });
});
