/**
 * Puts the article's contextual app CTA where its Markdown says <!-- cta -->,
 * and wraps tables so they can scroll on narrow screens.
 * The text comes from the frontmatter (`contextCta`), so the writer chooses the
 * spot and the words, and the markup stays one component's.
 */
const el = (tagName, properties, children) => ({ type: 'element', tagName, properties, children });
const text = (value) => ({ type: 'text', value });

/** @param {{ link: (campaign: string) => string }} options */
export function rehypeCta({ link }) {
  return (tree, file) => {
    const front = file.data?.astro?.frontmatter ?? {};
    const slug =
      String(file.path ?? '')
        .split('/')
        .pop()
        ?.replace(/\.md$/, '') ?? '';
    const href = link(`seo_${slug}`);
    const box = el('aside', { className: ['cta-inline'], ariaLabel: 'Mooncatch app' }, [
      el('p', { className: ['cta-inline__text'] }, [text(front.contextCta ?? '')]),
      el('a', { className: ['cta-inline__link'], href, rel: 'noopener' }, [
        text('Decode my dream in Mooncatch'),
      ]),
    ]);
    const visit = (node) => {
      if (!node.children) return;
      node.children = node.children.map((child) => {
        if (child.type === 'raw' && /^<!--\s*cta\s*-->$/.test(child.value.trim())) return box;
        // Wide tables scroll inside their own box on phones instead of widening the page.
        const wrapped = node.properties?.className?.includes?.('table-wrap');
        if (child.type === 'element' && child.tagName === 'table' && !wrapped)
          return el('div', { className: ['table-wrap'] }, [child]);
        return child;
      });
      node.children.forEach(visit);
    };
    visit(tree);
  };
}
