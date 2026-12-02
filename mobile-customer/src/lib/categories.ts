import type { Category } from '@/types';

export function createCategoryCatalog(categories: Category[]) {
  const byId = new Map(categories.map(category => [category._id, category]));
  const roots = categories.filter(category => !category.parent && category.isActive !== false);

  function rootFor(category?: Category | string | null) {
    let record = typeof category === 'string' ? byId.get(category) : category && (byId.get(category._id) || category);
    const visited = new Set<string>();
    while (record?.parent && !visited.has(record._id)) {
      visited.add(record._id);
      const parent = record.parent;
      record = typeof parent === 'string' ? byId.get(parent) : byId.get(parent._id);
    }
    return record && !record.parent && record.isActive !== false ? record : undefined;
  }

  return {roots, rootFor};
}
