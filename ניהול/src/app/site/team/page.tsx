import type { Metadata } from 'next';
import { getMe, getTeam } from '../actions';
import { TeamView } from '../_components/TeamView';

export const metadata: Metadata = { title: 'צוות והרשאות' };
export const dynamic = 'force-dynamic';

export default async function TeamPage() {
  const [team, me] = await Promise.all([getTeam(), getMe()]);
  if (!team.ok) return <div className="err" role="alert">{team.code === 'unauthorized' ? 'רק מנהל יכול לראות את הצוות וההרשאות.' : team.error}</div>;
  return <TeamView initial={team.data} meId={me.ok && me.data ? me.data.id : ''} />;
}
