import { describe, expect, it } from 'vitest';

import { pdfFile } from './pdf-file';

const headersOf = (name: string) => pdfFile(Buffer.from('%PDF'), name).getHeaders();

describe('pdfFile', () => {
  it('is shown by the browser, with its size', () => {
    expect(headersOf('bulletin')).toMatchObject({ type: 'application/pdf', length: 4 });
    expect(headersOf('bulletin').disposition).toMatch(/^inline; /);
  });

  it('keeps the name as people write it, and in plain letters for old browsers', () => {
    expect(headersOf(' Bulletin  Zoé ').disposition).toBe(
      `inline; filename="Bulletin_Zoe.pdf"; filename*=UTF-8''Bulletin_Zo%C3%A9.pdf`,
    );
    expect(headersOf('bulletin سامي').disposition).toBe(
      `inline; filename="bulletin_.pdf"; filename*=UTF-8''bulletin_%D8%B3%D8%A7%D9%85%D9%8A.pdf`,
    );
  });

  it('lets no name write anything else in the header', () => {
    expect(headersOf(`a"; b='c'\r\nSet-Cookie: d/e (1)*`).disposition).toBe(
      'inline; filename="a_bc_Set-Cookie_de_(1).pdf"; ' +
        "filename*=UTF-8''a%22%3B_b%3D%27c%27_Set-Cookie%3A_d%2Fe_%281%29%2A.pdf",
    );
  });
});
