/**
 * Helper to compress an image file picked from the user's device into a small
 * square JPEG Data URL (~3–15 KB) suitable for JSON & Firestore storage.
 */
export async function compressImageToDataUrl(
  file: File,
  targetSize = 160,
  quality = 0.72
): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('يرجى اختيار ملف صورة صالح (JPG, PNG, WebP)');
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('تعذر قراءة ملف الصورة'));
      }
    };
    reader.onerror = () => reject(new Error('تعذر قراءة ملف الصورة'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('تعذر تحميل الصورة المختارة'));
    image.src = dataUrl;
  });

  const renderResized = (size: number, q: number): string => {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('تعذر معالجة الصورة في المتصفح');
    }

    const minDim = Math.min(img.width, img.height);
    const sx = (img.width - minDim) / 2;
    const sy = (img.height - minDim) / 2;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, size, size);
    ctx.drawImage(img, sx, sy, minDim, minDim, 0, 0, size, size);

    return canvas.toDataURL('image/jpeg', q);
  };

  let compressed = renderResized(targetSize, quality);
  if (compressed.length > 45000) {
    compressed = renderResized(128, 0.55);
  }
  if (compressed.length > 48000) {
    throw new Error('حجم الصورة كبير جداً، يرجى اختيار صورة أصغر');
  }

  return compressed;
}
