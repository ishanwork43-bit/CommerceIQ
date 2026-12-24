import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { readdir, rm } from 'node:fs/promises';
import { join } from 'node:path';
import sharp from 'sharp';
import { createApp } from '../server/app.js';
import { createToken } from '../server/auth.js';
import { request, withServer } from './http.js';

const id = '507f191e810c19729de86001';
const path = '/api/v1/products/' + id + '/image';
const jwtSecret = randomUUID();
const admin = { id, role: 'superadmin', active: true, tokenVersion: 0 };
const token = createToken(admin, jwtSecret);
const reader = createToken({ id, role: 'reader' }, jwtSecret);
const maxBytes = 2 * 1024 * 1024;

function sample(width = 30, height = 20) {
  return sharp({ create: { width, height, channels: 3, background: '#267058' } });
}

const png = await sample().png().toBuffer();

function upload(base, bytes, type = 'image/png', auth = token, url = path) {
  const body = new FormData();
  body.append('image', new Blob([bytes], { type }), '../../untrusted.png');
  const headers = auth ? { authorization: 'Bearer ' + auth } : {};
  return fetch(base + url, { method: 'PUT', headers, body });
}

function fixture(t) {
  const directory = join(process.cwd(), 'uploads', 'test-' + randomUUID());
  t.after(() => rm(directory, { recursive: true, force: true }));
  const product = { _id: id, imageName: null };
  const store = {
    findOne: async () => product,
    findImage: async () => product,
    setImage: async (_, name) => {
      const previous = { ...product };
      product.imageName = name;
      return previous;
    }
  };
  const app = createApp({ jwtSecret, findUser: async () => admin, productStore: store, imageDirectory: directory });
  return { app, store, product, directory };
}

test('JPEG, PNG and WebP become bounded WebP files with metadata removed and generated names', async t => {
  const { app, directory, product } = fixture(t);
  await withServer(app, async base => {
    const names = new Set();
    for (const format of ['jpeg', 'png', 'webp']) {
      const bytes = await sample(1800, 900).withMetadata().toFormat(format).toBuffer();
      const res = await upload(base, bytes, 'image/' + format);
      assert.equal(res.status, 204, format);
      assert.match(product.imageName, /^[a-f0-9]{24}-[a-f0-9-]{36}\.webp$/);
      names.add(product.imageName);
      assert.deepEqual(await readdir(directory), [product.imageName]);
      const image = await request(base, path, { token });
      assert.equal(image.headers.get('content-type'), 'image/webp');
      assert.equal(image.headers.get('x-content-type-options'), 'nosniff');
      const metadata = await sharp(await image.arrayBuffer()).metadata();
      assert.equal(metadata.format, 'webp');
      assert.equal(metadata.width, 1200);
      assert.equal(metadata.height, 600);
      assert.ok(!metadata.exif && !metadata.icc && !metadata.xmp);
    }
    assert.equal(names.size, 3);
    assert.equal((await request(base, path, { method: 'DELETE', token })).status, 204);
    assert.equal((await request(base, path, { token })).status, 404);
    assert.deepEqual(await readdir(directory), []);
  });
});

test('invalid content, mismatched types, corrupt data and excessive dimensions leave the current image intact', async t => {
  const { app, directory, product } = fixture(t);
  await withServer(app, async base => {
    assert.equal((await upload(base, png)).status, 204);
    const original = product.imageName;
    const jpeg = await sample(250, 250).jpeg().toBuffer();
    assert.equal((await upload(base, jpeg.subarray(0, -20), 'image/jpeg')).status, 415);
    const files = [
      Buffer.from('<svg/>'), await sample().gif().toBuffer(), png.subarray(0, 50),
      await sample(6001, 1).png().toBuffer(), await sample(5000, 4900).png().toBuffer()
    ];
    for (const file of files) assert.equal((await upload(base, file)).status, 415);
    assert.equal((await upload(base, png, 'image/jpeg')).status, 415);
    assert.equal(product.imageName, original);
    assert.deepEqual(await readdir(directory), [original]);
  });
});

test('2 MB is inclusive, and a single extra byte triggers 413', async t => {
  const { app, directory, product } = fixture(t);
  await withServer(app, async base => {
    const bytes = Buffer.alloc(maxBytes + 1);
    png.copy(bytes);
    assert.equal((await upload(base, bytes.subarray(0, maxBytes))).status, 204);
    const original = product.imageName;
    assert.equal((await upload(base, bytes)).status, 413);
    assert.deepEqual(await readdir(directory), [original]);
  });
});

test('Multer rejects missing, extra and malformed multipart data', async t => {
  const { app } = fixture(t);
  await withServer(app, async base => {
    const headers = { authorization: 'Bearer ' + token };
    for (const fields of [[], ['wrong'], ['image', 'image']]) {
      const body = new FormData();
      for (const name of fields) body.append(name, new Blob([png], { type: 'image/png' }), 'photo.png');
      assert.equal((await fetch(base + path, { method: 'PUT', headers, body })).status, 400);
    }
    const malformed = await fetch(base + path, {
      method: 'PUT', headers: { ...headers, 'content-type': 'multipart/form-data' }, body: 'bad'
    });
    assert.equal(malformed.status, 400);
  });
});

test('image reads require authentication, writes require admin and stored paths are never trusted', async t => {
  const { app, product } = fixture(t);
  await withServer(app, async base => {
    assert.equal((await request(base, path)).status, 401);
    assert.equal((await upload(base, png, 'image/png', null)).status, 401);
    assert.equal((await upload(base, png, 'image/png', reader)).status, 403);
    assert.equal((await request(base, path, { method: 'DELETE' })).status, 401);
    assert.equal((await request(base, path, { method: 'DELETE', token: reader })).status, 403);
    assert.equal((await upload(base, png, 'image/png', token, path.replace(id, 'invalid'))).status, 400);
    product.imageName = '../../package.json';
    assert.equal((await request(base, path, { token })).status, 404);
    assert.equal((await request(base, '/uploads/products/example.webp')).status, 404);
  });
});

test('failed reference updates and missing products do not leave new files behind', async t => {
  const { app, store, product, directory } = fixture(t);
  await withServer(app, async base => {
    assert.equal((await upload(base, png)).status, 204);
    const original = product.imageName;
    store.setImage = async () => { throw new Error('simulated database failure'); };
    assert.equal((await upload(base, png)).status, 500);
    store.setImage = async () => null;
    assert.equal((await upload(base, png)).status, 404);
    assert.deepEqual(await readdir(directory), [original]);
  });
});

test('a lost database response does not delete a file the product now references', async t => {
  const { app, store, product, directory } = fixture(t);
  await withServer(app, async base => {
    store.setImage = async (_, name) => {
      product.imageName = name;
      throw new Error('simulated lost response');
    };
    assert.equal((await upload(base, png)).status, 500);
    assert.deepEqual(await readdir(directory), [product.imageName]);
    assert.equal((await request(base, path, { token })).status, 200);
  });
});

test('production rejects a compressed image above 256 KiB before writing', async () => {
  const pixels = randomBytes(800 * 800 * 3);
  const png = await sharp(pixels, { raw: { width: 800, height: 800, channels: 3 } }).png().toBuffer();
  assert.ok(png.length < maxBytes);
  const app = createApp({ jwtSecret, production: true, findUser: async () => admin, productStore: {} });
  await withServer(app, async base => {
    const response = await upload(base, png);
    assert.equal(response.status, 413);
    assert.match((await response.json()).error, /256 KiB/);
  });
});
