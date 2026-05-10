export default function CheckDetail({ passed, expectedJson, gemmaJson, failureAnalysis, detail, checkType }) {
  const expectedStr = JSON.stringify(expectedJson, null, 2);
  const actualStr   = JSON.stringify(gemmaJson,   null, 2);

  // Keys that differ between expected and actual
  const diffKeys = new Set(
    [...Object.keys(expectedJson || {}), ...Object.keys(gemmaJson || {})]
      .filter(k => JSON.stringify(expectedJson?.[k]) !== JSON.stringify(gemmaJson?.[k]))
  );

  function highlightedLines(jsonStr) {
    if (!jsonStr) return null;
    return jsonStr.split('\n').map((line, i) => {
      const isDiff = Array.from(diffKeys).some(key => line.includes(`"${key}"`));
      return (
        <span key={i} style={isDiff
          ? { color: '#ef4444', background: '#1f0a0a', display: 'block' }
          : { display: 'block' }}
        >{line}</span>
      );
    });
  }

  // ── PASS state ───────────────────────────────────────────────────────────────
  if (passed) {
    return (
      <div className="qa-detail-box">

        {/* Full detail text */}
        <div className="qa-detail-section">
          <div className="qa-detail-section-label">What was confirmed</div>
          <div className="qa-detail-full-text qa-detail-full-pass">{detail}</div>
        </div>

        {/* JSON confirmation */}
        <div className="qa-detail-section">
          <div className="qa-detail-section-label">Gemma output — matched expected</div>
          <div className="qa-diff-grid">
            <div className="qa-diff-block">
              <div className="qa-diff-block-label">Expected</div>
              <pre className="qa-diff-pre">{expectedStr}</pre>
            </div>
            <div className="qa-diff-block">
              <div className="qa-diff-block-label">Actual (Gemma)</div>
              <pre className="qa-diff-pre" style={{ color: '#10b981' }}>{actualStr}</pre>
            </div>
          </div>
        </div>

      </div>
    );
  }

  // ── FAIL state ───────────────────────────────────────────────────────────────
  return (
    <div className="qa-detail-box">

      {/* Full detail text — no truncation */}
      <div className="qa-detail-section">
        <div className="qa-detail-section-label">What went wrong</div>
        <div className="qa-detail-full-text qa-detail-full-fail">{detail}</div>
      </div>

      {/* JSON diff — only shown for intent/extras checks where the filter itself is wrong */}
      {(checkType === 'intent_match' || checkType === 'json_no_extras') && (
        <div className="qa-detail-section">
          <div className="qa-detail-section-label">Filter diff — expected vs actual Gemma output</div>
          <div className="qa-diff-grid">
            <div className="qa-diff-block">
              <div className="qa-diff-block-label">Expected</div>
              <pre className="qa-diff-pre">{highlightedLines(expectedStr)}</pre>
            </div>
            <div className="qa-diff-block">
              <div className="qa-diff-block-label">Actual (Gemma)</div>
              <pre className="qa-diff-pre">{highlightedLines(actualStr)}</pre>
            </div>
          </div>
        </div>
      )}

      {/* For record-level failures show filter context so user knows what was sent */}
      {(checkType === 'count_match' || checkType === 'no_hallucination' || checkType === 'completeness' || checkType === 'field_match') && (
        <div className="qa-detail-section">
          <div className="qa-detail-section-label">Filter Gemma used</div>
          <pre className="qa-diff-pre" style={{ background: '#0f0f23', border: '1px solid #2a2a4a', borderRadius: 6, padding: '8px 12px' }}>
            {actualStr}
          </pre>
        </div>
      )}

      {/* Gemma failure analysis */}
      <div className="qa-detail-section">
        <div className="qa-detail-section-label">Gemma failure analysis</div>
        <div className="qa-explanation">
          {failureAnalysis || <span style={{ color: '#6b7280' }}>No analysis available for this check.</span>}
        </div>
      </div>

    </div>
  );
}