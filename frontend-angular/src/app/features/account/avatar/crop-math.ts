/**
 * Geometria del ritaglio quadrato. Tutto è espresso in pixel dell'immagine originale: il centro
 * del quadrato e lo zoom (1 = il quadrato più grande che ci sta).
 */
export interface ImageSize {
  width: number;
  height: number;
}

export interface Crop {
  zoom: number;
  centerX: number;
  centerY: number;
}

export const MIN_ZOOM = 1;
export const MAX_ZOOM = 4;

export function initialCrop(image: ImageSize): Crop {
  return { zoom: MIN_ZOOM, centerX: image.width / 2, centerY: image.height / 2 };
}

export function cropSide(image: ImageSize, zoom: number): number {
  return Math.min(image.width, image.height) / zoom;
}

/** Riporta zoom e centro nei limiti: il quadrato non esce mai dall'immagine. */
export function clampCrop(image: ImageSize, crop: Crop): Crop {
  const zoom = clamp(crop.zoom, MIN_ZOOM, MAX_ZOOM);
  const half = cropSide(image, zoom) / 2;
  return {
    zoom,
    centerX: clamp(crop.centerX, half, image.width - half),
    centerY: clamp(crop.centerY, half, image.height - half),
  };
}

/** `dx`, `dy`: di quanto si è trascinata la foto, in pixel di un riquadro largo `viewport`. */
export function panCrop(
  image: ImageSize,
  crop: Crop,
  dx: number,
  dy: number,
  viewport: number,
): Crop {
  if (viewport <= 0) {
    return crop;
  }
  const scale = cropSide(image, crop.zoom) / viewport;
  return clampCrop(image, {
    zoom: crop.zoom,
    centerX: crop.centerX - dx * scale,
    centerY: crop.centerY - dy * scale,
  });
}

export function zoomCrop(image: ImageSize, crop: Crop, zoom: number): Crop {
  return clampCrop(image, { ...crop, zoom });
}

export function sourceSquare(image: ImageSize, crop: Crop): { x: number; y: number; side: number } {
  const side = cropSide(image, crop.zoom);
  return { x: crop.centerX - side / 2, y: crop.centerY - side / 2, side };
}

/** Posizione della foto nel riquadro di anteprima, in percentuale del suo lato. */
export function previewBox(
  image: ImageSize,
  crop: Crop,
): { width: number; left: number; top: number } {
  const { x, y, side } = sourceSquare(image, crop);
  return { width: (image.width / side) * 100, left: (-x / side) * 100, top: (-y / side) * 100 };
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}
