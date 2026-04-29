export default function ConfirmDialog({ isOpen, action, previewData, onConfirm, onCancel }) {
  if (!isOpen) return null;

  const actionConfig = {
    'mark-valid':    { label: 'Mark as Valid',    newStatus: 'Completed',    cls: 'valid' },
    'mark-reviewed': { label: 'Mark as Reviewed', newStatus: 'Under Review', cls: 'reviewed' },
    'flag':          { label: 'Flag for Review',  newStatus: 'Flagged',      cls: 'flag' },
  };

  const { label, newStatus, cls } = actionConfig[action] || {};

  return (
    <div className="dialog-overlay">
      <div className={`dialog-box ${cls}`}>

        <p className="dialog-title">Confirm Action</p>
        <p className="dialog-subtitle">This action will modify records in the database</p>

        <div className="dialog-summary">
          <div className="dialog-summary-row">
            <span className="dialog-summary-label">Action</span>
            <span className={`dialog-summary-value ${cls}`}>{label}</span>
          </div>
          <div className="dialog-summary-row">
            <span className="dialog-summary-label">Status will change to</span>
            <span className={`dialog-summary-value ${cls}`}>{newStatus}</span>
          </div>
          <div className="dialog-summary-row">
            <span className="dialog-summary-label">Records affected</span>
            <span className="dialog-summary-value">{previewData?.count || 0}</span>
          </div>
        </div>

        {previewData?.rows?.length > 0 && (
          <div className="dialog-preview">
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Merchant</th>
                  <th>Amount</th>
                  <th>Current Status</th>
                </tr>
              </thead>
              <tbody>
                {previewData.rows.slice(0, 300).map((row) => (
                  <tr key={row.id}>
                    <td className="muted">{row.id}</td>
                    <td>{row.merchant}</td>
                    <td>£{row.amount.toLocaleString('en-GB', { minimumFractionDigits: 2 })}</td>
                    <td className="muted">{row.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {previewData.count > 300 && (
              <div className="dialog-preview-more">
                and {previewData.count - 300} more records
              </div>
            )}
          </div>
        )}

        <div className="dialog-actions">
          <button className="btn-cancel" onClick={onCancel}>Cancel</button>
          <button className={`btn-execute ${cls}`} onClick={onConfirm}>Execute</button>
        </div>

      </div>
    </div>
  );
}