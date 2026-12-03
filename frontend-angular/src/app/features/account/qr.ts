/** Disegna un codice QR come immagine SVG, tutto nel browser. La libreria si carica solo qui. */
export async function qrDataUrl(text: string): Promise<string> {
  const loaded = await import('qrcode');
  const qrcode = (loaded as unknown as { default?: typeof loaded }).default ?? loaded;
  const svg = await qrcode.toString(text, { type: 'svg', margin: 1 });
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
