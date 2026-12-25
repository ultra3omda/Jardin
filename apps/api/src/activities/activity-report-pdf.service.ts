import { Injectable } from '@nestjs/common';

import { loadReactPdf } from '../common/pdf/react-pdf';
import {
  buildActivityReportDocument,
  type ActivityReportProps,
} from './templates/activity-report-document';

@Injectable()
export class ActivityReportPdfService {
  async render(props: ActivityReportProps): Promise<Buffer> {
    const pdf = await loadReactPdf();
    const element = buildActivityReportDocument(pdf, props);
    return pdf.renderToBuffer(element);
  }
}
