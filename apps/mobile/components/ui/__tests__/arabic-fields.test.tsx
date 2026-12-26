/**
 * What writes without `Text` — a field, the bar of a page, a few lines of the screens that are not
 * converted — takes the Arabic faces through the same helper, `useFace`.
 */
jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('@/lib/api/messaging', () => ({
  useSendMessage: () => ({ send: jest.fn(), isSending: false, error: null }),
}));
jest.mock('@/lib/messaging/use-draft', () => ({
  useDraft: () => ({ text: '', write: jest.fn(), forget: jest.fn() }),
}));

import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import type { ReactElement } from 'react';
import { StyleSheet, type TextStyle } from 'react-native';

import { ArabicFacesProvider, FormField, useFace } from '@klasso/ui-mobile';
import { Composer } from '@/components/messages/composer';
import { NoticeLink } from '@/components/ui/notice';
import { pageHeader, usePageHeader } from '@/components/ui/page-header';
import { Refusal } from '@/components/ui/refusal';
import { Reserved } from '@/components/ui/reserved';
import { SearchField } from '@/components/ui/search-field';
import { render, type Screen } from '@/lib/test-utils/render';

/** The app is in Arabic and the files of its faces have arrived. */
const withArabicFaces = (page: ReactElement) => (
  <ArabicFacesProvider value>{page}</ArabicFacesProvider>
);

const typedStyle = (screen: Screen, label: string): TextStyle =>
  StyleSheet.flatten<TextStyle>(screen.field(label).props.style as TextStyle);

const lineStyle = (screen: Screen, text: string): TextStyle => {
  const [line] = screen.root.findAll(
    ({ type, children }) => (type as unknown) === 'Text' && children.includes(text),
  );
  return StyleSheet.flatten<TextStyle>(line!.props.style as TextStyle);
};

describe('the helper', () => {
  let face: ReturnType<typeof useFace>;
  function Probe({ text }: { text?: string }) {
    face = useFace('section', text);
    return null;
  }

  it('gives the Latin face in every other language, and while the Arabic files are not there', async () => {
    await render(<Probe text="رسالة جديدة" />);

    expect(face).toEqual({ fontFamily: 'PublicSans-SemiBold', fontSize: 18, lineHeight: 26 });
  });

  it('gives the Arabic face of the role to a text in Arabic letters', async () => {
    await render(withArabicFaces(<Probe text="رسالة جديدة" />));

    expect(face).toEqual({
      fontFamily: 'IBMPlexSansArabic-SemiBold',
      fontSize: 18,
      lineHeight: 33,
    });
  });

  it('leaves a text without an Arabic letter to the Latin face, as `Text` does', async () => {
    await render(withArabicFaces(<Probe text="Mme Ben Salah" />));

    expect(face.fontFamily).toBe('PublicSans-SemiBold');
  });

  it('gives the Arabic face to what is not written yet: it draws Latin letters too', async () => {
    await render(withArabicFaces(<Probe />));

    expect(face.fontFamily).toBe('IBMPlexSansArabic-SemiBold');
  });
});

describe('what is typed in a field', () => {
  const field = <FormField label="الاسم" value="" placeholder="اسم التلميذ" />;

  it('keeps the Latin face until the Arabic one is there', async () => {
    const screen = await render(field);

    expect(typedStyle(screen, 'الاسم')).toMatchObject({
      fontFamily: 'PublicSans-Regular',
      fontSize: 16,
    });
  });

  it('is written in IBM Plex Sans Arabic at the same size once it is there', async () => {
    const screen = await render(withArabicFaces(field));

    expect(typedStyle(screen, 'الاسم')).toMatchObject({
      fontFamily: 'IBMPlexSansArabic-Regular',
      fontSize: 16,
    });
    expect(typedStyle(screen, 'الاسم').lineHeight).toBeUndefined();
  });
});

describe('the search box above a list', () => {
  const box = <SearchField label="ابحث عن تلميذ" value="" onChange={jest.fn()} />;

  it('keeps the Latin face until the Arabic one is there', async () => {
    const screen = await render(box);

    expect(typedStyle(screen, 'ابحث عن تلميذ').fontFamily).toBe('PublicSans-Regular');
  });

  it('is written in IBM Plex Sans Arabic once it is there', async () => {
    const screen = await render(withArabicFaces(box));

    expect(typedStyle(screen, 'ابحث عن تلميذ')).toMatchObject({
      fontFamily: 'IBMPlexSansArabic-Regular',
      fontSize: 16,
    });
  });
});

describe('the message somebody writes', () => {
  const composer = <Composer conversationId="c1" onSend={jest.fn()} />;

  it('keeps the Latin face until the Arabic one is there', async () => {
    const screen = await render(composer);

    expect(typedStyle(screen, 'Écrire un message')).toMatchObject({
      fontFamily: 'PublicSans-Regular',
      fontSize: 16,
      lineHeight: 24,
    });
  });

  it('is written in IBM Plex Sans Arabic on the same line, which is the one of that face', async () => {
    const screen = await render(withArabicFaces(composer));

    expect(typedStyle(screen, 'Écrire un message')).toMatchObject({
      fontFamily: 'IBMPlexSansArabic-Regular',
      fontSize: 16,
      lineHeight: 24,
    });
  });
});

describe('the bar of a page', () => {
  it('writes its title in the Latin face until the Arabic one is there', () => {
    expect(pageHeader('رسالة جديدة', false).headerTitleStyle).toMatchObject({
      fontFamily: 'PublicSans-SemiBold',
      fontSize: 18,
    });
  });

  it('writes an Arabic title in IBM Plex Sans Arabic once it is there', () => {
    expect(pageHeader('رسالة جديدة', true).headerTitleStyle).toMatchObject({
      fontFamily: 'IBMPlexSansArabic-SemiBold',
      fontSize: 18,
    });
  });

  it('leaves a name in Latin letters to the Latin face', () => {
    expect(pageHeader('Mme Ben Salah', true).headerTitleStyle.fontFamily).toBe(
      'PublicSans-SemiBold',
    );
  });

  it('sets no line of its own: the bar of the phone centres its title', () => {
    expect(pageHeader('رسالة جديدة', true).headerTitleStyle).not.toHaveProperty('lineHeight');
  });

  it('follows the arrival of the faces in the layout of a section', async () => {
    let bar = pageHeader('', false);
    function Layout() {
      bar = usePageHeader()('رسالة جديدة');
      return null;
    }

    await render(<Layout />);
    expect(bar.headerTitleStyle.fontFamily).toBe('PublicSans-SemiBold');

    await render(withArabicFaces(<Layout />));
    expect(bar.headerTitleStyle.fontFamily).toBe('IBMPlexSansArabic-SemiBold');
  });

  it('is asked through the hook by every layout: a bar built without it would not follow', () => {
    const app = path.join(__dirname, '../../../app');
    const layouts = readdirSync(app, { recursive: true })
      .map(String)
      .filter((file) => file.endsWith('_layout.tsx'))
      .map((file) => readFileSync(path.join(app, file), 'utf8'))
      .filter((source) => /\bpageHeader\(/.test(source));

    expect(layouts.length).toBeGreaterThan(0);
    expect(layouts.filter((source) => !source.includes('= usePageHeader()'))).toEqual([]);
  });
});

describe('the lines of the screens that are not converted', () => {
  it.each([
    [
      'where a notice leads',
      <NoticeLink key="link" href="/" text="سجّل الدخول" />,
      'سجّل الدخول',
      'IBMPlexSansArabic-SemiBold',
    ],
    [
      'a refusal of the school',
      <Refusal key="refusal" error={new Error('القسم ممتلئ')} />,
      'القسم ممتلئ',
      'IBMPlexSansArabic-Regular',
    ],
    [
      'a screen for somebody else',
      <Reserved key="reserved" text="هذه الصفحة للإدارة" />,
      'هذه الصفحة للإدارة',
      'IBMPlexSansArabic-Regular',
    ],
  ] as const)(
    '%s is in the Arabic face once it is there',
    async (_what, line, text, fontFamily) => {
      const screen = await render(withArabicFaces(line));

      expect(lineStyle(screen, text).fontFamily).toBe(fontFamily);
    },
  );

  it.each([
    [
      'where a notice leads',
      <NoticeLink key="link" href="/" text="سجّل الدخول" />,
      'سجّل الدخول',
      'PublicSans-SemiBold',
    ],
    [
      'a refusal of the school',
      <Refusal key="refusal" error={new Error('القسم ممتلئ')} />,
      'القسم ممتلئ',
      'PublicSans-Regular',
    ],
    [
      'a screen for somebody else',
      <Reserved key="reserved" text="هذه الصفحة للإدارة" />,
      'هذه الصفحة للإدارة',
      'PublicSans-Regular',
    ],
  ] as const)('%s keeps its face until then', async (_what, line, text, fontFamily) => {
    const screen = await render(line);

    expect(lineStyle(screen, text).fontFamily).toBe(fontFamily);
  });
});

describe('a family set by hand', () => {
  /** Each one is known, with the reason why the Arabic faces do not reach it. */
  const LEFT_ALONE: Record<string, string> = {
    'packages/ui-mobile/src/components/Fab.tsx': 'being rewritten with the icons',
    'apps/mobile/app/(app)/parent/payments.tsx': 'invoices and payments wait for their own wave',
    'apps/mobile/components/grades/mark-line.tsx': 'a mark is made of figures only',
  };
  const ROOT = path.join(__dirname, '../../../../..');
  const FOLDERS = [
    'apps/mobile/app',
    'apps/mobile/components',
    'packages/ui-mobile/src/components',
  ];

  const sources = FOLDERS.flatMap((folder) =>
    readdirSync(path.join(ROOT, folder), { recursive: true })
      .map((file) => `${folder}/${String(file).replace(/\\/g, '/')}`)
      .filter((file) => /\.tsx?$/.test(file) && !file.includes('__tests__')),
  );

  it('goes through `useFace`, which knows the Arabic faces', () => {
    const byHand = sources.filter((file) => {
      const source = readFileSync(path.join(ROOT, file), 'utf8');
      // `textVariants` carries the Latin family: spread in a style, it sets it by hand too.
      return /fontFamily|textVariants/.test(source) && !/useFace\(|faceFor\(/.test(source);
    });

    expect(byHand.sort()).toEqual(Object.keys(LEFT_ALONE).sort());
  });
});
