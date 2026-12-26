import type { ReactNode } from 'react';

interface ProfileSectionProps {
  title: string;
  /** One sentence under the title. */
  intro?: ReactNode;
  children: ReactNode;
}

/** A section of the profile: laid on the paper under a hairline, not in a card. */
export function ProfileSection({ title, intro, children }: ProfileSectionProps) {
  return (
    <section className="space-y-5 border-t border-hairline pt-8">
      <div className="space-y-1">
        <h2 className="text-lg font-semibold leading-[1.625rem] text-foreground">{title}</h2>
        {intro && <p className="text-sm text-muted-foreground">{intro}</p>}
      </div>
      {children}
    </section>
  );
}

/** A part of a section that has several: the password and the devices, under « security ». */
export function ProfilePart({ title, intro, children }: ProfileSectionProps) {
  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <h3 className="text-base font-semibold leading-6 text-foreground">{title}</h3>
        {intro && <p className="text-sm text-muted-foreground">{intro}</p>}
      </div>
      {children}
    </div>
  );
}
