import Link from 'next/link';
import type { ReactNode } from 'react';
import { Wordmark } from '@/components/Wordmark';
import { badgeText, type BadgeKind } from '@/lib/agreements/types';

/** Sticky bar: logo on the start side; chip and the PDF button (enabled only when fully signed) on the end. */
export function TopBar({ kind, pdf, back }: { kind: BadgeKind; pdf: ReactNode; back?: { href: string; label: string } }) {
  const short = kind === 'completed' ? 'נחתם במלואו' : kind === 'superseded' ? 'הוחלף' : kind.startsWith('partial') ? 'נחתם חלקית' : 'ממתין לחתימות';
  return (
    <div className="agbar">
      <div className="agbar__in">
        <div className="agbar__start">
          <Wordmark className="agbar__logo" title="RIMOV" />
          {back ? <Link href={back.href} className="aglink agbar__back">{back.label}</Link> : null}
        </div>
        <div className="agbar__end">
          <span className="agchip" data-kind={kind} title={badgeText(kind)}>{short}</span>
          {pdf}
        </div>
      </div>
    </div>
  );
}
