const FIELD_LABELS = {
  merchant: 'Merchant',
  category: 'Category',
  status: 'Status',
  country: 'Country',
  currency: 'Currency',
  amount_min: 'Amount Min',
  amount_max: 'Amount Max',
  date_from: 'Date From',
  date_to: 'Date To',
  flagged: 'Flagged',
  account_id: 'Account ID',
};

const COUNTRY_LABELS = {
  UK: 'United Kingdom',
  US: 'United States',
  DE: 'Germany',
  FR: 'France',
  ES: 'Spain',
};

function formatValue(key, value) {
  if (key === 'amount_min' || key === 'amount_max') return `£${Number(value).toLocaleString('en-GB')}`;
  if (key === 'flagged') return value ? 'Yes' : 'No';
  if (key === 'country') return COUNTRY_LABELS[value] || value;
  return value;
}

export default function AIFeedback({ gemmaOutput }) {
  if (!gemmaOutput || Object.keys(gemmaOutput).length === 0) return null;

  const updatedFields = Object.entries(gemmaOutput).filter(
    ([, value]) => value !== '' && value !== undefined
  );

  if (updatedFields.length === 0) return null;

  return (
    <div style={{
      margin: '8px 0 16px',
      padding: '12px 16px',
      background: '#0f0f23',
      border: '1px solid #2a2a4a',
      borderLeft: '3px solid #6366f1',
      borderRadius: '6px',
      fontFamily: 'monospace',
    }}>
      <div style={{
        fontSize: '11px',
        color: '#6366f1',
        textTransform: 'uppercase',
        letterSpacing: '0.08em',
        marginBottom: '10px',
      }}>
        AI updated {updatedFields.length} field{updatedFields.length > 1 ? 's' : ''}
      </div>

      <div style={{
        display: 'flex',
        flexWrap: 'wrap',
        gap: '8px',
      }}>
        {updatedFields.map(([key, value]) => (
          <div key={key} style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            background: '#1a1a2e',
            border: '1px solid #2a2a4a',
            borderRadius: '4px',
            padding: '4px 10px',
            fontSize: '12px',
          }}>
            <span style={{ color: '#6b7280' }}>
              {FIELD_LABELS[key] || key}
            </span>
            <span style={{ color: '#6366f1' }}>→</span>
            <span style={{ color: '#e2e8f0' }}>
              {formatValue(key, value)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}