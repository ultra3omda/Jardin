import { randomInt } from 'node:crypto';

/**
 * Lower case only, without the look-alikes l / 1 and o / 0: these passwords are
 * handed over on paper or read aloud, then typed on a phone. 32 symbols give
 * 5 bits each, so 12 of them carry 60 bits.
 */
const ALPHABET = 'abcdefghijkmnpqrstuvwxyz23456789';
const GROUP_COUNT = 3;
const GROUP_LENGTH = 4;

function randomGroup(): string {
  return Array.from({ length: GROUP_LENGTH }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');
}

/** A random password such as `k7mf-w3xa-9bte`, shown once to whoever creates the account. */
export function generateTemporaryPassword(): string {
  return Array.from({ length: GROUP_COUNT }, randomGroup).join('-');
}
