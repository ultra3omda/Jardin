import { UserRole } from '@prisma/client';
import { describe, expect, it } from 'vitest';

import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import type { PrismaService } from '../common/prisma/prisma.service';
import { StudentsBulkImportService } from './students-bulk-import.service';

const MAX_PUPILS = 1000;
const DIRECTOR = { id: 'director', tenantId: 'school', role: UserRole.SCHOOL_ADMIN };

describe('StudentsBulkImportService', () => {
  it('reads no further than the pupils a file may have, however long it is', async () => {
    const service = new StudentsBulkImportService({} as PrismaService);
    // Reading on would stumble over the quote that is never closed.
    const file = Buffer.from(`firstName\n${'a\n'.repeat(MAX_PUPILS + 1)}"never closed`);

    await expect(
      service.importCsv(file, true, DIRECTOR as AuthenticatedUser),
    ).rejects.toMatchObject({ response: { code: 'CSV_TOO_MANY_ROWS' } });
  });
});
