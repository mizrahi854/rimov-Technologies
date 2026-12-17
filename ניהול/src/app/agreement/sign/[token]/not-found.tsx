import { Wordmark } from '@/components/Wordmark';

/** Any link problem (unknown, revoked, expired) looks the same from outside: nothing about the agreement leaks. */
export default function LinkProblem() {
  return (
    <main className="agmsg" role="main">
      <Wordmark className="agmsg__logo" title="RIMOV" />
      <h1>הקישור לא תקין או שפג תוקפו</h1>
      <p>כדי להמשיך, בקשו מינאי קישור חתימה חדש.</p>
    </main>
  );
}
