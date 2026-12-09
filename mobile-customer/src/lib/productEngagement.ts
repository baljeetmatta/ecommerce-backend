import { useRef } from 'react';
import type { Product } from '@/types';
import { api } from './api';

const viewabilityConfig = { itemVisiblePercentThreshold: 50, minimumViewTime: 150 };

export function useProductImpressions() {
  const recorded = useRef(new Set<string>());
  const onViewableItemsChanged = useRef(({ viewableItems }: { viewableItems: { item: Pick<Product, "_id"> }[] }) => {
    const ids = viewableItems.map(({ item }) => item._id)
      .filter(id => /^[a-f\d]{24}$/i.test(id) && !recorded.current.has(id));
    for (let start = 0; start < ids.length; start += 50) {
      const batch = ids.slice(start, start + 50);
      batch.forEach(id => recorded.current.add(id));
      void api.recordProductEngagement('impressions', batch).catch(() => {
        batch.forEach(id => recorded.current.delete(id));
      });
    }
  }).current;
  return { viewabilityConfig, onViewableItemsChanged };
}
