import { getMonthSummary, MonthSummary } from './queries';
import { useState, useEffect, useCallback } from 'react';
import {
  getExpensesForMonth,
  getMonthTotal,
  getCategoryTotals,
  getLast6MonthTotals,
  getTopExpenses,
  ExpenseWithCategory,
  CategorySpendSummary,
  MonthSpendSummary,
} from './queries';

/**
 * Reactive monthly expenses hook
 */
export function useExpensesForMonth(monthKey: string) {
  const [expenses, setExpenses] = useState<ExpenseWithCategory[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchExpenses = useCallback(async () => {
    try {
      setLoading(true);
      const data = await getExpensesForMonth(monthKey);
      setExpenses(data);
    } catch (err) {
      console.error('Error fetching expenses:', err);
    } finally {
      setLoading(false);
    }
  }, [monthKey]);

  useEffect(() => {
    fetchExpenses();
  }, [fetchExpenses]);

  return { expenses, loading, refetch: fetchExpenses };
}

/**
 * Month spend total hook
 */
export function useMonthTotal(monthKey: string) {
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);

  const fetchTotal = useCallback(async () => {
    try {
      setLoading(true);
      const data = await getMonthTotal(monthKey);
      setTotal(data);
    } catch (err) {
      console.error('Error fetching month total:', err);
    } finally {
      setLoading(false);
    }
  }, [monthKey]);

  useEffect(() => {
    fetchTotal();
  }, [fetchTotal]);

  return { total, loading, refetch: fetchTotal };
}

/**
 * Spending broken down by category hook
 */
export function useCategoryTotals(monthKey: string) {
  const [totals, setTotals] = useState<CategorySpendSummary[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchTotals = useCallback(async () => {
    try {
      setLoading(true);
      const data = await getCategoryTotals(monthKey);
      setTotals(data);
    } catch (err) {
      console.error('Error fetching category totals:', err);
    } finally {
      setLoading(false);
    }
  }, [monthKey]);

  useEffect(() => {
    fetchTotals();
  }, [fetchTotals]);

  return { totals, loading, refetch: fetchTotals };
}

/**
 * Last 6 months trend hook
 */
export function useLast6MonthTotals() {
  const [data, setData] = useState<MonthSpendSummary[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      const res = await getLast6MonthTotals();
      setData(res);
    } catch (err) {
      console.error('Error fetching 6 months:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  return { data, loading, refetch: fetchData };
}

/**
 * Top expenses hook
 */
export function useTopExpenses(monthKey: string, limit: number = 5) {
  const [topList, setTopList] = useState<ExpenseWithCategory[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchTop = useCallback(async () => {
    try {
      setLoading(true);
      const res = await getTopExpenses(monthKey, limit);
      setTopList(res);
    } catch (err) {
      console.error('Error fetching top expenses:', err);
    } finally {
      setLoading(false);
    }
  }, [monthKey, limit]);

  useEffect(() => {
    fetchTop();
  }, [fetchTop]);

  return { topList, loading, refetch: fetchTop };
}

/**
 * Income / spent / balance summary for a month
 */
export function useMonthSummary(monthKey: string) {
  const [summary, setSummary] = useState<MonthSummary>({
    incomeMinor: 0,
    expenseMinor: 0,
    balanceMinor: 0,
    savingsRate: 0,
  });
  const [loading, setLoading] = useState(true);

  const fetchSummary = useCallback(async () => {
    try {
      setLoading(true);
      setSummary(await getMonthSummary(monthKey));
    } catch (err) {
      console.error('Error fetching month summary:', err);
    } finally {
      setLoading(false);
    }
  }, [monthKey]);

  useEffect(() => {
    fetchSummary();
  }, [fetchSummary]);

  return { summary, loading, refetch: fetchSummary };
}
