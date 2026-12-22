import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const source = await readFile(new URL('../src/lib/orderAppearance.js', import.meta.url), 'utf8');
const theme = 'const colors = {success:"green"}, taskTones = {blue:{color:"blue"}, violet:{color:"violet"}};';
const { orderStatusAppearance } = await import(`data:text/javascript,${encodeURIComponent(source.replace(/^import .*;/, theme))}`);

test('report statuses have distinct colors and consistent formatting across API spellings', () => {
  const color = status => orderStatusAppearance(status).tone.color;
  assert.equal(new Set(['Delivered', 'Completed', 'Cancelled', 'Returned'].map(color)).size, 4);
  assert.equal(color(' OUT_FOR_DELIVERY '), color('Out for Delivery'));
  assert.equal(color('rejected-update'), color('Rejected'));
  assert.equal(color('approved'), color('Completed'));
  assert.ok(color(undefined));
});
