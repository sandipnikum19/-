import { SCHEMA_LIMITS } from '../types';

/**
 * Compresses an uploaded proof image (UPI screenshot / signed slip) client-side
 * into a lightweight JPEG data URL safe to store inside Firestore (< 200 KB).
 */
export function compressProofImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('Please select a valid image file (JPG, PNG, or WebP).'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const tryEncode = (maxDim: number, quality: number): string => {
          const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
          const w = Math.max(1, Math.round(img.width * scale));
          const h = Math.max(1, Math.round(img.height * scale));
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          if (!ctx) return '';
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          return canvas.toDataURL('image/jpeg', quality);
        };

        const attempts: Array<[number, number]> = [
          [900, 0.72],
          [720, 0.62],
          [560, 0.55],
          [440, 0.5],
        ];
        for (const [dim, q] of attempts) {
          const url = tryEncode(dim, q);
          if (url && url.length <= SCHEMA_LIMITS.PROOF_IMAGE_MAX) {
            resolve(url);
            return;
          }
        }
        reject(new Error('Image is still too large after compression. Try a smaller screenshot.'));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
