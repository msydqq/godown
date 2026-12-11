export interface ProcessedImageResult {
  blob: Blob;
  originalSize: number;
  optimizedSize: number;
  dimension: number;
  filename: string;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number,
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("无法读取该图片，请确认文件格式有效"));
    };
    img.src = objectUrl;
  });
}

/**
 * 在浏览器端自动将图片居中裁切为 1:1 正方形并缩放优化体积（最大 800x800，优先 WebP）。
 */
export async function processSquareImage(
  file: File,
  maxDimension = 800,
): Promise<ProcessedImageResult> {
  if (!file.type.startsWith("image/")) {
    throw new Error("请选择图片文件（JPG / PNG / WebP 等）");
  }

  let source: CanvasImageSource;
  let width: number;
  let height: number;
  let cleanup: (() => void) | null = null;

  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file);
      source = bitmap;
      width = bitmap.width;
      height = bitmap.height;
      cleanup = () => bitmap.close();
    } catch {
      const img = await loadImageElement(file);
      source = img;
      width = img.naturalWidth;
      height = img.naturalHeight;
    }
  } else {
    const img = await loadImageElement(file);
    source = img;
    width = img.naturalWidth;
    height = img.naturalHeight;
  }

  try {
    const side = Math.min(width, height);
    const sx = Math.floor((width - side) / 2);
    const sy = Math.floor((height - side) / 2);
    const targetSize = Math.min(side, maxDimension);

    const canvas = document.createElement("canvas");
    canvas.width = targetSize;
    canvas.height = targetSize;

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("浏览器不支持图片处理画布");
    }

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, targetSize, targetSize);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(source, sx, sy, side, side, 0, 0, targetSize, targetSize);

    let blob = await canvasToBlob(canvas, "image/webp", 0.82);
    let ext = "webp";

    if (!blob || blob.type !== "image/webp") {
      blob = await canvasToBlob(canvas, "image/jpeg", 0.84);
      ext = "jpg";
    }

    // 若体积仍偏大，做一次温和二次压缩确保加载流畅
    if (blob && blob.size > 350 * 1024) {
      const smaller = await canvasToBlob(
        canvas,
        ext === "webp" ? "image/webp" : "image/jpeg",
        0.68,
      );
      if (smaller && smaller.size < blob.size) {
        blob = smaller;
      }
    }

    if (!blob) {
      throw new Error("图片压缩失败，请更换图片重试");
    }

    return {
      blob,
      originalSize: file.size,
      optimizedSize: blob.size,
      dimension: targetSize,
      filename: `item.${ext}`,
    };
  } finally {
    cleanup?.();
  }
}
