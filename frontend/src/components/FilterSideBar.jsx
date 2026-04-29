import useFilterStore from '../store/filterStore';

const CATEGORIES = [
  'Shopping', 'Groceries', 'Transfer', 'Entertainment',
  'Transport', 'Food & Drink', 'Technology', 'Utilities', 'Fuel'
];

const STATUSES = ['Pending', 'Completed', 'Failed', 'Flagged', 'Under Review'];

const COUNTRIES = [
  { code: 'UK', label: 'United Kingdom' },
  { code: 'US', label: 'United States' },
  { code: 'DE', label: 'Germany' },
  { code: 'FR', label: 'France' },
  { code: 'ES', label: 'Spain' },
];

const CURRENCIES = ['GBP', 'USD', 'EUR'];

export default function FilterSidebar({ isOpen }) {
  const filters = useFilterStore((state) => state.filters);
  const setFilter = useFilterStore((state) => state.setFilter);
  const resetFilters = useFilterStore((state) => state.resetFilters);
  const activeFilterCount = useFilterStore((state) => state.activeFilterCount);

  if (!isOpen) return null;

  return (
    <div className="sidebar">
      <div className="sidebar-header">
        <span className="sidebar-title">
          Filters
          {activeFilterCount() > 0 && (
            <span className="sidebar-count">{activeFilterCount()}</span>
          )}
        </span>
        <button className="sidebar-reset" onClick={resetFilters}>Reset</button>
      </div>

      <div className="filter-section">
        <label className="filter-label">Merchant</label>
        <input
          type="text"
          value={filters.merchant}
          onChange={(e) => setFilter('merchant', e.target.value)}
          placeholder="e.g. Amazon"
          className="filter-input"
        />
      </div>

      <div className="filter-section">
        <label className="filter-label">Account ID</label>
        <input
          type="text"
          value={filters.account_id || ''}
          onChange={(e) => setFilter('account_id', e.target.value)}
          placeholder="e.g. ACC-05688"
          className="filter-input"
        />
      </div>

      <div className="filter-section">
        <label className="filter-label">Category</label>
        <select
          value={filters.category}
          onChange={(e) => setFilter('category', e.target.value)}
          className="filter-select"
        >
          <option value="">All</option>
          {CATEGORIES.map(c => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
      </div>

      <div className="filter-section">
        <label className="filter-label">Status</label>
        <select
          value={filters.status}
          onChange={(e) => setFilter('status', e.target.value)}
          className="filter-select"
        >
          <option value="">All</option>
          {STATUSES.map(s => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
      </div>

      <div className="filter-section">
        <label className="filter-label">Country</label>
        <select
          value={filters.country}
          onChange={(e) => setFilter('country', e.target.value)}
          className="filter-select"
        >
          <option value="">All</option>
          {COUNTRIES.map(c => (
            <option key={c.code} value={c.code}>{c.label}</option>
          ))}
        </select>
      </div>

      <div className="filter-section">
        <label className="filter-label">Currency</label>
        <select
          value={filters.currency}
          onChange={(e) => setFilter('currency', e.target.value)}
          className="filter-select"
        >
          <option value="">All</option>
          {CURRENCIES.map(c => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
      </div>

      <div className="filter-section">
        <label className="filter-label">Amount Range</label>
        <div className="filter-row">
          <input
            type="number"
            value={filters.amount_min}
            onChange={(e) => setFilter('amount_min', e.target.value)}
            placeholder="Min"
            className="filter-input half"
          />
          <input
            type="number"
            value={filters.amount_max}
            onChange={(e) => setFilter('amount_max', e.target.value)}
            placeholder="Max"
            className="filter-input half"
          />
        </div>
      </div>

      <div className="filter-section">
        <label className="filter-label">Date Range</label>
        <div className="filter-col">
          <input
            type="date"
            value={filters.date_from}
            onChange={(e) => setFilter('date_from', e.target.value)}
            className="filter-input"
          />
          <input
            type="date"
            value={filters.date_to}
            onChange={(e) => setFilter('date_to', e.target.value)}
            className="filter-input"
          />
        </div>
      </div>

      <div className="filter-section">
        <label className="filter-label">Flagged Only</label>
        <div className="filter-checkbox-row">
          <input
            type="checkbox"
            checked={filters.flagged === true}
            onChange={(e) => setFilter('flagged', e.target.checked ? true : undefined)}
          />
          <span className="filter-checkbox-label">Show flagged only</span>
        </div>
      </div>
    </div>
  );
}