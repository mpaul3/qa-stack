import { useState } from 'react';

function scoreBadgeClass(status) {
  if (status === 'pass') return 'qa-badge-pass';
  if (status === 'warn') return 'qa-badge-warn';
  if (status === 'fail') return 'qa-badge-fail';
  return 'qa-badge-none';
}

function formatScore(score) {
  if (score === undefined || score === null) return 'Not run';
  return `${Math.round(score * 100)}%`;
}

export default function ScenarioList({ scenarios, latestResults, runningId, onRun, onDelete, onViewDetail }) {
  const [hoveredId, setHoveredId] = useState(null);

  if (scenarios.length === 0) {
    return (
      <div className="qa-empty">
        No scenarios yet. Add one to get started.
      </div>
    );
  }

  return (
    <div>
      {scenarios.map(scenario => {
        const latest = latestResults[scenario.id];
        const isRunning = runningId === scenario.id;
        const checks = (() => { try { return JSON.parse(scenario.checks).length; } catch { return 0; } })();

        return (
          <div
            key={scenario.id}
            className="qa-scenario-row"
            onMouseEnter={() => setHoveredId(scenario.id)}
            onMouseLeave={() => setHoveredId(null)}
          >
            {/* Name — clickable to view detail */}
            <div className="qa-scenario-body">
              <button
                className="qa-scenario-name"
                onClick={() => onViewDetail(scenario)}
                title="View scenario definition"
              >
                {scenario.name}
              </button>
              <span className="qa-scenario-meta">
                {scenario.type} · {checks} check{checks !== 1 ? 's' : ''}
                {latest && ` · ${new Date(latest.run_at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`}
              </span>
            </div>

            {/* Right side controls */}
            <div className="qa-scenario-controls">
              <span className={`qa-badge ${scoreBadgeClass(latest?.status)}`}>
                {formatScore(latest?.score)}
              </span>

              <button
                className={`qa-run-btn ${isRunning ? 'running' : ''}`}
                onClick={() => onRun(scenario.id)}
                disabled={isRunning || runningId !== null}
                title="Run scenario"
              >
                {isRunning ? '...' : 'Run'}
              </button>

              {hoveredId === scenario.id && (
                <button
                  className="qa-delete-btn"
                  onClick={() => onDelete(scenario.id)}
                  title="Delete scenario"
                >
                  ✕
                </button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
