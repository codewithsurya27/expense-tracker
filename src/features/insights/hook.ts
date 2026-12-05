import { useCallback, useEffect, useState } from 'react';
import { loadInsights } from './service';
import type { Insights } from './analysis';

export function useInsights(monthKey: string) {
  const [data, setData] = useState<Insights | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      setData(await loadInsights(monthKey));
    } catch (err) {
      console.error('Could not load insights:', err);
    } finally {
      setLoading(false);
    }
  }, [monthKey]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  return { data, loading, refetch: fetchData };
}
