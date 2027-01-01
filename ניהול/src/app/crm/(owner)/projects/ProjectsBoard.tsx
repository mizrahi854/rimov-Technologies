'use client';

import { MoreVertical } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { PROJECT_KIND, PROJECT_STATUS, STAGE_COLUMNS, dateShort, ils } from '@/lib/crm/format';
import type { Project } from '@/lib/crm/types';
import { moveProject } from '../../actions';
import { DueCalendar, progress, Timeline } from './ProjectsPlan';
import { Button, Dialog, Empty, Tabs, useAction } from '../../_components/ui';

export type ProjectsView = 'board' | 'list' | 'time' | 'calendar';
export function ProjectsBoard({ projects, initialView, closed, hasClients }: { projects: Project[]; initialView: ProjectsView; closed: boolean; hasClients: boolean }) {
  const router = useRouter();
  const [view, setView] = useState(initialView);
  const [list, setList] = useState(projects);
  const [drag, setDrag] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const [menu, setMenu] = useState<Project | null>(null);
  const { run, pending } = useAction();
  const [prev, setPrev] = useState(projects);
  if (projects !== prev) { setPrev(projects); setList(projects); }

  /** Optimistic move; on failure the card goes back to where it was and the reason is shown. */
  const move = async (p: Project, key: string) => {
    if (p.currentStage?.key === key) return;
    const before = list;
    setList((l) => l.map((x) => (x.id === p.id ? { ...x, currentStage: x.currentStage ? { ...x.currentStage, key: key as never } : x.currentStage } : x)));
    const r = await run(() => moveProject(p.id, p.revision, key), { ok: 'השלב עודכן' });
    if (!r.ok) setList(before);
  };

  const columns = STAGE_COLUMNS.filter((c) => c.key !== 'care' || list.some((p) => p.currentStage?.key === 'care'));
  const toolbar = (
    <div className="between" style={{ marginBottom: 16 }}>
      <Tabs label="תצוגה" value={view} onChange={(v) => { setView(v); router.replace(`/crm/projects?view=${v}${closed ? '&status=done' : ''}`, { scroll: false }); }}
        items={[{ value: 'board', label: 'קנבן' }, { value: 'list', label: 'רשימה' }, { value: 'time', label: 'ציר זמן' }, { value: 'calendar', label: 'לוח מסירות' }]} />
      <Link className="link small" href={closed ? '/crm/projects' : '/crm/projects?status=done&view=list'}>{closed ? 'לפרויקטים פתוחים' : 'פרויקטים שהסתיימו'}</Link>
    </div>
  );

  if (!list.length) {
    return <>{toolbar}<div className="card"><Empty center title={closed ? 'אין פרויקטים שהסתיימו' : 'אין פרויקטים פתוחים'}>
      {hasClients ? 'פתח פרויקט מתבנית: השלבים, הדדליין והמחיר הסגור נכנסים מיד.' : 'קודם הוסף לקוח, ואז פתח לו פרויקט.'}</Empty></div></>;
  }

  return (
    <>
      {toolbar}
      {view === 'time' ? <Timeline list={list} /> : view === 'calendar' ? <DueCalendar list={list} /> : view === 'board' && !closed ? (
        <div className="kb" aria-label="לוח קנבן לפי שלב">
          {columns.map((col) => {
            const items = list.filter((p) => (p.currentStage?.key ?? 'spec') === col.key);
            return (
              <section key={col.key} className="kb__col" data-over={over === col.key} aria-label={`${col.label}, ${items.length} פרויקטים`}
                onDragOver={(e) => { e.preventDefault(); setOver(col.key); }} onDragLeave={() => setOver(null)}
                onDrop={(e) => { e.preventDefault(); setOver(null); const p = list.find((x) => x.id === drag); setDrag(null); if (p) void move(p, col.key); }}>
                <h2 className="kb__colhead">{col.label}<span className="count">{items.length}</span></h2>
                {items.map((p) => (
                  <article key={p.id} className="kb__card" draggable onDragStart={() => setDrag(p.id)} onDragEnd={() => setDrag(null)}
                    data-dragging={drag === p.id} data-flag={p.flags.length > 0}>
                    <div className="between" style={{ flexWrap: 'nowrap', alignItems: 'flex-start' }}>
                      <div className="stack" style={{ gap: 2, minWidth: 0 }}>
                        <Link href={`/crm/projects/${p.id}`}>{p.title}</Link>
                        <span className="small muted">{p.clientName}</span>
                      </div>
                      <Button size="sm" variant="ghost" icon onClick={() => setMenu(p)} aria-label={`שינוי שלב: ${p.title}`}><MoreVertical aria-hidden /></Button>
                    </div>
                    <div className="progress" aria-label={`${p.stagesDone} מתוך ${p.stageCount} שלבים`}><i style={{ width: `${(p.stagesDone / Math.max(1, p.stageCount)) * 100}%` }} /></div>
                    <div className="row small">
                      {p.flags.map((f) => <span key={f.code} className={`bdg ${f.code === 'waiting' ? 'bdg--warn' : 'bdg--err'}`}>{f.label}</span>)}
                      <span className="num muted">{progress(p)}%</span>{p.tasksTotal ? <span className="muted">{p.tasksDone}/{p.tasksTotal} משימות</span> : null}
                      {p.dueOn ? <span className="muted">עד {dateShort(p.dueOn)}</span> : null}
                      {p.priceAgorot ? <span className="num muted">{ils(p.priceAgorot)}</span> : null}
                    </div>
                  </article>
                ))}
              </section>
            );
          })}
        </div>
      ) : (
        <div className="card"><div className="list">
          {list.map((p) => (
            <div key={p.id} className="li">
              <span className="li__main"><Link className="li__title" href={`/crm/projects/${p.id}`}>{p.title}</Link>
                <span className="li__sub">{p.clientName} · {PROJECT_KIND[p.kind]} · {p.currentStage ? p.currentStage.label : PROJECT_STATUS[p.status]}{p.dueOn ? ` · עד ${dateShort(p.dueOn)}` : ''}</span></span>
              <span className="li__end">
                {p.flags.map((f) => <span key={f.code} className={`bdg ${f.code === 'waiting' ? 'bdg--warn' : 'bdg--err'}`}>{f.label}</span>)}
                <span className="bdg">{PROJECT_STATUS[p.status]}</span>
                {!closed ? <Button size="sm" variant="ghost" icon onClick={() => setMenu(p)} aria-label={`שינוי שלב: ${p.title}`}><MoreVertical aria-hidden /></Button> : null}
              </span>
            </div>
          ))}
        </div></div>
      )}

      {/* Drag alternative: change the stage from a menu (keyboard and touch). */}
      <Dialog open={!!menu} onClose={() => setMenu(null)} title={menu ? `העברת שלב · ${menu.title}` : ''}>
        {menu ? <div className="list card" role="listbox" aria-label="שלבים">
          {STAGE_COLUMNS.map((c) => (
            <button key={c.key} className="li" role="option" aria-selected={menu.currentStage?.key === c.key} disabled={pending}
              onClick={() => { const p = menu; setMenu(null); void move(p, c.key); }}>
              <span className="li__main li__title">{c.label}</span>
              {menu.currentStage?.key === c.key ? <span className="bdg bdg--lime">נוכחי</span> : null}
            </button>
          ))}
        </div> : null}
        <p className="small muted" style={{ marginTop: 12 }}>שלב אישור עיצוב נסגר רק אחרי שהלקוח אישר את הגרסה האחרונה בפורטל. שלב שלא קיים בתבנית של הפרויקט יוחזר עם הודעה.</p>
      </Dialog>
    </>
  );
}
