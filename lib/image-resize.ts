/** Crops an image to a centred square and returns it as a small JPEG data URL. Browser only. */
export async function squareJpegDataUrl(file: File, size = 256): Promise<string> {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    throw new Error("Choose a JPG, PNG or WebP image.");
  }
  if (file.size > 8 * 1024 * 1024) {
    throw new Error("That image is too large. Choose one under 8 MB.");
  }

  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error("Couldn't read that image. Try a JPG or PNG."));
      i.src = url;
    });

    const side = Math.min(img.naturalWidth, img.naturalHeight);
    if (!side) throw new Error("Couldn't read that image. Try a JPG or PNG.");

    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Your browser couldn't process that image.");

    ctx.fillStyle = "#ffffff"; // transparent PNGs get a white background
    ctx.fillRect(0, 0, size, size);
    ctx.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, size, size);
    return canvas.toDataURL("image/jpeg", 0.85);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/* ---------- images for form design (logo, header, background) ---------- */

import type { MediaKind } from "./form-types";

export const MAX_UPLOAD_BYTES = 2 * 1024 * 1024; // the 2 MB limit people see
const TARGET_BYTES = 850_000; // what we store (Firestore documents are limited to 1 MB)

const MEDIA_RULES: Record<MediaKind, { maxW: number; maxH: number; png: boolean; target?: number }> = {
  // The picture shown when the link is shared. WhatsApp and others skip pictures that are too heavy, so keep it small.
  share: { maxW: 1200, maxH: 630, png: false, target: 300_000 },
  logo: { maxW: 600, maxH: 600, png: true }, // PNG keeps see-through backgrounds
  header: { maxW: 1600, maxH: 800, png: false },
  background: { maxW: 1920, maxH: 1200, png: false },
};

const canvasToBlob = (canvas: HTMLCanvasElement, type: string, quality?: number) =>
  new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Your browser couldn't process that image."))), type, quality),
  );

/** Checks the chosen file (type, 2 MB limit) and shrinks it to a size we can store. */
export async function prepareMedia(file: File, kind: MediaKind): Promise<Blob> {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    throw new Error("Choose a PNG, JPG or WebP image.");
  }
  if (file.size > MAX_UPLOAD_BYTES) throw new Error("That image is over 2 MB. Choose a smaller one.");

  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error("Couldn't read that image. Try a different file."));
      i.src = url;
    });
    if (!img.naturalWidth || !img.naturalHeight) throw new Error("Couldn't read that image. Try a different file.");

    const rule = MEDIA_RULES[kind];
    let scale = Math.min(1, rule.maxW / img.naturalWidth, rule.maxH / img.naturalHeight);

    for (let attempt = 0; attempt < 6; attempt++) {
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Your browser couldn't process that image.");

      if (rule.png) {
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const blob = await canvasToBlob(canvas, "image/png");
        if (blob.size <= (rule.target ?? TARGET_BYTES)) return blob;
      } else {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        for (const quality of [0.85, 0.7, 0.55]) {
          const blob = await canvasToBlob(canvas, "image/jpeg", quality);
          if (blob.size <= (rule.target ?? TARGET_BYTES)) return blob;
        }
      }
      scale *= 0.8; // still too big: try a smaller size
    }
    throw new Error("That image is too detailed to use. Try a simpler or smaller one.");
  } finally {
    URL.revokeObjectURL(url);
  }
}