import React, { useMemo, useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import { evaluateHighlightRule, parsePatternRule } from '../utils/patterns.js';

export default function HighlightRulesModal({
  builtInRules,
  customRules,
  cipherText,
  guesses,
  activeRuleId,
  onAddRule,
  onDeleteRule,
  onSelectRule,
  onClose,
}) {
  const [name, setName] = useState('');
  const [pattern, setPattern] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');

  // Live validation & match preview against current puzzle & guesses
  const livePreview = useMemo(() => {
    const trimmed = pattern.trim();
    if (!trimmed) return null;
    try {
      parsePatternRule(trimmed);
      const { matchedWordCount } = evaluateHighlightRule(cipherText, trimmed, guesses);
      return { valid: true, matchedWordCount };
    } catch (err) {
      return { valid: false, message: err.message };
    }
  }, [pattern, cipherText, guesses]);

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');

    const trimmedName = name.trim();
    const trimmedPattern = pattern.trim();
    if (!trimmedName) {
      setError('Please enter a name for the rule.');
      return;
    }

    try {
      parsePatternRule(trimmedPattern);
    } catch (err) {
      setError(err.message);
      return;
    }

    const newRule = {
      id: `custom-${Date.now()}`,
      name: trimmedName,
      pattern: trimmedPattern,
      description: description.trim() || `Custom pattern: ${trimmedPattern}`,
      isCustom: true,
    };

    onAddRule(newRule);
    setName('');
    setPattern('');
    setDescription('');
  };

  return (
    <div
      className="modal-backdrop"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Highlight Pattern Rules"
    >
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Highlight Pattern Rules</h2>
          <button type="button" className="btn btn-ghost" onClick={onClose} aria-label="Close">
            <X size={16} /> Close
          </button>
        </div>

        <div className="pattern-cheat-sheet">
          <strong>Pattern Syntax</strong>:
          <ul>
            <li>
              <code>1</code>–<code>9</code>: same digit = same cipher letter; different digits = different letters
            </li>
            <li>
              <code>A</code>–<code>Z</code>: specific guessed plaintext letter — only fires once that letter shows on the board (e.g. <code>T_</code> for TO, <code>T__</code> for THE)
            </li>
            <li>
              <code>_</code>: any single letter · <code>*</code> at start/end: requires 1+ prefix/suffix letters (e.g. <code>*123</code> = 4+ letter word ending in 123) · <code>|</code> at start/end: optional word boundary (whole word by default)
            </li>
            <li>
              <code>+</code>: words that must appear together · <code>,</code>: OR alternative (e.g. <code>123 + 12_1, 123 + 12343</code>)
            </li>
          </ul>
        </div>

        <form onSubmit={handleSubmit} className="pattern-form">
          <div className="pattern-form-row">
            <label>
              Rule Name
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. PEOPLE / LITTLE (123142)"
                maxLength={48}
              />
            </label>
            <label>
              Symbol Pattern
              <input
                type="text"
                value={pattern}
                onChange={(e) => setPattern(e.target.value)}
                placeholder="e.g. T__ or 123 + 12_1"
                maxLength={80}
              />
            </label>
          </div>

          <label>
            Notes (optional)
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short reminder of what this pattern looks for"
              maxLength={120}
            />
          </label>

          {livePreview && (
            <div
              className="pattern-preview"
              style={{ color: livePreview.valid ? 'var(--sage)' : 'var(--accent)' }}
            >
              {livePreview.valid
                ? `Valid pattern · Matches ${livePreview.matchedWordCount} word${livePreview.matchedWordCount === 1 ? '' : 's'} in current puzzle`
                : livePreview.message}
            </div>
          )}

          {error && (
            <div className="pattern-preview" style={{ color: 'var(--accent)' }}>
              {error}
            </div>
          )}

          <div>
            <button type="submit" className="btn btn-primary">
              <Plus size={14} /> Save &amp; Activate Rule
            </button>
          </div>
        </form>

        <h3 className="helper-title" style={{ marginTop: 18 }}>
          <span>Your Saved Custom Rules ({customRules.length})</span>
        </h3>
        {customRules.length === 0 ? (
          <p style={{ marginTop: 0, color: 'var(--ink-muted)', fontSize: '0.88rem' }}>
            No custom rules yet. Add one above and it will be saved locally in your browser.
          </p>
        ) : (
          <div className="pack-list" style={{ marginBottom: 16 }}>
            {customRules.map((rule) => (
              <div
                key={rule.id}
                className={`pack-item ${activeRuleId === rule.id ? 'selected' : ''}`}
              >
                <div style={{ flex: 1, minWidth: 200 }}>
                  <div className="pack-title" style={{ fontSize: '1rem' }}>
                    {rule.name}{' '}
                    <code className="diff-tag" style={{ fontWeight: 600 }}>
                      {rule.pattern}
                    </code>
                  </div>
                  <div className="pack-meta">{rule.description}</div>
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    type="button"
                    className={`btn ${activeRuleId === rule.id ? 'btn-primary' : ''}`}
                    onClick={() => {
                      onSelectRule(rule.id);
                      onClose();
                    }}
                  >
                    {activeRuleId === rule.id ? 'Active' : 'Use'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    title="Delete custom rule"
                    onClick={() => onDeleteRule(rule.id)}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        <h3 className="helper-title" style={{ marginTop: 14 }}>
          <span>Built-In Rules ({builtInRules.length})</span>
        </h3>
        <div className="pack-list">
          {builtInRules.map((rule) => (
            <div
              key={rule.id}
              className={`pack-item ${activeRuleId === rule.id ? 'selected' : ''}`}
            >
              <div style={{ flex: 1, minWidth: 200 }}>
                <div className="pack-title" style={{ fontSize: '0.98rem' }}>
                  {rule.name}{' '}
                  <code className="diff-tag" style={{ fontWeight: 600 }}>
                    {rule.pattern}
                  </code>
                </div>
                <div className="pack-meta">{rule.description}</div>
              </div>
              <button
                type="button"
                className={`btn ${activeRuleId === rule.id ? 'btn-primary' : ''}`}
                onClick={() => {
                  onSelectRule(rule.id);
                  onClose();
                }}
              >
                {activeRuleId === rule.id ? 'Active' : 'Use'}
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
