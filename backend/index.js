const express = require('express');
const cors = require('cors');
const Database = require('better-sqlite3');
const path = require('path');
const { nlToFilter } = require('./lib/gemma');
const { checkRunner } = require('./lib/qa');

const app = express();
const PORT = 3001;

app.use(cors());
app.use(express.json());

const db = new Database(path.join(__dirname, 'transactions.db'));

db.exec(`
  CREATE TABLE IF NOT EXISTS audit_log (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    timestamp     TEXT,
    prompt        TEXT,
    filter_json   TEXT,
    action        TEXT,
    affected_ids  TEXT,
    record_count  INTEGER,
    authorized_by TEXT
  );

  CREATE TABLE IF NOT EXISTS qa_scenarios (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    name          TEXT NOT NULL,
    type          TEXT NOT NULL DEFAULT 'filter',
    prompt        TEXT NOT NULL,
    sql_truth     TEXT NOT NULL,
    expected_json TEXT NOT NULL,
    checks        TEXT NOT NULL,
    created_at    TEXT NOT NULL,
    sql_verify    TEXT
  );

  CREATE TABLE IF NOT EXISTS qa_results (
    id               INTEGER PRIMARY KEY AUTOINCREMENT,
    scenario_id      INTEGER NOT NULL,
    run_at           TEXT NOT NULL,
    ai_count         INTEGER,
    sql_count        INTEGER,
    ai_ids           TEXT,
    sql_ids          TEXT,
    gemma_json       TEXT,
    score            REAL,
    status           TEXT,
    check_results    TEXT,
    failure_analysis TEXT,
    FOREIGN KEY (scenario_id) REFERENCES qa_scenarios(id) ON DELETE CASCADE
  )
`);

try { db.prepare("ALTER TABLE qa_scenarios ADD COLUMN sql_verify TEXT").run(); } catch {}

function getFilteredIds(filters) {
  let query = 'SELECT id FROM transactions WHERE 1=1';
  const params = [];

  if (filters.merchant) {
    const merchants = filters.merchant.split(',').map(m => m.trim());
    const placeholders = merchants.map(() => 'merchant LIKE ?').join(' OR ');
    query += ` AND (${placeholders})`;
    params.push(...merchants.map(m => `%${m}%`));
  }
  if (filters.category) { query += ' AND category = ?'; params.push(filters.category); }
  if (filters.status) {
    const statuses = filters.status.split(',').map(s => s.trim());
    query += ` AND status IN (${statuses.map(() => '?').join(',')})`;
    params.push(...statuses);
  }
  if (filters.country)  { query += ' AND country = ?'; params.push(filters.country); }
  if (filters.currency) { query += ' AND currency = ?'; params.push(filters.currency); }
  if (filters.amount_min) { query += ' AND amount >= ?'; params.push(parseFloat(filters.amount_min)); }
  if (filters.amount_max) { query += ' AND amount <= ?'; params.push(parseFloat(filters.amount_max)); }
  if (filters.date_from) { query += ' AND date >= ?'; params.push(filters.date_from); }
  if (filters.date_to)   { query += ' AND date <= ?'; params.push(filters.date_to); }
  if (filters.flagged !== undefined && filters.flagged !== '') {
    query += ' AND flagged = ?';
    params.push(filters.flagged === 'true' || filters.flagged === true ? 1 : 0);
  }
  if (filters.account_id) {
    const ids = filters.account_id.split(',').map(id => id.trim());
    query += ` AND account_id IN (${ids.map(() => '?').join(',')})`;
    params.push(...ids);
  }

  query += ' LIMIT 500';
  return db.prepare(query).all(...params).map(r => r.id);
}

// Shared query logic used by /api/transactions and the QA runner.
// Returns full rows (not just IDs) so the QA runner can do field_match checks.
function queryTransactions(filters) {
  let query = 'SELECT * FROM transactions WHERE 1=1';
  const params = [];

  if (filters.merchant) {
    const merchants = filters.merchant.split(',').map(m => m.trim());
    query += ` AND (${merchants.map(() => 'merchant LIKE ?').join(' OR ')})`;
    params.push(...merchants.map(m => `%${m}%`));
  }
  if (filters.category) { query += ' AND category = ?'; params.push(filters.category); }
  if (filters.status) {
    const statuses = filters.status.split(',').map(s => s.trim());
    query += ` AND status IN (${statuses.map(() => '?').join(',')})`;
    params.push(...statuses);
  }
  if (filters.country)   { query += ' AND country = ?';   params.push(filters.country); }
  if (filters.currency)  { query += ' AND currency = ?';  params.push(filters.currency); }
  if (filters.amount_min) { query += ' AND amount >= ?';  params.push(parseFloat(filters.amount_min)); }
  if (filters.amount_max) { query += ' AND amount <= ?';  params.push(parseFloat(filters.amount_max)); }
  if (filters.date_from) { query += ' AND date >= ?';     params.push(filters.date_from); }
  if (filters.date_to)   { query += ' AND date <= ?';     params.push(filters.date_to); }
  if (filters.flagged !== undefined && filters.flagged !== '') {
    query += ' AND flagged = ?';
    params.push(filters.flagged === 'true' || filters.flagged === true ? 1 : 0);
  }
  if (filters.account_id) {
    const ids = filters.account_id.split(',').map(id => id.trim());
    query += ` AND account_id IN (${ids.map(() => '?').join(',')})`;
    params.push(...ids);
  }

  return db.prepare(query).all(...params);
}

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.get('/api/transactions', (req, res) => {
  const {
    merchant, category, status, country, currency,
    amount_min, amount_max, date_from, date_to, flagged
  } = req.query;

  let query = 'SELECT * FROM transactions WHERE 1=1';
  const params = [];

  if (merchant) {
    const merchants = merchant.split(',').map(m => m.trim());
    const placeholders = merchants.map(() => 'merchant LIKE ?').join(' OR ');
    query += ` AND (${placeholders})`;
    params.push(...merchants.map(m => `%${m}%`));
  }
  if (category) { query += ' AND category = ?'; params.push(category); }
  if (status) {
    const statuses = status.split(',').map(s => s.trim());
    query += ` AND status IN (${statuses.map(() => '?').join(',')})`;
    params.push(...statuses);
  }
  if (country)  { query += ' AND country = ?'; params.push(country); }
  if (currency) { query += ' AND currency = ?'; params.push(currency); }
  if (amount_min) { query += ' AND amount >= ?'; params.push(parseFloat(amount_min)); }
  if (amount_max) { query += ' AND amount <= ?'; params.push(parseFloat(amount_max)); }
  if (date_from) { query += ' AND date >= ?'; params.push(date_from); }
  if (date_to)   { query += ' AND date <= ?'; params.push(date_to); }
  if (flagged !== undefined && flagged !== '') {
    query += ' AND flagged = ?';
    params.push(flagged === 'true' ? 1 : 0);
  }
  if (req.query.account_id) {
    const ids = req.query.account_id.split(',').map(id => id.trim());
    query += ` AND account_id IN (${ids.map(() => '?').join(',')})`;
    params.push(...ids);
  }

  query += ' LIMIT 500';

  try {
    const rows = db.prepare(query).all(...params);
    res.json({ total: rows.length, rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/gemma', async (req, res) => {
  const { query } = req.body;
  if (!query) {
    res.status(400).json({ error: 'Query is required' });
    return;
  }
  try {
    const result = await nlToFilter(query);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/action/preview', (req, res) => {
  const { filters } = req.body;
  try {
    const ids = getFilteredIds(filters);
    const rows = db.prepare(
      `SELECT id, status, merchant, amount FROM transactions WHERE id IN (${ids.map(() => '?').join(',')})`
    ).all(...ids);
    res.json({ count: ids.length, rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/action/mark-valid', (req, res) => {
  const { filters, prompt, filter_json } = req.body;
  try {
    const ids = getFilteredIds(filters);
    if (ids.length === 0) return res.json({ success: true, affected: 0 });
    db.prepare(`UPDATE transactions SET status = 'Completed' WHERE id IN (${ids.map(() => '?').join(',')})`).run(...ids);
    db.prepare(`INSERT INTO audit_log (timestamp, prompt, filter_json, action, affected_ids, record_count, authorized_by) VALUES (?, ?, ?, ?, ?, ?, ?)`).run(
      new Date().toISOString(), prompt, filter_json, 'Mark as Valid', JSON.stringify(ids), ids.length, 'admin'
    );
    res.json({ success: true, affected: ids.length });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/action/mark-reviewed', (req, res) => {
  const { filters, prompt, filter_json } = req.body;
  try {
    const ids = getFilteredIds(filters);
    if (ids.length === 0) return res.json({ success: true, affected: 0 });
    db.prepare(`UPDATE transactions SET status = 'Under Review' WHERE id IN (${ids.map(() => '?').join(',')})`).run(...ids);
    db.prepare(`INSERT INTO audit_log (timestamp, prompt, filter_json, action, affected_ids, record_count, authorized_by) VALUES (?, ?, ?, ?, ?, ?, ?)`).run(
      new Date().toISOString(), prompt, filter_json, 'Mark as Reviewed', JSON.stringify(ids), ids.length, 'admin'
    );
    res.json({ success: true, affected: ids.length });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/action/flag', (req, res) => {
  const { filters, prompt, filter_json } = req.body;
  try {
    const ids = getFilteredIds(filters);
    if (ids.length === 0) return res.json({ success: true, affected: 0 });
    db.prepare(`UPDATE transactions SET status = 'Flagged', flagged = 1 WHERE id IN (${ids.map(() => '?').join(',')})`).run(...ids);
    db.prepare(`INSERT INTO audit_log (timestamp, prompt, filter_json, action, affected_ids, record_count, authorized_by) VALUES (?, ?, ?, ?, ?, ?, ?)`).run(
      new Date().toISOString(), prompt, filter_json, 'Flag for Review', JSON.stringify(ids), ids.length, 'admin'
    );
    res.json({ success: true, affected: ids.length });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/audit-log', (req, res) => {
  const rows = db.prepare('SELECT * FROM audit_log ORDER BY timestamp DESC LIMIT 100').all();
  res.json(rows);
});



// ─── QA endpoints ─────────────────────────────────────────────────────────────

// GET /api/qa/scenarios — list all scenarios, newest first
app.get('/api/qa/scenarios', (req, res) => {
  try {
    const rows = db.prepare('SELECT * FROM qa_scenarios ORDER BY created_at DESC').all();
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/qa/scenarios — add a new scenario
app.post('/api/qa/scenarios', (req, res) => {
  const { name, type = 'filter', prompt, sql_truth, expected_json, checks, sql_verify = null } = req.body;

  if (!name || !prompt || !sql_truth || !expected_json || !checks) {
    return res.status(400).json({ error: 'Missing required fields: name, prompt, sql_truth, expected_json, checks' });
  }

  try { JSON.parse(expected_json); } catch {
    return res.status(400).json({ error: 'expected_json must be valid JSON' });
  }
  try { JSON.parse(checks); } catch {
    return res.status(400).json({ error: 'checks must be a valid JSON array' });
  }

  try {
    const created_at = new Date().toISOString();
    const result = db.prepare(
      'INSERT INTO qa_scenarios (name, type, prompt, sql_truth, expected_json, checks, created_at, sql_verify) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    ).run(name, type, prompt, sql_truth, expected_json, checks, created_at, sql_verify);
    const created = db.prepare('SELECT * FROM qa_scenarios WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json(created);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/qa/scenarios/:id — delete scenario + cascade to its results
app.delete('/api/qa/scenarios/:id', (req, res) => {
  const { id } = req.params;
  try {
    db.pragma('foreign_keys = ON');
    const result = db.prepare('DELETE FROM qa_scenarios WHERE id = ?').run(id);
    if (result.changes === 0) return res.status(404).json({ error: 'Scenario not found' });
    res.json({ success: true, deleted: Number(id) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/qa/run/:id — run a single scenario end-to-end
app.post('/api/qa/run/:id', async (req, res) => {
  const { id } = req.params;
  try {
    // 1. Fetch scenario
    const scenario = db.prepare('SELECT * FROM qa_scenarios WHERE id = ?').get(id);
    if (!scenario) return res.status(404).json({ error: 'Scenario not found' });

    // 2. Call Gemma — normalise to filter object (strips action key if present)
    // 2. Call Gemma — preserve full response for action scenarios
    const gemmaResult = await nlToFilter(scenario.prompt);
    const isActionResponse = gemmaResult.filter && typeof gemmaResult.filter === 'object' && gemmaResult.action;
    const gemmaJson = gemmaResult; // full response — stored and used for intent_match
    const filterJson = isActionResponse ? gemmaResult.filter : gemmaResult; // filter only for querying
    // 3. Query transactions using Gemma filter (direct function call, no HTTP)
    const aiRecords = queryTransactions(filterJson);

    console.log('isActionResponse:', isActionResponse);
    console.log('filterJson:', JSON.stringify(filterJson));

    // 4. Run SQL truth directly
    let truthRecords = [];
    try {
      truthRecords = db.prepare(scenario.sql_truth).all();
    } catch (sqlErr) {
      return res.status(400).json({ error: `sql_truth query failed: ${sqlErr.message}` });
    }

    // 5a. For filter scenarios — run checks directly
    // 5b. For action scenarios — execute inside a savepoint, capture before/after, rollback
    const aiIds = aiRecords.map(r => r.id);
    let beforeRecords = [];
    let afterRecords = [];
    let verifyRecords = [];
    const detectedAction = isActionResponse ? gemmaResult.action : null;

    if (scenario.type === 'action' && isActionResponse && detectedAction && aiIds.length > 0) {
      const actionMap = {
        'mark-valid':    () => db.prepare(`UPDATE transactions SET status = 'Completed' WHERE id IN (${aiIds.map(() => '?').join(',')})`).run(...aiIds),
        'mark-reviewed': () => db.prepare(`UPDATE transactions SET status = 'Under Review' WHERE id IN (${aiIds.map(() => '?').join(',')})`).run(...aiIds),
        'flag':          () => db.prepare(`UPDATE transactions SET status = 'Flagged', flagged = 1 WHERE id IN (${aiIds.map(() => '?').join(',')})`).run(...aiIds),
      };

      const idPlaceholders = aiIds.map(() => '?').join(',');

      // Capture state before action
      beforeRecords = db.prepare(`SELECT id, status, flagged FROM transactions WHERE id IN (${idPlaceholders})`).all(...aiIds);

      // Execute action inside savepoint then rollback — DB unchanged after this block
      db.prepare('SAVEPOINT qa_run').run();
      try {
        if (actionMap[detectedAction]) actionMap[detectedAction]();
        afterRecords = db.prepare(`SELECT id, status, flagged FROM transactions WHERE id IN (${idPlaceholders})`).all(...aiIds);

        // Run post-state SQL verify query if provided
        if (scenario.sql_verify) {
          try { verifyRecords = db.prepare(scenario.sql_verify).all(); } catch (e) { console.error('Verify query failed:', e.message); }
        }
      } finally {
        db.prepare('ROLLBACK TO SAVEPOINT qa_run').run();
        db.prepare('RELEASE SAVEPOINT qa_run').run();
      }
    }

    // 5. Run checks — pass before/after/verify for Layer 3 action checks
    const { score, status, checkResults, sqlIds } = checkRunner(scenario, gemmaJson, aiRecords, truthRecords, beforeRecords, afterRecords, detectedAction, verifyRecords);

    // 6. Ask Gemma for plain-English failure analysis if any checks failed
    let failureAnalysis = null;
    const failedChecks = checkResults.filter(c => !c.passed);
    if (failedChecks.length > 0) {
      const failurePrompt = `You are a QA analyst for a banking transaction system.

A test scenario called "${scenario.name}" was run with this prompt: "${scenario.prompt}"

Expected Gemma JSON: ${scenario.expected_json}
Actual Gemma JSON:   ${JSON.stringify(gemmaJson)}

The following checks failed:
${failedChecks.map(c => `- ${c.type}: ${c.detail}`).join('\n')}

In 2-3 plain English sentences, explain why these checks likely failed and what Gemma misunderstood.
Return only the explanation, no JSON, no bullet points.`;

      try {
        const analysisResponse = await fetch('http://localhost:11434/api/generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ model: 'gemma3', prompt: failurePrompt, stream: false })
        });
        const analysisData = await analysisResponse.json();
        failureAnalysis = analysisData.response?.trim() ?? null;
      } catch {
        failureAnalysis = null; // non-fatal
      }
    }

    // 7. Persist result
    const run_at = new Date().toISOString();
    db.prepare(`
      INSERT INTO qa_results
        (scenario_id, run_at, ai_count, sql_count, ai_ids, sql_ids, gemma_json, score, status, check_results, failure_analysis)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      scenario.id, run_at,
      aiRecords.length, truthRecords.length,
      JSON.stringify(aiIds), JSON.stringify(sqlIds),
      JSON.stringify(gemmaJson),
      score, status,
      JSON.stringify(checkResults),
      failureAnalysis
    );

    // 8. Return full result
    res.json({
      scenario_id: scenario.id,
      run_at, score, status,
      ai_count: aiRecords.length,
      sql_count: truthRecords.length,
      gemma_json: gemmaJson,
      expected_json: JSON.parse(scenario.expected_json),
      check_results: checkResults,
      failure_analysis: failureAnalysis
    });

    } catch (err) {
    console.error('QA run error:', err);
    res.status(500).json({ error: err.message });
  }
});

// GET /api/qa/results — last 100 results joined with scenario name, newest first
app.get('/api/qa/results', (req, res) => {
  try {
    const rows = db.prepare(`
      SELECT
        r.id, r.scenario_id, r.run_at, r.ai_count, r.sql_count,
        r.gemma_json, r.score, r.status, r.check_results, r.failure_analysis,
        s.name AS scenario_name, s.expected_json, s.type AS scenario_type
      FROM qa_results r
      JOIN qa_scenarios s ON s.id = r.scenario_id
      ORDER BY r.run_at DESC
      LIMIT 100
    `).all();
    res.json(rows);
    } catch (err) {
    console.error('QA run error:', err);
    res.status(500).json({ error: err.message });
  }
});2

app.listen(PORT, () => {
  console.log(`Backend running on http://localhost:${PORT}`);
});