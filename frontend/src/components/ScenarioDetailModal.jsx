export default function ScenarioDetailModal({ scenario, onClose }) {
  const checks = (() => {
    try { return JSON.parse(scenario.checks); } catch { return []; }
  })();

  const expectedJson = (() => {
    try { return JSON.stringify(JSON.parse(scenario.expected_json), null, 2); } catch { return scenario.expected_json; }
  })();

  return (
    <div className="dialog-overlay" onClick={onClose}>
      <div
        className="qa-modal"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="qa-modal-header">
          <div>
            <div className="qa-modal-title">{scenario.name}</div>
            <div className="qa-modal-meta">{scenario.type} · {checks.length} check{checks.length !== 1 ? 's' : ''}</div>
          </div>
          <button className="qa-modal-close" onClick={onClose}>✕</button>
        </div>

        <div className="qa-modal-body">
          {/* Prompt */}
          <div className="qa-modal-section">
            <div className="qa-modal-section-label">Prompt</div>
            <div className="qa-modal-value">{scenario.prompt}</div>
          </div>

          {/* SQL truth */}
          <div className="qa-modal-section">
            <div className="qa-modal-section-label">SQL truth</div>
            <pre className="qa-modal-code">{scenario.sql_truth}</pre>
          </div>

          {/* SQL verify (action scenarios only) */}
          {scenario.type === 'action' && scenario.sql_verify && (
            <div className="qa-modal-section">
              <div className="qa-modal-section-label">SQL verify — post-action (state confirmation)</div>
              <pre className="qa-modal-code qa-modal-code-verify">{scenario.sql_verify}</pre>
            </div>
          )}

          {/* Expected JSON */}
          <div className="qa-modal-section">
            <div className="qa-modal-section-label">Expected Gemma JSON</div>
            <pre className="qa-modal-code">{expectedJson}</pre>
          </div>

          {/* Checks */}
          <div className="qa-modal-section">
            <div className="qa-modal-section-label">Checks ({checks.length})</div>
            <div className="qa-checks-list">
              {checks.map((check, i) => (
                <div key={i} className="qa-check-tag">
                  {check.type}
                  {check.field && <span className="qa-check-tag-detail"> · {check.field} = {check.expected}</span>}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
