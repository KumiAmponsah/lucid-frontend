const MAX_SIDE = 1600;
const MAX_ORIGINAL_BYTES = 25 * 1024 * 1024;

/**
 * Makes a photo small enough to send on a slow connection. Drawing it again also removes hidden
 * details that phones add, such as the place where the photo was taken.
 */
export async function preparePhoto(file) {
  if (!file?.type?.startsWith('image/')) throw new Error('Choose a photo.');
  if (file.size > MAX_ORIGINAL_BYTES) throw new Error('This photo is too large. Choose one smaller than 25 MB.');
  let bitmap;
  try { bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
  catch { throw new Error('This photo could not be opened. Choose a JPG or PNG photo.'); }
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext('2d');
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.82));
  if (!blob) throw new Error('This photo could not be prepared. Please try another one.');
  return blob;
}
