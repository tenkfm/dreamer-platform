const ENTRANCES = new Set(['enterUp', 'slideUp']);

/**
 * Once an entrance has played, take it off the element.
 *
 * `.e` rises in with an opacity animation that stays applied (fill: forwards).
 * While it does, Chrome treats the element as a backdrop root, and every glass
 * surface inside it stops blurring what is behind the page - the header buttons
 * over scrolled text were see-through. A data attribute (which React leaves
 * alone on re-render) switches the finished animation off in motion.css.
 */
export function settleEntranceAnimations(root: Document = document): () => void {
  const onEnd = (event: AnimationEvent) => {
    if (!ENTRANCES.has(event.animationName)) return;
    const target = event.target;
    if (target instanceof HTMLElement) target.dataset.entered = '';
  };
  root.addEventListener('animationend', onEnd);
  return () => root.removeEventListener('animationend', onEnd);
}
