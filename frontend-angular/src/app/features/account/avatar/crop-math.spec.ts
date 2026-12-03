import { MAX_ZOOM, initialCrop, panCrop, previewBox, sourceSquare, zoomCrop } from './crop-math';

const WIDE = { width: 800, height: 400 };

describe('crop-math', () => {
  it("all'inizio prende il quadrato centrale più grande", () => {
    expect(sourceSquare(WIDE, initialCrop(WIDE))).toEqual({ x: 200, y: 0, side: 400 });
  });

  it('trascinando la foto a destra si guarda più a sinistra', () => {
    // riquadro da 200px: 1px sullo schermo = 2px dell'immagine
    const moved = panCrop(WIDE, initialCrop(WIDE), 50, 0, 200);

    expect(sourceSquare(WIDE, moved).x).toBe(100);
  });

  it("il quadrato non esce mai dall'immagine", () => {
    const moved = panCrop(WIDE, initialCrop(WIDE), -10_000, 10_000, 200);

    expect(sourceSquare(WIDE, moved)).toEqual({ x: 400, y: 0, side: 400 });
  });

  it('lo zoom resta tra 1 e il massimo, e rimpicciolendo si rientra nei bordi', () => {
    const zoomed = zoomCrop(WIDE, initialCrop(WIDE), 99);
    expect(zoomed.zoom).toBe(MAX_ZOOM);

    const corner = panCrop(WIDE, zoomed, 10_000, 10_000, 200);
    expect(sourceSquare(WIDE, corner)).toEqual({ x: 0, y: 0, side: 100 });

    expect(sourceSquare(WIDE, zoomCrop(WIDE, corner, 0))).toEqual({ x: 0, y: 0, side: 400 });
  });

  it("l'anteprima corrisponde al quadrato scelto", () => {
    expect(previewBox(WIDE, initialCrop(WIDE))).toEqual({ width: 200, left: -50, top: -0 });
  });
});
