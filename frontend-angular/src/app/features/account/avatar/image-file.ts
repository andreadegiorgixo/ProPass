import { Injectable } from '@angular/core';

import { ImageSize } from './crop-math';

export const ACCEPTED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const;
/** Limite sul file di partenza: quello inviato è il ritaglio, molto più piccolo. */
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
/** Lato del PNG inviato: nitido anche su schermi 3x, e ben sotto il limite di 1 MB del server. */
export const OUTPUT_SIDE = 384;

export interface LoadedImage extends ImageSize {
  element: HTMLImageElement;
  url: string;
}

/** Messaggio da mostrare se il file non va bene, altrimenti null. */
export function imageFileProblem(file: File): string | null {
  if (!(ACCEPTED_IMAGE_TYPES as readonly string[]).includes(file.type)) {
    return "Scegli un'immagine PNG, JPG o WebP.";
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return "L'immagine supera i 10 MB.";
  }
  return null;
}

/** Ciò che richiede il browser (decodifica e canvas), isolato per poterlo sostituire nei test. */
@Injectable({ providedIn: 'root' })
export class ImageProcessor {
  /** Chi riceve il risultato deve chiamare `release` quando ha finito. */
  async load(file: File): Promise<LoadedImage> {
    const url = URL.createObjectURL(file);
    const element = new Image();
    element.src = url;
    try {
      await element.decode();
    } catch (error) {
      URL.revokeObjectURL(url);
      throw error;
    }
    return { element, url, width: element.naturalWidth, height: element.naturalHeight };
  }

  release(image: LoadedImage): void {
    URL.revokeObjectURL(image.url);
  }

  /** Disegna il quadrato scelto e lo restituisce come PNG (senza i metadati dell'originale). */
  crop(image: LoadedImage, square: { x: number; y: number; side: number }): Promise<Blob> {
    const side = Math.max(1, Math.min(OUTPUT_SIDE, Math.round(square.side)));
    const canvas = document.createElement('canvas');
    canvas.width = side;
    canvas.height = side;
    const context = canvas.getContext('2d');
    if (!context) {
      return Promise.reject(new Error('Canvas non disponibile'));
    }
    context.imageSmoothingQuality = 'high';
    context.drawImage(
      image.element,
      square.x,
      square.y,
      square.side,
      square.side,
      0,
      0,
      side,
      side,
    );
    return new Promise((resolve, reject) =>
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error('Ritaglio non riuscito'))),
        'image/png',
      ),
    );
  }
}
