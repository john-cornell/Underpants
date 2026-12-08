import React from 'react';
import { Delete, Eraser, Wand2 } from 'lucide-react';
import { ENGLISH_FREQ_ORDER, LETTERS } from '../utils/cipher.js';

export default function FrequencyAndKeyboard({
  selectedCipher,
  guesses,
  duplicatePlainLetters,
  frequencies,
  showFrequencyHelper,
  isSolved,
  onGuessLetter,
  onClearLetter,
  onSelectCipherLetter,
  onApplyFrequencyGuess,
  onClearAutoFilled,
  hasAutoFilled,
}) {
  // Reverse map: plainLetter -> list of cipher letters currently mapped to it
  const usedByPlain = {};
  for (const [cipherCh, plainCh] of Object.entries(guesses)) {
    if (!plainCh) continue;
    if (!usedByPlain[plainCh]) usedByPlain[plainCh] = [];
    usedByPlain[plainCh].push(cipherCh);
  }

  const maxCount = frequencies.length > 0 ? frequencies[0].count : 1;

  return (
    <div className="helpers-grid">
      <section className="helper-card" aria-label="Used-Letter Tracker and Keyboard">
        <h3 className="helper-title">
          <span>
            Typewriter Keys &amp; Used-Letter Tracker
            {selectedCipher && !isSolved ? ` · Decoding "${selectedCipher}"` : ''}
          </span>
          {selectedCipher && !isSolved && (
            <span style={{ color: 'var(--accent)' }}>
              Enigma rule: {selectedCipher} cannot be {selectedCipher}
            </span>
          )}
        </h3>

        <div className="keyboard-grid">
          {LETTERS.map((plainCh) => {
            const assignedCiphers = usedByPlain[plainCh] || [];
            const isUsed = assignedCiphers.length > 0;
            const isConflict = duplicatePlainLetters.has(plainCh);
            const isForbidden = selectedCipher === plainCh;

            const classes = [
              'key-btn',
              isUsed && 'used',
              isConflict && 'conflict',
              isForbidden && 'forbidden',
            ]
              .filter(Boolean)
              .join(' ');

            return (
              <button
                type="button"
                key={plainCh}
                className={classes}
                disabled={isSolved || !selectedCipher || isForbidden}
                onClick={() => onGuessLetter(plainCh)}
                title={
                  isForbidden
                    ? `Enigma rule: ${selectedCipher} can never map to itself`
                    : isUsed
                      ? `Assigned to ${assignedCiphers.join(', ')}`
                      : `Assign ${plainCh}`
                }
              >
                <span>{plainCh}</span>
                <span className="key-sub">
                  {assignedCiphers.length > 0 ? assignedCiphers.join('/') : '·'}
                </span>
              </button>
            );
          })}

          <button
            type="button"
            className="key-btn key-btn-wide"
            disabled={isSolved || !selectedCipher}
            onClick={onClearLetter}
            title="Clear current letter (Backspace)"
          >
            <Delete size={16} />
          </button>
        </div>
      </section>

      {showFrequencyHelper && (
        <section className="helper-card" aria-label="Letter Frequency Helper">
          <h3 className="helper-title">
            <span>Cipher Letter Frequency</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <span>Click any chip to select that letter</span>
              <button
                type="button"
                className="btn"
                style={{ padding: '4px 10px', fontSize: '0.7rem' }}
                disabled={isSolved || frequencies.length === 0}
                onClick={onApplyFrequencyGuess}
                title="Fill remaining blank letters with the most statistically likely unused English letters (randomizes ties)"
              >
                <Wand2 size={13} /> Fill by Likelihood
              </button>
              <button
                type="button"
                className="btn btn-ghost"
                style={{ padding: '4px 10px', fontSize: '0.7rem' }}
                disabled={isSolved || !hasAutoFilled}
                onClick={onClearAutoFilled}
                title="Remove suggested frequency letters while keeping your typed letters and hints"
              >
                <Eraser size={13} /> Clear Suggested
              </button>
            </div>
          </h3>

          <div className="freq-list">
            {frequencies.map(({ letter, count }) => {
              const guess = guesses[letter] || '';
              const isActive = selectedCipher === letter;
              const widthPct = Math.max(12, Math.round((count / maxCount) * 100));

              return (
                <button
                  type="button"
                  key={letter}
                  className={`freq-chip ${isActive ? 'active' : ''} ${guess ? 'solved-chip' : ''}`}
                  onClick={() => onSelectCipherLetter(letter)}
                  title={`${letter} appears ${count} time${count === 1 ? '' : 's'}`}
                >
                  <span className="freq-cipher">
                    {letter}
                    {guess ? `→${guess}` : ''}
                  </span>
                  <span className="freq-count">×{count}</span>
                  <div className="freq-bar-track">
                    <div className="freq-bar-fill" style={{ width: `${widthPct}%` }} />
                  </div>
                </button>
              );
            })}
          </div>

          <div className="english-ref">
            English reference order: <strong>{ENGLISH_FREQ_ORDER.split('').join(' · ')}</strong>
          </div>
        </section>
      )}
    </div>
  );
}
