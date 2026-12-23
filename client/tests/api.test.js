import test from 'node:test';
import assert from 'node:assert/strict';
import { request } from '../src/api.js';

test('login sends JSON without an access token', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json({ accessToken: 'example' }));
  const body = { email: 'admin@example.test', password: 'test-only' };
  const result = await request('/auth/login', { method: 'POST', body });
  const [url, options] = fetch.mock.calls[0].arguments;
  assert.equal(url, '/api/v1/auth/login');
  assert.equal(options.headers.Authorization, undefined);
  assert.deepEqual(JSON.parse(options.body), body);
  assert.equal(result.accessToken, 'example');
});

test('archive sends the bearer token and accepts a 204 without JSON', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 204 }));
  assert.equal(await request('/products/id', { method: 'DELETE', token: 'example' }), null);
  const [, options] = fetch.mock.calls[0].arguments;
  assert.equal(options.method, 'DELETE');
  assert.equal(options.headers.Authorization, 'Bearer example');
});

test('errors retain the HTTP status and message for login and stock conflicts', async t => {
  t.mock.method(globalThis, 'fetch', async path => {
    if (path.endsWith('/sales')) return Response.json({ error: 'Insufficient stock.' }, { status: 409 });
    return Response.json({ error: 'Invalid or expired token.' }, { status: 401 });
  });
  await assert.rejects(request('/sales', { method: 'POST' }), { status: 409, message: 'Insufficient stock.' });
  await assert.rejects(request('/products'), { status: 401, message: 'Invalid or expired token.' });
});

test('image uploads preserve the browser multipart boundary and bearer header', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 204 }));
  const body = new FormData();
  body.append('image', new Blob(['sample'], { type: 'image/jpeg' }), 'test.jpg');
  await request('/products/id/image', { token: 'example', method: 'PUT', body });
  const [url, options] = fetch.mock.calls[0].arguments;
  assert.equal(url, '/api/v1/products/id/image');
  assert.equal(options.body, body);
  assert.equal(options.headers.Authorization, 'Bearer example');
  assert.equal(options.headers['Content-Type'], undefined);
});

test('image reads return a blob for preview and preserve authentication errors', async t => {
  t.mock.method(globalThis, 'fetch', async (_, options) => {
    if (!options.headers.Authorization) return Response.json({ error: 'Login required.' }, { status: 401 });
    return new Response(new Blob(['sample'], { type: 'image/webp' }));
  });
  const image = await request('/products/id/image', { token: 'example' });
  assert.equal(image.type, 'image/webp');
  assert.equal(image.size, 6);
  await assert.rejects(request('/products/id/image'), { status: 401 });
});
