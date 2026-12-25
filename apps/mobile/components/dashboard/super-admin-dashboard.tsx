import { PlatformEvents } from './platform-events';
import { PlatformFigures } from './platform-figures';

/** What the Klasso team reads first: the figures of the platform, then what was done last. */
export function SuperAdminDashboard() {
  return (
    <>
      <PlatformFigures />
      <PlatformEvents />
    </>
  );
}
