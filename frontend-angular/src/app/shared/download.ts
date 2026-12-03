/** Fa scaricare al browser un contenuto che abbiamo già in memoria. */
export function saveFile(document: Document, content: Blob, name: string): void {
  const url = URL.createObjectURL(content);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  // Subito dopo il click alcuni browser stanno ancora leggendo: si libera poco dopo.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Data di oggi come "2026-12-03", nel fuso dell'utente. */
export function today(now: Date = new Date()): string {
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}
