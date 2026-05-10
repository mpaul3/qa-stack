import { useState } from 'react';

const AVAILABLE_CHECKS = [
  { type: 'intent_match',     label: 'intent_match' },
  { type: 'json_no_extras',   label: 'json_no_extras' },
  { type: 'count_match',      label: 'count_match' },
  { type: 'no_hallucination', label: 'no_hallucination' },
  { type: 'completeness',     label: 'completeness' },
  { type: 'field_match',      label: 'field_match' },
  { type: 'action_detected',  label: 'action_detected' },
  { type: 'state_correct',    label: 'state_correct' },
  { type: 'no_collateral',    label: 'no_collateral' },
];

const DEFAULT_FILTER_CHECKS = ['intent_match', 'json_no_extras', 'count_match', 'no_hallucination', 'completeness'];
const DEFAULT_ACTION_CHECKS  = ['action_detected', 'state_correct', 'no_collateral'];

export default function AddScenarioForm({ onSubmit, onCancel }) {
  const [scenarioType, setScenarioType] = useState('filter');
  const [name, setName] = useState('');
  const [prompt, setPrompt] = useState('');
  const [sqlTruth, setSqlTruth] = useState('');
  const [expectedJson, setExpectedJson] = useState('');
  const [sqlVerify, setSqlVerify] = useState('');
  const [selectedChecks, setSelectedChecks] = useState(new Set(DEFAULT_FILTER_CHECKS));
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  function switchType(type) {
    setScenarioType(type);
    setSelectedChecks(new Set(type === 'action' ? DEFAULT_ACTION_CHECKS : DEFAULT_FILTER_CHECKS));
  }

  function toggleCheck(type) {
    setSelectedChecks(prev => {
      const next = new Set(prev);
      next.has(type) ? next.delete(type) : next.add(type);
      return next;
    });
  }

  function validate() {
    const errs = {};
    if (!name.trim()) errs.name = 'Required';
    if (!prompt.trim()) errs.prompt = 'Required';
    if (!sqlTruth.trim()) errs.sqlTruth = 'Required';
    if (!expectedJson.trim()) {
      errs.expectedJson = 'Required';
    } else {
      try { JSON.parse(expectedJson); } catch {
        errs.expectedJson = 'Must be valid JSON';
      }
    }
    if (selectedChecks.size === 0) errs.checks = 'Select at least one check';
    return errs;
  }

  async function handleSubmit() {
    const errs = validate();
    if (Object.keys(errs).length > 0) { setErrors(errs); return; }

    setSubmitting(true);
    setErrors({});

    // Build checks array — field_match needs field + expected from expected_json keys
    const checks = Array.from(selectedChecks).map(type => {
      if (type === 'field_match') {
        try {
          const expected = JSON.parse(expectedJson);
          return Object.entries(expected).map(([field, value]) => ({
            type: 'field_match', field, expected: String(value)
          }));
        } catch {
          return [{ type: 'field_match' }];
        }
      }
      return { type };
    }).flat();

    await onSubmit({
      name: name.trim(),
      type: scenarioType,
      prompt: prompt.trim(),
      sql_truth: sqlTruth.trim(),
      expected_json: expectedJson.trim(),
      checks: JSON.stringify(checks),
      sql_verify: scenarioType === 'action' && sqlVerify.trim() ? sqlVerify.trim() : null,
    });

    setSubmitting(false);
  }

  return (
    <div className="qa-add-form">
      {/* Type toggle */}
      <div className="qa-form-field">
        <label className="qa-form-label">Type</label>
        <div className="qa-type-toggle">
          <button
            type="button"
            className={`qa-type-toggle-btn ${scenarioType === 'filter' ? 'active' : ''}`}
            onClick={() => switchType('filter')}
          >
            Filter
          </button>
          <button
            type="button"
            className={`qa-type-toggle-btn ${scenarioType === 'action' ? 'active' : ''}`}
            onClick={() => switchType('action')}
          >
            Action
          </button>
        </div>
      </div>

      <div className="qa-form-field">
        <label className="qa-form-label">Name {errors.name && <span className="qa-form-error">{errors.name}</span>}</label>
        <input
          className={`qa-form-input ${errors.name ? 'error' : ''}`}
          value={name}
          onChange={e => setName(e.target.value)}
          placeholder="e.g. Pending transactions in Germany"
        />
      </div>

      <div className="qa-form-field">
        <label className="qa-form-label">Prompt {errors.prompt && <span className="qa-form-error">{errors.prompt}</span>}</label>
        <input
          className={`qa-form-input ${errors.prompt ? 'error' : ''}`}
          value={prompt}
          onChange={e => setPrompt(e.target.value)}
          placeholder="e.g. pending transactions in Germany"
        />
      </div>

      <div className="qa-form-field">
        <label className="qa-form-label">SQL truth {errors.sqlTruth && <span className="qa-form-error">{errors.sqlTruth}</span>}</label>
        <textarea
          className={`qa-form-input qa-form-textarea ${errors.sqlTruth ? 'error' : ''}`}
          value={sqlTruth}
          onChange={e => setSqlTruth(e.target.value)}
          placeholder={"SELECT id, status, country\nFROM transactions\nWHERE status = 'Pending' AND country = 'DE'"}
          rows={3}
        />
      </div>

      {scenarioType === 'action' && (
        <div className="qa-form-field">
          <label className="qa-form-label">SQL verify — post-action (state confirmation)</label>
          <textarea
            className="qa-form-input qa-form-textarea qa-form-input-verify"
            value={sqlVerify}
            onChange={e => setSqlVerify(e.target.value)}
            placeholder={"SELECT id, status, flagged FROM transactions\nWHERE id IN (...) AND status = 'Completed'"}
            rows={3}
          />
        </div>
      )}

      <div className="qa-form-field">
        <label className="qa-form-label">Expected JSON {errors.expectedJson && <span className="qa-form-error">{errors.expectedJson}</span>}</label>
        <textarea
          className={`qa-form-input qa-form-textarea ${errors.expectedJson ? 'error' : ''}`}
          value={expectedJson}
          onChange={e => setExpectedJson(e.target.value)}
          placeholder='{"status":"Pending","country":"DE"}'
          rows={2}
        />
      </div>

      <div className="qa-form-field">
        <label className="qa-form-label">Checks {errors.checks && <span className="qa-form-error">{errors.checks}</span>}</label>
        <div className="qa-checks-grid">
          {AVAILABLE_CHECKS.map(({ type, label }) => (
            <button
              key={type}
              type="button"
              className={`qa-check-pill ${selectedChecks.has(type) ? 'selected' : ''}`}
              onClick={() => toggleCheck(type)}
            >
              {label}
            </button>
          ))}
        </div>
        <p className="qa-form-hint">
          field_match auto-generates one check per key in expected JSON
        </p>
      </div>

      <div className="qa-form-actions">
        <button className="qa-btn-cancel" onClick={onCancel} disabled={submitting}>
          Cancel
        </button>
        <button className="qa-btn-submit" onClick={handleSubmit} disabled={submitting}>
          {submitting ? 'Adding...' : 'Add scenario'}
        </button>
      </div>
    </div>
  );
}
