import { useState } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import SearchBar from './components/SearchBar';
import FilterSidebar from './components/FilterSidebar';
import TransactionGrid from './components/TransactionGrid';
import ActionBar from './components/ActionBar';

export default function App() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [lastPrompt, setLastPrompt] = useState('');
  const [lastFilterJson, setLastFilterJson] = useState('');
  const [gridKey, setGridKey] = useState(0);
  const [lastAction, setLastAction] = useState(null);

  function handleActionComplete() {
  setGridKey(prev => prev + 1);
}

  return (
    <div className="app-container">
      <div className="app-inner">

        <div className="app-header">
          <div>
            <h1 className="app-title">Transaction Workspace</h1>
            <p className="app-subtitle">Intelligent data workstation</p>
          </div>
          <button
            className={`filters-btn ${sidebarOpen ? 'active' : ''}`}
            onClick={() => setSidebarOpen(!sidebarOpen)}
          >
            <SlidersHorizontal size={16} />
            Filters
          </button>
        </div>

        <SearchBar
          onSearch={(prompt, filterJson, action) => {
            setLastPrompt(prompt);
            setLastFilterJson(filterJson);
            setLastAction(null);  // reset first
            setTimeout(() => {
              if (action) setLastAction(action);  // then set new value
            }, 50);
          }}
        />

        <ActionBar
          lastPrompt={lastPrompt}
          lastFilterJson={lastFilterJson}
          lastAction={lastAction}
          onActionComplete={handleActionComplete}
        />

        <div className="app-body">
        {sidebarOpen && <FilterSidebar isOpen={sidebarOpen} />}
        <TransactionGrid key={gridKey} />
      </div>

      </div>
    </div>
  );
}