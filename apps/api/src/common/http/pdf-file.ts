import { StreamableFile } from '@nestjs/common';

/**
 * A PDF for a browser to show, and to save under this name.
 *
 * Returned, never written on the response by hand: the transaction of the
 * request must be committed before the browser is told that it is done.
 */
export function pdfFile(pdf: Buffer, name: string): StreamableFile {
  return new StreamableFile(pdf, {
    type: 'application/pdf',
    disposition: `inline; ${namedInHeader(`${name.trim().replace(/\s+/g, '_')}.pdf`)}`,
    length: pdf.length,
  });
}

/** In plain letters for old browsers, then as it is written (RFC 6266). */
function namedInHeader(fileName: string): string {
  const plain = fileName.normalize('NFD').replace(/[^\w.()-]/g, '');
  const exact = encodeURIComponent(fileName).replace(
    /['()*]/g,
    (sign) => `%${sign.charCodeAt(0).toString(16).toUpperCase()}`,
  );
  return `filename="${plain}"; filename*=UTF-8''${exact}`;
}
