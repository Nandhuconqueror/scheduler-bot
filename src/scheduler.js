const { getAllReminders, logReminderTrigger, getAllEvents, markEventReminderTriggered } = require('./database');
const { minimizeAllWindows, lockScreen, playNotificationSound } = require('./systemActions');
const { BrowserWindow, Notification } = require('electron');

let timers = new Map(); // reminderId -> { timer, nextFire }
let eventTimers = new Map(); // eventId -> { timer, triggerDate }
let mainWindowRef = null;
let overlayCallback = null;

// ─── Phase 7 Lunch & Away-from-Desk State ──────────────────────────────────
let lunchState = {
  active: false,
  durationMinutes: 45,
  startTime: null,
  endTime: null,
  timer: null
};

function isLunchModeActive() {
  return lunchState.active;
}

function getLunchStatus() {
  return {
    active: lunchState.active,
    durationMinutes: lunchState.durationMinutes,
    startTime: lunchState.startTime,
    endTime: lunchState.endTime
  };
}

function startLunchMode(durationMinutes = 45) {
  if (lunchState.timer) clearTimeout(lunchState.timer);

  const duration = parseInt(durationMinutes, 10) || 45;
  const now = new Date();
  const endTime = new Date(now.getTime() + duration * 60000);

  lunchState = {
    active: true,
    durationMinutes: duration,
    startTime: now.toISOString(),
    endTime: endTime.toISOString(),
    timer: setTimeout(() => {
      endLunchMode(true);
    }, duration * 60000)
  };

  // Automatically minimize open windows to clear workspace for lunch
  try {
    minimizeAllWindows();
  } catch (e) {
    console.warn('Minimize for lunch error:', e);
  }

  // Notify main window to update UI
  if (mainWindowRef && !mainWindowRef.isDestroyed()) {
    mainWindowRef.webContents.send('lunch-status-changed', getLunchStatus());
  }

  return getLunchStatus();
}

function endLunchMode(showWelcomeOverlay = true) {
  if (lunchState.timer) clearTimeout(lunchState.timer);
  const wasActive = lunchState.active;

  lunchState = {
    active: false,
    durationMinutes: 45,
    startTime: null,
    endTime: null,
    timer: null
  };

  if (mainWindowRef && !mainWindowRef.isDestroyed()) {
    mainWindowRef.webContents.send('lunch-status-changed', getLunchStatus());
  }

  // Show Welcome Back & Posture Reset Overlay
  if (wasActive && showWelcomeOverlay && overlayCallback) {
    try {
      overlayCallback({
        type: 'lunch_welcome',
        name: 'Welcome Back from Lunch! 🍱',
        description: 'Drink a glass of water to kickstart digestion, roll your shoulders back, and sit upright.',
        category: 'Lunch',
        sound_file: 'bell',
        sound_enabled: 1,
        action: 'notify'
      });
    } catch (e) {
      console.warn('Welcome overlay error:', e);
    }
  }

  return getLunchStatus();
}

function setMainWindow(win) {
  mainWindowRef = win;
}

function setOverlayCallback(cb) {
  overlayCallback = cb;
}

function getNextFireTime(reminder) {
  const now = new Date();
  const [sh, sm] = reminder.start_time.split(':').map(Number);
  const [eh, em] = reminder.end_time.split(':').map(Number);
  const days = reminder.days ? reminder.days.split(',').map(Number) : [1,2,3,4,5];
  const todayDay = now.getDay(); // 0=Sun, 1=Mon...

  if (!days.includes(todayDay)) {
    return null; // Not today
  }

  const startMs = sh * 3600000 + sm * 60000;
  const endMs = eh * 3600000 + em * 60000;
  const nowMs = now.getHours() * 3600000 + now.getMinutes() * 60000 + now.getSeconds() * 1000;

  if (nowMs >= endMs) return null; // Past end time for today

  const intervalMs = reminder.interval_minutes * 60000;

  if (nowMs < startMs) {
    // Before start time - fire at start time
    return new Date(now.getFullYear(), now.getMonth(), now.getDate(), sh, sm, 0, 0);
  }

  // Find next interval slot
  const elapsed = nowMs - startMs;
  const nextSlot = Math.ceil((elapsed + 1000) / intervalMs) * intervalMs;
  const nextMs = startMs + nextSlot;

  if (nextMs >= endMs) return null;

  const nextDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  nextDate.setMilliseconds(nextDate.getMilliseconds() + nextMs);
  return nextDate;
}

function getMsUntilNext(reminder) {
  const next = getNextFireTime(reminder);
  if (!next) return null;
  const ms = next.getTime() - Date.now();
  return ms > 0 ? ms : null;
}

async function executeReminderAction(reminder) {
  // Phase 7 Lunch Mode Check: suppress break overlays if employee is away having lunch
  if (lunchState.active) {
    console.log(`[Scheduler] Reminder "${reminder.name}" silenced while employee is in Lunch Mode.`);
    return;
  }

  if (reminder.sound_enabled) {
    try {
      playNotificationSound(reminder.sound_file || 'chime');
    } catch (e) {
      console.warn('Sound play error:', e);
    }
  }

  let actionTaken = reminder.action;

  // Show overlay (handleReminderOverlay in main.js handles minimize_all if configured)
  if (overlayCallback) {
    try {
      overlayCallback(reminder);
    } catch (e) {
      console.warn('Overlay callback error:', e);
    }
  }

  // Handle remaining actions (lock_screen)
  if (reminder.action === 'lock_screen') {
    setTimeout(() => lockScreen(), 3000);
  }

  logReminderTrigger(reminder.id, actionTaken, 'triggered');

  // Notify main window to update UI
  if (mainWindowRef && !mainWindowRef.isDestroyed()) {
    mainWindowRef.webContents.send('reminder-triggered', {
      reminder,
      triggeredAt: new Date().toISOString()
    });
  }
}

function scheduleReminder(reminder) {
  if (!reminder.active) return;

  const ms = getMsUntilNext(reminder);
  if (ms === null) {
    // Try again at midnight
    const midnight = new Date();
    midnight.setDate(midnight.getDate() + 1);
    midnight.setHours(0, 1, 0, 0);
    const msUntilMidnight = midnight.getTime() - Date.now();
    const timer = setTimeout(() => scheduleReminder(reminder), msUntilMidnight);
    timers.set(reminder.id, { timer, nextFire: midnight });
    return;
  }

  const nextFire = new Date(Date.now() + ms);
  const timer = setTimeout(async () => {
    await executeReminderAction(reminder);
    // Schedule next occurrence
    setTimeout(() => scheduleReminder(reminder), 1000);
  }, ms);

  timers.set(reminder.id, { timer, nextFire });
}

function cancelReminder(reminderId) {
  if (timers.has(reminderId)) {
    clearTimeout(timers.get(reminderId).timer);
    timers.delete(reminderId);
  }
}

// ─── Event & Meeting Scheduling ───────────────────────────────────
function scheduleEventReminder(event) {
  if (event.is_completed || event.reminder_triggered) return;

  try {
    const [year, month, day] = event.event_date.split('-').map(Number);
    const [hour, minute] = event.start_time.split(':').map(Number);
    const eventTime = new Date(year, month - 1, day, hour, minute, 0, 0);

    const offsetMinutes = Number(event.reminder_offset) || 15;
    const triggerTime = new Date(eventTime.getTime() - offsetMinutes * 60000);
    const msUntil = triggerTime.getTime() - Date.now();

    if (msUntil <= 0) return; // Event reminder already passed

    cancelEventReminder(event.id);

    const timer = setTimeout(async () => {
      await executeEventReminderAction(event);
      markEventReminderTriggered(event.id);
    }, msUntil);

    eventTimers.set(event.id, { timer, triggerDate: triggerTime });
  } catch (err) {
    console.error('Error scheduling event reminder:', err);
  }
}

function cancelEventReminder(eventId) {
  if (eventTimers.has(eventId)) {
    clearTimeout(eventTimers.get(eventId).timer);
    eventTimers.delete(eventId);
  }
}

async function executeEventReminderAction(event) {
  try {
    playNotificationSound(event.sound_file || 'bell');
  } catch (e) {}

  const pseudoReminder = {
    id: `ev-${event.id}`,
    name: `📅 ${event.title}`,
    description: `Upcoming ${event.event_type} at ${event.start_time}${event.meeting_link ? ' — ' + event.meeting_link : ''}`,
    type: 'event_reminder',
    action: event.action || 'notify',
    sound_file: event.sound_file || 'bell',
    sound_enabled: 1,
    meeting_link: event.meeting_link
  };

  if (overlayCallback) {
    overlayCallback(pseudoReminder);
  }

  if (event.action === 'lock_screen') {
    setTimeout(() => lockScreen(), 3000);
  }

  if (mainWindowRef && !mainWindowRef.isDestroyed()) {
    mainWindowRef.webContents.send('event-triggered', {
      event,
      triggeredAt: new Date().toISOString()
    });
  }
}

function getSchedulerStatus() {
  const status = [];
  for (const [id, info] of timers.entries()) {
    status.push({ id, nextFire: info.nextFire });
  }
  return status;
}

function startAllSchedulers() {
  const reminders = getAllReminders();
  for (const r of reminders) {
    if (r.active) scheduleReminder(r);
  }

  const events = getAllEvents();
  for (const ev of events) {
    if (!ev.is_completed && !ev.reminder_triggered) {
      scheduleEventReminder(ev);
    }
  }
}

function restartReminder(reminder) {
  cancelReminder(reminder.id);
  if (reminder.active) scheduleReminder(reminder);
}

function snoozeReminder(reminderId, minutes) {
  cancelReminder(reminderId);
  const reminder = getAllReminders().find(r => r.id === reminderId);
  if (!reminder) return;

  const ms = minutes * 60000;
  const timer = setTimeout(async () => {
    await executeReminderAction(reminder);
    setTimeout(() => scheduleReminder(reminder), 1000);
  }, ms);

  timers.set(reminderId, { timer, nextFire: new Date(Date.now() + ms) });
}

function snoozeEventReminder(eventId, minutes) {
  const numId = Number(eventId);
  cancelEventReminder(numId);
  const ev = getEventById(numId);
  if (!ev || ev.is_completed) return;

  const ms = minutes * 60000;
  const timer = setTimeout(async () => {
    await executeEventReminderAction(ev);
  }, ms);

  eventTimers.set(numId, { timer, nextFire: new Date(Date.now() + ms) });
}

module.exports = {
  startAllSchedulers,
  scheduleReminder,
  cancelReminder,
  restartReminder,
  snoozeReminder,
  scheduleEventReminder,
  cancelEventReminder,
  snoozeEventReminder,
  getSchedulerStatus,
  setMainWindow,
  setOverlayCallback,
  getNextFireTime,
  startLunchMode,
  endLunchMode,
  getLunchStatus,
  isLunchModeActive
};
