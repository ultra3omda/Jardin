/** What a list shows when it has nothing: a picture of Klasso, or an icon where none was drawn. */
import { EmptyState } from '@klasso/ui-mobile';
import { SPOTS } from '@/lib/illustrations';
import { render } from '@/lib/test-utils/render';

type Screen = Awaited<ReturnType<typeof render>>;

/** The pictures on the screen, as the phone draws them. */
const picturesOf = ({ root }: Screen) => root.findAll((node) => node.type === 'Image');

it('shows the picture drawn for the screen in place of the icon', async () => {
  const screen = await render(
    <EmptyState picture={SPOTS['aucun-message']} title="Aucun message" description="Écrivez." />,
  );

  const pictures = picturesOf(screen);
  expect(pictures).toHaveLength(1);
  expect(pictures[0].props.source).toBe(SPOTS['aucun-message']);
  expect(screen.shows('Aucun message')).toBe(true);
});

it('keeps the picture away from a screen reader: the title already says it', async () => {
  const screen = await render(
    <EmptyState picture={SPOTS['aucun-message']} title="Aucun message" />,
  );

  const [picture] = picturesOf(screen);
  expect(picture.props.accessible).toBe(false);
  expect(picture.props.importantForAccessibility).toBe('no');
  expect(picture.props.accessibilityElementsHidden).toBe(true);
});

it('falls back on an icon where no picture was drawn', async () => {
  const screen = await render(<EmptyState title="Aucun élève archivé" />);

  expect(picturesOf(screen)).toHaveLength(0);
});
