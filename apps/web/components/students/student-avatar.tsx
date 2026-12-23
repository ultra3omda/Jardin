interface Props {
  student: { id: string; firstName: string; lastName: string; photoUrl: string | null };
  /** Side of the picture, in pixels. */
  size?: number;
}

const LIST_SIZE = 36;

/** Photo of a pupil, or their initials on a colour that stays theirs. The name is said beside it. */
export function StudentAvatar({ student, size = LIST_SIZE }: Props) {
  const { id, firstName, lastName, photoUrl } = student;
  const side = { width: size, height: size };
  if (photoUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={photoUrl}
        alt=""
        {...side}
        style={side}
        loading="lazy"
        decoding="async"
        className="shrink-0 rounded-full object-cover"
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className="flex shrink-0 items-center justify-center rounded-full text-xs font-semibold text-gray-800"
      style={{ ...side, backgroundColor: colourOf(id) }}
    >
      {`${firstName[0] ?? ''}${lastName[0] ?? ''}`.toUpperCase()}
    </span>
  );
}

/** Stable HSL color per id — hash → hue. */
function colourOf(id: string): string {
  const hue = [...id].reduce((h, letter) => (h * 31 + letter.charCodeAt(0)) % 360, 0);
  return `hsl(${hue}, 60%, 75%)`;
}
