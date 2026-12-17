'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const ITEMS = [
  { href: '/crm/portal', label: 'בית', exact: true },
  { href: '/crm/portal/tasks', label: 'משימות' },
  { href: '/crm/portal/documents', label: 'מסמכים וקבצים' },
  { href: '/crm/portal/sites', label: 'האתר שלי' },
];

export function PortalNav() {
  const path = usePathname();
  return (
    <nav className="pt__nav" aria-label="ניווט פורטל">
      {ITEMS.map((i) => {
        const on = i.exact ? path === i.href : path.startsWith(i.href);
        return <Link key={i.href} href={i.href} aria-current={on ? 'page' : undefined}>{i.label}</Link>;
      })}
    </nav>
  );
}
