/** A timetable on a phone: one day at a time, in the eight tints of the design system. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

import { CATEGORY_TINTS } from '@ecole-saas/shared';
import { StyleSheet, type ViewStyle } from 'react-native';

import { ScheduleGrid, ThemeProvider, buildTheme, subjectTints } from '@klasso/ui-mobile';
import { DayLessons, type Lesson } from '@/components/timetable/day-lessons';
import { DayPills } from '@/components/timetable/day-pills';
import { firstDayToRead } from '@/components/timetable/week-timetable';
import '@/lib/i18n';
import { render } from '@/lib/test-utils/render';

const lesson = (id: string, dayOfWeek: number, start: string, subject: string): Lesson => ({
  id,
  dayOfWeek,
  periodStart: start,
  periodEnd: `${String(Number(start.slice(0, 2)) + 1).padStart(2, '0')}:00`,
  subject,
});

const WEEK = [
  lesson('a', 1, '08:00', 'Calcul'),
  lesson('b', 1, '09:00', 'Lecture'),
  lesson('c', 3, '08:00', 'Calcul'),
];

describe('the tint of a subject', () => {
  it('is one of the eight, given in the order of the week and never by its name', () => {
    const inFrench = subjectTints(WEEK);
    const inArabic = subjectTints(
      WEEK.map((each) => ({ ...each, subject: each.subject === 'Calcul' ? 'حساب' : 'قراءة' })),
    );

    expect(inFrench.get('Calcul')).toBe(CATEGORY_TINTS[0]);
    expect(inFrench.get('Lecture')).toBe(CATEGORY_TINTS[1]);
    expect(inArabic.get('حساب')).toBe(CATEGORY_TINTS[0]);
    expect(inArabic.get('قراءة')).toBe(CATEGORY_TINTS[1]);
  });

  it('comes back from the first after the eighth', () => {
    const many = Array.from({ length: 10 }, (_, rank) => lesson(`l${rank}`, 1, '08:00', `M${rank}`));
    const tints = subjectTints(many.map((each, rank) => ({ ...each, dayOfWeek: 1 + (rank % 5) })));

    expect(new Set(tints.values()).size).toBe(CATEGORY_TINTS.length);
  });
});

describe('the grid of the week', () => {
  it('fills the head of today with the colour of the school', async () => {
    const school = buildTheme('#0f172a');
    const { root } = await render(
      <ThemeProvider value={school}>
        <ScheduleGrid slots={WEEK} today={3} />
      </ThemeProvider>,
    );

    const filled = root
      .findAll((node) => typeof node.type === 'string')
      .map((node) => StyleSheet.flatten(node.props.style as ViewStyle)?.backgroundColor)
      .filter((color) => color === school.primary);
    expect(filled).toHaveLength(1);
  });

  it('writes an hour as the app asks', async () => {
    const screen = await render(<ScheduleGrid slots={WEEK} formatHour={() => '8 h'} />);

    expect(screen.shows('8 h')).toBe(true);
    expect(screen.shows('08:00')).toBe(false);
  });
});

describe('the day read on a phone', () => {
  it('opens on today when it has a lesson, else on the next day that has one', () => {
    const days = [1, 2, 3, 4, 5];

    expect(firstDayToRead(WEEK, days, 1)).toBe(1);
    expect(firstDayToRead(WEEK, days, 2)).toBe(3);
    expect(firstDayToRead(WEEK, days, 6)).toBe(1);
    expect(firstDayToRead([], days, 4)).toBe(4);
  });

  it('lists the lessons of the day with their hours, and says where the day is', async () => {
    const monday = WEEK.filter(({ dayOfWeek }) => dayOfWeek === 1);
    const screen = await render(
      <DayLessons lessons={monday} tints={subjectTints(WEEK)} now="09:10" />,
    );

    expect(screen.texts()).toEqual([
      '8 h',
      '9 h',
      'Calcul',
      'Maintenant : 9 h 10',
      '9 h',
      '10 h',
      'Lecture',
    ]);
  });

  it('says that a day has no lesson', async () => {
    const screen = await render(<DayLessons lessons={[]} tints={new Map()} now={null} />);

    expect(screen.shows('Aucun cours ce jour-là.')).toBe(true);
  });

  it('names each day in full for a screen reader, and says which one is today', async () => {
    const choose = jest.fn();
    const screen = await render(
      <DayPills days={[1, 2, 3]} chosen={1} today={2} onChoose={choose} />,
    );

    expect(screen.texts()).toEqual(['Lun', 'Mar', 'Mer']);
    await screen.press("Mardi : Aujourd'hui", 'tab');
    expect(choose).toHaveBeenCalledWith(2);
    expect(screen.byRole('tab', 'Lundi').props.accessibilityState).toMatchObject({
      selected: true,
    });
  });
});
