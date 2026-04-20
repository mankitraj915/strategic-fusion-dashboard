import useSWR from 'swr';
import type { IntelligenceNode } from '@/types/intelligence';

const fetcher = (url: string) => fetch(url).then(res => res.json());

export function useIntelligenceNodes() {
  const { data, error, mutate } = useSWR<IntelligenceNode[]>('/api/ingest', fetcher, {
    refreshInterval: 10000, // poll every 10 seconds
  });
  return {
    nodes: data ?? [],
    loading: !error && !data,
    error,
    refresh: mutate,
  };
}
