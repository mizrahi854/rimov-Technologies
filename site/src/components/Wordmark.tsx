import { WORDMARK_PATH, WORDMARK_VIEWBOX } from "../brand/wordmark";

type Props = { className?: string; withTech?: boolean; title?: string };

/** RIMOV wordmark traced from the supplied logo. "Technologies" sits under the right of the word. */
export function Wordmark({ className = "", withTech = false, title = "RIMOV Technologies" }: Props) {
  return (
    <span className={`wordmark ${className}`} dir="ltr">
      <svg viewBox={WORDMARK_VIEWBOX} role="img" aria-label={title} className="wordmark__svg">
        <path d={WORDMARK_PATH} fill="currentColor" fillRule="evenodd" />
      </svg>
      {withTech && (
        <span className="wordmark__tech" aria-hidden="true">
          Technologies
        </span>
      )}
    </span>
  );
}
