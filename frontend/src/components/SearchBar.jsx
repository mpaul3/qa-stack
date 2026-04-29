import { useState } from 'react';
import { Search, Loader } from 'lucide-react';
import { queryGemma } from '../lib/api';
import useFilterStore from '../store/filterStore';
import AIFeedback from './AIFeedback';

export default function SearchBar({ onSearch }) {
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [gemmaOutput, setGemmaOutput] = useState(null);
  const setFilters = useFilterStore((state) => state.setFilters);
  const resetFilters = useFilterStore((state) => state.resetFilters);

  async function handleSearch(e) {
    e.preventDefault();
    if (!input.trim()) return;

    setLoading(true);
    try {
      const { filter, action } = await queryGemma(input);
      resetFilters();
      setFilters(filter);
      setGemmaOutput(filter);
      if (onSearch) onSearch(input, JSON.stringify(filter), action);
    }catch (err) {
      console.error('Gemma error:', err);
    } finally {
      setLoading(false);
    }
  }

  function handleClear() {
    setInput('');
    setGemmaOutput(null);
    resetFilters();
  }

  return (
    <div className="search-wrapper">
      <form className="search-form" onSubmit={handleSearch}>
        <div className="search-input-wrap">
          {loading
            ? <Loader size={16} className="search-icon spinning" />
            : <Search size={16} className="search-icon" />
          }
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder='Try: "flagged transactions over 5000" or "pending in Germany"'
            className="search-input"
          />
          {input && (
            <button type="button" onClick={handleClear} className="search-clear">✕</button>
          )}
        </div>
        <button
          type="submit"
          disabled={loading || !input.trim()}
          className="search-btn"
        >
          {loading ? 'Thinking...' : 'Search'}
        </button>
      </form>
      <AIFeedback gemmaOutput={gemmaOutput} />
    </div>
  );
}