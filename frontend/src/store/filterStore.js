import { create } from 'zustand';

const useFilterStore = create((set, get) => ({
  filters: {
    merchant: '',
    category: '',
    status: '',
    country: '',
    currency: '',
    amount_min: '',
    amount_max: '',
    date_from: '',
    date_to: '',
    account_id: '',
    flagged: undefined,
  },

  setFilter: (key, value) =>
    set((state) => ({
      filters: { ...state.filters, [key]: value },
    })),

  setFilters: (newFilters) =>
    set((state) => ({
      filters: { ...state.filters, ...newFilters },
    })),

  resetFilters: () =>
    set({
      filters: {
        merchant: '',
        category: '',
        status: '',
        country: '',
        currency: '',
        amount_min: '',
        amount_max: '',
        date_from: '',
        date_to: '',
        account_id: '',
        flagged: undefined,
      },
    }),

  activeFilterCount: () => {
    const { filters } = get();
    return Object.values(filters).filter(
      (v) => v !== '' && v !== undefined
    ).length;
  },
}));

export default useFilterStore;