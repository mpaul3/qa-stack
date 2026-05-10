import { useState } from 'react';
import CheckDetail from './CheckDetail';

export default function ResultsPanel({ scenarios, results, latestResults }) {
  const [filterScenarioId, setFilterScenarioId] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all'); // 'all' | 'pass' | 'warn' | 'fail'
  const [expandedRow, setExpandedRow] = useState(null);

  // Score card counts — based on latest result per scenario
  const latest = Object.values(latestResults);
  const passCount = latest.filter(r => r.status === 'pass').length;
  const warnCount = latest.filter(r => r.status === 'warn').length;
  const failCount = latest.filter(r => r.status === 'fail').length;

  function handleCardClick(status) {
    setFilterStatus(prev => prev === status ? 'all' : status);
    setFilterScenarioId('all');
    setExpandedRow(null);
  }

  function handleScenarioFilter(id) {
    setFilterScenarioId(id);
    setFilterStatus('all');
    setExpandedRow(null);
  }

  // Flatten check results from latest run per scenario
  const flatRows = results
    .filter(r => filterScenarioId === 'all' || String(r.scenario_id) === String(filterScenarioId))
    .filter(r => latestResults[r.scenario_id]?.id === r.id)
    .filter(r => filterStatus === 'all' || r.status === filterStatus)
    .flatMap(r => {
      const checks = (() => { try { return JSON.parse(r.check_results); } catch { return []; } })();
      const gemmaJson = (() => { try { return JSON.parse(r.gemma_json); } catch { return {}; } })();
      const expectedJson = (() => { try { return JSON.parse(r.expected_json); } catch { return {}; } })();
      return checks.map((check, idx) => ({
        rowKey: `${r.id}-${idx}`,
        scenarioName: r.scenario_name,
        checkType: check.type,
        passed: check.passed,
        detail: check.detail,
        runAt: r.run_at,
        failureAnalysis: r.failure_analysis,
        gemmaJson,
        expectedJson,
      }));
    });

  function toggleRow(key) {
    setExpandedRow(prev => prev === key ? null : key);
  }

  return (
    <div className="qa-results">

      {/* Score cards — all clickable, click again to clear */}
      <div className="qa-cards">
        <div
          className={`qa-card qa-card-clickable ${filterStatus === 'all' && filterScenarioId === 'all' ? 'qa-card-active' : ''}`}
          onClick={() => { setFilterStatus('all'); setFilterScenarioId('all'); setExpandedRow(null); }}
        >
          <div className="qa-card-label">Scenarios</div>
          <div className="qa-card-value">{scenarios.length}</div>
        </div>
        <div
          className={`qa-card qa-card-clickable ${filterStatus === 'pass' ? 'qa-card-active-pass' : ''}`}
          onClick={() => handleCardClick('pass')}
        >
          <div className="qa-card-label">Pass</div>
          <div className="qa-card-value qa-pass">{passCount}</div>
        </div>
        <div
          className={`qa-card qa-card-clickable ${filterStatus === 'warn' ? 'qa-card-active-warn' : ''}`}
          onClick={() => handleCardClick('warn')}
        >
          <div className="qa-card-label">Warn</div>
          <div className="qa-card-value qa-warn">{warnCount}</div>
        </div>
        <div
          className={`qa-card qa-card-clickable ${filterStatus === 'fail' ? 'qa-card-active-fail' : ''}`}
          onClick={() => handleCardClick('fail')}
        >
          <div className="qa-card-label">Fail</div>
          <div className="qa-card-value qa-fail">{failCount}</div>
        </div>
      </div>

      {/* Filter bar */}
      <div className="qa-filter-bar">
        <label className="qa-filter-label">Scenario</label>
        <select
          className="qa-filter-select"
          value={filterScenarioId}
          onChange={e => handleScenarioFilter(e.target.value)}
        >
          <option value="all">All scenarios</option>
          {scenarios.map(s => (
            <option key={s.id} value={s.id}>{s.name}</option>
          ))}
        </select>
        {filterStatus !== 'all' && (
          <span
            className={`qa-status-pill qa-status-${filterStatus}`}
            onClick={() => setFilterStatus('all')}
            title="Clear filter"
            style={{ cursor: 'pointer' }}
          >
            {filterStatus} ✕
          </span>
        )}
        <span className="qa-result-count">{flatRows.length} check{flatRows.length !== 1 ? 's' : ''}</span>
      </div>

      {/* Check table */}
      <div className="qa-table-wrap">
        {flatRows.length === 0 ? (
          <div className="qa-empty" style={{ padding: '32px' }}>
            {results.length === 0
              ? 'No results yet. Run a scenario to see check results here.'
              : 'No checks match the current filter.'}
          </div>
        ) : (
          <table className="qa-table">
            <thead>
              <tr>
                <th>Scenario</th>
                <th>Check type</th>
                <th>Result</th>
                <th>Detail</th>
                <th>Run at</th>
              </tr>
            </thead>
            <tbody>
              {flatRows.map(row => (
                <>
                  <tr
                    key={row.rowKey}
                    className={`qa-table-row clickable ${expandedRow === row.rowKey ? 'expanded' : ''}`}
                    onClick={() => toggleRow(row.rowKey)}
                  >
                    <td className="qa-td-muted">{row.scenarioName}</td>
                    <td><span className="qa-check-type">{row.checkType}</span></td>
                    <td>
                      <span className={row.passed ? 'qa-result-pass' : 'qa-result-fail'}>
                        {row.passed ? 'Pass' : 'Fail'} ▾
                      </span>
                    </td>
                    <td className="qa-td-muted">{row.detail}</td>
                    <td className="qa-td-muted">
                      {new Date(row.runAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
                    </td>
                  </tr>

                  {expandedRow === row.rowKey && (
                    <tr key={`${row.rowKey}-detail`} className="qa-detail-row">
                      <td colSpan={5}>
                        <CheckDetail
                          passed={row.passed}
                          expectedJson={row.expectedJson}
                          gemmaJson={row.gemmaJson}
                          failureAnalysis={row.failureAnalysis}
                          detail={row.detail}
                          checkType={row.checkType}
                        />
                      </td>
                    </tr>
                  )}
                </>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}