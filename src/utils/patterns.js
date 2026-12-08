/**
 * Built-in & custom symbol-pattern highlighting engine for cryptograms.
 *
 * Pattern syntax:
 * - Digits 1-9: pattern symbols. Same digit = same cipher letter; different digits = different cipher letters.
 * - Letters A-Z: specific guessed plaintext letter (only matches once that letter is filled in on the board, e.g. `T_` for TO, `T__` for THE).
 * - `_`: wildcard matching any single letter (guessed or blank).
 * - `*`: at start and/or end of a token, requires 1+ prefix/suffix letters (e.g. `*123` = 4+ letter word ending in 123).
 * - `|`: optional word-boundary anchor at start and/or end of a token (whole-word matching is the default when `*` is omitted).
 * - `+`: separates co-occurring word patterns in a clause (e.g. `123 + 12_1` = THE & THAT).
 * - `,`: separates alternative clauses (OR), e.g. `123 + 12_1, 123 + 12343` (legacy ` | ` with spaces is also supported).
 */

export const BUILT_IN_HIGHLIGHT_RULES = [
  {
    id: 'the-candidates',
    name: 'THE / THAT / THERE',
    pattern: '123 + 12_1, 123 + 12343',
    description: '3-letter word (123) paired with 12_1 (THAT) or 12343 (THERE)',
    isCustom: false,
  },
  {
    id: 'and-any-candidates',
    name: 'AND / ANY pairs',
    pattern: '123 + 124',
    description: 'Two 3-letter words sharing their first two letters (123 & 124)',
    isCustom: false,
  },
  {
    id: 'not-on-for-of',
    name: 'NOT/ON · FOR/OF (123+21)',
    pattern: '123 + 21',
    description: '3-letter word paired with its reversed first two letters (NOT/ON, FOR/OF, ONE/NO, SAY/AS)',
    isCustom: false,
  },
  {
    id: 'ing-ion-candidates',
    name: 'ING / ION endings',
    pattern: '*123 + *123, *123 + *142',
    description: '4+ letter words sharing a 3-letter ending (*123) or ING/ION pair (*123 & *142)',
    isCustom: false,
  },
  {
    id: 'that-pattern',
    name: 'THAT pattern (1231)',
    pattern: '1231',
    description: '4-letter words starting and ending with the same letter',
    isCustom: false,
  },
  {
    id: 'double-letters',
    name: 'Double letters (11)',
    pattern: '11, *11, 11*, *11*',
    description: 'Any word containing consecutive repeated letters',
    isCustom: false,
  },
  {
    id: 'single-letter',
    name: '1-letter words (A / I)',
    pattern: '1',
    description: 'Single-letter words (almost always A or I)',
    isCustom: false,
  },
];

/**
 * Extracts letter-only words from cipherText along with each letter's original character index.
 * Example: "HELLO, WORLD!" -> [ { letters: "HELLO", indices: [0,1,2,3,4] }, ... ]
 */
export function extractCipherWords(cipherText) {
  const words = [];
  let letters = '';
  let indices = [];

  for (let i = 0; i < cipherText.length; i += 1) {
    const ch = cipherText[i];
    if (ch >= 'A' && ch <= 'Z') {
      letters += ch;
      indices.push(i);
    } else if (ch === "'" || ch === '-') {
      // Keep word boundaries clean around spaces/punctuation; split hyphenated/apostrophe parts as separate letter runs
      if (letters.length > 0) {
        words.push({ letters, indices });
        letters = '';
        indices = [];
      }
    } else {
      if (letters.length > 0) {
        words.push({ letters, indices });
        letters = '';
        indices = [];
      }
    }
  }
  if (letters.length > 0) {
    words.push({ letters, indices });
  }
  return words;
}

/**
 * Parses a pattern string like "123 + 12_1, 123 + 12343" or "|T__|" into clauses of tokens.
 * Supports `,` (and legacy ` | ` with spaces) as OR separators.
 * Throws a descriptive Error if the pattern syntax is invalid.
 */
export function parsePatternRule(patternStr) {
  const raw = String(patternStr || '').trim();
  if (!raw) {
    throw new Error('Pattern cannot be empty.');
  }

  const clauseStrings = raw
    .split(/,|\s+\|\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  if (clauseStrings.length === 0) {
    throw new Error('Pattern must contain at least one clause.');
  }

  return clauseStrings.map((clauseStr) => {
    const tokenStrings = clauseStr
      .split('+')
      .map((s) => s.trim())
      .filter(Boolean);

    if (tokenStrings.length === 0) {
      throw new Error(`Empty clause in pattern "${patternStr}".`);
    }

    return tokenStrings.map((tok) => {
      const startsWild = tok.startsWith('*');
      const startsBoundary = tok.startsWith('|');
      const afterStart = startsWild || startsBoundary ? tok.slice(1) : tok;

      const endsWild = afterStart.endsWith('*');
      const endsBoundary = afterStart.endsWith('|');
      const rawCore = endsWild || endsBoundary ? afterStart.slice(0, -1) : afterStart;

      if (!rawCore || rawCore.includes('*') || rawCore.includes('|')) {
        throw new Error(
          `Invalid token "${tok}". Use digits 1-9, guessed letters A-Z, _ for single wildcard, and * or | only at start/end.`
        );
      }

      const core = rawCore.toUpperCase();
      if (!/^[1-9A-Z_]+$/.test(core)) {
        throw new Error(
          `Invalid token "${tok}". Use digits 1-9, guessed letters A-Z, and _ for wildcards.`
        );
      }

      return {
        raw: tok,
        core,
        startsWild,
        endsWild,
        startsBoundary: startsBoundary || !startsWild,
        endsBoundary: endsBoundary || !endsWild,
      };
    });
  });
}

/**
 * Attempts to match a single token against a word starting at `offset` given current symbol bindings
 * and player plaintext `guesses` (map of cipherLetter -> plainLetter).
 * Returns updated { symToLetter, letterToSym, matchedIndices } or null if incompatible.
 */
function matchTokenAtOffset(word, token, offset, symToLetter, letterToSym, guesses) {
  const { core } = token;
  if (offset < 0 || offset + core.length > word.letters.length) return null;

  const nextSym = { ...symToLetter };
  const nextLetter = { ...letterToSym };
  const matchedIndices = [];

  for (let i = 0; i < core.length; i += 1) {
    const sym = core[i];
    const ch = word.letters[offset + i];
    const idx = word.indices[offset + i];

    if (sym === '_') {
      matchedIndices.push(idx);
      continue;
    }

    if (sym >= 'A' && sym <= 'Z') {
      const guessedPlain = guesses && guesses[ch] ? String(guesses[ch]).toUpperCase() : '';
      if (guessedPlain !== sym) return null;
      if (nextLetter[ch] !== undefined && nextLetter[ch] !== sym) return null;
      nextLetter[ch] = sym;
      matchedIndices.push(idx);
      continue;
    }

    // Pattern digit 1-9
    matchedIndices.push(idx);
    if (nextSym[sym] !== undefined) {
      if (nextSym[sym] !== ch) return null;
    } else if (nextLetter[ch] !== undefined) {
      // Different symbol cannot bind to an already-bound cipher letter
      return null;
    } else {
      nextSym[sym] = ch;
      nextLetter[ch] = sym;
    }
  }

  return { symToLetter: nextSym, letterToSym: nextLetter, matchedIndices };
}

/**
 * Finds all valid match offsets of `token` inside `word`.
 * - No `*` on a side (or explicit `|`): anchored to that word boundary.
 * - `*` on a side: requires at least 1 character on that side.
 */
function getCandidateOffsets(word, token) {
  const wLen = word.letters.length;
  const cLen = token.core.length;
  if (wLen < cLen) return [];

  if (!token.startsWild && !token.endsWild) {
    return wLen === cLen ? [0] : [];
  }
  if (token.startsWild && !token.endsWild) {
    // Suffix match requiring >= 1 prefix char (e.g. `*123` or `*123|`)
    const off = wLen - cLen;
    return off >= 1 ? [off] : [];
  }
  if (!token.startsWild && token.endsWild) {
    // Prefix match requiring >= 1 suffix char (e.g. `T*` or `|T*`)
    return wLen > cLen ? [0] : [];
  }
  // Contains match requiring >= 1 prefix char AND >= 1 suffix char (e.g. `*11*`)
  const offsets = [];
  for (let off = 1; off <= wLen - cLen - 1; off += 1) {
    offsets.push(off);
  }
  return offsets;
}

/**
 * Evaluates a parsed pattern rule against `cipherText` and optional `guesses`.
 * Returns { matchedIndices: Set<number>, matchedWordCount: number }.
 */
export function evaluateHighlightRule(cipherText, patternStr, guesses = {}) {
  const matchedIndices = new Set();
  const matchedWordIndices = new Set();

  if (!cipherText || !patternStr) {
    return { matchedIndices, matchedWordCount: 0 };
  }

  let clauses;
  try {
    clauses = parsePatternRule(patternStr);
  } catch {
    return { matchedIndices, matchedWordCount: 0 };
  }

  const words = extractCipherWords(cipherText);
  if (words.length === 0) {
    return { matchedIndices, matchedWordCount: 0 };
  }

  for (const tokens of clauses) {
    // Backtracking search across tokens in this clause.
    // Enforce that distinct tokens in a multi-token clause match distinct words!
    const search = (tokenIdx, usedWords, symToLetter, letterToSym, collectedWordIds, collectedIndices) => {
      if (tokenIdx === tokens.length) {
        for (const wid of collectedWordIds) matchedWordIndices.add(wid);
        for (const idx of collectedIndices) matchedIndices.add(idx);
        return;
      }

      const token = tokens[tokenIdx];
      for (let wIdx = 0; wIdx < words.length; wIdx += 1) {
        if (tokens.length > 1 && usedWords.has(wIdx)) continue;
        const word = words[wIdx];
        const offsets = getCandidateOffsets(word, token);

        for (const off of offsets) {
          const res = matchTokenAtOffset(word, token, off, symToLetter, letterToSym, guesses);
          if (!res) continue;

          const nextUsed = new Set(usedWords);
          nextUsed.add(wIdx);
          search(
            tokenIdx + 1,
            nextUsed,
            res.symToLetter,
            res.letterToSym,
            [...collectedWordIds, wIdx],
            [...collectedIndices, ...res.matchedIndices]
          );
        }
      }
    };

    search(0, new Set(), {}, {}, [], []);
  }

  return {
    matchedIndices,
    matchedWordCount: matchedWordIndices.size,
  };
}
