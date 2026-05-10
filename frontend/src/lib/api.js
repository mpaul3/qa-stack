const BASE_URL = 'http://localhost:3001';

const VALID_CATEGORIES = [
  'shopping', 'groceries', 'transfer', 'entertainment',
  'transport', 'food', 'drink', 'technology', 'utilities', 'fuel'
];

export async function fetchTransactions(filters = {}) {
  const params = new URLSearchParams();

  Object.entries(filters).forEach(([key, value]) => {
    if (value !== '' && value !== undefined) {
      params.append(key, value);
    }
  });

  const res = await fetch(`${BASE_URL}/api/transactions?${params.toString()}`);
  const data = await res.json();
  return data;
}

export async function queryGemma(query) {
  const res = await fetch(`${BASE_URL}/api/gemma`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query }),
  });
  const data = await res.json();

  const queryLower = query.toLowerCase();

  // Handle action response shape: { filter: {...}, action: "mark-reviewed" }
  const isActionResponse = data.filter && typeof data.filter === 'object';
  const rawFilter = isActionResponse ? data.filter : data;
  let action = isActionResponse ? data.action : null;


    // Strip action if query doesn't contain explicit action verbs
if (!isActionResponse && action) {
  action = null;
}

  // Remap 'account' to 'account_id'
  if (rawFilter.account && !rawFilter.account_id) {
    rawFilter.account_id = rawFilter.account;
    delete rawFilter.account;
  }


  // Strip category if not mentioned
  const mentionsCategory = VALID_CATEGORIES.some(cat => queryLower.includes(cat));
  if (!mentionsCategory && rawFilter.category) {
    delete rawFilter.category;
  }

  // Handle arrays
  Object.entries(rawFilter).forEach(([key, value]) => {
    if (Array.isArray(value)) {
      rawFilter[key] = value.join(',');
    }
  });

  // Strip empty/invalid values
  const filter = Object.fromEntries(
    Object.entries(rawFilter).filter(([key, value]) => {
      if (value === '' || value === null || value === undefined) return false;
      if (value === '*') return false;
      if ((key === 'amount_min' || key === 'amount_max') && value === 0) return false;
      return true;
    })
  );

  return { filter, action };
}

export async function executeAction(action, filters, prompt, filter_json) {
  const endpoints = {
    'mark-valid': '/api/action/mark-valid',
    'mark-reviewed': '/api/action/mark-reviewed',
    'flag': '/api/action/flag',
  };

  const res = await fetch(`${BASE_URL}${endpoints[action]}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ filters, prompt, filter_json }),
  });
  const data = await res.json();
  return data;
}

export async function fetchAuditLog() {
  const res = await fetch(`${BASE_URL}/api/audit-log`);
  const data = await res.json();
  return data;
}

export async function previewAction(filters) {
  const res = await fetch(`${BASE_URL}/api/action/preview`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ filters }),
  });
  const data = await res.json();
  return data;
}
// ─── QA API ──────────────────────────────────────────────────────────────────

export async function fetchQAScenarios() {
  const res = await fetch(`${BASE_URL}/api/qa/scenarios`);
  return res.json();
}

export async function createQAScenario(scenario) {
  const res = await fetch(`${BASE_URL}/api/qa/scenarios`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(scenario),
  });
  return res.json();
}

export async function deleteQAScenario(id) {
  const res = await fetch(`${BASE_URL}/api/qa/scenarios/${id}`, {
    method: 'DELETE',
  });
  return res.json();
}

export async function runQAScenario(id) {
  const res = await fetch(`${BASE_URL}/api/qa/run/${id}`, {
    method: 'POST',
  });
  return res.json();
}

export async function fetchQAResults() {
  const res = await fetch(`${BASE_URL}/api/qa/results`);
  return res.json();
}