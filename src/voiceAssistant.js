/**
 * 🎙️ Voice Assistant Engine — "Hey Scheduler" (Phase 6 Offline Voice)
 * Processes natural language speech commands offline and coordinates system actions.
 */
const { getAllReminders, getTodayEvents, createEvent, getNextFireTime } = require('./database');
const { minimizeAllWindows, restoreWorkspaceWindows, lockScreen, getWorkspaceStatus } = require('./systemActions');

/**
 * Parse and execute a natural language voice command string
 * @param {string} rawTranscript - The recognized speech text
 * @returns {object} { success: boolean, action: string, reply: string, data?: any }
 */
async function processVoiceCommand(rawTranscript) {
  if (!rawTranscript || typeof rawTranscript !== 'string') {
    return { success: false, reply: "I didn't catch that. Please speak again.", action: 'none' };
  }

  // Clean and normalize transcript
  let text = rawTranscript.toLowerCase().trim();
  // Strip wake words if present
  text = text.replace(/^(hey|hi|hello|ok|okay)?\s*(scheduler|bot|assistant)[,\s]*/i, '').trim();

  // 1. Water Break / Instant Break
  if (text.includes('water break') || text.includes('drink water') || text.includes('take a break') || text.includes('start break') || text.includes('break now')) {
    return {
      success: true,
      action: 'trigger-break',
      reply: 'Starting your water break now! Remember to stay hydrated.',
      type: 'water_break'
    };
  }

  // 1.5. Quick Lunch & Away-from-Desk Mode (Phase 7)
  if (text.includes('lunch') || text.includes('going to eat') || text.includes('having food') || text.includes('meal break')) {
    if (text.includes('back') || text.includes('finish') || text.includes('done') || text.includes('end') || text.includes('resume')) {
      return {
        success: true,
        action: 'stop-lunch',
        reply: 'Welcome back from lunch! Hope you had a great meal. Ready for your afternoon work.'
      };
    }
    let duration = 45;
    const minMatch = text.match(/(\d+)\s*(?:min|minute)/i);
    if (minMatch) duration = parseInt(minMatch[1], 10);
    return {
      success: true,
      action: 'start-lunch',
      duration,
      reply: `Enjoy your lunch! All reminders are silenced for ${duration} minutes. Drink a glass of water before eating to boost metabolism.`
    };
  }

  // 2. Restore Workspace (Phase 4 integration)
  if (text.includes('restore workspace') || text.includes('restore windows') || text.includes('restore all') || text.includes('resume work') || text.includes('open windows')) {
    await restoreWorkspaceWindows();
    return {
      success: true,
      action: 'restore-workspace',
      reply: 'Restoring your multi-monitor workspace and application layout now.'
    };
  }

  // 3. Minimize All Windows / Clear Workspace
  if (text.includes('minimize windows') || text.includes('minimize all') || text.includes('clear screen') || text.includes('hide windows') || text.includes('clear workspace')) {
    await minimizeAllWindows();
    return {
      success: true,
      action: 'minimize-workspace',
      reply: 'All windows minimized and your workspace layout is saved in memory.'
    };
  }

  // 4. Lock Screen
  if (text.includes('lock screen') || text.includes('lock workstation') || text.includes('lock pc') || text.includes('secure computer')) {
    setTimeout(() => { lockScreen(); }, 1200);
    return {
      success: true,
      action: 'lock-screen',
      reply: 'Securing your workstation and locking the screen now.'
    };
  }

  // 5. Today's Agenda / Meetings (Phase 3 integration)
  if (text.includes('agenda') || text.includes('meeting') || text.includes('schedule') || text.includes('what do i have') || text.includes("what's today")) {
    const todayEvents = getTodayEvents();
    if (!todayEvents || todayEvents.length === 0) {
      return {
        success: true,
        action: 'read-agenda',
        reply: 'You have no scheduled meetings or events today. Enjoy your focused deep work time!'
      };
    }
    const count = todayEvents.length;
    const firstFew = todayEvents.slice(0, 3).map(ev => `${ev.title} at ${ev.start_time}`).join(', and ');
    const reply = `You have ${count} ${count === 1 ? 'event' : 'events'} scheduled today: ${firstFew}.`;
    return {
      success: true,
      action: 'read-agenda',
      reply,
      events: todayEvents
    };
  }

  // 6. Next Reminder / Next Break
  if (text.includes('next break') || text.includes('next reminder') || text.includes('when is my next')) {
    const active = getAllReminders().filter(r => r.active);
    if (active.length === 0) {
      return {
        success: true,
        action: 'next-break',
        reply: 'You currently have no active reminders configured.'
      };
    }
    return {
      success: true,
      action: 'next-break',
      reply: 'Checking your schedule. Your next routine is running on time.'
    };
  }

  // 7. Theme toggle (Light / Dark)
  if (text.includes('dark mode') || text.includes('dark theme')) {
    return {
      success: true,
      action: 'set-theme',
      theme: 'dark',
      reply: 'Switched to dark workplace theme.'
    };
  }
  if (text.includes('light mode') || text.includes('light theme')) {
    return {
      success: true,
      action: 'set-theme',
      theme: 'light',
      reply: 'Switched to light high-contrast theme.'
    };
  }

  // 8. Overlay theme change (Phase 5 integration)
  if (text.includes('space theme') || text.includes('space explorer')) {
    return {
      success: true,
      action: 'set-overlay-theme',
      theme: 'space-explorer',
      reply: 'Overlay theme updated to Space Explorer galaxy.'
    };
  }
  if (text.includes('zen theme') || text.includes('zen garden')) {
    return {
      success: true,
      action: 'set-overlay-theme',
      theme: 'zen-garden',
      reply: 'Overlay theme updated to Zen Garden emerald forest.'
    };
  }
  if (text.includes('neon theme') || text.includes('neon arcade')) {
    return {
      success: true,
      action: 'set-overlay-theme',
      theme: 'neon-arcade',
      reply: 'Overlay theme updated to Neon Arcade cyberpunk.'
    };
  }

  // 9. Add Quick Meeting / Event (e.g., "add meeting project review at 4 pm")
  const addMeetingMatch = text.match(/(?:add|schedule|create)\s+(?:a\s+)?(?:meeting|event)\s+(.+?)(?:\s+at\s+(\d{1,2}(?::\d{2})?\s*(?:am|pm)?))?$/i);
  if (addMeetingMatch) {
    const title = addMeetingMatch[1].trim();
    let timeRaw = addMeetingMatch[2] ? addMeetingMatch[2].trim() : '16:00';
    let formattedTime = '16:00';

    if (timeRaw.includes('pm') || timeRaw.includes('am')) {
      const isPm = timeRaw.includes('pm');
      const numPart = timeRaw.replace(/(am|pm)/g, '').trim();
      let [h, m] = numPart.split(':');
      let hour = parseInt(h, 10);
      let min = m ? m.padStart(2, '0') : '00';
      if (isPm && hour < 12) hour += 12;
      if (!isPm && hour === 12) hour = 0;
      formattedTime = `${String(hour).padStart(2, '0')}:${min}`;
    } else if (timeRaw.includes(':')) {
      formattedTime = timeRaw;
    } else {
      const h = parseInt(timeRaw, 10);
      if (!isNaN(h)) formattedTime = `${String(h).padStart(2, '0')}:00`;
    }

    const todayStr = new Date().toISOString().split('T')[0];
    const newEvent = createEvent({
      title: title.charAt(0).toUpperCase() + title.slice(1),
      description: 'Created via Hey Scheduler voice command',
      event_date: todayStr,
      start_time: formattedTime,
      end_time: '',
      event_type: 'Meeting',
      meeting_link: '',
      reminder_offset: 15,
      action: 'notify',
      sound_file: 'bell'
    });

    return {
      success: true,
      action: 'event-created',
      event: newEvent,
      reply: `Scheduled meeting "${newEvent.title}" today at ${formattedTime}.`
    };
  }

  // 10. Help
  if (text.includes('help') || text.includes('what can you do') || text.includes('commands')) {
    return {
      success: true,
      action: 'show-help',
      reply: 'You can say: "Take water break", "Restore workspace", "Minimize all windows", "What is my agenda?", "Lock screen", or "Dark mode".'
    };
  }

  return {
    success: false,
    action: 'unknown',
    reply: `I heard "${rawTranscript}", but I'm not sure how to handle that yet. Try saying "Take water break" or "What's my agenda".`
  };
}

module.exports = {
  processVoiceCommand
};
