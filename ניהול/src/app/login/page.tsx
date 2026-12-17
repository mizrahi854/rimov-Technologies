import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { Wordmark } from '@/components/Wordmark';
import { backendMode } from '@/server/env';
import { getUser } from '@/server/session';
import { LoginForm } from './LoginForm';

export const metadata: Metadata = { title: 'כניסה' };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  if (backendMode() === 'unconfigured') redirect('/setup');
  const { next } = await searchParams;
  if (await getUser()) redirect(next && next.startsWith('/') && !next.startsWith('//') ? next : '/');
  return (
    <main className="login">
      <div className="login__inner">
        <Wordmark className="login__mark" />
        <p className="login__sub">TECHNOLOGIES</p>
        <h1 className="login__title">כניסה למערכות</h1>
        <LoginForm next={next ?? '/'} local={backendMode() === 'local'} pinFirst={(await cookies()).get('rimov_pin')?.value === '1'} />
      </div>
    </main>
  );
}
