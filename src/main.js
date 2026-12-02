const { app, BrowserWindow, ipcMain, Tray, Menu, nativeImage, shell, dialog, screen, net } = require('electron');
const path = require('path');
const fs = require('fs');
const https = require('https');
const { initDB, getAllReminders, getReminderById, createReminder, updateReminder,
        deleteReminder, toggleReminder, getAllEvents, getEventById, getEventsForDate,
        getTodayEvents, getUpcomingEvents, createEvent, updateEvent, deleteEvent,
        toggleEventCompleted, markEventReminderTriggered,
        getAllTodos, getTodoById, createTodo, updateTodo, toggleTodoCompleted, deleteTodo,
        getUserProfile, saveUserProfile,
        getRecentLogs, getSetting, setSetting,
        getWeeklyReport, exportData, importData, getTeamTemplates, applyTeamTemplate,
        updateLastLogStatus } = require('./database');
const { startAllSchedulers, scheduleReminder, cancelReminder, restartReminder,
        snoozeReminder, scheduleEventReminder, cancelEventReminder, snoozeEventReminder,
        getSchedulerStatus, setMainWindow, setOverlayCallback, getNextFireTime,
        startLunchMode, endLunchMode, getLunchStatus, isLunchModeActive } = require('./scheduler');
const { showReminderOverlay, minimizeAllWindows, restoreWorkspaceWindows, getWorkspaceStatus, lockScreen, playNotificationSound, closeAllOverlays } = require('./systemActions');
const { processVoiceCommand } = require('./voiceAssistant');

let mainWindow = null;
let tray = null;
let isQuitting = false;

// ─── Single Instance Lock ───────────────────────────────────────────────────
// Ensures only one continuous background instance runs on the system
const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      if (!mainWindow.isVisible()) mainWindow.show();
      mainWindow.focus();
    }
  });
}

// ─── App Ready ─────────────────────────────────────────────────────────────
app.whenReady().then(() => {
  initDB();
  createMainWindow();
  createTray();
  startAllSchedulers();
  setMainWindow(mainWindow);
  setOverlayCallback(handleReminderOverlay);

  // Sync Windows auto-start on boot with database setting
  try {
    const startupEnabled = getSetting('startup_with_windows') !== '0';
    app.setLoginItemSettings({
      openAtLogin: startupEnabled,
      path: app.isPackaged ? process.execPath : undefined,
      args: ['--hidden']
    });
  } catch (err) {
    console.warn('Windows startup registration warning:', err);
  }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin' && isQuitting) {
    app.quit();
  }
});

app.on('before-quit', () => { isQuitting = true; });

// ─── Main Window ───────────────────────────────────────────────────────────
function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1260,
    height: 840,
    minWidth: 980,
    minHeight: 660,
    frame: false,
    titleBarStyle: 'hidden',
    backgroundColor: '#0d1117',
    icon: path.join(__dirname, '../assets/icon.png'),
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false,
      preload: path.join(__dirname, 'preload.js')
    }
  });

  mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'));

  const isAutoStart = process.argv.includes('--hidden') || app.getLoginItemSettings().wasOpenedAtLogin;
  if (isAutoStart) {
    mainWindow.hide();
  }

  mainWindow.on('close', (e) => {
    if (!isQuitting) {
      e.preventDefault();
      mainWindow.hide();
    }
  });

  if (process.argv.includes('--dev')) {
    mainWindow.webContents.openDevTools();
  }
}

// ─── System Tray ───────────────────────────────────────────────────────────
function createTray() {
  try {
    const iconPath = path.join(__dirname, '../assets/tray-icon.png');
    let trayIcon = nativeImage.createFromPath(iconPath);
    if (trayIcon.isEmpty()) {
      const fallbackPath = path.join(__dirname, '../assets/icon.png');
      trayIcon = nativeImage.createFromPath(fallbackPath).resize({ width: 16, height: 16 });
    }

    tray = new Tray(trayIcon);
    tray.setToolTip('Scheduler Bot - Active');
    updateTrayMenu();

    tray.on('double-click', () => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.show();
        mainWindow.focus();
      }
    });
  } catch (err) {
    console.error('Tray initialization error:', err);
  }
}

function updateTrayMenu() {
  if (!tray || tray.isDestroyed()) return;
  try {
    const reminders = getAllReminders().filter(r => r.active);
    const schedulerStatus = getSchedulerStatus();
    const todayEvents = getTodayEvents().filter(ev => !ev.is_completed);

    const reminderItems = reminders.map(r => {
      const sch = schedulerStatus.find(s => s.id === r.id);
      const nextFire = sch ? sch.nextFire : getNextFireTime(r);
      const timeStr = nextFire ? new Date(nextFire).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : 'Waiting';
      return { label: `  ⏰ ${r.name} → ${timeStr}`, enabled: false };
    });

    const eventItems = todayEvents.map(ev => ({
      label: `  📅 ${ev.start_time} - ${ev.title}`,
      click: () => {
        if (ev.meeting_link) shell.openExternal(ev.meeting_link);
      }
    }));

    const contextMenu = Menu.buildFromTemplate([
      { label: '🤖 Scheduler Bot', enabled: false },
      { type: 'separator' },
      { label: '── Active Reminders ──', enabled: false },
      ...( reminderItems.length ? reminderItems : [{ label: '  No active routines', enabled: false }]),
      { type: 'separator' },
      { label: '── Today\'s Events ──', enabled: false },
      ...( eventItems.length ? eventItems : [{ label: '  No events scheduled today', enabled: false }]),
      { type: 'separator' },
      { label: '📋 Open Dashboard', click: () => { if (mainWindow && !mainWindow.isDestroyed()) { mainWindow.show(); mainWindow.focus(); } } },
      isLunchModeActive()
        ? { label: '👋 Back from Lunch (Resume)', click: () => { endLunchMode(false); updateTrayMenu(); } }
        : { label: '🍱 Go for Lunch (45m)', click: () => { startLunchMode(45); updateTrayMenu(); } },
      { label: '🪟 Restore Workspace Windows', click: async () => { await restoreWorkspaceWindows(); if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('workspace-status-changed'); } },
      { label: '🗗 Minimize All Windows', click: async () => { await minimizeAllWindows(); if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('workspace-status-changed'); } },
      { label: '💧 Test Water Break Now', click: () => testReminder('water_break') },
      { type: 'separator' },
      { label: '❌ Quit', click: () => { isQuitting = true; app.quit(); } }
    ]);

    tray.setContextMenu(contextMenu);
  } catch (err) {
    console.error('Tray menu update error:', err);
  }
}

function testReminder(type) {
  const reminders = getAllReminders();
  const r = reminders.find(r => r.type === type) || reminders[0];
  if (r) handleReminderOverlay(r);
}

// ─── Reminder Overlay ──────────────────────────────────────────────────────
async function handleReminderOverlay(reminder) {
  try {
    if (reminder.action === 'minimize_all') {
      await minimizeAllWindows();
      // Brief pause to allow Windows Shell to complete window minimization before opening overlay
      await new Promise(r => setTimeout(r, 220));
    }
    // Read user's chosen overlay theme
    const overlayTheme = getSetting('overlay_theme') || 'default';
    await showReminderOverlay(mainWindow, reminder, overlayTheme);
  } catch (err) {
    console.error('Overlay error:', err);
  }
}

// ─── IPC Handlers ──────────────────────────────────────────────────────────

// Window controls
ipcMain.on('window-minimize', () => {
  if (mainWindow) mainWindow.minimize();
});
ipcMain.on('window-maximize', () => {
  if (!mainWindow) return;
  if (mainWindow.isMaximized()) mainWindow.unmaximize();
  else mainWindow.maximize();
});
ipcMain.on('window-close', () => {
  const minimizeToTray = getSetting('minimize_to_tray') !== '0';
  if (minimizeToTray) {
    mainWindow.hide();
  } else {
    isQuitting = true;
    app.quit();
  }
});

// Reminders CRUD
ipcMain.handle('get-reminders', () => {
  const reminders = getAllReminders();
  const schedulerStatus = getSchedulerStatus();
  return reminders.map(r => {
    const sch = schedulerStatus.find(s => s.id === r.id);
    const nextFire = sch ? sch.nextFire : (r.active ? getNextFireTime(r) : null);
    return { ...r, nextFire: nextFire ? nextFire.toISOString() : null };
  });
});

ipcMain.handle('create-reminder', (_, data) => {
  try {
    const r = createReminder(data);
    if (r) {
      try { scheduleReminder(r); } catch (e) { console.error('Schedule error:', e); }
      try { updateTrayMenu(); } catch (e) { console.error('Tray error:', e); }
    }
    return r;
  } catch (err) {
    console.error('create-reminder error:', err);
    throw err;
  }
});

ipcMain.handle('update-reminder', (_, { id, data }) => {
  try {
    const numId = Number(id);
    const r = updateReminder(numId, data);
    if (r) {
      try { restartReminder(r); } catch (e) { console.error('Restart reminder error:', e); }
      try { updateTrayMenu(); } catch (e) { console.error('Tray update error:', e); }
    }
    return r;
  } catch (err) {
    console.error('update-reminder error:', err);
    throw err;
  }
});

ipcMain.handle('delete-reminder', (_, id) => {
  cancelReminder(Number(id));
  const result = deleteReminder(Number(id));
  updateTrayMenu();
  return result;
});

ipcMain.handle('toggle-reminder', (_, id) => {
  const r = toggleReminder(Number(id));
  if (r) restartReminder(r);
  updateTrayMenu();
  return r;
});

// ─── Events & Calendar IPC ────────────────────────────────────────
ipcMain.handle('get-events', () => getAllEvents());
ipcMain.handle('get-events-for-date', (_, dateStr) => getEventsForDate(dateStr));
ipcMain.handle('get-today-events', () => getTodayEvents());
ipcMain.handle('get-upcoming-events', (_, limit) => getUpcomingEvents(limit || 6));

ipcMain.handle('create-event', (_, data) => {
  try {
    const ev = createEvent(data);
    if (ev) {
      scheduleEventReminder(ev);
      updateTrayMenu();
    }
    return ev;
  } catch (err) {
    console.error('create-event error:', err);
    throw err;
  }
});

ipcMain.handle('update-event', (_, { id, data }) => {
  try {
    const ev = updateEvent(Number(id), data);
    if (ev) {
      cancelEventReminder(ev.id);
      scheduleEventReminder(ev);
      updateTrayMenu();
    }
    return ev;
  } catch (err) {
    console.error('update-event error:', err);
    throw err;
  }
});

ipcMain.handle('delete-event', (_, id) => {
  try {
    try { cancelEventReminder(Number(id)); } catch (e) {}
    const res = deleteEvent(Number(id));
    try { updateTrayMenu(); } catch (e) {}
    return res;
  } catch (err) {
    console.error('delete-event error:', err);
    throw err;
  }
});

ipcMain.handle('toggle-event-completed', (_, id) => {
  try {
    const numId = Number(id);
    const ev = toggleEventCompleted(numId);
    if (ev) {
      try {
        if (ev.is_completed) cancelEventReminder(ev.id);
        else scheduleEventReminder(ev);
      } catch (timerErr) {
        console.warn('Reminder timer update warning:', timerErr);
      }
      try {
        updateTrayMenu();
      } catch (trayErr) {
        console.warn('Tray update warning:', trayErr);
      }
    }
    return ev;
  } catch (err) {
    console.error('toggle-event-completed error in main process:', err);
    throw err;
  }
});

ipcMain.handle('open-external-url', (_, url) => {
  if (url && (url.startsWith('http://') || url.startsWith('https://'))) {
    shell.openExternal(url);
    return true;
  }
  return false;
});

// Activity Logs & Reports
ipcMain.handle('get-logs', () => getRecentLogs(50));
ipcMain.handle('get-weekly-report', () => getWeeklyReport());

// Settings
ipcMain.handle('get-setting', (_, key) => getSetting(key));
ipcMain.handle('set-setting', (_, { key, value }) => { setSetting(key, value); return true; });

// Windows Startup Setting
ipcMain.handle('get-startup', () => {
  const dbVal = getSetting('startup_with_windows');
  if (dbVal != null) return dbVal !== '0';
  const settings = app.getLoginItemSettings();
  return settings.openAtLogin;
});

ipcMain.handle('set-startup', (_, enabled) => {
  try {
    app.setLoginItemSettings({
      openAtLogin: !!enabled,
      path: app.isPackaged ? process.execPath : undefined,
      args: ['--hidden']
    });
  } catch (err) {
    console.warn('setLoginItemSettings error:', err);
  }
  setSetting('startup_with_windows', enabled ? '1' : '0');
  return !!enabled;
});

// Displays info for multi-monitor support
ipcMain.handle('get-displays', () => {
  const all = screen.getAllDisplays();
  const primary = screen.getPrimaryDisplay();
  return all.map((d, index) => ({
    id: String(d.id),
    name: `Display ${index + 1} (${d.size.width}x${d.size.height})` + (d.id === primary.id ? ' [Primary]' : ''),
    isPrimary: d.id === primary.id,
    bounds: d.bounds
  }));
});

// File dialogs
ipcMain.handle('browse-sound-file', async () => {
  const res = await dialog.showOpenDialog(mainWindow, {
    title: 'Select Custom Sound File',
    filters: [
      { name: 'Audio Files', extensions: ['mp3', 'wav', 'ogg', 'aac'] }
    ],
    properties: ['openFile']
  });
  if (!res.canceled && res.filePaths.length > 0) {
    return res.filePaths[0];
  }
  return null;
});

// Export & Import
ipcMain.handle('export-reminders-file', async () => {
  const data = exportData();
  const res = await dialog.showSaveDialog(mainWindow, {
    title: 'Export Scheduler Bot Data',
    defaultPath: 'scheduler-bot-backup.json',
    filters: [{ name: 'JSON Files', extensions: ['json'] }]
  });
  if (!res.canceled && res.filePath) {
    fs.writeFileSync(res.filePath, JSON.stringify(data, null, 2), 'utf-8');
    return { success: true, path: res.filePath };
  }
  return { success: false };
});

ipcMain.handle('import-reminders-file', async (_, { overwrite }) => {
  const res = await dialog.showOpenDialog(mainWindow, {
    title: 'Import Scheduler Bot Data',
    filters: [{ name: 'JSON Files', extensions: ['json'] }],
    properties: ['openFile']
  });
  if (!res.canceled && res.filePaths.length > 0) {
    const raw = fs.readFileSync(res.filePaths[0], 'utf-8');
    const parsed = JSON.parse(raw);
    const result = importData(parsed, overwrite);
    startAllSchedulers();
    updateTrayMenu();
    return result;
  }
  return { success: false, count: 0 };
});

// Team sharing templates
ipcMain.handle('get-team-templates', () => getTeamTemplates());

ipcMain.handle('apply-team-template', (_, { templateId, overwrite }) => {
  const res = applyTeamTemplate(templateId, overwrite);
  startAllSchedulers();
  updateTrayMenu();
  return res;
});

// System actions (manual)
ipcMain.handle('action-minimize-all', async () => { await minimizeAllWindows(); return true; });
ipcMain.handle('action-lock-screen', async () => { await lockScreen(); return true; });

// Workspace Memory
ipcMain.handle('restore-workspace', async () => {
  const ok = await restoreWorkspaceWindows();
  return { success: ok, status: getWorkspaceStatus() };
});
ipcMain.handle('minimize-workspace', async () => {
  const ok = await minimizeAllWindows();
  return { success: ok, status: getWorkspaceStatus() };
});
ipcMain.handle('get-workspace-status', () => {
  return getWorkspaceStatus();
});

// Lunch & Away-from-Desk Mode IPC
ipcMain.handle('start-lunch-mode', (_, duration) => {
  const status = startLunchMode(duration);
  updateTrayMenu();
  return status;
});
ipcMain.handle('stop-lunch-mode', () => {
  const status = endLunchMode(false);
  updateTrayMenu();
  return status;
});
ipcMain.handle('get-lunch-status', () => {
  return getLunchStatus();
});

// Overlay response
ipcMain.on('overlay-dismiss', async (_, { action, reminderId }) => {
  closeAllOverlays();

  // Smart Multi-Window Restoration
  const autoRestore = getSetting('auto_restore_windows') !== '0';
  const shouldRestore = action === 'completed-restore' || (action === 'completed' && autoRestore && getWorkspaceStatus().hasSnapshot);

  if (shouldRestore) {
    try {
      await restoreWorkspaceWindows();
    } catch (err) {
      console.error('Workspace restoration error on overlay dismiss:', err);
    }
  }

  if (String(reminderId).startsWith('ev-')) {
    // Event reminder dismissal
    const eventId = Number(String(reminderId).replace('ev-', ''));
    if (action === 'completed' || action === 'completed-restore') {
      try {
        toggleEventCompleted(eventId);
      } catch (err) {
        console.warn('Error completing event from overlay:', err);
      }
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('events-updated');
        mainWindow.webContents.send('event-completed', eventId);
      }
    } else if (action && action.startsWith('snooze')) {
      const mins = parseInt(action.replace('snooze', '')) || 5;
      try {
        snoozeEventReminder(eventId, mins);
      } catch (err) {
        console.warn('Error snoozing event from overlay:', err);
      }
    }
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('workspace-status-changed');
    }
    return;
  }
  if (action.startsWith('snooze')) {
    const mins = parseInt(action.replace('snooze', '')) || 5;
    snoozeReminder(Number(reminderId), mins);
    updateLastLogStatus(Number(reminderId), 'snoozed');
  } else if (action === 'completed' || action === 'completed-restore') {
    updateLastLogStatus(Number(reminderId), 'completed');
  } else {
    updateLastLogStatus(Number(reminderId), 'dismissed');
  }
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('overlay-dismissed', { action, reminderId, restored: shouldRestore });
    mainWindow.webContents.send('workspace-status-changed');
  }
});

// Test reminder
ipcMain.handle('test-reminder', (_, reminderId) => {
  let r = getReminderById(Number(reminderId));
  if (!r) {
    const reminders = getAllReminders();
    r = reminders.find(rem => rem.id === Number(reminderId)) || reminders[0] || {
      id: 1,
      name: '💧 Water Break',
      description: 'Take a sip of water and stretch your legs!',
      category: 'Health',
      type: 'water_break',
      action: 'notify',
      sound_enabled: 1,
      sound_file: 'chime'
    };
  }
  if (r) handleReminderOverlay(r);
  return true;
});

// Test event reminder
ipcMain.handle('test-event-reminder', (_, eventId) => {
  let ev = getEventById(Number(eventId));
  if (!ev) {
    const allEvs = getAllEvents();
    ev = (allEvs && allEvs.length > 0) ? (allEvs.find(e => e.id === Number(eventId)) || allEvs[0]) : {
      id: 1,
      title: 'Sync & Planning Meeting',
      description: 'Team project status check and action items',
      event_date: new Date().toISOString().split('T')[0],
      start_time: '14:00',
      event_type: 'Meeting',
      meeting_link: 'https://meet.google.com/demo-meet',
      action: 'notify',
      sound_file: 'bell'
    };
  }
  if (ev) {
    const pseudoReminder = {
      id: `ev-${ev.id}`,
      name: `📅 ${ev.title}`,
      description: `Upcoming ${ev.event_type} at ${ev.start_time}${ev.meeting_link ? ' — ' + ev.meeting_link : ''}`,
      type: 'event_reminder',
      event_type: ev.event_type,
      action: ev.action || 'notify',
      sound_file: ev.sound_file || 'bell',
      sound_enabled: 1,
      meeting_link: ev.meeting_link
    };
    handleReminderOverlay(pseudoReminder);
  }
  return true;
});

// ─── Todo List IPC ────────────────────────────────────────────────
ipcMain.handle('get-todos', () => getAllTodos());
ipcMain.handle('create-todo', (_, data) => createTodo(data));
ipcMain.handle('update-todo', (_, { id, data }) => updateTodo(Number(id), data));
ipcMain.handle('toggle-todo', (_, id) => toggleTodoCompleted(Number(id)));
ipcMain.handle('delete-todo', (_, id) => deleteTodo(Number(id)));

// ─── User Profile IPC ─────────────────────────────────────────────
ipcMain.handle('get-profile', () => getUserProfile());
ipcMain.handle('save-profile', (_, data) => saveUserProfile(data));

// ─── App Version & GitHub Auto-Updater IPC ────────────────────────
function compareSemver(a, b) {
  const pa = String(a || '0.0.0').replace(/^v/i, '').split('.').map(n => parseInt(n, 10) || 0);
  const pb = String(b || '0.0.0').replace(/^v/i, '').split('.').map(n => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const na = pa[i] || 0;
    const nb = pb[i] || 0;
    if (na > nb) return 1;
    if (na < nb) return -1;
  }
  return 0;
}

async function fetchJson(url) {
  const res = await net.fetch(url, {
    headers: {
      'User-Agent': 'Scheduler-Bot-Updater',
      'Accept': 'application/vnd.github.v3+json'
    }
  });
  if (!res.ok) {
    throw new Error(`GitHub API returned HTTP ${res.status}`);
  }
  return await res.json();
}

function downloadFileWithRedirects(url, destPath, onProgress) {
  return new Promise((resolve, reject) => {
    const request = net.request({
      method: 'GET',
      url,
      redirect: 'follow'
    });
    request.setHeader('User-Agent', 'Scheduler-Bot-Updater');

    let idleTimer = null;
    const resetIdleTimer = () => {
      if (idleTimer) clearTimeout(idleTimer);
      idleTimer = setTimeout(() => {
        try { request.abort(); } catch (e) {}
        try { fs.unlinkSync(destPath); } catch (e) {}
        reject(new Error('Download timed out (no data received for 45s)'));
      }, 45000);
    };

    resetIdleTimer();

    request.on('response', (response) => {
      resetIdleTimer();
      if (response.statusCode < 200 || response.statusCode >= 300) {
        if (idleTimer) clearTimeout(idleTimer);
        return reject(new Error(`Download failed with HTTP ${response.statusCode}`));
      }

      const rawLen = response.headers['content-length'];
      const totalBytes = parseInt(Array.isArray(rawLen) ? rawLen[0] : rawLen, 10) || 0;
      let downloadedBytes = 0;
      const fileStream = fs.createWriteStream(destPath);
      let streamClosed = false;

      response.on('data', (chunk) => {
        resetIdleTimer();
        downloadedBytes += chunk.length;
        if (!streamClosed) {
          fileStream.write(chunk);
        }
        if (onProgress && totalBytes > 0) {
          const percent = Math.min(100, Math.round((downloadedBytes / totalBytes) * 100));
          onProgress({
            percent,
            downloadedMB: (downloadedBytes / 1048576).toFixed(1),
            totalMB: (totalBytes / 1048576).toFixed(1)
          });
        }
      });

      response.on('end', () => {
        if (idleTimer) clearTimeout(idleTimer);
        streamClosed = true;
        fileStream.end(() => resolve(destPath));
      });

      response.on('error', (err) => {
        if (idleTimer) clearTimeout(idleTimer);
        streamClosed = true;
        fileStream.destroy();
        try { fs.unlinkSync(destPath); } catch (e) {}
        reject(err);
      });

      fileStream.on('error', (err) => {
        if (idleTimer) clearTimeout(idleTimer);
        streamClosed = true;
        try { request.abort(); } catch (e) {}
        try { fs.unlinkSync(destPath); } catch (e) {}
        reject(err);
      });
    });

    request.on('error', (err) => {
      if (idleTimer) clearTimeout(idleTimer);
      try { fs.unlinkSync(destPath); } catch (e) {}
      reject(err);
    });

    request.end();
  });
}

async function fetchLatestReleaseViaWeb() {
  const latestTag = await new Promise((resolve, reject) => {
    const req = net.request({
      method: 'GET',
      url: 'https://github.com/Nandhuconqueror/scheduler-bot/releases/latest',
      redirect: 'manual'
    });
    req.setHeader('User-Agent', 'Scheduler-Bot-Updater');

    let settled = false;
    const finish = (err, val) => {
      if (settled) return;
      settled = true;
      if (err) reject(err);
      else resolve(val);
    };

    req.on('redirect', (statusCode, method, redirectUrl) => {
      try { req.abort(); } catch (e) {}
      const match = String(redirectUrl || '').match(/\/releases\/tag\/([^/?#]+)/i);
      if (match && match[1]) {
        finish(null, decodeURIComponent(match[1]));
      } else {
        finish(new Error('Could not determine latest release tag from GitHub'));
      }
    });

    req.on('response', (res) => {
      const loc = res.headers.location;
      const locStr = Array.isArray(loc) ? loc[0] : loc;
      const match = String(locStr || '').match(/\/releases\/tag\/([^/?#]+)/i);
      if (match && match[1]) {
        finish(null, decodeURIComponent(match[1]));
      } else {
        finish(new Error(`GitHub Releases returned HTTP ${res.statusCode}`));
      }
    });

    req.on('error', (err) => finish(err));
    req.end();
  });

  const latestVersion = latestTag.replace(/^v/i, '');
  return {
    tag_name: latestTag,
    name: `Scheduler Bot ${latestTag}`,
    body: `Latest Windows release ${latestTag} from GitHub Releases.`,
    published_at: '',
    html_url: `https://github.com/Nandhuconqueror/scheduler-bot/releases/tag/${latestTag}`,
    assets: [
      {
        name: `Scheduler-Bot-Setup-${latestVersion}.exe`,
        browser_download_url: `https://github.com/Nandhuconqueror/scheduler-bot/releases/download/${latestTag}/Scheduler-Bot-Setup-${latestVersion}.exe`,
        size: 0
      },
      {
        name: `Scheduler-Bot-Portable-${latestVersion}.exe`,
        browser_download_url: `https://github.com/Nandhuconqueror/scheduler-bot/releases/download/${latestTag}/Scheduler-Bot-Portable-${latestVersion}.exe`,
        size: 0
      }
    ]
  };
}

ipcMain.handle('get-app-version', () => app.getVersion());

ipcMain.handle('check-for-updates', async () => {
  try {
    const currentVersion = app.getVersion();
    let release;
    try {
      release = await fetchJson('https://api.github.com/repos/Nandhuconqueror/scheduler-bot/releases/latest');
    } catch (apiErr) {
      console.warn('GitHub API check failed, falling back to web release lookup:', apiErr.message);
      release = await fetchLatestReleaseViaWeb();
    }
    const latestTag = release.tag_name || 'v1.0.0';
    const latestVersion = latestTag.replace(/^v/i, '');
    const updateAvailable = compareSemver(latestVersion, currentVersion) > 0;

    const assets = Array.isArray(release.assets) ? release.assets : [];
    const setupAsset = assets.find(a => /setup.*\.exe$/i.test(a.name)) || assets.find(a => /\.exe$/i.test(a.name));
    const portableAsset = assets.find(a => /portable.*\.exe$/i.test(a.name));

    return {
      success: true,
      updateAvailable,
      currentVersion,
      latestVersion,
      latestTag,
      releaseName: release.name || `Scheduler Bot ${latestTag}`,
      releaseNotes: release.body || '',
      publishedAt: release.published_at || '',
      releaseUrl: release.html_url || 'https://github.com/Nandhuconqueror/scheduler-bot/releases/latest',
      setupDownloadUrl: setupAsset ? setupAsset.browser_download_url : null,
      setupFileName: setupAsset ? setupAsset.name : `Scheduler-Bot-Setup-${latestVersion}.exe`,
      setupSizeMB: setupAsset && setupAsset.size > 0 ? (setupAsset.size / 1048576).toFixed(1) : null,
      portableDownloadUrl: portableAsset ? portableAsset.browser_download_url : null
    };
  } catch (err) {
    console.error('Check for updates error:', err);
    return {
      success: false,
      currentVersion: app.getVersion(),
      error: err.message || 'Unable to check for updates. Please verify your internet connection.'
    };
  }
});

ipcMain.handle('download-update', async (_, { url, fileName }) => {
  try {
    if (!url) throw new Error('No download URL available for this release.');
    const safeName = (fileName || 'Scheduler-Bot-Setup.exe').replace(/[^a-zA-Z0-9._-]/g, '_');
    const destPath = path.join(app.getPath('downloads'), safeName);

    await downloadFileWithRedirects(url, destPath, (progress) => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('update-download-progress', progress);
      }
    });

    return { success: true, filePath: destPath };
  } catch (err) {
    console.error('Download update error:', err);
    return { success: false, error: err.message || 'Failed to download update file.' };
  }
});

ipcMain.handle('install-update', async (_, filePath) => {
  try {
    if (!filePath || !fs.existsSync(filePath)) {
      return { success: false, error: 'Downloaded installer file not found.' };
    }
    const errMsg = await shell.openPath(filePath);
    if (errMsg) {
      return { success: false, error: errMsg };
    }
    setTimeout(() => {
      isQuitting = true;
      app.quit();
    }, 800);
    return { success: true };
  } catch (err) {
    console.error('Install update error:', err);
    return { success: false, error: err.message };
  }
});

// Voice Assistant IPC (Offline Voice)
ipcMain.handle('process-voice-command', async (_, transcript) => {
  try {
    const result = await processVoiceCommand(transcript);
    if (result.action === 'trigger-break') {
      const reminders = getAllReminders();
      const r = reminders.find(rem => rem.type === 'water_break') || reminders[0];
      if (r) handleReminderOverlay(r);
    } else if (result.action === 'start-lunch') {
      startLunchMode(result.duration || 45);
      updateTrayMenu();
    } else if (result.action === 'stop-lunch') {
      endLunchMode(false);
      updateTrayMenu();
    } else if (result.action === 'set-theme' && result.theme) {
      setSetting('theme', result.theme);
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('theme-changed', result.theme);
      }
    } else if (result.action === 'set-overlay-theme' && result.theme) {
      setSetting('overlay_theme', result.theme);
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('overlay-theme-changed', result.theme);
      }
    } else if (result.action === 'event-created') {
      updateTrayMenu();
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('events-updated');
      }
    }
    return result;
  } catch (err) {
    console.error('Voice command error:', err);
    return { success: false, reply: 'An error occurred while executing the voice command.', error: err.message };
  }
});

// Scheduler status
ipcMain.handle('get-scheduler-status', () => {
  return getSchedulerStatus().map(s => ({
    id: s.id,
    nextFire: s.nextFire ? s.nextFire.toISOString() : null
  }));
});
