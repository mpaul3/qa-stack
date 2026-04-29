import { useState, useEffect } from 'react';
import { executeAction, previewAction } from '../lib/api';
import useFilterStore from '../store/filterStore';
import ConfirmDialog from './ConfirmDialog';


export default function ActionBar({ lastPrompt, lastFilterJson, lastAction, onActionComplete }) {
  const [dialog, setDialog] = useState({ open: false, action: null });
  const [previewData, setPreviewData] = useState(null);
  const [loading, setLoading] = useState(false);
  const filters = useFilterStore((state) => state.filters);

  async function handleActionClick(action) {
    setLoading(true);
    try {
      const preview = await previewAction(filters);
      setPreviewData(preview);
      setDialog({ open: true, action });
    } catch (err) {
      console.error('Preview error:', err);
    } finally {
      setLoading(false);
    }
  }

  async function handleConfirm() {
    try {
      await executeAction(
        dialog.action,
        filters,
        lastPrompt,
        lastFilterJson
      );
      setDialog({ open: false, action: null });
      setPreviewData(null);
      onActionComplete();
    } catch (err) {
      console.error('Action error:', err);
    }
  }

  useEffect(() => {
    if (lastAction) {
      handleActionClick(lastAction);
    }
  }, [lastAction]);

  function handleCancel() {
    setDialog({ open: false, action: null });
    setPreviewData(null);
  }

  return (
    <>
      <div className="action-bar">
        <span className="action-bar-label">Actions</span>
        <div className="action-bar-buttons">
          <button
            className="btn-action valid"
            onClick={() => handleActionClick('mark-valid')}
            disabled={loading}
          >
            Mark as Valid
          </button>
          <button
            className="btn-action reviewed"
            onClick={() => handleActionClick('mark-reviewed')}
            disabled={loading}
          >
            Mark as Reviewed
          </button>
          <button
            className="btn-action flag"
            onClick={() => handleActionClick('flag')}
            disabled={loading}
          >
            Flag
          </button>
        </div>
      </div>

      <ConfirmDialog
        isOpen={dialog.open}
        action={dialog.action}
        previewData={previewData}
        onConfirm={handleConfirm}
        onCancel={handleCancel}
      />
    </>
  );
}