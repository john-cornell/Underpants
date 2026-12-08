import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BUILT_IN_HIGHLIGHT_RULES,
  evaluateHighlightRule,
  parsePatternRule,
} from './patterns.js';

test('parsePatternRule accepts valid symbol/letter/boundary patterns and rejects invalid syntax', () => {
  const parsedComma = parsePatternRule('123 + 12_1, 123 + 12343');
  assert.equal(parsedComma.length, 2);
  assert.equal(parsedComma[0].length, 2);
  assert.equal(parsedComma[1].length, 2);

  // Legacy ` | ` OR separator still works
  const parsedLegacyOr = parsePatternRule('123 + 12_1 | 123 + 12343');
  assert.equal(parsedLegacyOr.length, 2);

  // Letters (case-insensitive) and `|` word boundaries
  const parsedLetters = parsePatternRule('|t_|, |T__|, *123|');
  assert.equal(parsedLetters.length, 3);
  assert.equal(parsedLetters[0][0].core, 'T_');
  assert.equal(parsedLetters[0][0].startsBoundary, true);
  assert.equal(parsedLetters[0][0].endsBoundary, true);
  assert.equal(parsedLetters[2][0].core, '123');
  assert.equal(parsedLetters[2][0].startsWild, true);
  assert.equal(parsedLetters[2][0].endsBoundary, true);

  assert.throws(() => parsePatternRule(''));
  assert.throws(() => parsePatternRule('1*2'));
  assert.throws(() => parsePatternRule('1|2'));
  assert.throws(() => parsePatternRule('|*123'));
  assert.throws(() => parsePatternRule('*'));
  assert.throws(() => parsePatternRule('|'));
  assert.throws(() => parsePatternRule('T?'));
});

test('THE candidates rule matches THE + THAT and THE + THERE (including _ tile highlight)', () => {
  const rule = BUILT_IN_HIGHLIGHT_RULES.find((r) => r.id === 'the-candidates');

  // Using plain English as a stand-in cipher (substitution is isomorphic!)
  const res1 = evaluateHighlightRule('THE CAT SAW THAT DOG', rule.pattern);
  // Matches THE (0..2) and THAT (12..15)
  assert.equal(res1.matchedWordCount, 2);
  assert.equal(res1.matchedIndices.has(0), true);
  assert.equal(res1.matchedIndices.has(12), true);
  assert.equal(res1.matchedIndices.has(14), true); // `_` tile in 12_1 is also highlighted
  assert.equal(res1.matchedIndices.has(4), false); // CAT does not match

  const res2 = evaluateHighlightRule('THE FOX IS THERE', rule.pattern);
  assert.equal(res2.matchedWordCount, 2);
  assert.equal(res2.matchedIndices.has(0), true);
  assert.equal(res2.matchedIndices.has(11), true);
});

test('AND/ANY rule matches 3-letter words sharing first 2 letters (123 + 124)', () => {
  const rule = BUILT_IN_HIGHLIGHT_RULES.find((r) => r.id === 'and-any-candidates');
  const res = evaluateHighlightRule('AND ANY CAT', rule.pattern);
  assert.equal(res.matchedWordCount, 2);
  assert.equal(res.matchedIndices.has(0), true);
  assert.equal(res.matchedIndices.has(4), true);
  assert.equal(res.matchedIndices.has(8), false);
});

test('ING/ION rule requires 1+ prefix chars (*123) and highlights only the ending letters', () => {
  const rule = BUILT_IN_HIGHLIGHT_RULES.find((r) => r.id === 'ing-ion-candidates');

  // Pure 3-letter words should NOT match `*123` because `*` requires at least 1 char before it
  const resShort = evaluateHighlightRule('ING AND ING', rule.pattern);
  assert.equal(resShort.matchedWordCount, 0);

  const res1 = evaluateHighlightRule('SINGING AND RUNNING FAST', rule.pattern);
  assert.equal(res1.matchedWordCount, 2);
  // SINGING (0..6): only ING (4,5,6) highlighted, not S (0)
  assert.equal(res1.matchedIndices.has(0), false);
  assert.equal(res1.matchedIndices.has(4), true);
  assert.equal(res1.matchedIndices.has(5), true);
  assert.equal(res1.matchedIndices.has(6), true);

  const res2 = evaluateHighlightRule('ACTION DURING LUNCH', rule.pattern);
  // ACTION (0..5): only ION (3,4,5); DURING (7..12): only ING (10,11,12)
  assert.equal(res2.matchedWordCount, 2);
  assert.equal(res2.matchedIndices.has(0), false);
  assert.equal(res2.matchedIndices.has(3), true);
  assert.equal(res2.matchedIndices.has(10), true);
});

test('Double letters rule highlights only the double letters at start, middle, or end of words', () => {
  const rule = BUILT_IN_HIGHLIGHT_RULES.find((r) => r.id === 'double-letters');
  const res = evaluateHighlightRule('BOOK SEE OOZE CAT', rule.pattern);
  assert.equal(res.matchedWordCount, 3);
  // BOOK (0..3) -> 1, 2
  assert.equal(res.matchedIndices.has(0), false);
  assert.equal(res.matchedIndices.has(1), true);
  assert.equal(res.matchedIndices.has(2), true);
  assert.equal(res.matchedIndices.has(3), false);
  // SEE (5..7) -> 6, 7
  assert.equal(res.matchedIndices.has(5), false);
  assert.equal(res.matchedIndices.has(6), true);
  assert.equal(res.matchedIndices.has(7), true);
  // OOZE (9..12) -> 9, 10
  assert.equal(res.matchedIndices.has(9), true);
  assert.equal(res.matchedIndices.has(10), true);
  assert.equal(res.matchedIndices.has(11), false);
});

test('Guessed plaintext letters only fire once the letter shows on the board', () => {
  // Cipher text where I->T, G->O, P->H, U->E, V->A
  // Plaintext: "TO THE THAT CAT"
  const cipher = 'IG IPU IPVI NVT';

  // Before T is guessed, T_ and T__ must not fire
  assert.equal(evaluateHighlightRule(cipher, 'T_', {}).matchedWordCount, 0);
  assert.equal(evaluateHighlightRule(cipher, 'T__', {}).matchedWordCount, 0);

  // Once I is guessed as T:
  const guesses = { I: 'T' };

  // T_ (or |T_|) matches only "IG" (TO), highlighting both tiles (0 and 1)
  const toRes = evaluateHighlightRule(cipher, '|T_|', guesses);
  assert.equal(toRes.matchedWordCount, 1);
  assert.deepEqual(Array.from(toRes.matchedIndices), [0, 1]);

  // T__ matches only "IPU" (THE), highlighting all 3 tiles (3, 4, 5)
  const theRes = evaluateHighlightRule(cipher, 'T__', guesses);
  assert.equal(theRes.matchedWordCount, 1);
  assert.deepEqual(Array.from(theRes.matchedIndices), [3, 4, 5]);

  // |T* matches words starting with T with 1+ letters after: IG, IPU, IPVI
  const prefixRes = evaluateHighlightRule(cipher, '|T*', guesses);
  assert.equal(prefixRes.matchedWordCount, 3);
  assert.equal(prefixRes.matchedIndices.has(0), true);
  assert.equal(prefixRes.matchedIndices.has(3), true);
  assert.equal(prefixRes.matchedIndices.has(7), true);

  // Mixing letters and digits: T1_T matches IPVI (THAT) and does not let 1 bind to I (T)
  const mixedRes = evaluateHighlightRule(cipher, 'T1_T', guesses);
  assert.equal(mixedRes.matchedWordCount, 1);
  assert.deepEqual(Array.from(mixedRes.matchedIndices), [7, 8, 9, 10]);
  assert.equal(evaluateHighlightRule('II', 'T1', guesses).matchedWordCount, 0);
});
