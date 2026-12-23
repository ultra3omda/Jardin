import type { CSSProperties, ReactNode } from 'react';

const SANS_SERIF = "'Public Sans', system-ui, -apple-system, 'Segoe UI', sans-serif";

const bodyStyle: CSSProperties = {
  margin: 0,
  minHeight: '100vh',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  background: '#f4f4ef',
  fontFamily: SANS_SERIF,
};

const cardStyle: CSSProperties = {
  maxWidth: '28rem',
  margin: '1.5rem',
  padding: '2rem',
  borderRadius: '0.75rem',
  background: '#fff',
  textAlign: 'center',
};

const titleStyle: CSSProperties = { margin: '0 0 0.5rem', color: '#0f1419', fontSize: '1.125rem' };

const textStyle: CSSProperties = {
  margin: '0 0 1.5rem',
  color: '#475569',
  fontSize: '0.875rem',
  lineHeight: 1.5,
};

const actionStyle: CSSProperties = {
  display: 'block',
  boxSizing: 'border-box',
  width: '100%',
  marginTop: '0.5rem',
  padding: '0.625rem 1rem',
  border: '1px solid hsl(181 83% 28%)',
  borderRadius: '0.75rem',
  fontFamily: 'inherit',
  fontSize: '0.875rem',
  fontWeight: 500,
  textDecoration: 'none',
  cursor: 'pointer',
};

/** For the button or link to take first, then for the others. */
export const primaryActionStyle: CSSProperties = {
  ...actionStyle,
  background: 'hsl(181 83% 28%)',
  color: '#fff',
};
export const secondaryActionStyle: CSSProperties = {
  ...actionStyle,
  background: '#fff',
  color: 'hsl(181 83% 28%)',
};

interface BareDocumentProps {
  locale: string;
  title: string;
  text: string;
  children: ReactNode;
}

/**
 * A whole page that relies on nothing else: the layout of the site, which
 * brings its styles, its fonts and its translations, may be what is missing.
 */
export function BareDocument({ locale, title, text, children }: BareDocumentProps) {
  return (
    <html lang={locale} dir={locale === 'ar' ? 'rtl' : 'ltr'}>
      <body style={bodyStyle}>
        <main style={cardStyle}>
          <h1 style={titleStyle}>{title}</h1>
          <p style={textStyle}>{text}</p>
          {children}
        </main>
      </body>
    </html>
  );
}
