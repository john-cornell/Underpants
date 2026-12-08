import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LETTERS,
  SPLASH_CIPHER,
  SPLASH_PLAIN,
  isValidDerangement,
  generateClassicCipher,
  generateCaesarKeywordCipher,
  encryptText,
  getLetterFrequencies,
  buildFrequencyGuessMap,
  isPuzzleSolved,
} from './cipher.js';

test('UNDERPANTS -> CRYPTOGRAM is a valid Enigma-style substitution with no self-mappings', () => {
  assert.equal(SPLASH_CIPHER.length, SPLASH_PLAIN.length);
  const map = {};
  const reverse = {};
  for (let i = 0; i < SPLASH_CIPHER.length; i += 1) {
    const c = SPLASH_CIPHER[i];
    const p = SPLASH_PLAIN[i];
    assert.notEqual(c, p, `Letter ${c} must not map to itself`);
    if (map[c]) assert.equal(map[c], p);
    if (reverse[p]) assert.equal(reverse[p], c);
    map[c] = p;
    reverse[p] = c;
  }
});

test('generateClassicCipher always produces a strict derangement over 500 runs', () => {
  for (let i = 0; i < 500; i += 1) {
    const cipher = generateClassicCipher();
    assert.equal(cipher.mode, 'classic');
    assert.equal(isValidDerangement(cipher.encryptMap), true);
    assert.equal(isValidDerangement(cipher.decryptMap), true);
    for (const ch of LETTERS) {
      assert.notEqual(cipher.encryptMap[ch], ch);
      assert.equal(cipher.decryptMap[cipher.encryptMap[ch]], ch);
    }
  }
});

test('generateCaesarKeywordCipher always produces a strict derangement across keywords and shifts', () => {
  const keywords = [
    '',
    'A',
    'Z',
    'UNDERPANTS',
    'CRYPTOGRAM',
    'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
    'ZYXWVUTSRQPONMLKJIHGFEDCBA',
    'The Quick Brown Fox Jumps Over The Lazy Dog!',
    'ENIGMA',
    'CAESAR',
  ];

  for (const keyword of keywords) {
    for (let shift = 0; shift < 26; shift += 1) {
      const cipher = generateCaesarKeywordCipher({ keyword, shift });
      assert.equal(cipher.mode, 'caesar');
      assert.equal(isValidDerangement(cipher.encryptMap), true, `Failed for keyword="${keyword}" shift=${shift}`);
      assert.equal(isValidDerangement(cipher.decryptMap), true);
      for (const ch of LETTERS) {
        assert.notEqual(cipher.encryptMap[ch], ch);
        assert.equal(cipher.decryptMap[cipher.encryptMap[ch]], ch);
      }
    }
  }
});

test('encryptText preserves punctuation and is solved by decryptMap', () => {
  const quote = "I can resist everything, except temptation! — Oscar Wilde";
  const cipher = generateClassicCipher();
  const encrypted = encryptText(quote, cipher.encryptMap);

  assert.equal(encrypted.length, quote.length);
  assert.equal(isPuzzleSolved(quote, encrypted, cipher.decryptMap), true);

  for (let i = 0; i < quote.length; i += 1) {
    const upper = quote[i].toUpperCase();
    if (upper >= 'A' && upper <= 'Z') {
      assert.notEqual(encrypted[i], upper);
    } else {
      assert.equal(encrypted[i], upper);
    }
  }
});

test('getLetterFrequencies counts and sorts cipher letters accurately', () => {
  const freqs = getLetterFrequencies('AABBB C!');
  assert.deepEqual(freqs, [
    { letter: 'B', count: 3, pct: 50 },
    { letter: 'A', count: 2, pct: 33.3 },
    { letter: 'C', count: 1, pct: 16.7 },
  ]);
});

test('buildFrequencyGuessMap preserves existing guesses and removes them from the frequency pool', () => {
  const freqs = [
    { letter: 'E', count: 10, pct: 40 }, // cannot map to E; E is already used by X -> gets T
    { letter: 'Q', count: 7, pct: 28 },  // next highest available after E & T -> gets A
    { letter: 'X', count: 4, pct: 16 },  // already filled by user as E -> stays E, removes E from pool
    { letter: 'M', count: 2, pct: 8 },
    { letter: 'N', count: 2, pct: 8 },
  ];

  const guesses = buildFrequencyGuessMap(freqs, { X: 'E' });
  assert.equal(guesses.X, 'E');
  assert.equal(guesses.E, 'T');
  assert.equal(guesses.Q, 'A');
  assert.notEqual(guesses.M, 'M');
  assert.notEqual(guesses.N, 'N');
  assert.deepEqual(new Set([guesses.M, guesses.N]), new Set(['O', 'I']));
  assert.equal(new Set(Object.values(guesses)).size, 5);
});
