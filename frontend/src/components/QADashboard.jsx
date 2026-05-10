import { useState, useEffect, useCallback } from 'react';
import { fetchQAScenarios, fetchQAResults, runQAScenario, deleteQAScenario, createQAScenario } from '../lib/api';
import ScenarioList from './ScenarioList';
import AddScenarioForm from './AddScenarioForm';
import ScenarioDetailModal from './ScenarioDetailModal';
import ResultsPanel from './ResultsPanel';

export default function QADashboard() {
  const [scenarios, setScenarios] = useState([]);
  const [results, setResults] = useState([]);
  const [runningId, setRunningId] = useState(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [detailScenario, setDetailScenario] = useState(null); // scenario to show in modal
  const [error, setError] = useState(null);

  const loadScenarios = useCallback(async () => {
    try {
      const data = await fetchQAScenarios();
      setScenarios(data);
    } catch (err) {
      setError('Failed to load scenarios');
    }
  }, []);

  const loadResults = useCallback(async () => {
    try {
      const data = await fetchQAResults();
      setResults(data);
    } catch (err) {
      setError('Failed to load results');
    }
  }, []);

  useEffect(() => {
    loadScenarios();
    loadResults();
  }, [loadScenarios, loadResults]);

  async function handleRun(id) {
    setRunningId(id);
    setError(null);
    try {
      await runQAScenario(id);
      await loadResults();
      // Refresh scenarios to get updated latest score (derived from results)
      await loadScenarios();
    } catch (err) {
      setError(`Run failed: ${err.message}`);
    } finally {
      setRunningId(null);
    }
  }

  async function handleDelete(id) {
    try {
      await deleteQAScenario(id);
      setScenarios(prev => prev.filter(s => s.id !== id));
      setResults(prev => prev.filter(r => r.scenario_id !== id));
    } catch (err) {
      setError('Delete failed');
    }
  }

  async function handleAdd(scenarioData) {
    try {
      const created = await createQAScenario(scenarioData);
      if (created.error) {
        setError(created.error);
        return;
      }
      setScenarios(prev => [created, ...prev]);
      setShowAddForm(false);
    } catch (err) {
      setError('Failed to create scenario');
    }
  }

  // Latest result per scenario (for score badges)
  const latestResultByScenario = results.reduce((acc, r) => {
    if (!acc[r.scenario_id] || r.run_at > acc[r.scenario_id].run_at) {
      acc[r.scenario_id] = r;
    }
    return acc;
  }, {});

  return (
    <div className="qa-layout">
      {error && (
        <div className="qa-error" onClick={() => setError(null)}>
          {error} <span style={{ marginLeft: 8, opacity: 0.6 }}>✕</span>
        </div>
      )}

      {/* Left — scenario list + add form */}
      <div className="qa-left">
        <div className="qa-pane-header">
          <span className="qa-pane-title">Scenarios</span>
          <div style={{ display: 'flex', gap: '6px' }}>
            <button
              className="qa-hdr-btn"
              onClick={() => setShowAddForm(v => !v)}
            >
              {showAddForm ? 'Cancel' : '+ Add'}
            </button>
          </div>
        </div>

        <div className="qa-scenario-scroll">
          <ScenarioList
            scenarios={scenarios}
            latestResults={latestResultByScenario}
            runningId={runningId}
            onRun={handleRun}
            onDelete={handleDelete}
            onViewDetail={setDetailScenario}
          />
        </div>

        {showAddForm && (
          <AddScenarioForm
            onSubmit={handleAdd}
            onCancel={() => setShowAddForm(false)}
          />
        )}
      </div>

      {/* Right — score cards + results table */}
      <div className="qa-right">
        <div className="qa-pane-header">
          <span className="qa-pane-title">Results</span>
        </div>
        <ResultsPanel
          scenarios={scenarios}
          results={results}
          latestResults={latestResultByScenario}
        />
      </div>

      {/* Scenario detail modal */}
      {detailScenario && (
        <ScenarioDetailModal
          scenario={detailScenario}
          onClose={() => setDetailScenario(null)}
        />
      )}
    </div>
  );
}
