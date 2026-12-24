import { publishChange } from './inventoryEvents.js';
import { randomUUID } from 'node:crypto';
import { constants } from 'node:fs';
import { mkdir, open, readFile, unlink } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import multer from 'multer';
import sharp from 'sharp';
import { maxImageBytes } from './models/Product.js';

const uploads = fileURLToPath(new URL('../uploads/products/', import.meta.url));
const maxBytes = 2 * 1024 * 1024;
const maxPixels = 24_000_000;
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: maxBytes, files: 1, fields: 0, parts: 1 }
}).single('image');

function receiveImage(req, res, next) {
  upload(req, res, error => {
    if (error?.code === 'LIMIT_FILE_SIZE') {
      return res.status(413).json({ error: 'The image must be 2 MB or smaller.' });
    }
    if (error || !req.file) {
      return res.status(400).json({ error: 'Send one image in the multipart field "image".' });
    }
    next();
  });
}

async function processImage(file) {
  // Reject other file types before asking Sharp to parse their contents.
  const bytes = file.buffer;
  const jpeg = bytes.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]));
  const png = bytes.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'));
  const webp = bytes.toString('latin1', 0, 4) === 'RIFF' && bytes.toString('latin1', 8, 12) === 'WEBP';
  if (!jpeg && !png && !webp) return null;

  const image = sharp(bytes, { limitInputPixels: maxPixels, failOn: 'warning' });
  const { format, width, height, pages } = await image.metadata();
  if (!['jpeg', 'png', 'webp'].includes(format) || file.mimetype !== 'image/' + format ||
      width > 6000 || height > 6000 || pages > 1) return null;

  // Decode and re-encode the pixels. Sharp discards the original metadata by default.
  return image.autoOrient()
    .resize(1200, 1200, { fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 84 })
    .toBuffer();
}

// A stored reference must belong to this product and contain no path components.
function imagePath(product, directory) {
  const name = product?.imageName;
  if (typeof name !== 'string' || !name.startsWith(product._id + '-') ||
      !/^[a-f0-9]{24}-[a-f0-9-]{36}\.webp$/.test(name)) return null;
  return join(directory, name);
}

export async function removeImage(product, directory = uploads) {
  const path = imagePath(product, directory);
  if (!path) return;
  try {
    await unlink(path);
  } catch (error) {
    if (error.code !== 'ENOENT') console.warn('Could not remove an unused product image.');
  }
}

async function saveLocalImage(id, bytes, directory, store) {
  await mkdir(directory, { recursive: true, mode: 0o700 });
  const imageName = id + '-' + randomUUID() + '.webp';
  const candidate = { _id: id, imageName };
  const file = await open(imagePath(candidate, directory), 'wx', 0o600);
  try {
    try {
      await file.writeFile(bytes);
    } finally {
      await file.close();
    }
    const previous = await store.setImage(id, imageName);
    if (!previous) await removeImage(candidate, directory);
    return previous;
  } catch (error) {
    // A lost MongoDB response can leave a successful write. Check before deleting.
    const current = await store.findOne(id);
    if (current?.imageName !== imageName) await removeImage(candidate, directory);
    throw error;
  }
}

export function addImageRoutes(router, { store, adminOnly, storeInMongo, imageDirectory = uploads }) {
  const path = '/:id/image';

  function checkId(req, res, next) {
    if (!/^[a-f0-9]{24}$/i.test(req.params.id)) {
      return res.status(400).json({ error: 'Invalid product ID.' });
    }
    next();
  }

  router.get(path, checkId, async (req, res) => {
    const product = await store.findImage(req.params.id);
    res.set({ 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' });
    if (product?.imageData) return res.type('image/webp').send(product.imageData);
    const filename = imagePath(product, imageDirectory);
    if (!filename) return res.status(404).json({ error: 'Image not found.' });

    try {
      const bytes = await readFile(filename, { flag: constants.O_RDONLY | constants.O_NOFOLLOW });
      return res.type('image/webp').send(bytes);
    } catch (error) {
      if (error.code === 'ENOENT' || error.code === 'ELOOP') {
        return res.status(404).json({ error: 'Image not found.' });
      }
      throw error;
    }
  });

  router.put(path, adminOnly, checkId, receiveImage, async (req, res) => {
    const bytes = await processImage(req.file).catch(() => null);
    if (!bytes) {
      return res.status(415).json({ error: 'Use a valid JPEG, PNG or WebP up to 6000 px per side and 24 megapixels.' });
    }

    if (storeInMongo && bytes.length > maxImageBytes) {
      return res.status(413).json({ error: 'Compressed image exceeds 256 KiB. Choose a smaller image.' });
    }
    const previous = storeInMongo
      ? await store.setImage(req.params.id, null, bytes)
      : await saveLocalImage(req.params.id.toLowerCase(), bytes, imageDirectory, store);
    if (!previous) return res.status(404).json({ error: 'Product not found.' });
    publishChange(req, 'product:updated', previous._id);
    await removeImage(previous, imageDirectory);
    return res.status(204).end();
  });

  router.delete(path, adminOnly, checkId, async (req, res) => {
    const previous = await store.setImage(req.params.id, null);
    if (!previous) return res.status(404).json({ error: 'Product not found.' });
    publishChange(req, 'product:updated', previous._id);
    await removeImage(previous, imageDirectory);
    return res.status(204).end();
  });
}
