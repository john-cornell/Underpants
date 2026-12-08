import React, { useEffect, useState } from 'react';
import { SPLASH_CIPHER, SPLASH_PLAIN } from '../utils/cipher.js';

const REVEAL_SEQUENCE = ['U', 'N', 'D', 'E', 'R', 'P', 'A', 'T', 'S'];

export default function SplashScreen({ onComplete }) {
  const [revealedCount, setRevealedCount] = useState(0);
  const [fading, setFading] = useState(false);

  useEffect(() => {
    const timers = [];

    REVEAL_SEQUENCE.forEach((_, idx) => {
      const t = setTimeout(() => {
        setRevealedCount(idx + 1);
      }, 450 + idx * 340);
      timers.push(t);
    });

    timers.push(
      setTimeout(() => {
        setFading(true);
      }, 4550)
    );

    timers.push(
      setTimeout(() => {
        onComplete();
      }, 5000)
    );

    const onKeyDown = (e) => {
      if (e.key === 'Escape' || e.key === ' ' || e.key === 'Enter') {
        onComplete();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      timers.forEach(clearTimeout);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onComplete]);

  const revealedSet = new Set(REVEAL_SEQUENCE.slice(0, revealedCount));
  const activeCipher =
    revealedCount > 0 && revealedCount <= REVEAL_SEQUENCE.length
      ? REVEAL_SEQUENCE[revealedCount - 1]
      : null;
  const allSolved = revealedCount >= REVEAL_SEQUENCE.length;

  return (
    <div
      className={`splash-overlay ${fading ? 'fading' : ''}`}
      onClick={onComplete}
      role="dialog"
      aria-label="UNDERPANTS Cryptogram Intro"
    >
      <div className="splash-card">
        <div className={`splash-stamp ${allSolved ? 'visible' : ''}`}>SOLVED!</div>
        <div className="splash-kicker">The Daily Cryptogram Gazette · Special Edition</div>

        <div className="splash-tiles" aria-label="Solving UNDERPANTS into CRYPTOGRAM">
          {SPLASH_CIPHER.split('').map((cipherCh, idx) => {
            const plainCh = SPLASH_PLAIN[idx];
            const isSolved = revealedSet.has(cipherCh);
            const isActive = activeCipher === cipherCh && !allSolved;

            return (
              <div
                key={idx}
                className={`splash-tile ${isSolved ? 'solved' : ''} ${isActive ? 'active' : ''}`}
              >
                <div className="splash-plain">{isSolved ? plainCh : ''}</div>
                <div className="splash-cipher">{cipherCh}</div>
              </div>
            );
          })}
        </div>

        <div className="splash-sub">
          {allSolved
            ? 'Every letter swapped. Never A → A. Sharpen your pencil.'
            : 'Decoding today’s headline…'}
        </div>

        <button
          type="button"
          className="splash-skip"
          onClick={(e) => {
            e.stopPropagation();
            onComplete();
          }}
        >
          Click or press Esc to skip
        </button>
      </div>
    </div>
  );
}
