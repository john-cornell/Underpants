import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  CheckCheck,
  Clock,
  Eye,
  EyeOff,
  Flame,
  Lightbulb,
  RotateCcw,
  Shuffle,
  Sparkles,
  Trophy,
  BarChart3,
  Highlighter,
  Plus,
  Search,
  X,
} from 'lucide-react';
import SplashScreen from './components/SplashScreen.jsx';
import PuzzleBoard from './components/PuzzleBoard.jsx';
import FrequencyAndKeyboard from './components/FrequencyAndKeyboard.jsx';
import PackModal from './components/PackModal.jsx';
import HighlightRulesModal from './components/HighlightRulesModal.jsx';
import {
  buildFrequencyGuessMap,
  encryptText,
  generateCaesarKeywordCipher,
  generateClassicCipher,
  getLetterFrequencies,
  getPuzzleKey,
  isPuzzleSolved,
  pickRandomKeyword,
} from './utils/cipher.js';
import {
  BUILT_IN_HIGHLIGHT_RULES,
  evaluateHighlightRule,
} from './utils/patterns.js';
import { loadBuiltInPacks } from './utils/packs.js';
import {
  fetchDiskUserData,
  formatDuration,
  getLocalUserDataSnapshot,
  loadCustomHighlightRules,
  loadCustomPacks,
  loadSettings,
  loadSolvedPuzzles,
  loadStats,
  mergeUserData,
  saveActiveSession,
  saveCustomHighlightRules,
  saveCustomPacks,
  saveDiskUserData,
  saveSettings,
  saveSolvedPuzzles,
  saveStats,
} from './utils/storage.js';

function getFirstLetterIndex(text) {
  for (let i = 0; i < text.length; i += 1) {
    if (text[i] >= 'A' && text[i] <= 'Z') return i;
  }
  return null;
}

function findNextEmptyIndex(cipherText, guesses, fromIndex, autoFilledCiphers = []) {
  const len = cipherText.length;
  if (len === 0) return null;
  const autoSet = new Set(autoFilledCiphers);

  for (let step = 1; step <= len; step += 1) {
    const idx = (fromIndex + step) % len;
    const ch = cipherText[idx];
    if (ch >= 'A' && ch <= 'Z' && (!guesses[ch] || autoSet.has(ch))) {
      return idx;
    }
  }
  return fromIndex;
}

function buildCipherForSettings(settings) {
  if (settings.cipherMode === 'caesar') {
    return generateCaesarKeywordCipher({
      keyword: pickRandomKeyword(),
      shift: null,
    });
  }
  return generateClassicCipher();
}

export default function App() {
  const [showSplash, setShowSplash] = useState(true);
  const [packs, setPacks] = useState([]);
  const [loadError, setLoadError] = useState('');
  const [showPackModal, setShowPackModal] = useState(false);
  const [showHighlightModal, setShowHighlightModal] = useState(false);

  const [settings, setSettings] = useState(() => loadSettings());
  const [solvedPuzzles, setSolvedPuzzles] = useState(() => loadSolvedPuzzles());
  const [stats, setStats] = useState(() => loadStats());
  const [customPacks, setCustomPacks] = useState(() => loadCustomPacks());
  const [customHighlightRules, setCustomHighlightRules] = useState(() =>
    loadCustomHighlightRules()
  );
  const [selectedHighlightRuleId, setSelectedHighlightRuleId] = useState('');
  const [showPatternScan, setShowPatternScan] = useState(false);
  const [hoveredScanRuleId, setHoveredScanRuleId] = useState(null);

  const [activePackId, setActivePackId] = useState(() => loadSettings().selectedPackId);
  const [activePuzzle, setActivePuzzle] = useState(null);
  const [cipher, setCipher] = useState(null);
  const [guesses, setGuesses] = useState({});
  const [lockedHints, setLockedHints] = useState([]);
  const [autoFilledCiphers, setAutoFilledCiphers] = useState([]);
  const [mistakeCiphers, setMistakeCiphers] = useState([]);
  const [selectedIndex, setSelectedIndex] = useState(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [isSolved, setIsSolved] = useState(false);
  const [statusNotice, setStatusNotice] = useState('');
  const [diskReady, setDiskReady] = useState(false);
  const boardRef = useRef(null);
  const preferredXRef = useRef(null);
  const elapsedRef = useRef(0);

  useEffect(() => {
    elapsedRef.current = elapsedSeconds;
  }, [elapsedSeconds]);

  // Persist settings, solved map, stats, custom packs
  useEffect(() => {
    saveSettings({ ...settings, selectedPackId: activePackId });
  }, [settings, activePackId]);

  useEffect(() => {
    saveSolvedPuzzles(solvedPuzzles);
  }, [solvedPuzzles]);

  useEffect(() => {
    saveStats(stats);
  }, [stats]);

  useEffect(() => {
    saveCustomPacks(customPacks);
  }, [customPacks]);

  useEffect(() => {
    saveCustomHighlightRules(customHighlightRules);
  }, [customHighlightRules]);

  const allHighlightRules = useMemo(
    () => [...BUILT_IN_HIGHLIGHT_RULES, ...customHighlightRules],
    [customHighlightRules]
  );

  const activeHighlightRule = useMemo(
    () => allHighlightRules.find((r) => r.id === selectedHighlightRuleId) || null,
    [allHighlightRules, selectedHighlightRuleId]
  );

  // All available packs (built-in + user imported)
  const allPacks = useMemo(() => {
    const map = new Map();
    for (const p of packs) map.set(p.id, p);
    for (const p of customPacks) map.set(p.id, p);
    return Array.from(map.values());
  }, [packs, customPacks]);

  const currentPack = useMemo(
    () => allPacks.find((p) => p.id === activePackId) || allPacks[0] || null,
    [allPacks, activePackId]
  );

  // Pick a random UNSOLVED puzzle from a pack (strictly no repeats!)
  const startNextUnsolvedFromPack = useCallback(
    (pack, currentSettings, solvedMap, excludePuzzleId = null) => {
      if (!pack) {
        setActivePuzzle(null);
        setCipher(null);
        return;
      }

      const unsolved = pack.puzzles.filter((p) => {
        const key = getPuzzleKey(pack.id, p.id);
        return !solvedMap[key];
      });

      if (unsolved.length === 0) {
        setActivePuzzle(null);
        setCipher(null);
        setGuesses({});
        setLockedHints([]);
        setAutoFilledCiphers([]);
        setMistakeCiphers([]);
        setSelectedIndex(null);
        setIsSolved(false);
        saveActiveSession(null);
        return;
      }

      const pool =
        unsolved.length > 1 && excludePuzzleId
          ? unsolved.filter((p) => p.id !== excludePuzzleId)
          : unsolved;
      const picked = pool[Math.floor(Math.random() * pool.length)];
      const newCipher = buildCipherForSettings(currentSettings);
      const encrypted = encryptText(picked.text, newCipher.encryptMap);

      setActivePackId(pack.id);
      setActivePuzzle(picked);
      setCipher(newCipher);
      setGuesses({});
      setLockedHints([]);
      setAutoFilledCiphers([]);
      setMistakeCiphers([]);
      setSelectedIndex(getFirstLetterIndex(encrypted));
      setElapsedSeconds(0);
      setHintsUsed(0);
      setIsSolved(false);
      setStatusNotice('');
    },
    []
  );

  // Initial load of built-in packs + disk user-data merge/hydration
  useEffect(() => {
    let cancelled = false;
    Promise.all([loadBuiltInPacks(), fetchDiskUserData()])
      .then(([builtIn, diskData]) => {
        if (cancelled) return;
        setPacks(builtIn);

        const merged = mergeUserData(getLocalUserDataSnapshot(), diskData);
        setSolvedPuzzles(merged.solvedPuzzles);
        setStats(merged.stats);
        setSettings(merged.settings);
        setCustomPacks(merged.customPacks);
        setCustomHighlightRules(merged.customHighlightRules);

        const combined = [...builtIn, ...merged.customPacks];
        const savedSession = merged.activeSession;
        const savedSolved = merged.solvedPuzzles;
        const savedSettings = merged.settings;

        if (savedSession && savedSession.packId && savedSession.puzzleId && savedSession.cipher) {
          const foundPack = combined.find((p) => p.id === savedSession.packId);
          const foundPuzzle = foundPack?.puzzles.find((q) => q.id === savedSession.puzzleId);
          const key = foundPack && foundPuzzle ? getPuzzleKey(foundPack.id, foundPuzzle.id) : null;

          if (foundPack && foundPuzzle && key && !savedSolved[key]) {
            const encrypted = encryptText(foundPuzzle.text, savedSession.cipher.encryptMap);
            setActivePackId(foundPack.id);
            setActivePuzzle(foundPuzzle);
            setCipher(savedSession.cipher);
            setGuesses(savedSession.guesses || {});
            setLockedHints(savedSession.lockedHints || []);
            setAutoFilledCiphers(savedSession.autoFilledCiphers || []);
            setElapsedSeconds(savedSession.elapsedSeconds || 0);
            setHintsUsed(savedSession.hintsUsed || 0);
            setSelectedIndex(getFirstLetterIndex(encrypted));
            setIsSolved(false);
            setDiskReady(true);
            return;
          }
        }

        const initialPack =
          combined.find((p) => p.id === savedSettings.selectedPackId) || combined[0];
        if (initialPack) {
          startNextUnsolvedFromPack(initialPack, savedSettings, savedSolved);
        }
        setDiskReady(true);
      })
      .catch((err) => {
        if (!cancelled) {
          setLoadError(err.message || 'Failed to load puzzle packs.');
          setDiskReady(true);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [startNextUnsolvedFromPack]);

  // Persist merged user data to disk (user-data.json via Vite middleware)
  useEffect(() => {
    if (!diskReady) return;
    const timer = setTimeout(() => {
      const activeSession =
        activePuzzle && cipher && !isSolved
          ? {
              packId: activePackId,
              puzzleId: activePuzzle.id,
              cipher,
              guesses,
              lockedHints,
              autoFilledCiphers,
              elapsedSeconds: elapsedRef.current,
              hintsUsed,
            }
          : null;

      saveDiskUserData({
        solvedPuzzles,
        stats,
        settings: { ...settings, selectedPackId: activePackId },
        activeSession,
        customPacks,
        customHighlightRules,
      });
    }, 250);

    return () => clearTimeout(timer);
  }, [
    diskReady,
    solvedPuzzles,
    stats,
    settings,
    activePackId,
    customPacks,
    customHighlightRules,
    activePuzzle,
    cipher,
    guesses,
    lockedHints,
    autoFilledCiphers,
    hintsUsed,
    isSolved,
  ]);

  // Encrypted text for the active puzzle
  const cipherText = useMemo(() => {
    if (!activePuzzle || !cipher) return '';
    return encryptText(activePuzzle.text, cipher.encryptMap);
  }, [activePuzzle, cipher]);

  // Letter frequencies for active puzzle
  const frequencies = useMemo(() => getLetterFrequencies(cipherText), [cipherText]);

  // Evaluate all built-in + custom highlight patterns against the current puzzle & current guesses
  const allPatternResults = useMemo(() => {
    const map = new Map();
    if (!cipherText) return map;
    for (const rule of allHighlightRules) {
      map.set(rule.id, evaluateHighlightRule(cipherText, rule.pattern, guesses));
    }
    return map;
  }, [allHighlightRules, cipherText, guesses]);

  const matchingPatternRules = useMemo(
    () =>
      allHighlightRules
        .map((rule) => ({
          rule,
          result: allPatternResults.get(rule.id) || {
            matchedIndices: new Set(),
            matchedWordCount: 0,
          },
        }))
        .filter((entry) => entry.result.matchedWordCount > 0),
    [allHighlightRules, allPatternResults]
  );

  // Active pattern indices to highlight on the board (hover preview > selected rule > all scan matches)
  const highlightResult = useMemo(() => {
    if (hoveredScanRuleId && allPatternResults.has(hoveredScanRuleId)) {
      return allPatternResults.get(hoveredScanRuleId);
    }
    if (activeHighlightRule && allPatternResults.has(activeHighlightRule.id)) {
      return allPatternResults.get(activeHighlightRule.id);
    }
    if (showPatternScan && matchingPatternRules.length > 0) {
      const union = new Set();
      for (const { result } of matchingPatternRules) {
        for (const idx of result.matchedIndices) union.add(idx);
      }
      return { matchedIndices: union, matchedWordCount: matchingPatternRules.length };
    }
    return { matchedIndices: new Set(), matchedWordCount: 0 };
  }, [
    hoveredScanRuleId,
    activeHighlightRule,
    showPatternScan,
    allPatternResults,
    matchingPatternRules,
  ]);

  // Detect duplicate plaintext assignments (two different cipher letters mapped to the same plain letter)
  const duplicatePlainLetters = useMemo(() => {
    const counts = {};
    for (const plainCh of Object.values(guesses)) {
      if (!plainCh) continue;
      counts[plainCh] = (counts[plainCh] || 0) + 1;
    }
    const dups = new Set();
    for (const [plainCh, count] of Object.entries(counts)) {
      if (count > 1) dups.add(plainCh);
    }
    return dups;
  }, [guesses]);

  // Persist active in-progress session whenever state changes
  useEffect(() => {
    if (!activePuzzle || !cipher || isSolved) return;
    saveActiveSession({
      packId: activePackId,
      puzzleId: activePuzzle.id,
      cipher,
      guesses,
      lockedHints,
      autoFilledCiphers,
      elapsedSeconds,
      hintsUsed,
    });
  }, [
    activePackId,
    activePuzzle,
    cipher,
    guesses,
    lockedHints,
    autoFilledCiphers,
    elapsedSeconds,
    hintsUsed,
    isSolved,
  ]);

  // Timer tick (pauses during splash, modals, or once solved)
  useEffect(() => {
    if (showSplash || showPackModal || showHighlightModal || !activePuzzle || isSolved) return;
    const id = setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => clearInterval(id);
  }, [showSplash, showPackModal, showHighlightModal, activePuzzle, isSolved]);

  const selectedCipher =
    selectedIndex !== null && selectedIndex >= 0 && selectedIndex < cipherText.length
      ? cipherText[selectedIndex]
      : null;

  const markSolved = useCallback(
    (finalGuesses) => {
      if (!activePuzzle || !currentPack || !cipher) return;
      const key = getPuzzleKey(currentPack.id, activePuzzle.id);
      setIsSolved(true);
      setMistakeCiphers([]);
      saveActiveSession(null);

      setSolvedPuzzles((prev) => ({
        ...prev,
        [key]: {
          solvedAt: new Date().toISOString(),
          seconds: elapsedSeconds,
          hintsUsed,
          mode: cipher.mode,
        },
      }));

      setStats((prev) => {
        const nextStreak = prev.currentStreak + 1;
        return {
          totalSolved: prev.totalSolved + 1,
          currentStreak: nextStreak,
          bestStreak: Math.max(prev.bestStreak, nextStreak),
          totalHintsUsed: prev.totalHintsUsed + hintsUsed,
          fastestSeconds:
            prev.fastestSeconds === null
              ? elapsedSeconds
              : Math.min(prev.fastestSeconds, elapsedSeconds),
        };
      });

      setGuesses(finalGuesses);
    },
    [activePuzzle, currentPack, cipher, elapsedSeconds, hintsUsed]
  );

  const handleGuessLetter = useCallback(
    (plainCh) => {
      if (isSolved || !selectedCipher || !activePuzzle || !cipher) return;
      const upper = plainCh.toUpperCase();
      if (upper < 'A' || upper > 'Z') return;

      if (lockedHints.includes(selectedCipher)) {
        setStatusNotice(`"${selectedCipher}" was revealed by a hint and is locked in.`);
        return;
      }

      if (upper === selectedCipher) {
        setStatusNotice(`Enigma rule: "${selectedCipher}" can never decode to itself!`);
        return;
      }

      setStatusNotice('');
      setMistakeCiphers((prev) => prev.filter((c) => c !== selectedCipher));
      const nextAutoFilled = autoFilledCiphers.filter((c) => c !== selectedCipher);
      setAutoFilledCiphers(nextAutoFilled);

      const nextGuesses = { ...guesses, [selectedCipher]: upper };
      setGuesses(nextGuesses);

      if (isPuzzleSolved(activePuzzle.text, cipherText, nextGuesses)) {
        markSolved(nextGuesses);
      } else {
        setSelectedIndex((prevIdx) =>
          findNextEmptyIndex(cipherText, nextGuesses, prevIdx ?? 0, nextAutoFilled)
        );
      }
    },
    [
      isSolved,
      selectedCipher,
      activePuzzle,
      cipher,
      lockedHints,
      autoFilledCiphers,
      guesses,
      cipherText,
      markSolved,
    ]
  );

  const handleClearLetter = useCallback(() => {
    if (isSolved || !selectedCipher) return;
    if (lockedHints.includes(selectedCipher)) {
      setStatusNotice(`"${selectedCipher}" is a locked hint.`);
      return;
    }
    setStatusNotice('');
    setMistakeCiphers((prev) => prev.filter((c) => c !== selectedCipher));
    setAutoFilledCiphers((prev) => prev.filter((c) => c !== selectedCipher));

    if (guesses[selectedCipher]) {
      const next = { ...guesses };
      delete next[selectedCipher];
      setGuesses(next);
    } else if (selectedIndex !== null) {
      // Move cursor back to previous letter tile
      for (let i = selectedIndex - 1; i >= 0; i -= 1) {
        if (cipherText[i] >= 'A' && cipherText[i] <= 'Z') {
          setSelectedIndex(i);
          break;
        }
      }
    }
  }, [isSolved, selectedCipher, lockedHints, guesses, selectedIndex, cipherText]);

  // Physical keyboard support
  useEffect(() => {
    if (showSplash || showPackModal || showHighlightModal || !activePuzzle || isSolved) return;

    const onKeyDown = (e) => {
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      if (e.key.length === 1 && /^[a-zA-Z]$/.test(e.key)) {
        e.preventDefault();
        preferredXRef.current = null;
        handleGuessLetter(e.key.toUpperCase());
      } else if (e.key === 'Backspace' || e.key === 'Delete') {
        e.preventDefault();
        preferredXRef.current = null;
        handleClearLetter();
      } else if (e.key === 'ArrowRight' && selectedIndex !== null) {
        e.preventDefault();
        preferredXRef.current = null;
        for (let i = selectedIndex + 1; i < cipherText.length; i += 1) {
          if (cipherText[i] >= 'A' && cipherText[i] <= 'Z') {
            setSelectedIndex(i);
            break;
          }
        }
      } else if (e.key === 'ArrowLeft' && selectedIndex !== null) {
        e.preventDefault();
        preferredXRef.current = null;
        for (let i = selectedIndex - 1; i >= 0; i -= 1) {
          if (cipherText[i] >= 'A' && cipherText[i] <= 'Z') {
            setSelectedIndex(i);
            break;
          }
        }
      } else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && selectedIndex !== null) {
        e.preventDefault();
        const container = boardRef.current;
        if (!container) return;

        const tiles = Array.from(container.querySelectorAll('[data-index]')).map((el) => {
          const rect = el.getBoundingClientRect();
          return {
            index: Number(el.dataset.index),
            top: rect.top,
            centerX: rect.left + rect.width / 2,
          };
        });

        // Group tiles into visual rows based on rendered top coordinate
        const rows = [];
        for (const tile of tiles) {
          const lastRow = rows[rows.length - 1];
          if (!lastRow || Math.abs(tile.top - lastRow[0].top) > 12) {
            rows.push([tile]);
          } else {
            lastRow.push(tile);
          }
        }

        const currentRowIdx = rows.findIndex((row) =>
          row.some((t) => t.index === selectedIndex)
        );
        if (currentRowIdx === -1) return;

        const targetRowIdx = e.key === 'ArrowDown' ? currentRowIdx + 1 : currentRowIdx - 1;
        if (targetRowIdx < 0 || targetRowIdx >= rows.length) return;

        const currentTile = rows[currentRowIdx].find((t) => t.index === selectedIndex);
        if (preferredXRef.current === null && currentTile) {
          preferredXRef.current = currentTile.centerX;
        }
        const targetX = preferredXRef.current ?? currentTile?.centerX ?? 0;

        let closest = rows[targetRowIdx][0];
        let bestDist = Math.abs(closest.centerX - targetX);
        for (const candidate of rows[targetRowIdx]) {
          const dist = Math.abs(candidate.centerX - targetX);
          if (dist < bestDist) {
            bestDist = dist;
            closest = candidate;
          }
        }
        if (closest) {
          setSelectedIndex(closest.index);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    showSplash,
    showPackModal,
    showHighlightModal,
    activePuzzle,
    isSolved,
    selectedIndex,
    cipherText,
    handleGuessLetter,
    handleClearLetter,
  ]);

  // Reveal a single cipher letter hint
  const handleRevealHint = () => {
    if (isSolved || !activePuzzle || !cipher) return;

    // Prefer the currently selected cipher letter if it's not yet correctly filled
    let targetCipher = null;
    if (selectedCipher && guesses[selectedCipher] !== cipher.decryptMap[selectedCipher]) {
      targetCipher = selectedCipher;
    } else {
      // Otherwise pick the first unsolved cipher letter in the puzzle
      for (const ch of cipherText) {
        if (ch >= 'A' && ch <= 'Z' && guesses[ch] !== cipher.decryptMap[ch]) {
          targetCipher = ch;
          break;
        }
      }
    }

    if (!targetCipher) return;
    const correctPlain = cipher.decryptMap[targetCipher];
    const nextGuesses = { ...guesses, [targetCipher]: correctPlain };
    const nextHints = lockedHints.includes(targetCipher)
      ? lockedHints
      : [...lockedHints, targetCipher];

    const nextAutoFilled = autoFilledCiphers.filter((c) => c !== targetCipher);
    setGuesses(nextGuesses);
    setLockedHints(nextHints);
    setAutoFilledCiphers(nextAutoFilled);
    setHintsUsed((h) => h + 1);
    setMistakeCiphers((prev) => prev.filter((c) => c !== targetCipher));
    setStatusNotice(`Hint revealed: ${targetCipher} → ${correctPlain}`);

    if (isPuzzleSolved(activePuzzle.text, cipherText, nextGuesses)) {
      markSolved(nextGuesses);
    } else {
      setSelectedIndex((prevIdx) =>
        findNextEmptyIndex(cipherText, nextGuesses, prevIdx ?? 0, nextAutoFilled)
      );
    }
  };

  // Check current guesses for mistakes
  const handleCheckMistakes = () => {
    if (isSolved || !cipher) return;
    const wrong = [];
    for (const [cipherCh, plainCh] of Object.entries(guesses)) {
      if (plainCh && cipher.decryptMap[cipherCh] !== plainCh) {
        wrong.push(cipherCh);
      }
    }
    setMistakeCiphers(wrong);
    if (wrong.length === 0) {
      setStatusNotice('No mistakes found so far — looking sharp!');
    } else {
      setStatusNotice(
        `Found ${wrong.length} incorrect letter${wrong.length === 1 ? '' : 's'} (highlighted in red).`
      );
    }
  };

  // Clear all non-hint guesses
  const handleClearBoard = () => {
    if (isSolved) return;
    const kept = {};
    for (const ch of lockedHints) {
      if (guesses[ch]) kept[ch] = guesses[ch];
    }
    setGuesses(kept);
    setAutoFilledCiphers([]);
    setMistakeCiphers([]);
    setStatusNotice('Board cleared (locked hints kept).');
  };

  // Fill remaining blank (and previously auto-filled) letters using statistical English frequencies
  const handleApplyFrequencyGuess = () => {
    if (isSolved || !activePuzzle || frequencies.length === 0) return;

    const autoSet = new Set(autoFilledCiphers);
    const manualGuesses = {};
    for (const [cipherCh, plainCh] of Object.entries(guesses)) {
      if (plainCh && !autoSet.has(cipherCh)) {
        manualGuesses[cipherCh] = plainCh;
      }
    }

    const fillableCiphers = frequencies
      .map((f) => f.letter)
      .filter((ch) => !manualGuesses[ch]);

    if (fillableCiphers.length === 0) {
      setStatusNotice('All letters were typed or hinted! Clear some letters to fill by likelihood.');
      return;
    }

    const nextGuesses = buildFrequencyGuessMap(frequencies, manualGuesses);
    setGuesses(nextGuesses);
    setAutoFilledCiphers(fillableCiphers);
    setMistakeCiphers([]);

    if (isPuzzleSolved(activePuzzle.text, cipherText, nextGuesses)) {
      markSolved(nextGuesses);
    } else {
      setStatusNotice(
        `Filled ${fillableCiphers.length} letter${fillableCiphers.length === 1 ? '' : 's'} by frequency (your typed letters & hints kept). Click again to re-roll ties.`
      );
    }
  };

  // Remove only the suggested (auto-filled) letters, keeping user-typed letters & hints
  const handleClearAutoFilled = () => {
    if (isSolved || autoFilledCiphers.length === 0) return;
    const autoSet = new Set(autoFilledCiphers);
    const nextGuesses = {};
    for (const [cipherCh, plainCh] of Object.entries(guesses)) {
      if (!autoSet.has(cipherCh)) {
        nextGuesses[cipherCh] = plainCh;
      }
    }
    setGuesses(nextGuesses);
    setAutoFilledCiphers([]);
    setMistakeCiphers((prev) => prev.filter((c) => !autoSet.has(c)));
    setStatusNotice('Removed suggested frequency letters (your typed letters & hints kept).');
  };

  // Re-encrypt current puzzle with updated cipher mode/settings
  const handleApplyCipherSettings = (nextSettings) => {
    setSettings(nextSettings);
    if (!activePuzzle) return;

    const newCipher = buildCipherForSettings(nextSettings);
    const encrypted = encryptText(activePuzzle.text, newCipher.encryptMap);
    setCipher(newCipher);
    setGuesses({});
    setLockedHints([]);
    setAutoFilledCiphers([]);
    setMistakeCiphers([]);
    setSelectedIndex(getFirstLetterIndex(encrypted));
    setIsSolved(false);
    setStatusNotice(
      newCipher.mode === 'caesar'
        ? 'Re-encrypted in Caesar / Keyword mode with a secret random word and shift.'
        : 'Re-encrypted with a fresh Classic random derangement.'
    );
  };

  const handleSelectCipherLetter = (cipherCh) => {
    const idx = cipherText.indexOf(cipherCh);
    if (idx >= 0) setSelectedIndex(idx);
  };

  const handleSelectPack = (packId) => {
    const targetPack = allPacks.find((p) => p.id === packId);
    if (!targetPack) return;
    setActivePackId(packId);
    startNextUnsolvedFromPack(targetPack, settings, solvedPuzzles);
  };

  const handleImportPack = (newPack) => {
    setCustomPacks((prev) => {
      const filtered = prev.filter((p) => p.id !== newPack.id);
      return [...filtered, newPack];
    });
    setActivePackId(newPack.id);
    startNextUnsolvedFromPack(newPack, settings, solvedPuzzles);
  };

  const handleRemoveCustomPack = (packId) => {
    setCustomPacks((prev) => prev.filter((p) => p.id !== packId));
    if (activePackId === packId && packs[0]) {
      startNextUnsolvedFromPack(packs[0], settings, solvedPuzzles);
    }
  };

  const handleResetPackProgress = (packId) => {
    const targetPack = allPacks.find((p) => p.id === packId);
    if (!targetPack) return;
    const nextSolved = { ...solvedPuzzles };
    for (const p of targetPack.puzzles) {
      delete nextSolved[getPuzzleKey(packId, p.id)];
    }
    setSolvedPuzzles(nextSolved);
    if (packId === activePackId) {
      startNextUnsolvedFromPack(targetPack, settings, nextSolved);
    }
  };

  const packSolvedCount = currentPack
    ? currentPack.puzzles.filter((p) => Boolean(solvedPuzzles[getPuzzleKey(currentPack.id, p.id)]))
        .length
    : 0;
  const packTotalCount = currentPack ? currentPack.puzzles.length : 0;

  const todayFormatted = useMemo(
    () =>
      new Date().toLocaleDateString(undefined, {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      }),
    []
  );

  return (
    <>
      {showSplash && <SplashScreen onComplete={() => setShowSplash(false)} />}

      <div className="gazette-page">
        {/* Masthead */}
        <header className="masthead">
          <div className="masthead-meta">
            <span>Vol. I · {todayFormatted}</span>
            <span>Enigma-Grade Substitution · Zero Self-Mappings (Never A→A)</span>
            <button
              type="button"
              className="btn btn-ghost"
              style={{ padding: '3px 8px', fontSize: '0.68rem' }}
              onClick={() => setShowSplash(true)}
            >
              <Sparkles size={12} /> Replay Intro
            </button>
          </div>

          <div className="masthead-main">
            <div className="masthead-brand">
              <div className="masthead-title-row">
                <div>
                  <h1 className="masthead-title">UNDERPANTS</h1>
                  <div className="masthead-tagline">
                    The Daily Cryptogram Gazette · <strong>UNDERPANTS → CRYPTOGRAM</strong>
                  </div>
                </div>
                <img
                  src="/favicon.svg"
                  alt=""
                  className="masthead-icon"
                  width="44"
                  height="44"
                />
              </div>
            </div>

            <div className="masthead-actions">
              <div className="stat-pill" title="Total puzzles solved">
                <Trophy size={14} color="var(--gold)" /> {stats.totalSolved} Solved
              </div>
              <div className="stat-pill" title="Current solve streak">
                <Flame size={14} color="var(--accent)" /> {stats.currentStreak} Streak
              </div>
              <div className="stat-pill" title="Current puzzle timer">
                <Clock size={14} /> {formatDuration(elapsedSeconds)}
              </div>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setShowPackModal(true)}
              >
                <BookOpen size={14} /> Packs ({packSolvedCount}/{packTotalCount})
              </button>
            </div>
          </div>
        </header>

        {/* Cipher Mode & Gameplay Controls */}
        <section className="controls-panel" aria-label="Cipher Controls">
          <div className="controls-row">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <div className="segmented" role="group" aria-label="Cipher Mode Switch">
                <button
                  type="button"
                  className={settings.cipherMode === 'classic' ? 'active' : ''}
                  onClick={() =>
                    handleApplyCipherSettings({ ...settings, cipherMode: 'classic' })
                  }
                >
                  Classic Random
                </button>
                <button
                  type="button"
                  className={settings.cipherMode === 'caesar' ? 'active' : ''}
                  onClick={() =>
                    handleApplyCipherSettings({ ...settings, cipherMode: 'caesar' })
                  }
                >
                  Caesar / Keyword
                </button>
              </div>

              <span className="enigma-badge">Enigma Derangement Active</span>
            </div>
          </div>

          <div className="controls-row controls-row-divider">
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn"
                onClick={handleRevealHint}
                disabled={!activePuzzle || isSolved}
                title="Reveal one letter"
              >
                <Lightbulb size={14} /> Hint
              </button>
              <button
                type="button"
                className="btn"
                onClick={handleCheckMistakes}
                disabled={!activePuzzle || isSolved}
                title="Highlight wrong guesses"
              >
                <CheckCheck size={14} /> Check
              </button>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={handleClearBoard}
                disabled={!activePuzzle || isSolved}
                title="Clear board"
              >
                <RotateCcw size={14} /> Clear
              </button>
              <button
                type="button"
                className={`btn btn-ghost ${settings.showAuthorClue ? 'active' : ''}`}
                onClick={() =>
                  setSettings((s) => ({ ...s, showAuthorClue: !s.showAuthorClue }))
                }
                title="Toggle author & source clue"
              >
                {settings.showAuthorClue ? <Eye size={14} /> : <EyeOff size={14} />} Clue
              </button>
              <button
                type="button"
                className={`btn btn-ghost ${settings.showFrequencyHelper ? 'active' : ''}`}
                onClick={() =>
                  setSettings((s) => ({
                    ...s,
                    showFrequencyHelper: !s.showFrequencyHelper,
                  }))
                }
                title="Toggle frequency helper"
              >
                <BarChart3 size={14} /> Freq
              </button>
              <button
                type="button"
                className="btn btn-accent"
                onClick={() =>
                  currentPack &&
                  startNextUnsolvedFromPack(
                    currentPack,
                    settings,
                    solvedPuzzles,
                    activePuzzle?.id
                  )
                }
                disabled={!currentPack}
                title="Load another unsolved puzzle from this pack"
              >
                <Shuffle size={14} /> Next Puzzle
              </button>
            </div>

            <div className="highlight-control">
              <label htmlFor="highlight-rule-select" className="highlight-label">
                <Highlighter size={14} /> Highlight:
              </label>
              <select
                id="highlight-rule-select"
                className="highlight-select"
                value={selectedHighlightRuleId}
                onChange={(e) => {
                  if (e.target.value === '__manage__') {
                    setShowHighlightModal(true);
                    return;
                  }
                  setSelectedHighlightRuleId(e.target.value);
                }}
                title={activeHighlightRule?.description || 'Select a pattern to highlight candidate words'}
              >
                <option value="">—</option>
                <optgroup label="Built-in Patterns">
                  {BUILT_IN_HIGHLIGHT_RULES.map((rule) => {
                    const count = allPatternResults.get(rule.id)?.matchedWordCount ?? 0;
                    return (
                      <option key={rule.id} value={rule.id}>
                        {rule.name} ({count})
                      </option>
                    );
                  })}
                </optgroup>
                {customHighlightRules.length > 0 && (
                  <optgroup label="Your Custom Rules">
                    {customHighlightRules.map((rule) => {
                      const count = allPatternResults.get(rule.id)?.matchedWordCount ?? 0;
                      return (
                        <option key={rule.id} value={rule.id}>
                          {rule.name} ({count})
                        </option>
                      );
                    })}
                  </optgroup>
                )}
                <option value="__manage__">+ Add / Manage Rules…</option>
              </select>
              <button
                type="button"
                className={`btn btn-ghost ${showPatternScan ? 'active' : ''}`}
                style={{ padding: '5px 9px', fontSize: '0.72rem' }}
                onClick={() => setShowPatternScan((v) => !v)}
                disabled={!activePuzzle || isSolved}
                title="Scan all patterns and show every match on this puzzle"
              >
                <Search size={13} /> Scan ({matchingPatternRules.length})
              </button>
              <button
                type="button"
                className="btn btn-ghost"
                style={{ padding: '5px 8px' }}
                onClick={() => setShowHighlightModal(true)}
                title="Add or manage custom highlight rules"
                aria-label="Add or manage custom highlight rules"
              >
                <Plus size={14} />
              </button>
            </div>
          </div>
        </section>

        {/* Error state */}
        {loadError && (
          <div className="puzzle-card">
            <h2 style={{ marginTop: 0, color: 'var(--accent)' }}>Could not load packs</h2>
            <p>{loadError}</p>
          </div>
        )}

        {/* Active Puzzle or Pack Complete */}
        {!loadError && currentPack && !activePuzzle && (
          <section className="puzzle-card pack-complete-card">
            <h2>Extra! Extra! Pack Complete!</h2>
            <p style={{ color: 'var(--ink-muted)', maxWidth: 520, margin: '0 auto 20px' }}>
              You’ve solved all {packTotalCount} puzzles in <strong>{currentPack.title}</strong>.
              Because completed puzzles are tracked locally, none will repeat unless you reset this pack.
            </p>
            <div style={{ display: 'flex', justifyContent: 'center', gap: 10, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setShowPackModal(true)}
              >
                <BookOpen size={14} /> Switch or Import Pack
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => handleResetPackProgress(currentPack.id)}
              >
                <RotateCcw size={14} /> Reset &amp; Replay Pack
              </button>
            </div>
          </section>
        )}

        {activePuzzle && cipher && (
          <>
            <main className="puzzle-card">
              <div className="puzzle-header">
                <div className="puzzle-kicker">
                  <strong>{currentPack?.title}</strong>
                  <span className="diff-tag">{activePuzzle.difficulty}</span>
                  <span>
                    {packSolvedCount} of {packTotalCount} solved in pack
                  </span>
                </div>
                <div className="puzzle-kicker">
                  <span>Hints used: {hintsUsed}</span>
                </div>
              </div>

              {showPatternScan && !isSolved && (
                <div className="scan-strip" role="region" aria-label="Pattern Scan Results">
                  <div className="scan-strip-header">
                    <span>
                      Pattern Scan: <strong>{matchingPatternRules.length}</strong> of{' '}
                      {allHighlightRules.length} rules matched
                      {matchingPatternRules.length > 0
                        ? ' · Hover to preview, click to lock'
                        : ''}
                    </span>
                    <button
                      type="button"
                      className="scan-close-btn"
                      onClick={() => {
                        setShowPatternScan(false);
                        setHoveredScanRuleId(null);
                      }}
                      title="Close scan bar"
                      aria-label="Close scan bar"
                    >
                      <X size={13} />
                    </button>
                  </div>

                  {matchingPatternRules.length === 0 ? (
                    <div className="scan-empty">
                      No built-in or custom patterns matched this puzzle.
                    </div>
                  ) : (
                    <div className="scan-chips">
                      {matchingPatternRules.map(({ rule, result }) => {
                        const isSelected = selectedHighlightRuleId === rule.id;
                        return (
                          <button
                            type="button"
                            key={rule.id}
                            className={`scan-chip ${isSelected ? 'active' : ''}`}
                            title={`${rule.pattern} — ${rule.description}`}
                            onMouseEnter={() => setHoveredScanRuleId(rule.id)}
                            onMouseLeave={() => setHoveredScanRuleId(null)}
                            onClick={() =>
                              setSelectedHighlightRuleId((prev) =>
                                prev === rule.id ? '' : rule.id
                              )
                            }
                          >
                            <span>{rule.name}</span>
                            <span className="scan-chip-count">{result.matchedWordCount}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              <PuzzleBoard
                boardRef={boardRef}
                cipherText={cipherText}
                guesses={guesses}
                lockedHints={lockedHints}
                autoFilledCiphers={autoFilledCiphers}
                highlightedIndices={isSolved ? undefined : highlightResult.matchedIndices}
                selectedIndex={isSolved ? null : selectedIndex}
                mistakeCiphers={mistakeCiphers}
                duplicatePlainLetters={duplicatePlainLetters}
                onSelectIndex={(idx) => {
                  if (!isSolved) {
                    preferredXRef.current = null;
                    setSelectedIndex(idx);
                  }
                }}
              />

              {duplicatePlainLetters.size > 0 && !isSolved && (
                <div className="conflict-banner">
                  Duplicate assignment detected: {Array.from(duplicatePlainLetters).join(', ')}{' '}
                  used for multiple cipher letters.
                </div>
              )}

              {statusNotice && !isSolved && (
                <div
                  style={{
                    marginTop: 12,
                    fontFamily: 'var(--font-mono)',
                    fontSize: '0.76rem',
                    color: 'var(--ink-muted)',
                  }}
                >
                  {statusNotice}
                </div>
              )}

              {(settings.showAuthorClue || isSolved) && (
                <div className="author-clue">
                  <span>
                    — <strong>{activePuzzle.author}</strong>
                    {activePuzzle.source ? `, ${activePuzzle.source}` : ''}
                  </span>
                  {!isSolved && (
                    <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.7rem' }}>
                      Tip: Click any tile and type A–Z · Arrow keys (← ↑ ↓ →) to move
                    </span>
                  )}
                </div>
              )}

              {isSolved && (
                <div className="victory-banner" role="status">
                  <div>
                    <h2 className="victory-title">Cracked the Code!</h2>
                    <div className="victory-meta">
                      Solved in {formatDuration(elapsedSeconds)} · {hintsUsed} hint
                      {hintsUsed === 1 ? '' : 's'} · Saved to local history (won’t repeat)
                      {cipher.mode === 'caesar' && (
                        <div style={{ marginTop: 4, color: 'var(--ink)' }}>
                          Secret cipher key:{' '}
                          <strong>{cipher.keyword || 'Pure Caesar'}</strong> · Shift{' '}
                          <strong>+{cipher.appliedShift}</strong>
                        </div>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() =>
                      currentPack &&
                      startNextUnsolvedFromPack(
                        currentPack,
                        settings,
                        solvedPuzzles,
                        activePuzzle.id
                      )
                    }
                  >
                    <Shuffle size={14} /> Next Unsolved Puzzle
                  </button>
                </div>
              )}
            </main>

            <FrequencyAndKeyboard
              selectedCipher={selectedCipher}
              guesses={guesses}
              duplicatePlainLetters={duplicatePlainLetters}
              frequencies={frequencies}
              showFrequencyHelper={settings.showFrequencyHelper}
              isSolved={isSolved}
              onGuessLetter={handleGuessLetter}
              onClearLetter={handleClearLetter}
              onSelectCipherLetter={handleSelectCipherLetter}
              onApplyFrequencyGuess={handleApplyFrequencyGuess}
              onClearAutoFilled={handleClearAutoFilled}
              hasAutoFilled={autoFilledCiphers.length > 0}
            />
          </>
        )}
      </div>

      {showPackModal && (
        <PackModal
          packs={allPacks}
          selectedPackId={currentPack?.id}
          solvedPuzzles={solvedPuzzles}
          onSelectPack={handleSelectPack}
          onImportPack={handleImportPack}
          onRemoveCustomPack={handleRemoveCustomPack}
          onResetPackProgress={handleResetPackProgress}
          onClose={() => setShowPackModal(false)}
        />
      )}

      {showHighlightModal && (
        <HighlightRulesModal
          builtInRules={BUILT_IN_HIGHLIGHT_RULES}
          customRules={customHighlightRules}
          cipherText={cipherText}
          guesses={guesses}
          activeRuleId={selectedHighlightRuleId}
          onAddRule={(newRule) => {
            setCustomHighlightRules((prev) => [...prev, newRule]);
            setSelectedHighlightRuleId(newRule.id);
          }}
          onDeleteRule={(ruleId) => {
            setCustomHighlightRules((prev) => prev.filter((r) => r.id !== ruleId));
            if (selectedHighlightRuleId === ruleId) {
              setSelectedHighlightRuleId('');
            }
          }}
          onSelectRule={(ruleId) => setSelectedHighlightRuleId(ruleId)}
          onClose={() => setShowHighlightModal(false)}
        />
      )}
    </>
  );
}
