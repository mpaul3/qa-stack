const express = require('express');
const cors = require('cors');
const Database = require('better-sqlite3');
const path = require('path');
const { nlToFilter } = require('./lib/gemma');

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
  )
`);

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

app.listen(PORT, () => {
  console.log(`Backend running on http://localhost:${PORT}`);
});