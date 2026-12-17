import { redirect } from 'next/navigation';

/** The studio now lives inside site management. Old links land there. */
export default function StudioRedirect() {
  redirect('/site/studio');
}
