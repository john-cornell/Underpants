/**
 * Validates and normalizes a puzzle pack JSON object.
 * Throws a descriptive Error if the format is invalid.
 */
export function validatePack(raw, fallbackId = 'custom-pack') {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Pack file must be a JSON object.');
  }

  const id = String(raw.id || fallbackId).trim();
  const title = String(raw.title || id).trim();
  const description = String(raw.description || '').trim();
  const author = String(raw.author || 'Community').trim();
  const version = String(raw.version || '1.0.0').trim();

  if (!Array.isArray(raw.puzzles) || raw.puzzles.length === 0) {
    throw new Error('Pack must contain a non-empty "puzzles" array.');
  }

  const seenIds = new Set();
  const puzzles = raw.puzzles.map((item, idx) => {
    if (!item || typeof item !== 'object') {
      throw new Error(`Puzzle at index ${idx} must be an object.`);
    }
    const text = String(item.text || '').trim();
    if (!text || !/[A-Za-z]/.test(text)) {
      throw new Error(`Puzzle at index ${idx} must include non-empty "text" with letters.`);
    }
    const puzzleId = String(item.id || `${id}-${idx + 1}`).trim();
    if (seenIds.has(puzzleId)) {
      throw new Error(`Duplicate puzzle id "${puzzleId}" in pack "${id}".`);
    }
    seenIds.add(puzzleId);

    const difficulty = ['quick', 'standard', 'long'].includes(item.difficulty)
      ? item.difficulty
      : text.length < 65
        ? 'quick'
        : text.length < 130
          ? 'standard'
          : 'long';

    return {
      id: puzzleId,
      text,
      author: String(item.author || 'Unknown').trim(),
      source: String(item.source || '').trim(),
      difficulty,
    };
  });

  return {
    id,
    title,
    description,
    author,
    version,
    puzzles,
    isCustom: Boolean(raw.isCustom),
  };
}

/**
 * Fetches /packs/manifest.json and loads all listed pack JSON files dynamically.
 */
export async function loadBuiltInPacks() {
  const manifestRes = await fetch('/packs/manifest.json', { cache: 'no-store' });
  if (!manifestRes.ok) {
    throw new Error(`Failed to load pack manifest (HTTP ${manifestRes.status})`);
  }

  const manifest = await manifestRes.json();
  if (!manifest || !Array.isArray(manifest.packs)) {
    throw new Error('Invalid manifest.json: expected a "packs" array.');
  }

  const loaded = await Promise.all(
    manifest.packs.map(async (entry) => {
      const res = await fetch(`/packs/${entry.file}`, { cache: 'no-store' });
      if (!res.ok) {
        throw new Error(`Failed to load pack "${entry.file}" (HTTP ${res.status})`);
      }
      const data = await res.json();
      return validatePack(
        {
          ...data,
          id: data.id || entry.id,
          title: data.title || entry.title,
          description: data.description || entry.description,
          isCustom: false,
        },
        entry.id
      );
    })
  );

  return loaded;
}
