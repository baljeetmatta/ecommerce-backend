import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

// Exercise the real API adapter with only device storage/picker and network mocked.
const source = (await readFile(new URL('../src/lib/api.js', import.meta.url), 'utf8')).replace(/^import .*;\n/gm, '');
const module = await import(`data:text/javascript,${encodeURIComponent(`
const AsyncStorage = { getItem: async () => null, setItem: async () => {}, removeItem: async () => {} };
const Constants = { expoConfig: { extra: { apiUrl: 'https://test.invalid/api' } } };
let picked = { canceled: true };
export const setPickedDocument = value => { picked = value; };
export let uploaded;
const DocumentPicker = { getDocumentAsync: async () => picked };
const UploadType = { MULTIPART: 1 };
class File {
  constructor(uri) { this.uri = uri; }
  async upload(url, options) {
    uploaded = { url, options, uri: this.uri };
    return { status: 201, body: '{"url":"https://test.invalid/upload.jpg"}' };
  }
}
const SecureStore = { getItemAsync: async () => null, setItemAsync: async () => {}, deleteItemAsync: async () => {} };
const Platform = { OS: 'android' };
${source}`)}`);
const { api, setApiToken } = module;
let captured;
globalThis.fetch = async (url, options) => { captured = { url, ...options }; return { ok: true, json: async () => ({ success: true }) }; };
test('seller item update encodes identifiers and sends note/date with bearer token', async () => {
  setApiToken('session-token');
  await api.updateSellerOrderItem('order/1', 'product 1', { status: 'Accepted', note: 'Verified', statusDate: '2026-11-17' });
  assert.match(captured.url, /orders\/order%2F1\/items\/product%201$/);
  assert.equal(captured.headers.Authorization, 'Bearer session-token');
  assert.deepEqual(JSON.parse(captured.body), { status: 'Accepted', note: 'Verified', statusDate: '2026-11-17' });
});
test('cancelled KYC picker does not send an empty document update', async () => {
  captured = null;
  assert.equal(await api.uploadKyc('reseller', 'pan'), null);
  assert.equal(captured, null);
});
test('KYC submits a previously selected file without reopening the picker', async () => {
  module.setPickedDocument({ canceled: false, assets: [{ uri: 'file:///cache/pan.pdf', mimeType: 'application/pdf', name: 'pan.pdf' }] });
  const file = await api.pickKycDocument();
  module.setPickedDocument({ canceled: true });
  await api.uploadKyc('seller', 'pan', file);
  assert.equal(module.uploaded.uri, file.uri);
  assert.equal(module.uploaded.options.parameters.purpose, 'seller-kyc');
  assert.match(captured.url, /\/sellers\/kyc\/pan$/);
  assert.deepEqual(JSON.parse(captured.body), { file: 'https://test.invalid/upload.jpg' });
});
test('native seller profile image uses authenticated multipart file upload', async () => {
  setApiToken('session-token');
  module.setPickedDocument({ canceled:false, assets:[{ uri:'file:///cache/profile.jpg', mimeType:'image/jpeg' }] });
  try {
    assert.equal((await api.uploadImage()).url, 'https://test.invalid/upload.jpg');
    assert.match(module.uploaded.url, /\/uploads\/image$/);
    assert.equal(module.uploaded.options.fieldName, 'image');
    assert.equal(module.uploaded.options.mimeType, 'image/jpeg');
    assert.equal(module.uploaded.options.headers.Authorization, 'Bearer session-token');
  } finally {
    module.setPickedDocument({ canceled:true });
  }
});
test('seller withdrawals preserve the verified OTP challenge', async () => {
  await api.sellerWithdrawal(500, 'verified-challenge');
  assert.deepEqual(JSON.parse(captured.body), { amount: 500, otpChallengeId: 'verified-challenge' });
});
test('seller and reseller account, bank and wallet calls use distinct endpoints', async () => {
  await api.me('seller'); assert.match(captured.url, /\/sellers\/me$/);
  await api.me('reseller'); assert.match(captured.url, /\/resellers\/me$/);
  await api.updateResellerBank({ accountNumber: '1234' }); assert.match(captured.url, /\/resellers\/bank-details$/);
  await api.verifyWalletPayment('reseller', { payuTxnId: 'txn1' }); assert.match(captured.url, /\/resellers\/wallet\/payment\/verify$/);
});
test('server errors retain status for expired-session handling', async () => {
  globalThis.fetch = async () => ({ ok: false, status: 401, json: async () => ({ message: 'Session expired' }) });
  await assert.rejects(api.me('seller'), error => error.status === 401 && error.message === 'Session expired');
});


test('seller login explains connection failures without changing server errors', async () => {
  globalThis.fetch = async () => { throw new TypeError('Failed to fetch'); };
  await assert.rejects(
    api.sellerLogin({ identifier: 'HRS123456', password: 'test-only' }),
    error => /Couldn’t reach the seller API at https:\/\/test\.invalid/.test(error.message)
      && error.cause?.message === 'Failed to fetch',
  );
});

test('product thumbnails resolve relative images and preserve inline images', () => {
  const { productThumbnail, publicUrl } = module;
  assert.equal(productThumbnail({mainImage: '/shirt.jpg'}), publicUrl('/shirt.jpg'));
  assert.equal(productThumbnail({imageVariants: {storefront: 'https://example.org/s.jpg'}, mainImage: '/shirt.jpg'}), 'https://example.org/s.jpg');
  assert.equal(productThumbnail({media: [{type: 'image', url: 'data:image/png;base64,AA=='}]}), 'data:image/png;base64,AA==');
  assert.equal(productThumbnail(undefined), undefined);
});
