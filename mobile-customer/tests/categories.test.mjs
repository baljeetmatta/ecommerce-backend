import test from 'node:test';
import assert from 'node:assert/strict';
import { createCategoryCatalog } from '../src/lib/categories.ts';

test('the category directory exposes active roots and resolves nested product categories', () => {
  const root = {_id: 'root', name: 'Appliances'};
  const child = {_id: 'child', name: 'Kitchen', parent: {_id: root._id}};
  const leaf = {_id: 'leaf', name: 'Mixers', parent: child._id};
  const inactive = {_id: 'inactive', name: 'Archived', isActive: false};
  const catalog = createCategoryCatalog([root, child, leaf, inactive]);

  assert.deepEqual(catalog.roots, [root]);
  assert.equal(catalog.rootFor(leaf._id), root);
  assert.equal(catalog.rootFor({_id: leaf._id, name: leaf.name}), root);
  assert.equal(catalog.rootFor(inactive._id), undefined);
});
