import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { describe, expect, it } from 'vitest';

import { CreateDemoRequestDto } from './demo-request.dto';

/** Same options as the global pipe in main.ts. */
const pipe = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
  transformOptions: { enableImplicitConversion: true },
});

const VALID_BODY = {
  firstName: 'Karim',
  lastName: 'Ben Salem',
  email: 'direction@ecole-exemple.tn',
  schoolName: 'École Exemple',
  studentsCount: '50-200',
  locale: 'fr',
  elapsedMs: 42_000,
};

function parse(overrides: Record<string, unknown> = {}): Promise<CreateDemoRequestDto> {
  return pipe.transform(
    { ...VALID_BODY, ...overrides },
    { type: 'body', metatype: CreateDemoRequestDto },
  ) as Promise<CreateDemoRequestDto>;
}

describe('CreateDemoRequestDto', () => {
  it.each(['fr', 'en', 'es', 'ar'])('accepts a request sent from the %s page', async (locale) => {
    await expect(parse({ locale })).resolves.toMatchObject({ locale });
  });

  it('rejects a language the site does not have', async () => {
    await expect(parse({ locale: 'de' })).rejects.toBeInstanceOf(BadRequestException);
  });

  it('treats an optional field left empty as not given', async () => {
    const dto = await parse({ phone: '', message: '  ', turnstileToken: '', website: '' });

    expect(dto.phone).toBeUndefined();
    expect(dto.message).toBeUndefined();
    expect(dto.turnstileToken).toBeUndefined();
    expect(dto.website).toBeUndefined();
  });

  it('accepts a request without phone, message or anti-spam token', async () => {
    await expect(parse()).resolves.toMatchObject({ email: 'direction@ecole-exemple.tn' });
  });

  it('still checks the format of a phone number that was typed', async () => {
    await expect(parse({ phone: '+216 71 123 456' })).resolves.toMatchObject({
      phone: '+216 71 123 456',
    });
    await expect(parse({ phone: 'rappelez-moi' })).rejects.toBeInstanceOf(BadRequestException);
  });

  it('removes the spaces around what was typed and refuses a blank name', async () => {
    await expect(
      parse({ firstName: ' Karim ', email: ' Direction@Ecole-Exemple.tn ' }),
    ).resolves.toMatchObject({ firstName: 'Karim', email: 'direction@ecole-exemple.tn' });
    await expect(parse({ firstName: '   ' })).rejects.toBeInstanceOf(BadRequestException);
  });

  it('refuses a negative or non-numeric fill time', async () => {
    await expect(parse({ elapsedMs: -1 })).rejects.toBeInstanceOf(BadRequestException);
    await expect(parse({ elapsedMs: 'soon' })).rejects.toBeInstanceOf(BadRequestException);
  });

  it('refuses fields it does not know', async () => {
    await expect(parse({ role: 'SUPER_ADMIN' })).rejects.toBeInstanceOf(BadRequestException);
  });
});
