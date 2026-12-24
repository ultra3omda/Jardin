/** What every page is made of, read by somebody who chose Arabic. */
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { BulkActionBar } from '@/components/crud/bulk-action-bar';
import { ChoicesNotLoaded } from '@/components/crud/choices-not-loaded';
import { DeleteDialog } from '@/components/crud/delete-dialog';
import { DetailPage } from '@/components/crud/detail-page';
import { FormField, FormPage, FormSection } from '@/components/crud/form-page';
import { ListPagination } from '@/components/crud/list-pagination';
import { MediaField } from '@/components/crud/media-field';
import { SearchableList } from '@/components/crud/searchable-list';
import { ComboPicker } from '@/components/pickers/combo-picker';
import { StudentPicker } from '@/components/pickers/student-picker';
import { RelationOptions } from '@/components/students/relation-options';
import { ClassFilter, StudentSearch } from '@/components/students/student-filters';
import { StudentMultiSelect } from '@/components/students/student-multi-select';
import { ColorInput } from '@/components/ui/color-input';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { ErrorRetry } from '@/components/ui/error-retry';
import { KpiSkeleton } from '@/components/ui/kpi-skeleton';
import { Modal } from '@/components/ui/modal';
import { TableSkeleton } from '@/components/ui/table-skeleton';
import { Toaster } from '@/components/ui/toaster';
import {
  closeSchool,
  fakeSchoolApi,
  pupil,
  refuse,
  signIn,
} from '@/lib/api/__tests__/fake-school-api';
import { renderScreen } from '@/lib/api/__tests__/render-screen';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { latinWords, MESSAGES } from '@/lib/test-utils/in-locale';
import { useToastStore } from '@/lib/ui/use-toast';

vi.mock('@/i18n/routing', () => ({
  Link: ({ children, href }: { children: ReactElement; href: string }) => (
    <a href={href}>{children}</a>
  ),
}));

const { common, fields } = MESSAGES.ar;
const nothing = () => undefined;

function open(element: ReactElement): HTMLElement {
  return renderScreen(element, 'ar').container;
}

/** A list with two pages, where « سلمى » was searched for. */
const LIST = {
  items: [],
  total: 0,
  page: 1,
  pageSize: 10,
  typed: 'سلمى',
  search: 'سلمى',
  isLoading: false,
  isError: false,
  isStale: false,
  onType: nothing,
  onPage: nothing,
  refetch: nothing,
};

const PHOTOS = [
  { kind: 'PHOTO' as const, url: 'https://files.test/1.jpg' },
  { kind: 'VIDEO' as const, url: 'https://files.test/2.mp4' },
];

beforeEach(() => signIn('SCHOOL_ADMIN'));
afterEach(() => {
  closeSchool();
  cleanup();
  useToastStore.getState().clear();
});

describe('in Arabic', () => {
  it.each<[string, ReactElement]>([
    [
      'a question',
      <ConfirmDialog key="" open title="حذف؟" onConfirm={nothing} onCancel={nothing} />,
    ],
    [
      'a question being answered',
      <ConfirmDialog key="" open loading title="حذف؟" onConfirm={nothing} onCancel={nothing} />,
    ],
    [
      'a window',
      <Modal key="" open title="قسم جديد" onClose={nothing}>
        …
      </Modal>,
    ],
    ['a failure', <ErrorRetry key="" onRetry={nothing} />],
    ['a list being loaded', <TableSkeleton key="" />],
    ['figures being loaded', <KpiSkeleton key="" />],
    ['a colour', <ColorInput key="" value="#0b7375" onChange={nothing} />],
    ['a named colour', <ColorInput key="" label="اللون" value="#0b7375" onChange={nothing} />],
    [
      'the pages of a list',
      <ListPagination
        key=""
        page={2}
        pageSize={10}
        total={35}
        counted="35 واجبًا"
        onPage={nothing}
      />,
    ],
    [
      'a search without result',
      <SearchableList
        key=""
        list={LIST as never}
        title="الواجبات"
        counted={(count) => `${count}`}
        emptyTitle="لا شيء"
        searchLabel="بحث"
      >
        …
      </SearchableList>,
    ],
    [
      'a form',
      <FormPage key="" title="قسم" onSubmit={nothing} onCancel={nothing}>
        <FormSection legend="المعلومات" optional>
          <FormField label="الاسم">
            <input required />
          </FormField>
        </FormSection>
      </FormPage>,
    ],
    [
      'a form being saved',
      <FormPage key="" onSubmit={nothing} cancelHref="/classes" submitting>
        …
      </FormPage>,
    ],
    [
      'choices that did not come',
      <ChoicesNotLoaded key="" message="تعذّر التحميل." onRetry={nothing} />,
    ],
    [
      'chosen lines',
      <BulkActionBar key="" count={3} onClear={nothing}>
        …
      </BulkActionBar>,
    ],
    [
      'a file of somebody',
      <DetailPage
        key=""
        backHref="/students"
        backLabel="التلاميذ"
        title="سلمى"
        tabs={[]}
        panels={{}}
      />,
    ],
    [
      'pictures',
      <MediaField
        key=""
        label="الصور"
        addLabel="إضافة صور"
        accept="image/*"
        max={3}
        media={PHOTOS}
        send={async () => PHOTOS[0]}
        onAdd={nothing}
        onRemove={nothing}
        onSending={nothing}
      />,
    ],
    [
      'who somebody is to a child',
      <select key="">
        <RelationOptions />
      </select>,
    ],
    [
      'pupils to choose',
      <StudentMultiSelect
        key=""
        students={[{ id: '1', firstName: 'سلمى', lastName: 'بن علي' }]}
        value={[]}
        onChange={nothing}
      />,
    ],
    [
      'no pupil to choose',
      <StudentMultiSelect key="" students={[]} value={[]} onChange={nothing} />,
    ],
    ['the search for a pupil', <StudentSearch key="" typed="" setTyped={nothing} />],
  ])('%s has no word in another language', (_, element) => {
    expect(latinWords(open(element))).toEqual([]);
  });

  it('a search in a list says how many there are, then that there is none', async () => {
    const options = [
      { value: '1', label: 'سلمى' },
      { value: '2', label: 'ياسين' },
      { value: '3', label: 'مريم' },
    ];
    const view = open(<ComboPicker options={options} value="1" onChange={nothing} />);
    expect(latinWords(view)).toEqual([]);
    expect(screen.getByRole('button', { name: 'مسح سلمى' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('combobox'));
    expect(screen.getByRole('status')).toHaveTextContent('3 نتائج');
    expect(screen.getByRole('listbox', { name: common.resultList })).toBeInTheDocument();

    await userEvent.type(screen.getByRole('combobox', { name: common.search }), 'خالد');
    expect(screen.getByRole('status')).toHaveTextContent(common.noResult);
    expect(latinWords(view)).toEqual([]);
  });

  it('the search for a pupil says what to do at each step', async () => {
    let isDown = true;
    fakeSchoolApi({
      '/api/students/directory': () =>
        isDown ? refuse(500) : { items: [pupil('s1', 'سلمى', 'بن علي')], total: 1 },
    });
    const view = open(<StudentPicker value="" onChange={nothing} />);
    fireEvent.click(screen.getByRole('combobox'));
    expect(screen.getByRole('status')).toHaveTextContent('اكتب حرفين على الأقل.');

    const box = screen.getByRole('combobox', { name: 'البحث عن تلميذ' });
    await userEvent.type(box, 'خالد');
    expect(await screen.findByText('تعذّر تحميل قائمة التلاميذ.')).toBeInTheDocument();
    isDown = false;
    await userEvent.click(screen.getByRole('button', { name: common.retry }));
    expect(await screen.findByText('لا يوجد تلميذ يطابق «خالد».')).toBeInTheDocument();
    expect(latinWords(view)).toEqual([]);
  });

  it('a kindergarten speaks of children and groups', async () => {
    useAuthStore.setState({ tenant: { type: 'KINDERGARTEN' } as never });
    fakeSchoolApi({ '/api/classes': () => [] });
    const view = open(<ClassFilter filter={{ classId: '' } as never} narrow={nothing} />);
    const names = within(view)
      .getAllByRole('option')
      .map((option) => option.textContent);
    expect(names).toEqual(['كل المجموعات', 'دون مجموعة']);
    expect(latinWords(view)).toEqual([]);
  });

  it('something is removed, or it says that it is not', async () => {
    const removed = vi.fn(async () => undefined);
    const view = open(
      <>
        <DeleteDialog
          item={{ id: 'l1' }}
          title={() => 'حذف الخط؟'}
          consequence={() => 'لن يظهر بعد الآن.'}
          remove={removed}
          done="تم حذف الخط."
          refresh={[]}
          onClose={nothing}
        />
        <Toaster />
      </>,
    );
    fireEvent.click(screen.getByRole('button', { name: common.delete }));
    expect(await screen.findByText('تم حذف الخط.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: common.closeMessage })).toBeInTheDocument();
    expect(latinWords(view)).toEqual([]);
    expect(removed).toHaveBeenCalledOnce();
  });

  it('numbers its pictures, and takes away the right one', () => {
    const onRemove = vi.fn();
    open(
      <MediaField
        label="الصور"
        addLabel="إضافة صور"
        accept="image/*"
        max={3}
        media={PHOTOS}
        send={async () => PHOTOS[0]}
        onAdd={nothing}
        onRemove={onRemove}
        onSending={nothing}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'إزالة الفيديو 2' }));
    expect(onRemove).toHaveBeenCalledWith(PHOTOS[1]);
    expect(fields.media.photo).toContain('{number}');
  });
});
