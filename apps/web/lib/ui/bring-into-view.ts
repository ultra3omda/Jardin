/**
 * The `ref` of a message that comes under the button just pressed: the form scrolls until it is
 * read. Without it, the bar at the bottom of a window hides what is written under its last field.
 */
export function bringIntoView(message: HTMLElement | null): void {
  message?.scrollIntoView({ block: 'nearest' });
}
