import { BadRequestException } from '@nestjs/common';

/** For a file of an allowed size that would still take all the memory of the server. */
export function fileTooHeavy(): BadRequestException {
  return new BadRequestException({
    code: 'IMPORT_FILE_TOO_HEAVY',
    message:
      'Ce fichier est trop lourd. Copiez seulement les lignes à importer dans un nouveau fichier, puis réessayez.',
  });
}
