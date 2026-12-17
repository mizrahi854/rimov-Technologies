import { WORDMARK_PATH, WORDMARK_VIEWBOX } from './wordmark-path';

export function Wordmark({ className, title = 'RIMOV' }: { className?: string; title?: string }) {
  return (
    <svg className={className} viewBox={WORDMARK_VIEWBOX} role="img" aria-label={title} fill="currentColor">
      <path d={WORDMARK_PATH} />
    </svg>
  );
}
