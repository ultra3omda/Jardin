import { DEFAULT_LOCALE, type Locale, SUPPORTED_LOCALES } from '@ecole-saas/shared';
import { Injectable, type PipeTransform } from '@nestjs/common';

/** `?locale=ar`: the language of the page that asks. Anything else is French. */
@Injectable()
export class LocalePipe implements PipeTransform<unknown, Locale> {
  transform(asked: unknown): Locale {
    return SUPPORTED_LOCALES.find((locale) => locale === asked) ?? DEFAULT_LOCALE;
  }
}
