export const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
export const LETTERS = ALPHABET.split('');

export const ENGLISH_FREQ_ORDER = 'ETAOINSHRDLCUMWFGYPBVKJXQZ';

export const SPLASH_CIPHER = 'UNDERPANTS';
export const SPLASH_PLAIN = 'CRYPTOGRAM';

export const DEFAULT_KEYWORDS = [
  'UNDERPANTS',
  'GAZETTE',
  'TYPEWRITER',
  'CROSSWORD',
  'NEWSPRINT',
  'ENIGMA',
  'MONOCLE',
  'PUZZLER',
  'FOUNTAIN',
  'EDITION',
  'LABYRINTH',
  'QUIXOTIC',
  'CIPHER',
  'CHRONICLE',
  'BROADSHEET',
  'DETECTIVE',
  'PARCHMENT',
  'INKWELL',
  'ALMANAC',
  'WHIMSICAL',
  'SCANDAL',
  'PARADOX',
  'SHERLOCK',
  'BLETCHLEY',
  'SUNDIAL',
  'COMPASS',
  'MAGNIFIER',
  'PENDULUM',
  'VAUDEVILLE',
  'SATIRICAL',
  'PHANTOM',
  'CLOCKWORK',
  'STARLIGHT',
  'GALAXY',
  'TELESCOPE',
  'ALCHEMY',
  'SPECTACLE',
  'MANUSCRIPT',
  'FOOTNOTE',
  'EPILOGUE',
  'DEADLINE',
  'HEADLINE',
  'CARTOON',
  'MUSTACHE',
  'UMBRELLA',
  'ESPRESSO',
  'CROISSANT',
  'PLATYPUS',
  'FLAMINGO',
  'HEDGEHOG',
];

export function pickRandomKeyword(rng = Math.random) {
  return DEFAULT_KEYWORDS[Math.floor(rng() * DEFAULT_KEYWORDS.length)];
}

/**
 * Verifies that `map` is a strict derangement of A-Z:
 * - Every letter A-Z is present as a key
 * - Every letter A-Z appears exactly once as a value (bijection)
 * - No letter maps to itself (map[ch] !== ch)
 */
export function isValidDerangement(map) {
  if (!map || typeof map !== 'object') return false;
  const seenValues = new Set();

  for (const ch of LETTERS) {
    const mapped = map[ch];
    if (typeof mapped !== 'string' || mapped.length !== 1) return false;
    if (!ALPHABET.includes(mapped)) return false;
    if (mapped === ch) return false;
    if (seenValues.has(mapped)) return false;
    seenValues.add(mapped);
  }

  return seenValues.size === 26;
}

/**
 * Inverts a bijection map (e.g. encryptMap -> decryptMap).
 */
export function invertMap(map) {
  const inverted = {};
  for (const [k, v] of Object.entries(map)) {
    inverted[v] = k;
  }
  return inverted;
}

function arrayToMap(arr) {
  const map = {};
  for (let i = 0; i < 26; i += 1) {
    map[LETTERS[i]] = arr[i];
  }
  return map;
}

/**
 * Generates a uniform random derangement of A-Z (classic cryptogram mode).
 * No letter ever maps to itself.
 */
export function generateClassicCipher(rng = Math.random) {
  for (let attempt = 0; attempt < 128; attempt += 1) {
    const arr = [...LETTERS];
    let hasFixedPoint = false;

    for (let i = arr.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rng() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
      if (arr[i] === LETTERS[i]) {
        hasFixedPoint = true;
        break;
      }
    }

    if (!hasFixedPoint && arr[0] !== LETTERS[0]) {
      const encryptMap = arrayToMap(arr);
      if (isValidDerangement(encryptMap)) {
        return {
          mode: 'classic',
          keyword: '',
          appliedShift: null,
          encryptMap,
          decryptMap: invertMap(encryptMap),
        };
      }
    }
  }

  // Deterministic Sattolo cycle fallback (guaranteed single 26-cycle derangement)
  const arr = [...LETTERS];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * i);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  const encryptMap = arrayToMap(arr);
  return {
    mode: 'classic',
    keyword: '',
    appliedShift: null,
    encryptMap,
    decryptMap: invertMap(encryptMap),
  };
}

export function normalizeKeyword(raw = '') {
  const seen = new Set();
  let result = '';
  for (const ch of String(raw).toUpperCase()) {
    if (ch >= 'A' && ch <= 'Z' && !seen.has(ch)) {
      seen.add(ch);
      result += ch;
    }
  }
  return result;
}

/**
 * Generates a Caesar / Keyword-at-start substitution cipher that is GUARANTEED
 * to be a strict derangement (zero A->A fixed points).
 */
export function generateCaesarKeywordCipher({ keyword = '', shift = null } = {}, rng = Math.random) {
  const cleanKeyword = normalizeKeyword(keyword);
  const baseArr = [
    ...cleanKeyword.split(''),
    ...LETTERS.filter((ch) => !cleanKeyword.includes(ch)),
  ];

  let preferredShift;
  if (typeof shift === 'number' && Number.isFinite(shift)) {
    preferredShift = ((Math.trunc(shift) % 26) + 26) % 26;
    if (cleanKeyword.length === 0 && preferredShift === 0) {
      preferredShift = 1;
    }
  } else {
    preferredShift = 1 + Math.floor(rng() * 25);
  }

  let chosenArr = null;
  let appliedShift = preferredShift;

  for (let offset = 0; offset < 26; offset += 1) {
    const candidateShift = (preferredShift + offset) % 26;
    if (cleanKeyword.length === 0 && candidateShift === 0) continue;

    const rotated = baseArr.map((_, idx) => baseArr[(idx + candidateShift) % 26]);
    const hasFixed = rotated.some((ch, idx) => ch === LETTERS[idx]);
    if (!hasFixed) {
      chosenArr = rotated;
      appliedShift = candidateShift;
      break;
    }
  }

  if (!chosenArr) {
    chosenArr = baseArr.map((_, idx) => baseArr[(idx + preferredShift) % 26]);
    for (let i = 0; i < 26; i += 1) {
      if (chosenArr[i] === LETTERS[i]) {
        for (let j = 0; j < 26; j += 1) {
          if (j !== i && chosenArr[j] !== LETTERS[i] && chosenArr[i] !== LETTERS[j]) {
            [chosenArr[i], chosenArr[j]] = [chosenArr[j], chosenArr[i]];
            break;
          }
        }
      }
    }
  }

  const encryptMap = arrayToMap(chosenArr);
  if (!isValidDerangement(encryptMap)) {
    throw new Error('Failed to construct valid derangement for Caesar/Keyword cipher');
  }

  return {
    mode: 'caesar',
    keyword: cleanKeyword,
    appliedShift,
    encryptMap,
    decryptMap: invertMap(encryptMap),
  };
}

export function encryptText(plaintext, encryptMap) {
  let out = '';
  for (const ch of plaintext.toUpperCase()) {
    if (ch >= 'A' && ch <= 'Z') {
      out += encryptMap[ch] || ch;
    } else {
      out += ch;
    }
  }
  return out;
}

export function getLetterFrequencies(cipherText) {
  const counts = {};
  let totalLetters = 0;

  for (const ch of cipherText.toUpperCase()) {
    if (ch >= 'A' && ch <= 'Z') {
      counts[ch] = (counts[ch] || 0) + 1;
      totalLetters += 1;
    }
  }

  return Object.entries(counts)
    .map(([letter, count]) => ({
      letter,
      count,
      pct: totalLetters > 0 ? Math.round((count / totalLetters) * 1000) / 10 : 0,
    }))
    .sort((a, b) => b.count - a.count || a.letter.localeCompare(b.letter));
}

export function getPuzzleKey(packId, puzzleId) {
  return `${packId}::${puzzleId}`;
}

/**
 * Generates a statistical frequency guess mapping for the UNFILLED cipher letters in a puzzle:
 * - Preserves ALL already-filled guesses (both user guesses and locked hints) and removes
 *   their cipher & plaintext letters from the equation.
 * - Groups remaining unfilled cipher letters by frequency count (descending) and randomly
 *   shuffles letters that share the same count.
 * - Pairs them with the remaining English frequency order (ETAOIN...) while
 *   strictly respecting the Enigma rule (no letter maps to itself).
 */
export function buildFrequencyGuessMap(
  frequencies,
  existingGuesses = {},
  rng = Math.random
) {
  const result = {};
  const usedPlain = new Set();
  const filledCiphers = new Set();

  for (const [cipherCh, plainCh] of Object.entries(existingGuesses)) {
    if (plainCh) {
      result[cipherCh] = plainCh;
      filledCiphers.add(cipherCh);
      usedPlain.add(plainCh);
    }
  }

  // Group only unfilled cipher letters by count
  const byCount = new Map();
  for (const item of frequencies) {
    if (filledCiphers.has(item.letter)) continue;
    if (!byCount.has(item.count)) byCount.set(item.count, []);
    byCount.get(item.count).push(item.letter);
  }

  // Sort counts descending and shuffle ties within each count bucket
  const sortedCounts = Array.from(byCount.keys()).sort((a, b) => b - a);
  const orderedCiphers = [];
  for (const count of sortedCounts) {
    const bucket = [...byCount.get(count)];
    for (let i = bucket.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rng() * (i + 1));
      [bucket[i], bucket[j]] = [bucket[j], bucket[i]];
    }
    orderedCiphers.push(...bucket);
  }

  const availablePlain = ENGLISH_FREQ_ORDER.split('').filter((p) => !usedPlain.has(p));

  for (const cipherCh of orderedCiphers) {
    const pickIdx = availablePlain.findIndex((p) => p !== cipherCh);
    if (pickIdx !== -1) {
      const [picked] = availablePlain.splice(pickIdx, 1);
      result[cipherCh] = picked;
    } else if (availablePlain.length > 0) {
      // Edge case: only remaining plaintext letter equals cipherCh; swap with an earlier newly-filled assignment
      const [lastPlain] = availablePlain.splice(0, 1);
      let swapped = false;
      for (const prevCipher of orderedCiphers) {
        if (prevCipher === cipherCh || !result[prevCipher]) continue;
        const prevPlain = result[prevCipher];
        if (prevPlain !== cipherCh && lastPlain !== prevCipher) {
          result[cipherCh] = prevPlain;
          result[prevCipher] = lastPlain;
          swapped = true;
          break;
        }
      }
      if (!swapped) {
        result[cipherCh] = lastPlain;
      }
    }
  }

  return result;
}

export function isPuzzleSolved(plaintext, cipherText, guesses) {
  const upperPlain = plaintext.toUpperCase();
  for (let i = 0; i < upperPlain.length; i += 1) {
    const plainCh = upperPlain[i];
    if (plainCh >= 'A' && plainCh <= 'Z') {
      const cipherCh = cipherText[i];
      if (guesses[cipherCh] !== plainCh) {
        return false;
      }
    }
  }
  return true;
}
