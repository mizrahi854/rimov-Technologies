import type { Metadata } from 'next';
import { StudioApp } from './_components/StudioApp';
import './studio.css';

export const metadata: Metadata = { title: 'Mockup Studio' };
export const dynamic = 'force-dynamic';

export default function StudioPage() {
  return (
    <div className="mks">
      <StudioApp />
    </div>
  );
}
