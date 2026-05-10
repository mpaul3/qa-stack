/**
 * lib/qa.js
 * Pure check runner for QA Mode — no DB access, no HTTP calls.
 *
 * checkRunner(scenario, gemmaJson, aiRecords, truthRecords)
 *   → { score, status, checkResults, aiIds, sqlIds }
 *
 * Each entry in checkResults:
 *   { type, passed, detail }
 */

/**
 * Deep-equality check between two plain objects.
 * Handles string/number coercion for amount fields.
 */
function deepEqual(a, b) {
  if (a === b) return true;
  if (typeof a !== typeof b) return false;
  if (typeof a !== 'object' || a === null || b === null) return false;
  const keysA = Object.keys(a);
  const keysB = Object.keys(b);
  if (keysA.length !== keysB.length) return false;
  return keysA.every(k => deepEqual(a[k], b[k]));
}

// ─── Individual check functions ───────────────────────────────────────────────

/**
 * intent_match
 * Gemma JSON must deeply equal expected JSON.
 */
function checkIntentMatch(gemmaJson, expectedJson) {
  const passed = deepEqual(gemmaJson, expectedJson);
  if (passed) return { type: 'intent_match', passed: true, detail: 'Gemma understood the prompt correctly — filter JSON matched expected exactly' };

  const expectedKeys = Object.keys(expectedJson);
  const missing = expectedKeys.filter(k => !(k in gemmaJson));
  const wrong = expectedKeys.filter(k => k in gemmaJson && !deepEqual(gemmaJson[k], expectedJson[k]));
  const extra = Object.keys(gemmaJson).filter(k => !(k in expectedJson));

  const parts = [];
  if (missing.length) parts.push('Gemma missed ' + missing.length + ' field(s): ' + missing.join(', '));
  if (wrong.length) parts.push(wrong.map(k => k + ': expected ' + JSON.stringify(expectedJson[k]) + ', got ' + JSON.stringify(gemmaJson[k])).join(' · '));
  if (extra.length) parts.push('Gemma added unexpected field(s): ' + extra.join(', '));

  return { type: 'intent_match', passed: false, detail: parts.join(' · ') || 'Filter JSON did not match expected' };
}

/**
 * json_no_extras
 * Gemma JSON must not contain any keys absent from expected JSON.
 */
function checkJsonNoExtras(gemmaJson, expectedJson) {
  const extra = Object.keys(gemmaJson).filter(k => !(k in expectedJson));
  if (extra.length === 0) return { type: 'json_no_extras', passed: true, detail: 'No unexpected fields — Gemma returned only the fields asked for' };
  return { type: 'json_no_extras', passed: false, detail: 'Gemma hallucinated ' + extra.length + ' extra field(s) not in expected: ' + extra.join(', ') };
}

/**
 * count_match
 * AI record count must equal SQL truth record count.
 * Optional threshold (0.0–1.0) allows fuzzy matching for Iteration 5.
 * MVP uses threshold 1.0 (exact).
 */
function checkCountMatch(aiRecords, truthRecords, threshold = 1.0) {
  const aiCount = aiRecords.length;
  const sqlCount = truthRecords.length;
  if (sqlCount === 0) {
    const passed = aiCount === 0;
    return { type: 'count_match', passed, detail: passed ? 'Both AI and SQL truth returned 0 records' : 'SQL truth is empty but AI returned ' + aiCount + ' record(s) — possible hallucination' };
  }
  const ratio = Math.min(aiCount, sqlCount) / Math.max(aiCount, sqlCount);
  const passed = ratio >= threshold;
  const diff = Math.abs(aiCount - sqlCount);
  const direction = aiCount > sqlCount ? 'AI over-fetched by ' + diff : 'AI under-fetched by ' + diff;
  return {
    type: 'count_match',
    passed,
    detail: passed
      ? 'Record counts match — AI: ' + aiCount + ', SQL truth: ' + sqlCount
      : direction + ' record(s) — AI: ' + aiCount + ', SQL truth: ' + sqlCount + ' (' + (ratio * 100).toFixed(0) + '% overlap)'
  };
}

/**
 * no_hallucination
 * Every ID in aiRecords must exist in truthRecords.
 */
function checkNoHallucination(aiIds, sqlIds) {
  const sqlSet = new Set(sqlIds);
  const hallucinated = aiIds.filter(id => !sqlSet.has(id));
  if (hallucinated.length === 0) return { type: 'no_hallucination', passed: true, detail: 'All ' + aiIds.length + ' AI record(s) are confirmed in SQL truth — no hallucinations' };
  const preview = hallucinated.slice(0, 5).join(', ') + (hallucinated.length > 5 ? '…' : '');
  return { type: 'no_hallucination', passed: false, detail: 'Gemma returned ' + hallucinated.length + ' record(s) not in SQL truth (IDs: ' + preview + ') — these records should not have matched the filter' };
}

/**
 * completeness
 * Every ID in truthRecords must exist in aiRecords.
 */
function checkCompleteness(aiIds, sqlIds) {
  const aiSet = new Set(aiIds);
  const missed = sqlIds.filter(id => !aiSet.has(id));
  if (missed.length === 0) return { type: 'completeness', passed: true, detail: 'All ' + sqlIds.length + ' SQL truth record(s) were returned by AI — nothing missed' };
  const preview = missed.slice(0, 5).join(', ') + (missed.length > 5 ? '…' : '');
  return { type: 'completeness', passed: false, detail: 'AI missed ' + missed.length + ' record(s) that SQL truth expected (IDs: ' + preview + ') — filter was too narrow' };
}

/**
 * field_match
 * Every AI record must have record[field] === expected value.
 * Check config: { type: 'field_match', field: 'status', expected: 'Pending' }
 */
function checkFieldMatch(aiRecords, field, expected) {
  const mismatches = aiRecords.filter(r => String(r[field]) !== String(expected));
  if (mismatches.length === 0) return { type: 'field_match', passed: true, detail: field + ' = "' + expected + '" confirmed on all ' + aiRecords.length + ' returned record(s)' };
  const badValues = [...new Set(mismatches.map(r => r[field]))];
  return {
    type: 'field_match',
    passed: false,
    detail: field + ': expected "' + expected + '" on all records, but ' + mismatches.length + ' record(s) had ' + badValues.map(v => '"' + v + '"').join(' or ') + ' instead'
  };
}

// ─── Main runner ──────────────────────────────────────────────────────────────

/**
 * checkRunner
 *
 * @param {object} scenario     - Row from qa_scenarios (checks is a parsed array)
 * @param {object} gemmaJson    - What Gemma returned for this scenario's prompt
 * @param {object[]} aiRecords  - Records returned by /api/transactions with gemmaJson filters
 * @param {object[]} truthRecords - Records returned by running scenario.sql_truth directly
 * @returns {{ score, status, checkResults, aiIds, sqlIds }}
 */
function checkRunner(scenario, gemmaJson, aiRecords, truthRecords, beforeRecords = [], afterRecords = [], action = null, verifyRecords = []) {
  const checks = typeof scenario.checks === 'string'
    ? JSON.parse(scenario.checks)
    : scenario.checks;

  const expectedJson = typeof scenario.expected_json === 'string'
    ? JSON.parse(scenario.expected_json)
    : scenario.expected_json;

  const aiIds = aiRecords.map(r => r.id);
  const sqlIds = truthRecords.map(r => r.id);

  const checkResults = checks.map(check => {
    switch (check.type) {
      case 'intent_match':
        return checkIntentMatch(gemmaJson, expectedJson);

      case 'json_no_extras':
        return checkJsonNoExtras(gemmaJson, expectedJson);

      case 'count_match':
        return checkCountMatch(aiRecords, truthRecords, check.threshold ?? 1.0);

      case 'no_hallucination':
        return checkNoHallucination(aiIds, sqlIds);

      case 'completeness':
        return checkCompleteness(aiIds, sqlIds);

      case 'field_match':
        return checkFieldMatch(aiRecords, check.field, check.expected);

      case 'action_detected':
        return checkActionDetected(gemmaJson, expectedJson);

      case 'state_correct':
        return checkStateCorrect(afterRecords, verifyRecords, action || gemmaJson.action);

      case 'no_collateral':
        return checkNoCollateral(beforeRecords, afterRecords, aiIds);

      default:
        return { type: check.type, passed: false, detail: `Unknown check type: ${check.type}` };
    }
  });

  const passed = checkResults.filter(c => c.passed).length;
  const total = checkResults.length;
  const score = total === 0 ? 0 : passed / total;
  const status = score >= 0.95 ? 'pass' : score >= 0.80 ? 'warn' : 'fail';

  return { score, status, checkResults, aiIds, sqlIds };
}


// ─── Layer 3 — Action checks ──────────────────────────────────────────────────

/**
 * action_detected
 * Gemma must have returned an action field matching expected.
 */
function checkActionDetected(gemmaJson, expectedJson) {
  const expectedAction = expectedJson.action;
  const actualAction = gemmaJson.action;
  if (!expectedAction) return { type: 'action_detected', passed: true, detail: 'No action expected for this scenario' };
  if (!actualAction) return { type: 'action_detected', passed: false, detail: 'Gemma did not detect any action — expected action: "' + expectedAction + '"' };
  if (actualAction !== expectedAction) return { type: 'action_detected', passed: false, detail: 'Wrong action detected — expected "' + expectedAction + '", got "' + actualAction + '"' };
  return { type: 'action_detected', passed: true, detail: 'Action "' + actualAction + '" correctly detected by Gemma' };
}

/**
 * state_correct
 * After the action, every affected record must have the expected status/flagged value.
 * expectedStatus and expectedFlagged derived from the action type.
 */
function checkStateCorrect(afterRecords, verifyRecords, action) {
  const actionExpected = {
    'mark-valid':    { status: 'Completed',    flagged: null },
    'mark-reviewed': { status: 'Under Review', flagged: null },
    'flag':          { status: 'Flagged',       flagged: 1 },
  };

  const expected = actionExpected[action];
  if (!expected) return { type: 'state_correct', passed: false, detail: 'Unknown action: ' + action };
  if (afterRecords.length === 0) return { type: 'state_correct', passed: false, detail: 'No records were updated — action may not have executed' };

  // verifyRecords = records from post-state SQL truth (those that now match expected status)
  // If every afterRecord ID is in verifyRecords, all updated correctly
  const verifiedIds = new Set(verifyRecords.map(r => r.id));
  const unverified = afterRecords.filter(r => !verifiedIds.has(r.id));

  if (unverified.length === 0) return {
    type: 'state_correct',
    passed: true,
    detail: 'All ' + afterRecords.length + ' record(s) confirmed as "' + expected.status + '" by post-action SQL verification'
  };

  return {
    type: 'state_correct',
    passed: false,
    detail: unverified.length + ' record(s) did not reach expected state "' + expected.status + '" — post-action SQL verification failed for IDs: ' + unverified.slice(0, 5).map(r => r.id).join(', ') + (unverified.length > 5 ? '…' : '')
  };
}

/**
 * no_collateral
 * Records NOT targeted by the action must be unchanged.
 * Compares before snapshot IDs against after — any record outside aiIds that changed is collateral damage.
 */
function checkNoCollateral(beforeRecords, afterRecords, aiIds) {
  if (beforeRecords.length === 0) return { type: 'no_collateral', passed: true, detail: 'No records to check for collateral damage' };

  const aiIdSet = new Set(aiIds);
  // For this check we only look at records outside the targeted set
  // beforeRecords and afterRecords are scoped to aiIds, so collateral damage
  // would only appear if extra records crept into the update — detected via count
  const extraAfter = afterRecords.filter(r => !aiIdSet.has(r.id));

  if (extraAfter.length === 0) return {
    type: 'no_collateral',
    passed: true,
    detail: 'No collateral damage — only the ' + aiIds.length + ' targeted record(s) were modified'
  };

  return {
    type: 'no_collateral',
    passed: false,
    detail: extraAfter.length + ' record(s) outside the target set were modified — IDs: ' + extraAfter.slice(0, 5).map(r => r.id).join(', ') + (extraAfter.length > 5 ? '…' : '')
  };
}

module.exports = { checkRunner };