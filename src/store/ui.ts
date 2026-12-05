import { create } from 'zustand';
import { getMonthKey, addMonths, subtractMonths } from '../lib/dates';

export interface UIState {
  selectedMonth: string; // YYYY-MM
  filterCategory: string | null;
  filterPaymentMethod: string | null;
  searchQuery: string;
  filterDateRange: { start: string; end: string } | null;
  filterAmountRange: { min: number; max: number } | null;

  // Actions
  setSelectedMonth: (month: string) => void;
  nextMonth: () => void;
  prevMonth: () => void;
  setFilterCategory: (id: string | null) => void;
  setFilterPaymentMethod: (method: string | null) => void;
  setSearchQuery: (query: string) => void;
  setFilterDateRange: (range: { start: string; end: string } | null) => void;
  setFilterAmountRange: (range: { min: number; max: number } | null) => void;
  clearFilters: () => void;
}

export const useUIStore = create<UIState>((set) => ({
  selectedMonth: getMonthKey(),
  filterCategory: null,
  filterPaymentMethod: null,
  searchQuery: '',
  filterDateRange: null,
  filterAmountRange: null,

  setSelectedMonth: (month: string) => set({ selectedMonth: month }),
  nextMonth: () =>
    set((state) => ({ selectedMonth: addMonths(state.selectedMonth, 1) })),
  prevMonth: () =>
    set((state) => ({ selectedMonth: subtractMonths(state.selectedMonth, 1) })),
  setFilterCategory: (id: string | null) => set({ filterCategory: id }),
  setFilterPaymentMethod: (method: string | null) =>
    set({ filterPaymentMethod: method }),
  setSearchQuery: (query: string) => set({ searchQuery: query }),
  setFilterDateRange: (range) => set({ filterDateRange: range }),
  setFilterAmountRange: (range) => set({ filterAmountRange: range }),
  clearFilters: () =>
    set({
      filterCategory: null,
      filterPaymentMethod: null,
      searchQuery: '',
      filterDateRange: null,
      filterAmountRange: null,
    }),
}));
