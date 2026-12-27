import type { Metadata } from 'next';
import localFont from 'next/font/local';
import phone from './assets/phone.webp';
import screen from './assets/screen.webp';
import { StoryMaker } from './StoryMaker';

/** The site's own typeface (Reisinger Michal), which Instagram does not have. */
const michal = localFont({ src: './assets/reisinger-michal-regular.woff2', display: 'block', variable: '--f-story', adjustFontFallback: false });

export const metadata: Metadata = { title: 'סטורי' };

export default function StoryPage() {
  return <div className={michal.variable}><StoryMaker font={michal.style.fontFamily} phone={phone.src} screen={screen.src} /></div>;
}
