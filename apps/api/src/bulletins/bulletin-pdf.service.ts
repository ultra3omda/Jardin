import { Injectable } from '@nestjs/common';

import { loadReactPdf } from '../common/pdf/react-pdf';
import { buildBulletinDocument, type BulletinDocumentProps } from './templates/bulletin-document';

@Injectable()
export class BulletinPdfService {
  /** One page per card. */
  async render(cards: readonly BulletinDocumentProps[]): Promise<Buffer> {
    const pdf = await loadReactPdf();
    return pdf.renderToBuffer(buildBulletinDocument(pdf, cards));
  }
}
