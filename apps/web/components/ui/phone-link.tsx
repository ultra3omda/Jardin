/** Everything that people write around the digits of a number. */
const NOT_DIALLED = /[^\d+]/g;

/** A phone number that a click calls, written from left to right in Arabic too. */
export function PhoneLink({ number }: { number: string }) {
  return (
    <a
      href={`tel:${number.replace(NOT_DIALLED, '')}`}
      dir="ltr"
      className="whitespace-nowrap font-medium text-foreground underline underline-offset-4"
    >
      {number}
    </a>
  );
}
