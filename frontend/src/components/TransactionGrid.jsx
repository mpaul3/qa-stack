import { themeAlpine } from 'ag-grid-community';
import { useEffect, useState, useCallback } from 'react';
import { AgGridReact } from 'ag-grid-react';
import { ModuleRegistry, AllCommunityModule } from 'ag-grid-community';
import { fetchTransactions } from '../lib/api';
import useFilterStore from '../store/filterStore';

ModuleRegistry.registerModules([AllCommunityModule]);   

const columns = [
  { field: 'id', headerName: 'ID', width: 80 },
  { field: 'date', headerName: 'Date', width: 120 },
  { field: 'merchant', headerName: 'Merchant', flex: 1 },
  { field: 'amount', headerName: 'Amount', width: 120,
    valueFormatter: (p) => p.value ? `£${p.value.toLocaleString('en-GB', { minimumFractionDigits: 2 })}` : '' },
  { field: 'category', headerName: 'Category', width: 140 },
  { field: 'status', headerName: 'Status', width: 130,
    cellStyle: (p) => {
      const colors = {
        'Flagged': { color: '#ef4444', background: '#1f0a0a' },
        'Pending': { color: '#f59e0b', background: '#1f1a0a' },
        'Completed': { color: '#10b981', background: '#0a1f15' },
        'Failed': { color: '#6b7280', background: '#111827' },
        'Under Review': { color: '#6366f1', background: '#0f0f23' },
      };
      return colors[p.value] || {};
    }
  },
  { field: 'account_id', headerName: 'Account', width: 120 },
  { field: 'currency', headerName: 'Currency', width: 100 },
  { field: 'country', headerName: 'Country', width: 100 },
  { field: 'flagged', headerName: 'Flagged', width: 100,
    valueFormatter: (p) => p.value ? '⚑ Yes' : 'No',
    cellStyle: (p) => p.value ? { color: '#ef4444' } : { color: '#6b7280' }
  },
];

export default function TransactionGrid() {
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const filters = useFilterStore((state) => state.filters);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchTransactions(filters);
      setRows(data.rows || []);
      setTotal(data.total || 0);
    } catch (err) {
      console.error('Fetch error:', err);
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    loadData();
  }, [loadData]);
 console.log('rows:', rows);
 return (
  <div style={{ flex: 1, display: 'flex', flexDirection: 'column', width: '100%' }}>
    <div style={{
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: '8px',
    }}>
      <span style={{
        fontSize: '12px',
        color: '#6b7280',
        fontFamily: 'monospace',
      }}>
        {loading ? 'Loading...' : `${total} records`}
      </span>
    </div>

    <div style={{ height: '600px', width: '100%' }}>
      <AgGridReact
        rowData={rows}
        columnDefs={columns}
        pagination={true}
        paginationPageSize={50}
        rowHeight={40}
        headerHeight={44}
        theme={themeAlpine}
      />
    </div>
  </div>
);
}