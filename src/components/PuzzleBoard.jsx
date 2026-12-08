import React, { useMemo } from 'react';

/**
 * Splits encrypted text into words so words never wrap mid-word,
 * while tracking each character's original index in cipherText.
 */
function tokenizeWords(cipherText) {
  const words = [];
  let current = [];

  for (let i = 0; i < cipherText.length; i += 1) {
    const ch = cipherText[i];
    if (ch === ' ') {
      if (current.length > 0) {
        words.push(current);
        current = [];
      }
    } else {
      current.push({
        index: i,
        ch,
        isLetter: ch >= 'A' && ch <= 'Z',
      });
    }
  }
  if (current.length > 0) {
    words.push(current);
  }
  return words;
}

export default function PuzzleBoard({
  boardRef,
  cipherText,
  guesses,
  lockedHints,
  autoFilledCiphers = [],
  highlightedIndices,
  selectedIndex,
  mistakeCiphers,
  duplicatePlainLetters,
  onSelectIndex,
}) {
  const words = useMemo(() => tokenizeWords(cipherText), [cipherText]);
  const selectedCipher =
    selectedIndex !== null && selectedIndex >= 0 && selectedIndex < cipherText.length
      ? cipherText[selectedIndex]
      : null;

  return (
    <div
      ref={boardRef}
      className="puzzle-board"
      role="region"
      aria-label="Cryptogram Puzzle Board"
    >
      {words.map((word, wordIdx) => (
        <div className="puzzle-word" key={wordIdx}>
          {word.map((token) => {
            if (!token.isLetter) {
              return (
                <span className="punct-tile" key={token.index} aria-hidden="true">
                  {token.ch}
                </span>
              );
            }

            const guess = guesses[token.ch] || '';
            const isSelected = token.index === selectedIndex;
            const isSameCipher = selectedCipher === token.ch && !isSelected;
            const isHinted = lockedHints.includes(token.ch);
            const isAutoFilled = autoFilledCiphers.includes(token.ch);
            const isPatternMatch = Boolean(highlightedIndices && highlightedIndices.has(token.index));
            const isMistake = mistakeCiphers.includes(token.ch);
            const isConflict = guess && duplicatePlainLetters.has(guess);

            const classes = [
              'letter-tile',
              !guess && 'empty',
              isPatternMatch && 'pattern-match',
              isSameCipher && 'same-cipher',
              isSelected && 'selected',
              isHinted && 'hinted',
              isAutoFilled && !isHinted && 'auto-filled',
              isMistake && 'mistake',
              isConflict && 'conflict',
            ]
              .filter(Boolean)
              .join(' ');

            return (
              <button
                type="button"
                key={token.index}
                data-index={token.index}
                className={classes}
                onClick={() => onSelectIndex(token.index)}
                aria-label={`Cipher ${token.ch}, guessed ${guess || 'blank'}${isHinted ? ', revealed hint' : ''}`}
              >
                <span className="tile-guess">{guess || '_'}</span>
                <span className="tile-cipher">{token.ch}</span>
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}
