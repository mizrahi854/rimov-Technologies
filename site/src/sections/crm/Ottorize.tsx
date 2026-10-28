import { Fragment, useEffect, useRef, useState } from 'react'
import { gsap, MQ_DESKTOP, prefersReducedMotion } from '../../lib/gsap'
import { useGsap } from '../../lib/useGsap'
import { TLink } from '../../components/Transition'
import { Wordmark } from '../../components/Wordmark'
import { LiveDemo } from '../../components/LiveDemo'
import { ArrowUpRight, ArrowDown, Search } from '../../components/Icons'

/*
  Home CRM sequence — 1:1 with the Ottorize CRM landing page (Dribbble 27094257):
  1. centred statement + framed dashboard on the mint panel
  2. "Retain customers" copy + offset tile wall
  3. "Find out what we offer" list with progress line + table panel
  Copy translated to Hebrew. The dashboard is illustrative demo data.
*/

const I = {
  gear: <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M19.4 13a7.5 7.5 0 0 0 0-2l2-1.6-2-3.4-2.4 1a7 7 0 0 0-1.7-1L15 3.5h-4l-.4 2.5a7 7 0 0 0-1.7 1l-2.4-1-2 3.4L6.6 11a7.5 7.5 0 0 0 0 2l-2 1.6 2 3.4 2.4-1a7 7 0 0 0 1.7 1l.3 2.5h4l.4-2.5a7 7 0 0 0 1.7-1l2.4 1 2-3.4zM13 15.5A3.5 3.5 0 1 1 13 8.5a3.5 3.5 0 0 1 0 7z" /></svg>,
  user: <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 12a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zm0 2c-4.4 0-8 2.2-8 5v1.5h16V19c0-2.8-3.6-5-8-5z" /></svg>,
  sort: <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M8 9l4-4 4 4M8 15l4 4 4-4" /></svg>,
  filter: <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M4 7h16M7 12h10M10 17h4" /></svg>,
  sync: <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M20 12a8 8 0 0 1-14 5.3M4 12a8 8 0 0 1 14-5.3M18 3v4h-4M6 21v-4h4" /></svg>,
  pulse: <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M3 12h4l2-5 4 10 2-5h6" /></svg>,
  bars: <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="3" fill="currentColor" /><path d="M9 15v-3M12 15V9M15 15v-5" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" /></svg>,
  cal: <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15" rx="3" fill="currentColor" /><path d="M8 3v4M16 3v4M3.5 10h17" stroke="#fff" strokeWidth="1.6" /></svg>,
  down: <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#fff" /><path d="M12 7v9M8 12.5l4 4 4-4" stroke="#1d1d1d" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>,
}

/* ───────── dashboard (Ottorize layout, Hebrew) ───────── */
const STATS = [
  ['Salary Rate', '$4,304', '+12.7%'], ['Total Task', '1,098', '+63.0%'], ['Work Hours', '120,8 Hrs', '+10.7%'], ['Work Rate', '50,1 %', '-2.4%'],
]
const MONTHS: [string, number, number][] = [
  ['Jan', 7.5, 6], ['Feb', 7.4, 8.2], ['Mar', 5.6, 5.4], ['Apr', 7.8, 8.1], ['May', 5.2, 4.2], ['Jun', 5.8, 6.2], ['Jul', 7.9, 8.3], ['Aug', 6.8, 5], ['Sept', 3.4, 7.6],
]

export function OttDash() {
  return (
    <div className="od" role="img" aria-label="Dashboard: salary rate, tasks completed and role efficacy">
      <div className="od__top">
        <span className="od__logo"><Wordmark /></span>
        <nav className="od__tabs" aria-hidden="true">
          <span className="is-on">Dashboard</span><span>Performance</span><span>Analytics</span><span>Customer</span><span>Products</span>
        </nav>
        <span className="od__icons"><i><Search /></i><i>{I.gear}</i><i>{I.user}</i></span>
      </div>

      <div className="od__head">
        <div><b className="od__h">Dashboard</b><small>All member information appears here</small></div>
        <div className="od__acts"><span className="od__pill od__pill--cal">{I.cal}January - August</span><span className="od__pill od__pill--dark">{I.down}Download</span></div>
      </div>
      <div className="od__tools">
        <span className="od__pill">{I.sort}Sort</span><span className="od__sep" /><span className="od__pill">{I.filter}Filter</span>
        <span className="od__icons od__icons--end"><i>{I.sync}</i><i>{I.pulse}</i><i>{I.bars}</i></span>
      </div>

      <div className="od__stats">
        {STATS.map(([t, v, d]) => (
          <div className="od__stat od__l" key={t}>
            <p className="od__st">{t}<span className="od__arrow"><ArrowUpRight /></span></p>
            <p className="od__sv"><b>{v}</b><em>{d}</em></p>
            <p className="od__sc">Member Rate Average</p>
          </div>
        ))}
      </div>

      <div className="od__row">
        <div className="od__card od__chart od__l">
          <div className="od__ch">
            <div><b>Task Completed</b><small>This is task completed on this year</small></div>
            <div className="od__legend"><span><i className="g" />Complete</span><span><i className="o" />Not Completed</span><span className="od__pill od__pill--sm">{I.cal}This Year</span></div>
          </div>
          <div className="od__plot">
            <span className="od__y en"><i>10</i><i>0</i><i>-10</i></span>
            <div className="od__cols">
              {MONTHS.map(([m, a, b], k) => (
                <div className="od__col" key={m}>
                  {k === 4 && <span className="od__tip">4 Task</span>}
                  <span className="od__stack"><span className="od__w" style={{ ['--a' as string]: `${a * 11}px`, ['--b' as string]: `${b * 11}px` }}><i className="g" /><i className="o" /></span></span>
                  <small>{m}</small>
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="od__card od__role od__l">
          <div className="od__ch"><div><b>Role Efficacy</b><small>Potential role effectiveness</small></div><span className="od__pill od__pill--sm">{I.cal}This Month</span></div>
          <div className="od__legend od__legend--start"><span><i className="g2" />Designer</span><span><i className="o" />Developer</span><span><i className="n" />Marketing</span></div>
          <div className="od__rcols">
            {[['57.1%', 'g2'], ['32.7%', 'o'], ['11.2%', 'n']].map(([v, c]) => (
              <div key={v}><small>Completed</small><b>{v}</b><i className={c} /></div>
            ))}
          </div>
        </div>
      </div>

      <div className="od__card od__list od__l">
        <div className="od__ch"><div><b>Employee List</b><small>All member information appears here</small></div><div className="od__legend"><span className="od__pill od__pill--sm">{I.cal}Filter</span><span className="od__pill od__pill--sm">{I.cal}This Year</span></div></div>
        <div className="od__thead"><span>Full Name</span><span>Date Added <ArrowDown /></span><span>Member Role</span><span>Member Salary</span><span>Task Completed</span><span>Member Status</span></div>
      </div>
    </div>
  )
}

/* ───────── 1 · statement + framed dashboard ───────── */
export function CrmShowcase() {
  const root = useRef<HTMLElement>(null)
  useGsap(root, () => {
    const mm = gsap.matchMedia()
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      // Ottorize: the headline types in word by word, then copy and buttons rise
      const tl = gsap.timeline({ scrollTrigger: { trigger: '.ott__title', start: 'top 85%', once: true } })
      tl.from('.ott__word', { yPercent: 110, opacity: 0, duration: 0.8, stagger: 0.07, ease: 'power4.out' })
        .from('.ott__sub, .ott__btns', { y: 20, opacity: 0, duration: 0.7, stagger: 0.1, ease: 'power3.out' }, '-=0.45')
    })
    mm.add(MQ_DESKTOP, () => {
      // the live demo screen tilts up beside the headline as the section arrives
      gsap.fromTo('.ott__live .ldm__frame', { y: 60, rotateX: 12, scale: 0.92 }, {
        y: 0, rotateX: 0, scale: 1, ease: 'none',
        scrollTrigger: { trigger: '.ott__panel', start: 'top 85%', end: 'top 25%', scrub: 0.6 },
      })
    })
  })

  const words = (s: string) => s.split(' ').map((w, i) => (<Fragment key={i}><span className="ott__wm"><span className="ott__word">{w}</span></span>{' '}</Fragment>))

  return (
    <section className="ott" id="crm" ref={root} aria-labelledby="crm-title">
      <div className="ott__panel">
        <svg className="ott__arcs" viewBox="0 0 1400 1500" preserveAspectRatio="none" aria-hidden="true">
          <path d="M175 1500V430M350 1500V600M1050 1500V600M1225 1500V430" />
          <circle cx="700" cy="1330" r="660" /><circle cx="700" cy="1330" r="560" />
        </svg>
        <div className="ott__top">
        <div className="ott__intro">
          <h2 className="ott__title" id="crm-title">
            <span className="ott__ln">{words('למכור מהר יותר')}</span>
            <span className="ott__ln">{words('עם CRM שפשוט עובד')}</span>
          </h2>
          <p className="ott__sub">מגדילים מכירות מהר וביעילות עם מערכת CRM אינטואיטיבית: ניהול לידים, אוטומציה של משימות ומיצוי כל הזדמנות עסקית, במערכת שקל לעבוד איתה.</p>
          <div className="ott__btns">
            <TLink to="/#contact" className="ott__btn ott__btn--ghost">דברו איתנו</TLink>
            <TLink to="/systems" className="ott__btn ott__btn--dark">להתחיל עכשיו</TLink>
          </div>
        </div>
        <div className="ott__live"><LiveDemo /></div>
        </div>

      </div>
    </section>
  )
}

/* ───────── 2 · Retain customers ───────── */
const B = {
  google: <svg viewBox="0 0 48 48"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" /><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" /><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" /><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3a12 12 0 0 1-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" /></svg>,
  insta: <svg viewBox="0 0 48 48"><defs><radialGradient id="igr" cx="30%" cy="107%" r="150%"><stop offset="0" stopColor="#fdf497" /><stop offset=".05" stopColor="#fdf497" /><stop offset=".45" stopColor="#fd5949" /><stop offset=".6" stopColor="#d6249f" /><stop offset=".9" stopColor="#285AEB" /></radialGradient></defs><rect x="4" y="4" width="40" height="40" rx="11" fill="url(#igr)" /><rect x="12" y="12" width="24" height="24" rx="7" fill="none" stroke="#fff" strokeWidth="3" /><circle cx="24" cy="24" r="5.5" fill="none" stroke="#fff" strokeWidth="3" /><circle cx="31.5" cy="16.5" r="1.8" fill="#fff" /></svg>,
  whatsapp: <svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="20" fill="#25D366" /><path fill="#fff" d="M33.4 28.6c-.5-.3-2.9-1.4-3.3-1.6-.5-.2-.8-.2-1.1.2l-1.5 1.9c-.3.3-.6.4-1 .1a12 12 0 0 1-6-5.2c-.4-.8.4-.7 1.3-2.4.1-.3 0-.6 0-.8l-1.5-3.6c-.4-1-.8-.8-1.1-.8h-.9c-.3 0-.8.1-1.2.6-.4.5-1.6 1.6-1.6 3.8s1.6 4.4 1.9 4.7c.2.3 3.2 4.9 7.8 6.9 2.9 1.2 4 1.3 5.5 1.1.9-.1 2.9-1.2 3.3-2.3.4-1.2.4-2.1.3-2.3-.1-.2-.4-.3-.9-.6z" /></svg>,
  facebook: <svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="20" fill="#1877F2" /><path fill="#fff" d="M26.6 44V30h4.7l.7-5.5h-5.4V21c0-1.6.4-2.7 2.7-2.7h2.9v-4.9c-.5-.1-2.2-.2-4.2-.2-4.2 0-7 2.5-7 7.2v4.1H16V30h4.9v14z" /></svg>,
  gmail: <svg viewBox="0 0 48 48"><path fill="#4caf50" d="M45 16.2l-5 2.8-5 4.8V42h7a3 3 0 0 0 3-3z" /><path fill="#1e88e5" d="M3 16.2l3.6 1.7L13 23.8V42H6a3 3 0 0 1-3-3z" /><path fill="#e53935" d="M35 11.2 24 19.5l-11-8.3-1 5.8 1 6.8 11 8.2 11-8.2 1-6.8z" /><path fill="#c62828" d="M3 12.3v3.9l10 7.6V11.2L9.9 8.8A4.3 4.3 0 0 0 3 12.3z" /><path fill="#fbc02d" d="M45 12.3v3.9l-10 7.6V11.2l3.1-2.4a4.3 4.3 0 0 1 6.9 3.5z" /></svg>,
  calendar: <svg viewBox="0 0 48 48"><rect x="6" y="6" width="36" height="36" rx="5" fill="#fff" stroke="#1E88E5" strokeWidth="3" /><path fill="#1E88E5" d="M6 11a5 5 0 0 1 5-5h26a5 5 0 0 1 5 5v5H6z" /><text x="24" y="36" textAnchor="middle" fontSize="15" fontWeight="700" fill="#1E88E5" fontFamily="Inter, Arial">31</text></svg>,
  tiktok: <svg viewBox="0 0 48 48"><rect x="4" y="4" width="40" height="40" rx="10" fill="#111" /><path fill="#25F4EE" d="M30 12c.6 3.3 2.7 5.4 6 5.7v4.1a10 10 0 0 1-6-2v9.6a8 8 0 1 1-8-8v4.2a3.9 3.9 0 1 0 3.9 3.9V12z" transform="translate(-1 -1)" /><path fill="#FE2C55" d="M30 12c.6 3.3 2.7 5.4 6 5.7v4.1a10 10 0 0 1-6-2v9.6a8 8 0 1 1-8-8v4.2a3.9 3.9 0 1 0 3.9 3.9V12z" transform="translate(1 1)" /><path fill="#fff" d="M30 12c.6 3.3 2.7 5.4 6 5.7v4.1a10 10 0 0 1-6-2v9.6a8 8 0 1 1-8-8v4.2a3.9 3.9 0 1 0 3.9 3.9V12z" /></svg>,
  slack: <svg viewBox="0 0 48 48"><path fill="#E01E5A" d="M14 29a4 4 0 1 1-4-4h4zm2 0a4 4 0 0 1 8 0v10a4 4 0 0 1-8 0z"/><path fill="#36C5F0" d="M20 14a4 4 0 1 1 4-4v4zm0 2a4 4 0 0 1 0 8H10a4 4 0 0 1 0-8z"/><path fill="#2EB67D" d="M35 20a4 4 0 1 1 4 4h-4zm-2 0a4 4 0 0 1-8 0V10a4 4 0 0 1 8 0z"/><path fill="#ECB22E" d="M29 35a4 4 0 1 1-4 4v-4zm0-2a4 4 0 0 1 0-8h10a4 4 0 0 1 0 8z"/></svg>,
  spotify: <svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="20" fill="#1ED760"/><path d="M14 18.5c7-2 14.5-1.4 20.5 1.8M15 25c5.6-1.5 11.6-1 16.6 1.6M16 31c4.3-1.1 8.8-.7 12.6 1.2" stroke="#000" strokeWidth="2.6" strokeLinecap="round" fill="none"/></svg>,
  apple: <svg viewBox="0 0 48 48"><path fill="#000" d="M32.7 25.4c0-4 3.3-5.9 3.4-6-1.9-2.7-4.8-3.1-5.8-3.1-2.5-.3-4.8 1.4-6 1.4-1.3 0-3.2-1.4-5.2-1.3-2.7 0-5.2 1.6-6.6 4-2.8 4.9-.7 12.1 2 16.1 1.3 1.9 2.9 4.1 5 4 2-.1 2.8-1.3 5.2-1.3s3.1 1.3 5.2 1.3c2.2 0 3.5-2 4.8-3.9 1.5-2.2 2.1-4.4 2.2-4.5-.1 0-4.2-1.6-4.2-6.7zM28.8 13.6c1.1-1.3 1.8-3.2 1.6-5-1.6.1-3.5 1-4.6 2.4-1 1.1-1.9 3-1.7 4.8 1.8.1 3.6-.9 4.7-2.2z"/></svg>,
  airbnb: <svg viewBox="0 0 48 48"><path fill="none" stroke="#FF5A5F" strokeWidth="3.2" strokeLinejoin="round" d="M24 34c-3-3.6-6-8-6-11a6 6 0 0 1 12 0c0 3-3 7.4-6 11zm0 0c4 4.6 9.6 6.4 12 3.2 2.2-3-1-9.6-8.6-24.4C26.4 10.8 25.4 10 24 10s-2.4.8-3.4 2.8C13 27.6 9.8 34.2 12 37.2c2.4 3.2 8 1.4 12-3.2z"/></svg>,
  grammarly: <svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="20" fill="#15C39A"/><path d="M30.5 19.5A8 8 0 1 0 32 26h-7" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" fill="none"/></svg>,
  pinterest: <svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="20" fill="#E60023"/><path fill="#fff" d="M24.6 11c-7.4 0-11.2 5.3-11.2 9.8 0 2.7 1 5.1 3.2 6 .4.1.7 0 .8-.4l.3-1.3c.1-.4.1-.6-.2-.9-.6-.8-1-1.7-1-3.1 0-4 3-7.6 7.8-7.6 4.3 0 6.6 2.6 6.6 6.1 0 4.6-2 8.4-5 8.4-1.7 0-2.9-1.4-2.5-3.1.5-2 1.4-4.2 1.4-5.7 0-1.3-.7-2.4-2.2-2.4-1.7 0-3.1 1.8-3.1 4.2 0 1.5.5 2.6.5 2.6l-2 8.6c-.6 2.6-.1 5.7 0 6 0 .2.3.2.4.1.2-.2 2.2-2.7 2.9-5.2l1.1-4.4c.6 1.1 2.2 2 3.9 2 5.1 0 8.6-4.7 8.6-10.9 0-4.7-4-9.1-10.2-9.1z"/></svg>,
  gojek: <svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="20" fill="#00AA13"/><circle cx="24" cy="24" r="9" fill="none" stroke="#fff" strokeWidth="4.4"/><circle cx="24" cy="24" r="2.6" fill="#fff"/></svg>,
  site: <svg viewBox="0 0 48 48"><rect x="4" y="8" width="40" height="32" rx="6" fill="#101010" /><rect x="10" y="16" width="16" height="4" rx="2" fill="#d5ff3f" /><rect x="10" y="24" width="28" height="3" rx="1.5" fill="#6b6b6b" /><rect x="10" y="30" width="20" height="3" rx="1.5" fill="#6b6b6b" /></svg>,
  phone: <svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="20" fill="#34C759" /><path fill="#fff" d="M31.6 27.6l-3-1.3a1.5 1.5 0 0 0-1.7.4l-1.3 1.6a11.6 11.6 0 0 1-5.5-5.5l1.6-1.3a1.5 1.5 0 0 0 .4-1.7l-1.3-3a1.5 1.5 0 0 0-1.7-.9l-2.8.7A1.5 1.5 0 0 0 15 18c0 8.3 6.7 15 15 15a1.5 1.5 0 0 0 1.5-1.2l.7-2.8a1.5 1.5 0 0 0-.6-1.4z" /></svg>,
}
const TILES: [keyof typeof B, string, string][][] = [
  [['slack', 'Slack', 'שירות לקוחות'], ['google', 'Google', 'מפתח אתרים בכיר'], ['spotify', 'Spotify', 'אנליסט נתונים']],
  [['apple', 'Apple', 'מעצב מוצר'], ['airbnb', 'Airbnb', 'קידום אורגני'], ['insta', 'Instagram', 'מפתח אנדרואיד בכיר']],
  [['grammarly', 'Grammarly', 'מפתח פרונטאנד'], ['pinterest', 'Pinterest', 'מעצב UI/UX'], ['gojek', 'Gojek', 'קידום אורגני']],
]

export function Connected() {
  return (
    <section className="ret" aria-labelledby="ret-title">
      <div className="ret__in">
        <div className="ret__copy">
          <h2 className="ret__title" id="ret-title" data-scramble>לשמור על הלקוחות.</h2>
          <p className="ret__p" data-rv="text">פלטפורמה מרכזית אחת שעוזרת לצוות המכירות שלכם להיות פרודוקטיבי יותר. אפשר לרכז את כל הכלים במקום אחד או להתחבר לכלים שאתם כבר אוהבים, איך שנוח לכם.</p>
          <div className="ret__stats" data-rv-group>
            <div data-rv="item"><b>95</b><span>ספקים מהימנים</span></div>
            <div data-rv="item"><b>98%</b><span>לקוחות מרוצים</span></div>
          </div>
        </div>
        <div className="ret__wall" data-rv="visual">
          {TILES.map((row, r) => (
            <div className="ret__row" key={r} data-r={r}>
              {[...row, ...row].map(([k, n, s], i) => (
                <div className="ret__tile" key={i} aria-hidden={i >= row.length}>
                  <span className="ret__ico">{B[k]}</span>
                  <span><b>{n}</b><small>{s}</small></span>
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

/* ───────── 3 · Find out what we offer ───────── */
const PEOPLE = [
  ['אלכס גוזמן', 'Alex.guzman@gmail.com', '30 באוקטובר 2024', 'מעצב אתרים', 'alex'],
  ['אלחנדרו מייק', 'Mikeale@gmail.com', '24 ביוני 2024', 'מעצב UI', 'alejandro'],
  ['דבי בייקר', 'debbie.baker@gmail.com', '7 בנובמבר 2023', 'מעצבת מוצר', 'debbie'],
]
function PeopleTable() {
  return (
    <div className="otb" role="img" aria-label="רשימת עובדים">
      <div className="otb__h"><b>רשימת עובדים</b><small>כל פרטי חברי הצוות מופיעים כאן</small></div>
      <div className="otb__r otb__r--h"><span>שם מלא</span><span>תאריך הוספה <ArrowDown /></span><span>תפקיד</span></div>
      {PEOPLE.map(([n, e, d, r, img]) => (
        <div className="otb__r" key={n}>
          <span className="otb__who"><img src={`/media/crm/${img}.webp`} alt="" width={34} height={34} /><span><b>{n}</b><small>{e}</small></span></span>
          <span>{d}</span><span>{r}</span>
        </div>
      ))}
    </div>
  )
}

const OFFERS = [
  { t: 'מעורבות גבוהה יותר עם כל איש קשר', d: 'מגיעים לכל איש קשר בכל שלב בתהליך המכירה עם המסר הנכון, בעזרת כלים כמו רצפי פניות מותאמים אישית.', V: PeopleTable },
  { t: 'התאמה למחזור המכירה שלכם תוך דקות', d: 'מתאימים את המערכת לעבודה שלכם בקלות: עורכים את שלבי העסקה ומוסיפים כמה עמודות שתרצו.', V: PeopleTable },
  { t: 'חוסכים זמן עם אוטומציות בלחיצה אחת', d: 'סוגרים יותר עסקאות כשהעבודה החוזרת נעשית לבד: שיוך לידים לנציגים, תזכורות לפעילויות הבאות ועוד.', V: PeopleTable },
]
const DURATION = 6500

export function Offer() {
  const [i, setI] = useState(0)
  const [paused, setPaused] = useState(false)
  useEffect(() => {
    if (paused || prefersReducedMotion()) return
    const t = window.setTimeout(() => setI((v) => (v + 1) % OFFERS.length), DURATION)
    return () => window.clearTimeout(t)
  }, [i, paused])
  const V = OFFERS[i].V
  return (
    <section className="ofr" aria-labelledby="offer-title">
      <div className="ofr__head">
        <h2 className="ofr__title" id="offer-title" data-scramble>מה אנחנו מציעים</h2>
        <p className="ofr__sub" data-rv="text">תנו לאוטומציה לעשות את העבודה הכבדה, כדי שהצוות שלכם יקדיש יותר זמן למכירות.</p>
      </div>
      <div className="ofr__grid" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}>
        <div className="ofr__list" role="tablist" aria-label="מה אנחנו מציעים">
          {OFFERS.map((o, k) => (
            <button key={o.t} role="tab" type="button" id={`offer-tab-${k}`} aria-selected={k === i} aria-controls="offer-panel"
              className={`ofr__item${k === i ? ' is-on' : ''}${paused ? ' is-paused' : ''}`} onClick={() => setI(k)}>
              <span className="ofr__t">{o.t}</span>
              <span className="ofr__d">{o.d}</span>
              <span className="ofr__bar"><span key={k === i ? `on-${i}` : 'off'} style={{ animationDuration: `${DURATION}ms` }} /></span>
            </button>
          ))}
        </div>
        <div className="ofr__panel" id="offer-panel" role="tabpanel" aria-labelledby={`offer-tab-${i}`}>
          <div className="ofr__stage" key={i}><V /></div>
        </div>
      </div>
    </section>
  )
}

