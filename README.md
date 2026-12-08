# UNDERPANTS — The Daily Cryptogram Gazette

A playful, retro newspaper-style cryptogram web app built with Vite and React.

> **Why "UNDERPANTS"?**  
> `UNDERPANTS` and `CRYPTOGRAM` are both 10 letters long, share the exact same single repeated letter pattern (positions 2 and 8: `N` → `R`), and have **zero** letters mapping to themselves. The splash screen animates solving `UNDERPANTS` → `CRYPTOGRAM` before opening the gazette.

---

## Features

- **2–3 Second Animated Splash Screen**: Solves `UNDERPANTS` → `CRYPTOGRAM` letter-by-letter (with a click/Esc skip and a **Replay Intro** button in the masthead).
- **Enigma-Grade Derangement Ciphers (Never `A → A`)**:
  - **Classic Random**: Uniform random substitution where every letter is guaranteed to map to a different letter.
  - **Caesar / Keyword-at-Start**: Builds a substitution alphabet starting with your chosen keyword (or pure Caesar shift) and rotates it until **zero** letters map to themselves.
- **Dynamic External Puzzle Packs**: Packs are loaded at runtime from `public/packs/` via `manifest.json` so you can add, edit, or swap quote packs without bloating or rebuilding app code — plus you can import custom `.json` packs directly in the browser UI.
- **No Repeat Puzzles**: Completed puzzles are stored in `localStorage` under stable `packId::puzzleId` keys so solved puzzles are automatically skipped.
- **Full Suite of Helpers**:
  - Click-to-highlight all matching cipher letters & auto-advance cursor
  - Hint button (reveals and locks one letter) & Check Mistakes button
  - On-screen typewriter keyboard with used-letter tracker & duplicate conflict detection
  - Collapsible cipher letter frequency chart with English reference order
  - Toggleable author & source clue, live timer, streak counter, and automatic in-progress save/resume

---

## Getting Started

```bash
npm install
npm run dev
```

### Run Cipher Engine Tests

Verifies the strict Enigma derangement guarantee across 500 random runs and all 26 shifts across edge-case keywords:

```bash
npm test
```

### Production Build

```bash
npm run build
npm run preview
```

---

## Puzzle Pack File Format

Puzzle packs are plain JSON files stored in `public/packs/` and registered in `public/packs/manifest.json`. You can also import any valid pack `.json` file directly in the app via **Packs → Import Pack JSON**.

### 1. Registering a Pack in `public/packs/manifest.json`

```json
{
  "version": 1,
  "packs": [
    {
      "id": "wit-one-liners",
      "file": "wit-one-liners.json",
      "title": "Razor-Sharp One-Liners",
      "description": "Quick, punchy zingers from history's sharpest tongues."
    },
    {
      "id": "my-custom-pack",
      "file": "my-custom-pack.json",
      "title": "My Custom Quotes",
      "description": "Personal favorites and family inside jokes."
    }
  ]
}
```

### 2. Pack JSON Schema (`public/packs/<your-pack>.json`)

```json
{
  "id": "my-custom-pack",
  "title": "My Custom Quotes",
  "description": "Optional summary shown in the Packs modal.",
  "author": "Your Name",
  "version": "1.0.0",
  "puzzles": [
    {
      "id": "custom-01",
      "text": "I can resist everything except temptation.",
      "author": "Oscar Wilde",
      "source": "Lady Windermere's Fan",
      "difficulty": "quick"
    }
  ]
}
```

#### Top-Level Pack Fields

| Field | Type | Required | Description |
| :--- | :--- | :---: | :--- |
| `id` | `string` | Yes | Unique slug for the pack (e.g. `"sci-fi-classics"`). Used as part of the local completion key (`packId::puzzleId`). |
| `title` | `string` | Yes | Display name shown in the gazette header and Packs modal. |
| `description` | `string` | No | Short description of the pack's theme. |
| `author` | `string` | No | Curator or author credit (defaults to `"Community"`). |
| `version` | `string` | No | Semantic version string (defaults to `"1.0.0"`). |
| `puzzles` | `array` | Yes | Non-empty array of puzzle objects. |

#### Puzzle Object Fields

| Field | Type | Required | Description |
| :--- | :--- | :---: | :--- |
| `id` | `string` | Recommended | Unique ID within the pack (e.g. `"wilde-01"`). Keep IDs stable when updating a pack so players' solved history stays accurate. |
| `text` | `string` | Yes | The plaintext quote or short paragraph. Standard ASCII `A–Z` letters are encrypted; punctuation, spaces, and apostrophes are preserved as-is. |
| `author` | `string` | No | Author shown in the clue bar (defaults to `"Unknown"`). |
| `source` | `string` | No | Book, play, speech, or context shown next to the author. |
| `difficulty` | `"quick" \| "standard" \| "long"` | No | Badge displayed on the puzzle card. Auto-inferred from text length if omitted. |

### Tips for Authoring Great Packs

- Prefer plain ASCII punctuation (`'`, `"`, `-`, `:`, `,`, `.`) and avoid accented letters (`é`, `ü`) so every word maps cleanly onto the 26-letter `A–Z` cipher.
- Keep `id` values stable when adding new puzzles to an existing pack — that way players who already solved `quote-01` through `quote-10` will seamlessly receive `quote-11` onward without repeats.
- Aim for at least 30–40 characters per quote so players have enough letter-frequency context to crack the cipher without hints.
