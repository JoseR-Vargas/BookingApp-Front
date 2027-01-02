// ===== PHOTO PREPARATION (SPEC 04, SPEC 61) =====
// The admin picks any PNG, JPG or WebP up to 10 MB; the browser crops the centered square and
// shrinks it to a small JPEG before upload, so the photo is always square (round once styled),
// weighs a few KB and fits the backend limit of 200 KB without the admin editing anything.

export const MAX_ORIGINAL_BYTES = 10 * 1024 * 1024;
export const PHOTO_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
export const INVALID_PHOTO_MESSAGE = 'La foto debe ser PNG, JPG o WebP de hasta 10 MB.';
export const UNREADABLE_PHOTO_MESSAGE = 'No pudimos leer la imagen. Usa un PNG, JPG o WebP.';

/** Error message for a file that must not even be decoded, or null when it is acceptable. */
export function validatePhotoFile(file) {
  if (!file || !PHOTO_TYPES.includes(file.type) || file.size > MAX_ORIGINAL_BYTES) {
    return INVALID_PHOTO_MESSAGE;
  }
  return null;
}

/** Source rectangle of the centered square of a width x height image, in whole pixels. */
export function centerSquare(width, height) {
  const side = Math.min(width, height);
  return { sx: Math.floor((width - side) / 2), sy: Math.floor((height - side) / 2), side };
}

/** Size of a width x height image shrunk, never enlarged, until its long side is at most `maxSide`. */
export function fitInside(width, height, maxSide) {
  const scale = Math.min(1, maxSide / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

/** Decodes an accepted photo (upright, as its camera data says) or rejects with a message for the admin. */
async function decodePhoto(file) {
  const invalid = validatePhotoFile(file);
  if (invalid) throw new Error(invalid);
  try {
    return await createImageBitmap(file);
  } catch {
    throw new Error(UNREADABLE_PHOTO_MESSAGE);
  }
}

/** A canvas on a white background: transparent areas become white, since JPEG has no alpha. */
function whiteCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, width, height);
  return { canvas, context };
}

/**
 * Crops the centered square of `file` and returns it as a `size` x `size` JPEG data URL
 * ('data:image/jpeg;base64,...').
 * Rejects with an Error whose message is ready to show to the admin.
 */
export async function resizeToSquareJpeg(file, { size = 256, quality = 0.85 } = {}) {
  const bitmap = await decodePhoto(file);
  try {
    const { sx, sy, side } = centerSquare(bitmap.width, bitmap.height);
    const { canvas, context } = whiteCanvas(size, size);
    context.drawImage(bitmap, sx, sy, side, side, 0, 0, size, size);
    return canvas.toDataURL('image/jpeg', quality);
  } finally {
    bitmap.close?.();
  }
}

const MAX_FIT_SIDE = 1600;
const MAX_FIT_BYTES = 200 * 1024;
const FIT_QUALITIES = [0.82, 0.7, 0.6, 0.5];

const dataUrlBytes = (dataUrl) => Math.floor(((dataUrl.length - dataUrl.indexOf(',') - 1) * 3) / 4);

/**
 * Shrinks the whole photo, without cropping it, to a JPEG of at most 1600 px per side and 200 KB.
 * A heavy one loses quality first and size after.
 * @returns {Promise<{dataUrl: string, width: number, height: number}>} with the size of the original
 */
export async function resizeToFitJpeg(file) {
  const bitmap = await decodePhoto(file);
  try {
    const { width, height } = bitmap;
    for (let maxSide = Math.min(MAX_FIT_SIDE, Math.max(width, height)); maxSide >= 1; maxSide *= 0.8) {
      const size = fitInside(width, height, maxSide);
      const { canvas, context } = whiteCanvas(size.width, size.height);
      context.drawImage(bitmap, 0, 0, size.width, size.height);
      for (const quality of FIT_QUALITIES) {
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        if (dataUrlBytes(dataUrl) <= MAX_FIT_BYTES) return { dataUrl, width, height };
      }
    }
    throw new Error(UNREADABLE_PHOTO_MESSAGE);
  } finally {
    bitmap.close?.();
  }
}
