import { useLayoutEffect, useRef } from 'react';
import { cx } from '@/shared/lib/cx';

const CLAMP_CLASS = 'line-clamp-2';

/**
 * A paragraph that shows two lines with an ellipsis and animates to its full
 * height when expanded (docs/05 "Expand lens card"). Height is driven straight
 * on the DOM - it has to be measured anyway - and the clamp is removed before
 * growing and restored only after shrinking, so the ellipsis never flashes.
 */
export function ExpandableText({
  text,
  expanded,
  lineHeight = 21,
  id,
  className,
  wrapperClassName,
}: {
  text: string;
  expanded: boolean;
  /** Must match the paragraph's line height in px. */
  lineHeight?: number;
  id?: string;
  /** Text styles of the paragraph. */
  className?: string;
  /** Spacing around the block - never on the paragraph, whose margin would eat into the two lines. */
  wrapperClassName?: string;
}) {
  const wrapper = useRef<HTMLDivElement>(null);
  const paragraph = useRef<HTMLParagraphElement>(null);
  const collapsed = 2 * lineHeight;

  useLayoutEffect(() => {
    const wrap = wrapper.current;
    const p = paragraph.current;
    if (!wrap || !p) return;
    // Measure the full text without the clamp.
    p.classList.remove(CLAMP_CLASS);
    const full = p.scrollHeight;
    if (expanded) {
      wrap.style.height = `${full}px`;
      return;
    }
    const target = Math.min(collapsed, full);
    if (Math.round(wrap.getBoundingClientRect().height) === target) {
      // Already there (first render): no transition will end, so clamp right away.
      p.classList.add(CLAMP_CLASS);
    }
    wrap.style.height = `${target}px`;
  }, [expanded, collapsed, text]);

  return (
    <div
      ref={wrapper}
      id={id}
      className={cx(
        'overflow-hidden transition-[height] duration-[350ms] ease-soft',
        wrapperClassName,
      )}
      style={{ height: collapsed }}
      onTransitionEnd={() => {
        if (!expanded) paragraph.current?.classList.add(CLAMP_CLASS);
      }}
    >
      <p ref={paragraph} className={cx(CLAMP_CLASS, className)}>
        {text}
      </p>
    </div>
  );
}
