/** L'utente sta scrivendo: le scorciatoie a un tasto non devono scattare. */
export function isTyping(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))
  );
}

/** C'è una finestra o un menu aperto sopra la pagina. */
export function overlayOpen(document: Document): boolean {
  return (
    document.querySelector('.cdk-dialog-container, .cdk-overlay-container [role="menu"]') !== null
  );
}
