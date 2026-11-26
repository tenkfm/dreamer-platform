/**
 * The model cites card ids; the numbers [1], [2] are ours, in order of first use,
 * so a model can never number them wrong. Returns the text with numbers, the cited
 * ids in that order, and ids that are not among the cards it was given.
 */
export function numberCitations(
  texts: string[],
  allowed: Set<string>,
): { texts: string[]; cited: string[]; unknown: string[] } {
  const cited: string[] = [];
  const unknown: string[] = [];
  const out = texts.map((text) =>
    text.replace(/\s*\[([A-Za-z0-9_-]+(?:\s*,\s*[A-Za-z0-9_-]+)*)\]/g, (_, group: string) => {
      const numbers = group.split(/\s*,\s*/).flatMap((id) => {
        if (!allowed.has(id)) {
          unknown.push(id);
          return [];
        }
        if (!cited.includes(id)) cited.push(id);
        return [cited.indexOf(id) + 1];
      });
      return numbers.length ? ` [${numbers.join(', ')}]` : '';
    }),
  );
  return { texts: out, cited, unknown };
}
