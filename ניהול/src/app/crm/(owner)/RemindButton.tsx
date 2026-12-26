'use client';

import { AlarmClock } from 'lucide-react';
import { useState } from 'react';
import { ReminderDialog } from '../_components/forms';

export function RemindButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="cb cb--dark" onClick={() => setOpen(true)}><AlarmClock aria-hidden />תזכורת</button>
      {open ? <ReminderDialog open onClose={() => setOpen(false)} /> : null}
    </>
  );
}
