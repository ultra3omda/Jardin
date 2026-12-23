/**
 * Every address the mobile app calls must exist on the API. The app talks to it
 * directly, unlike the web site, which has proxy routes of its own: the app once
 * called /api/parents, known to the web site only, and could not create a pupil.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { Test } from '@nestjs/testing';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { AppModule } from '../src/app.module';

const MOBILE_APP = join(__dirname, '../../mobile');
const SOURCE_FOLDERS = ['app', 'components', 'lib'];

/** A string or template literal that starts with /api/, up to its first quote. */
const ADDRESS_LITERAL = /[`'"](\/api\/[^`'"]*)/g;

/** Drops the query string and the name of each parameter: `/api/classes/{}/teachers`. */
function shapeOfAddress(literal: string): string {
  return literal
    .split('?')[0]
    .replace(/\/\$\{[^}]*\}/g, '/{}')
    .replace(/\$\{.*$/, '');
}

function shapeOfRoute(path: string): string {
  return path.replace(/\{[^}]*\}/g, '{}');
}

function addressesOfTheMobileApp(): string[] {
  const literals = SOURCE_FOLDERS.flatMap((folder) =>
    readdirSync(join(MOBILE_APP, folder), { recursive: true, encoding: 'utf8' })
      .filter((file) => /\.tsx?$/.test(file) && !file.includes('__tests__'))
      .map((file) => readFileSync(join(MOBILE_APP, folder, file), 'utf8'))
      .flatMap((source) => [...source.matchAll(ADDRESS_LITERAL)].map((match) => match[1])),
  );
  return [...new Set(literals.map(shapeOfAddress))];
}

describe('Addresses called by the mobile app (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api', { exclude: ['health'] });
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('all exist on the API', () => {
    const { paths } = SwaggerModule.createDocument(app, new DocumentBuilder().build());
    const routes = new Set(Object.keys(paths).map(shapeOfRoute));
    const addresses = addressesOfTheMobileApp();

    expect(addresses).toContain('/api/students/directory');
    expect(addresses.filter((address) => !routes.has(address))).toEqual([]);
  });
});
