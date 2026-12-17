import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { pinStatus, signOut } from '@/app/login/actions';
import { BASE_PATH } from '@/config/base-path';
import { getUser } from '@/server/session';
import { listTokens } from '../actions';
import { SettingsView } from '../_components/SettingsView';

export const metadata: Metadata = { title: 'הגדרות' };
export const dynamic = 'force-dynamic';

export default async function SettingsPage() {
  const h = await headers();
  const host = h.get('x-forwarded-host') ?? h.get('host') ?? 'localhost:3100';
  const proto = h.get('x-forwarded-proto') ?? (host.startsWith('localhost') || host.startsWith('127.') ? 'http' : 'https');
  // Address of the internal app (with its /app prefix), as the iPhone should reach it.
  const origin = `${proto}://${host}${BASE_PATH}`;
  const [tokens, user, pin] = await Promise.all([listTokens(), getUser(), pinStatus()]);
  return (
    <SettingsView
      origin={origin}
      email={user?.email ?? ''}
      initialTokens={tokens.ok ? tokens.data : []}
      initialError={tokens.ok ? null : tokens.error}
      signOutAction={signOut}
      pin={pin}
    />
  );
}
