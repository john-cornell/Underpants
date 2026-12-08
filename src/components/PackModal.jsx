import React, { useRef, useState } from 'react';
import { Upload, RotateCcw, X, CheckCircle2, Trash2 } from 'lucide-react';
import { getPuzzleKey } from '../utils/cipher.js';
import { validatePack } from '../utils/packs.js';

export default function PackModal({
  packs,
  selectedPackId,
  solvedPuzzles,
  onSelectPack,
  onImportPack,
  onRemoveCustomPack,
  onResetPackProgress,
  onClose,
}) {
  const fileInputRef = useRef(null);
  const [importError, setImportError] = useState('');
  const [importSuccess, setImportSuccess] = useState('');

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError('');
    setImportSuccess('');

    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const fallbackId = file.name.replace(/\.json$/i, '').toLowerCase().replace(/[^a-z0-9-_]+/g, '-');
      const pack = validatePack({ ...parsed, isCustom: true }, fallbackId);
      onImportPack(pack);
      setImportSuccess(`Loaded "${pack.title}" (${pack.puzzles.length} puzzles).`);
    } catch (err) {
      setImportError(err.message || 'Could not parse pack JSON file.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="Puzzle Packs">
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Puzzle Packs &amp; Editions</h2>
          <button type="button" className="btn btn-ghost" onClick={onClose} aria-label="Close">
            <X size={16} /> Close
          </button>
        </div>

        <p style={{ marginTop: 0, color: 'var(--ink-muted)', fontSize: '0.92rem' }}>
          Solved puzzles are saved locally in your browser so you never get repeats. Drop new JSON packs
          into <code>public/packs/</code> or import one right here.
        </p>

        <div style={{ display: 'flex', gap: 8, marginBottom: 14, flexWrap: 'wrap', alignItems: 'center' }}>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            style={{ display: 'none' }}
            onChange={handleFileChange}
          />
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload size={14} /> Import Pack JSON
          </button>
          {importError && (
            <span style={{ color: 'var(--accent)', fontFamily: 'var(--font-mono)', fontSize: '0.76rem' }}>
              {importError}
            </span>
          )}
          {importSuccess && (
            <span style={{ color: 'var(--sage)', fontFamily: 'var(--font-mono)', fontSize: '0.76rem' }}>
              {importSuccess}
            </span>
          )}
        </div>

        <div className="pack-list">
          {packs.map((pack) => {
            const solvedCount = pack.puzzles.filter(
              (p) => Boolean(solvedPuzzles[getPuzzleKey(pack.id, p.id)])
            ).length;
            const total = pack.puzzles.length;
            const isComplete = solvedCount >= total;
            const isSelected = pack.id === selectedPackId;

            return (
              <div key={pack.id} className={`pack-item ${isSelected ? 'selected' : ''}`}>
                <div style={{ flex: 1, minWidth: 220 }}>
                  <h3 className="pack-title">
                    {pack.title}{' '}
                    {pack.isCustom && (
                      <span className="diff-tag" style={{ verticalAlign: 'middle' }}>
                        CUSTOM
                      </span>
                    )}
                  </h3>
                  {pack.description && <p className="pack-desc">{pack.description}</p>}
                  <div className="pack-meta">
                    {solvedCount} / {total} solved
                    {isComplete && (
                      <span style={{ color: 'var(--sage)', marginLeft: 8, fontWeight: 700 }}>
                        <CheckCircle2 size={12} style={{ verticalAlign: 'middle', marginRight: 3 }} />
                        Complete
                      </span>
                    )}
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className={`btn ${isSelected ? 'btn-primary' : ''}`}
                    onClick={() => {
                      onSelectPack(pack.id);
                      onClose();
                    }}
                  >
                    {isSelected ? 'Active' : 'Play Pack'}
                  </button>
                  {solvedCount > 0 && (
                    <button
                      type="button"
                      className="btn btn-ghost"
                      title="Clear solved history for this pack so you can replay it"
                      onClick={() => onResetPackProgress(pack.id)}
                    >
                      <RotateCcw size={13} /> Reset
                    </button>
                  )}
                  {pack.isCustom && (
                    <button
                      type="button"
                      className="btn btn-ghost"
                      title="Remove custom pack"
                      onClick={() => onRemoveCustomPack(pack.id)}
                    >
                      <Trash2 size={13} />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
