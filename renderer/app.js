/* ═══════════════════════════════════════════════════════════════
   Scheduler Bot — Application Logic (app.js)
   ═══════════════════════════════════════════════════════════════ */
'use strict';

const { ipcRenderer } = require('electron');

// ─── Global State ──────────────────────────────────────────────────
const State = {
  reminders: [],
  events: [],
  todos: [],
  logs: [],
  currentFilter: 'all',
  searchQuery: '',
  editingId: null,
  editingEventId: null,
  editingTodoId: null,
  todoFilter: 'all',
  todoSearchQuery: '',
  selectedDays: [1, 2, 3, 4, 5],
  theme: 'dark',
  displays: [],
  appVersion: '1.1.0',
  updateInfo: null,
  downloadedUpdatePath: null,
  profile: null,

  // Calendar State
  calendarDate: new Date(), // current viewing month/year
  selectedCalendarDate: null, // YYYY-MM-DD
  eventFilter: 'all'
};

// ─── Audio Synthesizer (Zero-dependency Web Audio API) ─────────────
const AudioPlayer = {
  ctx: null,

  getContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    return this.ctx;
  },

  play(type = 'chime', customPath = '') {
    if (type === 'custom' && customPath) {
      try {
        const audio = new Audio(customPath);
        audio.play().catch(e => console.warn('Custom audio playback failed:', e));
        return;
      } catch (e) {
        console.warn('Custom audio error:', e);
      }
    }

    const ctx = this.getContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      ctx.resume();
    }

    if (type === 'bell') {
      this.playHarmonic(ctx, 440, 2.5);
    } else if (type === 'zen') {
      this.playHarmonic(ctx, 330, 3.2);
    } else if (type === 'gentle') {
      this.playTone(ctx, 523.25, 0.15, 0);
      this.playTone(ctx, 659.25, 0.3, 0.2);
    } else {
      // Default: 'chime' (ascending C5 - E5 - G5)
      this.playTone(ctx, 523.25, 0.2, 0);
      this.playTone(ctx, 659.25, 0.2, 0.22);
      this.playTone(ctx, 783.99, 0.6, 0.44);
    }
  },

  playTone(ctx, freq, duration, delay) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, ctx.currentTime + delay);

    gain.gain.setValueAtTime(0.001, ctx.currentTime + delay);
    gain.gain.exponentialRampToValueAtTime(0.3, ctx.currentTime + delay + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + delay + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(ctx.currentTime + delay);
    osc.stop(ctx.currentTime + delay + duration);
  },

  playHarmonic(ctx, freq, duration) {
    [1, 2, 3].forEach(mult => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq * mult, ctx.currentTime);
      gain.gain.setValueAtTime(0.2 / mult, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + duration);
    });
  }
};

// ─── Main Application Object ───────────────────────────────────────
const App = {

  // ── Helper: Local Date YYYY-MM-DD ───────────────────────────────
  getLocalDateStr(d = new Date()) {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  },

  // ── Initialization ───────────────────────────────────────────────
  async init() {
    State.selectedCalendarDate = this.getLocalDateStr();
    this.bindWindowControls();
    this.bindNavigation();
    this.bindFilterButtons();
    this.bindSoundFileSelect();
    this.bindGlobalShortcuts();
    this.startClock();

    await this.loadAppVersion();
    await this.loadTheme();
    await this.loadStartupSetting();
    await this.loadDisplays();
    await this.loadOverlayThemeSetting();
    await this.loadReminders();
    await this.loadEvents();
    await this.loadTodos();
    await this.loadProfile();

    this.renderDashboard();
    await this.updateWorkspaceStatusUI();
    await this.loadLunchStatus();
    this.listenForEvents();

    // Refresh dashboard stats every 30s
    setInterval(() => this.refreshCounts(), 30000);
  },

  // ── Theme Management (Dark & Light) ──────────────────────────────
  async loadTheme() {
    try {
      const savedTheme = await ipcRenderer.invoke('get-setting', 'theme');
      this.setTheme(savedTheme === 'light' ? 'light' : 'dark', false);
    } catch (e) {
      this.setTheme('dark', false);
    }
  },

  async setTheme(theme, save = true) {
    State.theme = theme;
    document.body.classList.remove('theme-dark', 'theme-light');
    document.body.classList.add(`theme-${theme}`);

    const themeToggleBtn = document.getElementById('btn-theme-toggle');
    if (themeToggleBtn) {
      themeToggleBtn.textContent = theme === 'light' ? '☀️' : '🌙';
      themeToggleBtn.title = theme === 'light' ? 'Switch to Dark Mode' : 'Switch to Light Mode';
    }

    const darkPill = document.getElementById('theme-dark-btn');
    const lightPill = document.getElementById('theme-light-btn');
    if (darkPill && lightPill) {
      darkPill.classList.toggle('active', theme === 'dark');
      lightPill.classList.toggle('active', theme === 'light');
    }

    if (save) {
      await ipcRenderer.invoke('set-setting', { key: 'theme', value: theme });
      this.toast(`Theme switched to ${theme} mode`, 'info');
    }
  },

  toggleTheme() {
    const nextTheme = State.theme === 'dark' ? 'light' : 'dark';
    this.setTheme(nextTheme, true);
  },

  // ── Global Keyboard Shortcuts (ESC to close any open dialog) ─────
  bindGlobalShortcuts() {
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (document.getElementById('todo-modal-overlay')?.classList.contains('open')) {
          this.closeTodoModal();
        } else if (document.getElementById('event-modal-overlay')?.classList.contains('open')) {
          this.closeEventModal();
        } else if (document.getElementById('modal-overlay')?.classList.contains('open')) {
          this.closeReminderModal();
        } else if (document.getElementById('voice-assistant-modal')?.style.display === 'flex') {
          this.closeVoiceAssistant();
        }
      }
    });
  },

  // ── App Version Loader ───────────────────────────────────────────
  async loadAppVersion() {
    try {
      const ver = await ipcRenderer.invoke('get-app-version');
      if (ver) {
        State.appVersion = ver;
        const tb = document.getElementById('app-version-badge');
        if (tb) tb.textContent = `v${ver}`;
        const curVer = document.getElementById('update-current-version');
        if (curVer) curVer.textContent = `v${ver}`;
        const aboutVer = document.getElementById('about-version-text');
        if (aboutVer) aboutVer.textContent = `Version ${ver} — Windows 11 Fluent Edition`;
      }
    } catch (e) {
      console.warn('Could not load app version:', e);
    }
  },

  // ── Windows Controls ─────────────────────────────────────────────
  bindWindowControls() {
    document.getElementById('btn-minimize')?.addEventListener('click', () => ipcRenderer.send('window-minimize'));
    document.getElementById('btn-maximize')?.addEventListener('click', () => ipcRenderer.send('window-maximize'));
    document.getElementById('btn-close')?.addEventListener('click', () => ipcRenderer.send('window-close'));
    document.getElementById('btn-theme-toggle')?.addEventListener('click', () => this.toggleTheme());
  },

  // ── Navigation ───────────────────────────────────────────────────
  bindNavigation() {
    document.querySelectorAll('.nav-item').forEach(btn => {
      btn.addEventListener('click', () => {
        this.showPage(btn.dataset.page);
      });
    });
  },

  showPage(page) {
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));

    const pageEl = document.getElementById(`page-${page}`);
    if (pageEl) pageEl.classList.add('active');

    const navEl = document.querySelector(`.nav-item[data-page="${page}"]`);
    if (navEl) navEl.classList.add('active');

    if (page === 'dashboard') this.renderDashboard();
    if (page === 'calendar') this.renderCalendarView();
    if (page === 'todos') this.renderTodosPage();
    if (page === 'reminders') this.renderRemindersList();
    if (page === 'reports') this.loadWeeklyReports();
    if (page === 'team') this.loadTeamTemplates();
    if (page === 'logs') this.loadLogs();
    if (page === 'profile') this.renderProfilePage();
    if (page === 'settings') this.loadSettingsPage();
  },

  // ── Clock ────────────────────────────────────────────────────────
  startClock() {
    const update = () => {
      const now = new Date();
      const el = document.getElementById('current-datetime');
      if (el) {
        el.textContent = now.toLocaleDateString('en-IN', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })
          + '  —  ' + now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      }
    };
    update();
    setInterval(update, 1000);
  },

  // ── Displays Setup ───────────────────────────────────────────────
  async loadDisplays() {
    try {
      State.displays = await ipcRenderer.invoke('get-displays');
      const select = document.getElementById('f-display-target');
      if (select && State.displays && State.displays.length > 1) {
        select.innerHTML = '<option value="all">🖥 All Connected Monitors (' + State.displays.length + ' Displays)</option>';
        State.displays.forEach(d => {
          select.innerHTML += `<option value="${d.id}">${d.name}</option>`;
        });
      }
    } catch (e) {
      console.warn('Displays error:', e);
    }
  },

  // ── Windows Startup ──────────────────────────────────────────────
  async loadStartupSetting() {
    try {
      const enabled = await ipcRenderer.invoke('get-startup');
      const toggle = document.getElementById('setting-startup');
      if (toggle) toggle.checked = !!enabled;
    } catch (e) {
      console.warn('Startup setting error:', e);
    }
  },

  // ── Overlay Theme ────────────────────────────────────────────────
  async loadOverlayThemeSetting() {
    try {
      const saved = await ipcRenderer.invoke('get-setting', 'overlay_theme') || 'default';
      const select = document.getElementById('setting-overlay-theme');
      if (select) select.value = saved;
      this._highlightThemeCard(saved);

      const companyName = await ipcRenderer.invoke('get-setting', 'company_name') || 'Scheduler Bot';
      const nameInput = document.getElementById('setting-company-name');
      if (nameInput) nameInput.value = companyName;
      const aboutName = document.getElementById('about-company-name');
      if (aboutName) aboutName.textContent = companyName;
    } catch (e) {
      console.warn('Overlay theme setting error:', e);
    }
  },

  async setOverlayTheme(themeKey) {
    await ipcRenderer.invoke('set-setting', { key: 'overlay_theme', value: themeKey });
    const select = document.getElementById('setting-overlay-theme');
    if (select) select.value = themeKey;
    this._highlightThemeCard(themeKey);
    const names = { default: 'Default Dark Blue', minimal: 'Minimal', 'space-explorer': 'Space Explorer', 'zen-garden': 'Zen Garden', 'neon-arcade': 'Neon Arcade', 'forest-walk': 'Forest Walk' };
    this.toast(`🎨 Overlay theme set to "${names[themeKey] || themeKey}"`, 'success');
  },

  _highlightThemeCard(themeKey) {
    document.querySelectorAll('.overlay-theme-card').forEach(card => {
      card.classList.toggle('active', card.dataset.theme === themeKey);
    });
  },

  async previewOverlayTheme() {
    const r = State.reminders[0] || { id: 0, name: '💧 Water Break', description: 'Preview of your chosen overlay theme!', category: 'Health', tags: 'preview', action: 'notify', sound_enabled: 1, sound_file: 'chime' };
    this.toast('Launching overlay preview...', 'info');
    await ipcRenderer.invoke('test-reminder', r.id || 0);
  },

  async toggleStartup(enabled) {
    try {
      await ipcRenderer.invoke('set-startup', enabled);
      this.toast(`Run at startup ${enabled ? 'enabled' : 'disabled'}`, 'success');
    } catch (e) {
      this.toast('Could not update startup setting', 'error');
    }
  },

  // ── Sound File Selection ─────────────────────────────────────────
  bindSoundFileSelect() {
    const select = document.getElementById('f-sound-file');
    const browseBtn = document.getElementById('btn-browse-sound');
    const customLabel = document.getElementById('custom-sound-label');

    if (select && browseBtn) {
      select.addEventListener('change', () => {
        if (select.value === 'custom') {
          browseBtn.style.display = 'inline-flex';
          if (customLabel) customLabel.style.display = 'block';
        } else {
          browseBtn.style.display = 'none';
          if (customLabel) customLabel.style.display = 'none';
        }
      });
    }
  },

  async browseCustomSound() {
    try {
      const filePath = await ipcRenderer.invoke('browse-sound-file');
      if (filePath) {
        document.getElementById('f-custom-sound-path').value = filePath;
        const label = document.getElementById('custom-sound-label');
        if (label) {
          label.textContent = 'Selected: ' + filePath.split('\\').pop();
          label.style.display = 'block';
        }
        this.toast('Custom audio file selected!', 'info');
      }
    } catch (e) {
      this.toast('Failed to select file', 'error');
    }
  },

  testSound(soundType) {
    const customPath = document.getElementById('f-custom-sound-path')?.value || '';
    AudioPlayer.play(soundType, customPath);
    this.toast(`Playing ${soundType} tone...`, 'info');
  },

  // ── Reminders & Events Data ──────────────────────────────────────
  async loadReminders() {
    try {
      State.reminders = await ipcRenderer.invoke('get-reminders');
    } catch (e) {
      console.error('Error loading reminders:', e);
      State.reminders = [];
    }
    this.updateBadge();
  },

  async loadEvents() {
    try {
      State.events = await ipcRenderer.invoke('get-events');
      const todayStr = new Date().toISOString().split('T')[0];
      const todayCount = State.events.filter(e => e.event_date === todayStr && !e.is_completed).length;
      const badge = document.getElementById('badge-events');
      if (badge) {
        badge.textContent = todayCount;
        badge.style.display = todayCount > 0 ? '' : 'none';
      }
    } catch (e) {
      console.error('Error loading events:', e);
      State.events = [];
    }
  },

  updateBadge() {
    const active = State.reminders.filter(r => r.active).length;
    const badge = document.getElementById('badge-active');
    if (badge) {
      badge.textContent = active;
      badge.style.display = active > 0 ? '' : 'none';
    }
  },

  async refreshCounts() {
    await this.loadReminders();
    await this.loadEvents();
    await this.loadTodos();
    this.updateDashboardStats();
  },

  // ── Dashboard ────────────────────────────────────────────────────
  focusTimer: {
    durationMins: 15,
    remainingSecs: 900,
    running: false,
    intervalId: null,
    modes: [
      { mins: 15, label: 'BREATHE' },
      { mins: 25, label: 'FOCUS' },
      { mins: 5, label: 'MICRO BREAK' }
    ],
    modeIdx: 0
  },

  dashboardAnalyticsTab: 'breaks',

  renderDashboard() {
    this.updateDashboardStats();
    this.renderDashboardEvents();
    this.renderDashboardTodos();
    this.renderDashboardCards();
    this.renderUpcoming();
    this.renderDashboardAnalyticsChart();
    this.renderFocusTimerUI();
  },

  toggleBentoAccordion(accId) {
    const el = document.getElementById(accId);
    if (!el) return;
    el.classList.toggle('open');
    const chev = el.querySelector('.bento-acc-chevron');
    if (chev) chev.textContent = el.classList.contains('open') ? '⌃' : '⌄';
  },

  setDashboardAnalyticsTab(tab) {
    this.dashboardAnalyticsTab = tab;
    document.querySelectorAll('#bento-analytics-tabs .bento-tab').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tab === tab);
    });
    const chartEl = document.getElementById('dash-weekly-chart');
    const upEl = document.getElementById('upcoming-list');
    const lblEl = document.getElementById('bento-chart-label');

    if (tab === 'upcoming') {
      if (chartEl) chartEl.style.display = 'none';
      if (upEl) upEl.style.display = 'flex';
      if (lblEl) lblEl.textContent = 'Upcoming Breaks Today';
    } else {
      if (chartEl) chartEl.style.display = 'flex';
      if (upEl) upEl.style.display = 'none';
      const labels = { breaks: 'Breaks Taken', events: 'Scheduled Events', todos: 'Todo Tasks' };
      if (lblEl) lblEl.textContent = labels[tab] || 'Breaks Taken';
      this.renderDashboardAnalyticsChart();
    }
  },

  async renderDashboardAnalyticsChart() {
    const chartEl = document.getElementById('dash-weekly-chart');
    if (!chartEl) return;

    const dayNames = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const todayJsDay = new Date().getDay(); // 0=Sun..6=Sat
    const todayIdx = todayJsDay === 0 ? 6 : todayJsDay - 1;
    let values = [0, 0, 0, 0, 0, 0, 0];

    try {
      if (this.dashboardAnalyticsTab === 'breaks') {
        const rep = await ipcRenderer.invoke('get-weekly-report');
        const stats = rep?.dailyStats || [];
        stats.forEach(row => {
          const d = new Date(row.log_date + 'T00:00:00');
          const idx = d.getDay() === 0 ? 6 : d.getDay() - 1;
          values[idx] = (values[idx] || 0) + (row.completed_count || row.total_triggers || 0);
        });
        if (rep?.summary?.complianceRate != null) {
          const compEl = document.getElementById('stat-compliance');
          if (compEl) compEl.textContent = `${rep.summary.complianceRate}%`;
        }
      } else if (this.dashboardAnalyticsTab === 'events') {
        State.events.forEach(ev => {
          const d = new Date(ev.event_date + 'T00:00:00');
          if (!isNaN(d)) {
            const idx = d.getDay() === 0 ? 6 : d.getDay() - 1;
            values[idx] += 1;
          }
        });
      } else if (this.dashboardAnalyticsTab === 'todos') {
        State.todos.forEach(t => {
          const dateStr = t.due_date || (t.created_at ? t.created_at.split(' ')[0] : '');
          const d = dateStr ? new Date(dateStr + 'T00:00:00') : new Date();
          if (!isNaN(d)) {
            const idx = d.getDay() === 0 ? 6 : d.getDay() - 1;
            values[idx] += 1;
          }
        });
      }
    } catch (e) {}

    const maxVal = Math.max(...values, 1);
    const todayVal = values[todayIdx] || 0;

    chartEl.innerHTML = `
      <div class="bento-bars-wrap">
        ${dayNames.map((name, idx) => {
          const val = values[idx] || 0;
          const pct = Math.max(12, Math.round((val / maxVal) * 100));
          const isToday = idx === todayIdx;
          return `
            <div class="bento-bar-col ${isToday ? 'is-today' : ''}" title="${name}: ${val}">
              <div class="bento-bar-track">
                <div class="bento-bar-fill" style="height:${val === 0 ? 14 : pct}%;"></div>
              </div>
              <span class="bento-bar-day">${name}</span>
            </div>
          `;
        }).join('')}
      </div>
      <div class="bento-chart-peak-pill">${todayVal}</div>
    `;
  },

  cycleFocusDuration() {
    this.pauseFocusTimer();
    this.focusTimer.modeIdx = (this.focusTimer.modeIdx + 1) % this.focusTimer.modes.length;
    const mode = this.focusTimer.modes[this.focusTimer.modeIdx];
    this.focusTimer.durationMins = mode.mins;
    this.focusTimer.remainingSecs = mode.mins * 60;
    this.renderFocusTimerUI();
  },

  startFocusTimer() {
    if (this.focusTimer.running) return;
    this.focusTimer.running = true;
    this.focusTimer.intervalId = setInterval(() => {
      if (this.focusTimer.remainingSecs > 0) {
        this.focusTimer.remainingSecs--;
        this.renderFocusTimerUI();
      } else {
        this.pauseFocusTimer();
        AudioPlayer.play('chime');
        this.toast(`⏰ ${this.focusTimer.modes[this.focusTimer.modeIdx].label} session complete!`, 'success');
        this.resetFocusTimer();
      }
    }, 1000);
    this.renderFocusTimerUI();
  },

  pauseFocusTimer() {
    this.focusTimer.running = false;
    if (this.focusTimer.intervalId) {
      clearInterval(this.focusTimer.intervalId);
      this.focusTimer.intervalId = null;
    }
    this.renderFocusTimerUI();
  },

  resetFocusTimer() {
    this.pauseFocusTimer();
    const mode = this.focusTimer.modes[this.focusTimer.modeIdx];
    this.focusTimer.durationMins = mode.mins;
    this.focusTimer.remainingSecs = mode.mins * 60;
    this.renderFocusTimerUI();
  },

  renderFocusTimerUI() {
    const disp = document.getElementById('focus-timer-display');
    const lbl = document.getElementById('focus-timer-mode');
    const ring = document.getElementById('focus-ring-circle');
    const totalSecs = this.focusTimer.durationMins * 60;
    const mins = Math.floor(this.focusTimer.remainingSecs / 60);
    const secs = this.focusTimer.remainingSecs % 60;
    if (disp) disp.textContent = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    if (lbl) lbl.textContent = this.focusTimer.modes[this.focusTimer.modeIdx].label;
    if (ring) {
      const circumference = 402.12;
      const ratio = totalSecs > 0 ? this.focusTimer.remainingSecs / totalSecs : 1;
      ring.style.strokeDashoffset = String(circumference * (1 - ratio));
    }
  },

  updateDashboardStats() {
    const total = State.reminders.length;
    const active = State.reminders.filter(r => r.active).length;

    const statTotal = document.getElementById('stat-total');
    if (statTotal) statTotal.textContent = active;
    const activeLbl = document.getElementById('active-count-label');
    if (activeLbl) activeLbl.textContent = `(${active} active)`;
    const badgeActive = document.getElementById('badge-active');
    if (badgeActive) badgeActive.textContent = active;

    const todayStr = this.getLocalDateStr();
    const todayEvents = State.events.filter(e => e.event_date === todayStr);
    const statEvents = document.getElementById('stat-events-today');
    if (statEvents) statEvents.textContent = todayEvents.length;

    const todosTotal = State.todos.length;
    const todosDone = State.todos.filter(t => t.is_completed).length;
    const statTodosDone = document.getElementById('stat-todos-done');
    if (statTodosDone) statTodosDone.textContent = todosDone;

    // Update 3 Bento progress bars
    const activePct = total > 0 ? Math.round((active / total) * 100) : 100;
    const todosPct = todosTotal > 0 ? Math.round((todosDone / todosTotal) * 100) : 0;
    const evDone = todayEvents.filter(e => e.is_completed).length;
    const evPct = todayEvents.length > 0 ? Math.round((evDone / todayEvents.length) * 100) : 100;

    const setProg = (barId, pctId, pct) => {
      const bar = document.getElementById(barId);
      const txt = document.getElementById(pctId);
      if (bar) bar.style.width = `${Math.max(18, pct)}%`;
      if (txt) txt.textContent = `${pct}%`;
    };
    setProg('prog-breaks-bar', 'prog-breaks-pct', activePct);
    setProg('prog-todos-bar', 'prog-todos-pct', todosPct);
    setProg('prog-events-bar', 'prog-events-pct', evPct);

    const upcoming = State.reminders
      .filter(r => r.active && r.nextFire)
      .sort((a, b) => new Date(a.nextFire) - new Date(b.nextFire));

    const statNext = document.getElementById('stat-next');
    if (statNext) {
      if (upcoming.length > 0) {
        const next = new Date(upcoming[0].nextFire);
        statNext.textContent = next.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
      } else {
        statNext.textContent = '--:--';
      }
    }

    ipcRenderer.invoke('get-logs').then(logs => {
      const today = new Date().toDateString();
      const todayCount = logs.filter(l => new Date(l.triggered_at).toDateString() === today).length;
      const statToday = document.getElementById('stat-today');
      if (statToday) statToday.textContent = todayCount;
    }).catch(() => {});
  },

  renderDashboardEvents() {
    const container = document.getElementById('dashboard-events-list');
    if (!container) return;

    const todayStr = this.getLocalDateStr();
    const todayEvents = State.events
      .filter(e => e.event_date === todayStr)
      .sort((a, b) => a.start_time.localeCompare(b.start_time));

    if (todayEvents.length === 0) {
      container.innerHTML = `<div class="bento-mini-empty">No events scheduled for today.</div>`;
      return;
    }

    container.innerHTML = todayEvents.map(ev => {
      const completedClass = ev.is_completed ? 'is-done' : '';
      return `
        <div class="bento-habit-row ${completedClass}">
          <div class="bento-habit-icon">📅</div>
          <div class="bento-habit-info" onclick="App.openEventModal(${ev.id})" style="cursor:pointer;">
            <div class="bento-habit-title">${this.escHtml(ev.title)}</div>
            <div class="bento-habit-sub">${ev.start_time}${ev.end_time ? ' – ' + ev.end_time : ''} • ${this.escHtml(ev.event_type)}</div>
          </div>
          <button class="bento-mini-icon-btn" title="Toggle Done" onclick="App.toggleEventCompleted(${ev.id})">${ev.is_completed ? '↩' : '✓'}</button>
        </div>
      `;
    }).join('');
  },

  renderDashboardCards() {
    const container = document.getElementById('dashboard-reminders');
    if (!container) return;
    const active = State.reminders.filter(r => r.active);

    if (active.length === 0) {
      container.innerHTML = '<div class="bento-mini-empty">No active routines yet.</div>';
      return;
    }

    container.innerHTML = active.map(r => {
      const cat = r.category || 'Health';
      return `
        <div class="bento-habit-row" onclick="App.testReminder(${r.id})" style="cursor:pointer;" title="Click to preview reminder">
          <div class="bento-habit-icon">${this.getCategoryEmoji(cat)}</div>
          <div class="bento-habit-info">
            <div class="bento-habit-title">${this.escHtml(r.name)}</div>
            <div class="bento-habit-sub">Every ${r.interval_minutes}m • ${r.start_time}–${r.end_time}</div>
          </div>
          <span class="bento-habit-dots">•••</span>
        </div>
      `;
    }).join('');
  },

  renderUpcoming() {
    const container = document.getElementById('upcoming-list');
    if (!container) return;

    const now = new Date();
    const upcoming = State.reminders
      .filter(r => r.active && r.nextFire && new Date(r.nextFire) > now)
      .sort((a, b) => new Date(a.nextFire) - new Date(b.nextFire))
      .slice(0, 8);

    if (upcoming.length === 0) {
      container.innerHTML = '<div class="empty-state" style="padding:20px">No more scheduled breaks for today</div>';
      return;
    }

    container.innerHTML = upcoming.map(r => {
      const t = new Date(r.nextFire).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
      const cat = r.category || 'General';
      return `<div class="upcoming-item animate-in">
        <span class="upcoming-time">${t}</span>
        <span class="upcoming-name">${this.escHtml(r.name)}</span>
        <span class="cat-pill cat-${cat}">${cat}</span>
        <span class="upcoming-action">${this.getActionLabel(r.action)}</span>
      </div>`;
    }).join('');
  },

  // ─── Interactive Calendar Module ─────────────────────────────────
  renderCalendarView() {
    if (!State.selectedCalendarDate) {
      State.selectedCalendarDate = this.getLocalDateStr();
    }
    this.renderCalendarGrid();
    this.renderAgendaForDate(State.selectedCalendarDate);
    this.renderAllEventsList();
  },

  renderCalendarGrid() {
    const container = document.getElementById('calendar-days-grid');
    const title = document.getElementById('cal-month-title');
    if (!container || !title) return;

    const year = State.calendarDate.getFullYear();
    const month = State.calendarDate.getMonth();

    const monthNames = [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December'
    ];
    title.textContent = `${monthNames[month]} ${year}`;

    // First day of month & number of days
    const firstDayIndex = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const daysInPrevMonth = new Date(year, month, 0).getDate();

    const todayStr = this.getLocalDateStr();

    let html = '';

    // Prev month padding days
    for (let i = firstDayIndex - 1; i >= 0; i--) {
      const dayNum = daysInPrevMonth - i;
      html += `<div class="cal-day-cell other-month"><span class="cal-day-num">${dayNum}</span></div>`;
    }

    // Current month days
    for (let day = 1; day <= daysInMonth; day++) {
      const mStr = String(month + 1).padStart(2, '0');
      const dStr = String(day).padStart(2, '0');
      const dateStr = `${year}-${mStr}-${dStr}`;

      const isToday = (dateStr === todayStr) ? 'today is-today' : '';
      const isSelected = (dateStr === State.selectedCalendarDate) ? 'selected is-selected' : '';

      // Check for events on this date
      const dateEvents = State.events.filter(e => e.event_date === dateStr);
      let dotsHtml = '';
      if (dateEvents.length > 0) {
        dotsHtml = dateEvents.slice(0, 3).map(ev => {
          const dotClass = ev.event_type === 'Meeting' ? 'dot-meeting' : 'dot-reminder';
          return `<span class="cal-event-dot ${dotClass}" title="${this.escHtml(ev.title)}"></span>`;
        }).join('');
      }

      const todayBadge = (dateStr === todayStr) ? '<span class="today-tag">TODAY</span>' : '';
      const numClass = (dateStr === todayStr) ? 'cal-day-num today-pill' : 'cal-day-num';

      html += `
        <div class="cal-day-cell ${isToday} ${isSelected}" onclick="App.selectCalendarDate('${dateStr}')" data-date="${dateStr}" title="${dateStr === todayStr ? 'Today • ' : ''}${dateStr}">
          <div class="cal-day-header">
            <span class="${numClass}">${day}</span>
            ${todayBadge}
          </div>
          <div class="cal-dots-row">${dotsHtml}</div>
        </div>
      `;
    }

    container.innerHTML = html;
  },

  selectCalendarDate(dateStr) {
    State.selectedCalendarDate = dateStr;
    this.renderCalendarGrid();
    this.renderAgendaForDate(dateStr);
  },

  renderAgendaForDate(dateStr) {
    const container = document.getElementById('agenda-list');
    const headerTitle = document.getElementById('agenda-date-title');
    const headerSub = document.getElementById('agenda-date-subtitle');
    if (!container) return;

    const dateObj = new Date(dateStr + 'T00:00:00');
    const formattedDate = dateObj.toLocaleDateString('en-IN', { weekday: 'long', month: 'short', day: 'numeric', year: 'numeric' });
    const isToday = (dateStr === this.getLocalDateStr());

    if (headerTitle) {
      headerTitle.innerHTML = `${formattedDate} ${isToday ? '<span class="today-tag" style="vertical-align:middle; margin-left:6px;">TODAY</span>' : ''}`;
    }

    const dateEvents = State.events
      .filter(e => e.event_date === dateStr)
      .sort((a, b) => a.start_time.localeCompare(b.start_time));

    if (headerSub) {
      headerSub.textContent = `${dateEvents.length} event${dateEvents.length === 1 ? '' : 's'} scheduled`;
    }

    if (dateEvents.length === 0) {
      container.innerHTML = `
        <div class="empty-state" style="padding:32px 16px;">
          <div class="empty-state-icon">📅</div>
          <div class="empty-state-title">No events scheduled for ${isToday ? 'today' : formattedDate}.</div>
          <div style="margin-top:14px;">
            <button class="btn-primary" style="font-size:12px; padding:6px 14px;" onclick="App.openEventModal(null, '${dateStr}')">
              + Schedule Meeting on this Date
            </button>
          </div>
        </div>
      `;
      return;
    }

    container.innerHTML = dateEvents.map(ev => {
      const completedClass = ev.is_completed ? 'completed' : '';
      const meetBtn = ev.meeting_link
        ? `<button class="btn-meet" onclick="App.openMeetingLink('${this.escHtml(ev.meeting_link)}')">🔗 Join Meeting</button>`
        : '';

      return `
        <div class="agenda-item ${completedClass} animate-in">
          <input type="checkbox" class="agenda-check" ${ev.is_completed ? 'checked' : ''} onchange="App.toggleEventCompleted(${ev.id})" title="Mark complete" />
          <div class="agenda-details">
            <div class="agenda-time">⏰ ${ev.start_time}${ev.end_time ? ' – ' + ev.end_time : ''} • ${ev.event_type}</div>
            <div class="agenda-title">${this.escHtml(ev.title)}</div>
            ${ev.description ? `<div class="agenda-desc">${this.escHtml(ev.description)}</div>` : ''}
            <div class="agenda-actions">
              <span class="cat-pill cat-${ev.event_type}">${ev.reminder_offset === 0 ? 'At start time' : ev.reminder_offset + 'm reminder'}</span>
              ${meetBtn}
              <button class="btn-icon" title="Edit" style="width:26px; height:26px; font-size:11px;" onclick="App.openEventModal(${ev.id})">✏️</button>
              <button class="btn-icon danger" title="Delete" style="width:26px; height:26px; font-size:11px;" onclick="App.deleteEvent(${ev.id})">🗑</button>
            </div>
          </div>
        </div>
      `;
    }).join('');
  },

  // ── All Created Events List (Same Page Section) ───────────────────
  setEventFilter(filter) {
    State.eventFilter = filter;
    document.querySelectorAll('[data-event-filter]').forEach(b => {
      b.classList.toggle('active', b.dataset.eventFilter === filter);
    });
    this.renderAllEventsList();
  },

  renderAllEventsList() {
    const container = document.getElementById('calendar-all-events-list');
    const countBadge = document.getElementById('all-events-count-badge');
    if (!container) return;

    const todayStr = this.getLocalDateStr();
    let events = [...State.events];

    // Filter events
    if (State.eventFilter === 'upcoming') {
      events = events.filter(e => e.event_date >= todayStr && !e.is_completed);
    } else if (State.eventFilter === 'today') {
      events = events.filter(e => e.event_date === todayStr);
    } else if (State.eventFilter === 'completed') {
      events = events.filter(e => e.is_completed);
    } else if (State.eventFilter !== 'all') {
      events = events.filter(e => e.event_type === State.eventFilter);
    }

    // Sort by date then start_time
    events.sort((a, b) => {
      if (a.event_date !== b.event_date) return a.event_date.localeCompare(b.event_date);
      return a.start_time.localeCompare(b.start_time);
    });

    if (countBadge) {
      countBadge.textContent = `${events.length} event${events.length === 1 ? '' : 's'}`;
    }

    if (events.length === 0) {
      container.innerHTML = `
        <div class="empty-state" style="grid-column: 1 / -1; padding: 36px 16px;">
          <div class="empty-state-icon">📅</div>
          <div class="empty-state-title">No events match the selected filter "${State.eventFilter}".</div>
          <div style="margin-top:14px;">
            <button class="btn-primary" onclick="App.openEventModal(null, '${todayStr}')">+ Schedule New Event</button>
          </div>
        </div>
      `;
      return;
    }

    container.innerHTML = events.map(ev => {
      const isToday = (ev.event_date === todayStr);
      const isPast = (ev.event_date < todayStr);
      const completedClass = ev.is_completed ? 'completed' : '';

      let relTag = '';
      if (isToday) {
        relTag = '<span class="event-rel-tag rel-today">Today</span>';
      } else if (isPast) {
        relTag = '<span class="event-rel-tag rel-past">Past</span>';
      } else {
        const daysDiff = Math.ceil((new Date(ev.event_date + 'T00:00:00') - new Date(todayStr + 'T00:00:00')) / (1000 * 60 * 60 * 24));
        relTag = daysDiff === 1
          ? '<span class="event-rel-tag rel-tomorrow">Tomorrow</span>'
          : `<span class="event-rel-tag">In ${daysDiff} days</span>`;
      }

      const meetBtn = ev.meeting_link
        ? `<button class="btn-meet" onclick="App.openMeetingLink('${this.escHtml(ev.meeting_link)}')">🔗 Join Meeting</button>`
        : '';

      const formattedDate = new Date(ev.event_date + 'T00:00:00').toLocaleDateString('en-IN', {
        weekday: 'short', month: 'short', day: 'numeric', year: 'numeric'
      });

      return `
        <div class="all-event-card ${completedClass} ${isToday ? 'event-card-today' : ''} animate-in" onclick="App.onEventCardClick(event, ${ev.id}, '${ev.event_date}')" style="cursor:pointer;" title="Click card to view on calendar">
          <div class="all-event-top">
            <div class="all-event-badges">
              <span class="cat-pill cat-${ev.event_type}">${ev.event_type}</span>
              <span class="event-date-pill">📅 ${formattedDate}</span>
              ${relTag}
            </div>
            <label class="all-event-check" title="Toggle completion" onclick="event.stopPropagation()">
              <input type="checkbox" ${ev.is_completed ? 'checked' : ''} onchange="App.toggleEventCompleted(${ev.id})" />
            </label>
          </div>

          <div class="all-event-body">
            <h4 class="all-event-title">${this.escHtml(ev.title)}</h4>
            ${ev.description ? `<p class="all-event-desc">${this.escHtml(ev.description)}</p>` : ''}
            <div class="all-event-time">
              <span>⏰ ${ev.start_time}${ev.end_time ? ' – ' + ev.end_time : ''}</span>
              <span class="meta-dot">•</span>
              <span>🔔 ${ev.reminder_offset === 0 ? 'At start time' : ev.reminder_offset + 'm before'}</span>
            </div>
          </div>

          <div class="all-event-bottom">
            <div class="all-event-left-actions">
              ${meetBtn}
              <button class="btn-secondary" style="font-size:11.5px; padding:4px 10px;" onclick="event.stopPropagation(); App.jumpToDate('${ev.event_date}')" title="Highlight this date on Calendar">
                📅 Show on Calendar
              </button>
            </div>
            <div class="all-event-right-actions">
              <button class="btn-icon" title="Test Full Screen Alert" style="width:28px; height:28px; font-size:12px;" onclick="event.stopPropagation(); App.testEventReminder(${ev.id})">🔔</button>
              <button class="btn-icon" title="Edit Event" style="width:28px; height:28px; font-size:12px;" onclick="event.stopPropagation(); App.openEventModal(${ev.id})">✏️</button>
              <button class="btn-icon danger" title="Delete Event" style="width:28px; height:28px; font-size:12px;" onclick="event.stopPropagation(); App.deleteEvent(${ev.id})">🗑</button>
            </div>
          </div>
        </div>
      `;
    }).join('');
  },

  jumpToDate(dateStr) {
    if (!dateStr) return;
    const parts = dateStr.split('-');
    const year = parseInt(parts[0], 10);
    const month = parseInt(parts[1], 10) - 1;
    State.calendarDate = new Date(year, month, 1);
    State.selectedCalendarDate = dateStr;
    this.renderCalendarGrid();
    this.renderAgendaForDate(dateStr);

    const calCard = document.querySelector('.calendar-card');
    if (calCard) {
      calCard.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    this.toast('📅 Jumped to date: ' + dateStr, 'info');
  },

  prevMonth() {
    State.calendarDate.setMonth(State.calendarDate.getMonth() - 1);
    this.renderCalendarGrid();
  },

  nextMonth() {
    State.calendarDate.setMonth(State.calendarDate.getMonth() + 1);
    this.renderCalendarGrid();
  },

  goToToday() {
    const today = new Date();
    State.calendarDate = today;
    State.selectedCalendarDate = this.getLocalDateStr(today);
    this.renderCalendarView();
    this.toast('📅 Jumped to Today: ' + this.getLocalDateStr(today), 'info');
  },

  // ── Event Modal Management ───────────────────────────────────────
  openEventModal(id = null, defaultDate = null) {
    State.editingEventId = id !== null ? Number(id) : null;
    const titleEl = document.getElementById('event-modal-title');
    const form = document.getElementById('event-form');
    if (!form) return;

    if (State.editingEventId !== null) {
      const ev = State.events.find(e => Number(e.id) === State.editingEventId);
      if (!ev) return;
      if (titleEl) titleEl.textContent = '✏️ Edit Event / Meeting';
      document.getElementById('edit-event-id').value = String(ev.id);
      document.getElementById('ev-title').value = ev.title || '';
      document.getElementById('ev-description').value = ev.description || '';
      document.getElementById('ev-date').value = ev.event_date || '';
      document.getElementById('ev-start-time').value = ev.start_time || '10:00';
      document.getElementById('ev-end-time').value = ev.end_time || '';
      document.getElementById('ev-type').value = ev.event_type || 'Meeting';
      document.getElementById('ev-link').value = ev.meeting_link || '';
      document.getElementById('ev-reminder-offset').value = String(ev.reminder_offset || 15);
      document.getElementById('ev-action').value = ev.action || 'notify';
      document.getElementById('ev-sound').value = ev.sound_file || 'bell';
    } else {
      if (titleEl) titleEl.textContent = '📅 Schedule Event / Meeting';
      form.reset();
      document.getElementById('edit-event-id').value = '';
      document.getElementById('ev-date').value = defaultDate || State.selectedCalendarDate || new Date().toISOString().split('T')[0];
      document.getElementById('ev-start-time').value = '10:00';
      document.getElementById('ev-end-time').value = '11:00';
      document.getElementById('ev-type').value = 'Meeting';
      document.getElementById('ev-reminder-offset').value = '15';
      document.getElementById('ev-action').value = 'notify';
      document.getElementById('ev-sound').value = 'bell';
    }

    document.getElementById('event-modal-overlay')?.classList.add('open');
    setTimeout(() => document.getElementById('ev-title')?.focus(), 100);
  },

  closeEventModal() {
    document.getElementById('event-modal-overlay')?.classList.remove('open');
    State.editingEventId = null;
  },

  closeEventModalOuter(e) {
    if (e.target === document.getElementById('event-modal-overlay')) {
      this.closeEventModal();
    }
  },

  async saveEvent() {
    const title = document.getElementById('ev-title').value.trim();
    const eventDate = document.getElementById('ev-date').value;
    const startTime = document.getElementById('ev-start-time').value;

    if (!title) { this.toast('Please enter an event title', 'error'); return; }
    if (!eventDate) { this.toast('Please choose an event date', 'error'); return; }
    if (!startTime) { this.toast('Please specify a start time', 'error'); return; }

    const data = {
      title,
      description: document.getElementById('ev-description').value.trim(),
      event_date: eventDate,
      start_time: startTime,
      end_time: document.getElementById('ev-end-time').value,
      event_type: document.getElementById('ev-type').value || 'Meeting',
      meeting_link: document.getElementById('ev-link').value.trim(),
      reminder_offset: parseInt(document.getElementById('ev-reminder-offset').value) || 0,
      action: document.getElementById('ev-action').value || 'notify',
      sound_file: document.getElementById('ev-sound').value || 'bell'
    };

    try {
      if (State.editingEventId !== null) {
        await ipcRenderer.invoke('update-event', { id: State.editingEventId, data });
        this.toast('Event updated successfully!', 'success');
      } else {
        await ipcRenderer.invoke('create-event', data);
        this.toast('Event scheduled with smart reminder!', 'success');
      }
      this.closeEventModal();
      await this.loadEvents();
      this.renderCalendarView();
      this.renderDashboard();
    } catch (e) {
      console.error('Save event error:', e);
      this.toast('Failed to save event: ' + (e.message || e), 'error');
    }
  },

  async deleteEvent(id) {
    if (!confirm('Are you sure you want to delete this event?')) return;
    try {
      await ipcRenderer.invoke('delete-event', id);
      this.toast('Event deleted', 'info');
      await this.loadEvents();
      this.renderCalendarView();
      this.renderDashboard();
    } catch (e) {
      this.toast('Failed to delete event', 'error');
    }
  },

  onEventCardClick(e, id, dateStr) {
    if (e.target.closest('button') || e.target.closest('input') || e.target.closest('label') || e.target.closest('a')) {
      return;
    }
    this.jumpToDate(dateStr);
  },

  async toggleEventCompleted(id) {
    try {
      const numId = Number(id);
      const ev = await ipcRenderer.invoke('toggle-event-completed', numId);
      await this.loadEvents();
      this.renderCalendarView();
      this.renderDashboard();
      if (ev && ev.is_completed) {
        this.toast('✅ Event marked as completed!', 'success');
      } else {
        this.toast('Event marked as pending', 'info');
      }
    } catch (e) {
      console.error('toggleEventCompleted error:', e);
      this.toast('Could not update status: ' + (e.message || e), 'error');
    }
  },

  async openMeetingLink(url) {
    if (!url) return;
    const ok = await ipcRenderer.invoke('open-external-url', url);
    if (ok) {
      this.toast('Opening meeting link...', 'info');
    } else {
      this.toast('Invalid URL link format', 'error');
    }
  },

  async testEventReminder(id) {
    this.toast('Triggering full screen event alert...', 'info');
    try {
      await ipcRenderer.invoke('test-event-reminder', id);
    } catch (e) {
      console.error('test-event-reminder error:', e);
      this.toast('Failed to trigger alert preview: ' + (e.message || e), 'error');
    }
  },

  // ── Reminders List Page ──────────────────────────────────────────
  bindFilterButtons() {
    document.querySelectorAll('.filter-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        State.currentFilter = btn.dataset.filter;
        this.renderRemindersList();
      });
    });
  },

  onSearchChange(query) {
    State.searchQuery = (query || '').toLowerCase().trim();
    this.renderRemindersList();
  },

  renderRemindersList() {
    const container = document.getElementById('reminders-list');
    if (!container) return;

    let items = State.reminders;

    // Filter by Category
    if (State.currentFilter !== 'all') {
      items = items.filter(r => (r.category || 'General').toLowerCase() === State.currentFilter.toLowerCase());
    }

    // Filter by Search query
    if (State.searchQuery) {
      items = items.filter(r =>
        (r.name || '').toLowerCase().includes(State.searchQuery) ||
        (r.description || '').toLowerCase().includes(State.searchQuery) ||
        (r.category || '').toLowerCase().includes(State.searchQuery) ||
        (r.tags || '').toLowerCase().includes(State.searchQuery)
      );
    }

    if (items.length === 0) {
      container.innerHTML = '<div class="empty-state">No matching reminders found.</div>';
      return;
    }

    container.innerHTML = items.map(r => {
      const nextFire = r.nextFire && r.active
        ? `<span class="rr-next">▶ ${new Date(r.nextFire).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</span>`
        : '';
      const inactiveClass = r.active ? '' : 'inactive';
      const toggleIcon = r.active ? '⏸' : '▶';
      const toggleTitle = r.active ? 'Pause Schedule' : 'Resume Schedule';
      const daysStr = this.formatDays(r.days);
      const actionLabel = this.getActionLabel(r.action);
      const cat = r.category || 'General';
      const tagsHtml = r.tags ? r.tags.split(',').filter(Boolean).map(t => `<span class="rr-tag">#${t.trim()}</span>`).join(' ') : '';
      const soundDisplay = r.sound_file ? `🔊 ${r.sound_file}` : '🔊 chime';

      return `<div class="reminder-row ${inactiveClass} animate-in" id="row-${r.id}">
        <span class="rr-icon">${this.getCategoryEmoji(cat)}</span>
        <div class="rr-info">
          <div class="rr-title-line">
            <span class="rr-name">${this.escHtml(r.name)}</span>
            <span class="cat-pill cat-${cat}">${cat}</span>
          </div>
          <div class="rr-desc">${this.escHtml(r.description || 'No description')}</div>
          <div class="rr-meta">
            <span class="rr-tag">🔄 Every ${r.interval_minutes} min</span>
            <span class="rr-tag">🕐 ${r.start_time} – ${r.end_time}</span>
            <span class="rr-tag">${daysStr}</span>
            <span class="rr-tag action-tag">${actionLabel}</span>
            <span class="rr-tag">${soundDisplay}</span>
            ${tagsHtml}
            ${nextFire}
          </div>
        </div>
        <div class="rr-controls">
          <button class="btn-icon" title="Test Audio & Popup" onclick="App.testReminder(${r.id})">🧪</button>
          <button class="btn-icon" title="${toggleTitle}" onclick="App.toggleReminder(${r.id})">${toggleIcon}</button>
          <button class="btn-icon" title="Edit Routine" onclick="App.openReminderModal(${r.id})">✏️</button>
          ${r.type !== 'water_break' ? `<button class="btn-icon danger" title="Delete" onclick="App.deleteReminder(${r.id})">🗑</button>` : ''}
        </div>
      </div>`;
    }).join('');
  },

  // ── Weekly Schedule Reports ──────────────────────────────────────
  async loadWeeklyReports() {
    try {
      const data = await ipcRenderer.invoke('get-weekly-report');
      const { dailyStats, categoryBreakdown, summary } = data;

      document.getElementById('rep-compliance').textContent = `${summary.complianceRate || 100}%`;
      document.getElementById('rep-completed').textContent = summary.totalCompleted || 0;
      document.getElementById('rep-snoozed').textContent = summary.totalSnoozed || 0;
      document.getElementById('rep-total').textContent = summary.totalTriggers || 0;

      this.renderWeeklyBarChart(dailyStats || []);
      this.renderCategoryBreakdown(categoryBreakdown || []);
    } catch (e) {
      console.error('Reports load error:', e);
    }
  },

  renderWeeklyBarChart(stats) {
    const container = document.getElementById('weekly-bar-chart');
    if (!container) return;

    const days = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateStr = d.toISOString().split('T')[0];
      const dayName = d.toLocaleDateString('en-IN', { weekday: 'short' });
      const stat = stats.find(s => s.log_date === dateStr);
      days.push({
        date: dateStr,
        label: dayName,
        completed: stat ? stat.completed_count : 0,
        total: stat ? stat.total_triggers : 0
      });
    }

    const maxVal = Math.max(...days.map(d => d.total), 8);

    container.innerHTML = days.map(d => {
      const heightPct = Math.max(Math.round((d.total / maxVal) * 100), 5);
      return `
        <div class="chart-bar-group">
          <div class="chart-bar" style="height: ${heightPct}%">
            <span class="chart-bar-val">${d.completed}</span>
          </div>
          <span class="chart-bar-label">${d.label}</span>
        </div>
      `;
    }).join('');
  },

  renderCategoryBreakdown(categories) {
    const container = document.getElementById('category-breakdown-grid');
    if (!container) return;

    if (categories.length === 0) {
      container.innerHTML = '<div class="empty-state" style="grid-column:1/-1">No break sessions logged yet this week.</div>';
      return;
    }

    container.innerHTML = categories.map(c => {
      return `
        <div class="cat-breakdown-card">
          <div>
            <span class="cat-pill cat-${c.category}">${c.category}</span>
            <div style="font-size:12px; color:var(--text-muted); margin-top:6px;">Sessions completed</div>
          </div>
          <span class="cat-breakdown-count">${c.count}</span>
        </div>
      `;
    }).join('');
  },

  // ── Team Sharing & Templates ─────────────────────────────────────
  async loadTeamTemplates() {
    const container = document.getElementById('team-templates-grid');
    if (!container) return;

    try {
      const templates = await ipcRenderer.invoke('get-team-templates');
      container.innerHTML = templates.map(t => {
        const itemsList = t.reminders.map(r => `
          <div class="template-item-row">
            <span>${this.escHtml(r.name)}</span>
            <span style="color:var(--text-muted)">Every ${r.interval_minutes}m</span>
          </div>
        `).join('');

        return `
          <div class="template-card">
            <h3 class="template-title">${t.title}</h3>
            <p class="template-desc">${t.description}</p>
            <div class="template-items">${itemsList}</div>
            <div style="display:flex; gap:8px;">
              <button class="btn-primary" onclick="App.applyTemplate('${t.id}', false)">+ Add to My Bot</button>
              <button class="btn-secondary" onclick="App.applyTemplate('${t.id}', true)">Replace All</button>
            </div>
          </div>
        `;
      }).join('');
    } catch (e) {
      container.innerHTML = '<div class="empty-state">Could not load templates</div>';
    }
  },

  async applyTemplate(templateId, overwrite) {
    if (overwrite && !confirm('This will replace all your current reminders with this template. Continue?')) {
      return;
    }
    try {
      const res = await ipcRenderer.invoke('apply-team-template', { templateId, overwrite });
      if (res && res.success) {
        this.toast(`Added ${res.count} team routines!`, 'success');
        await this.loadReminders();
        this.renderDashboard();
      } else {
        this.toast('Template routines already installed', 'info');
      }
    } catch (e) {
      this.toast('Failed to apply template', 'error');
    }
  },

  async exportDataFile() {
    try {
      const res = await ipcRenderer.invoke('export-reminders-file');
      if (res && res.success) {
        this.toast('Data bundle exported!', 'success');
      }
    } catch (e) {
      this.toast('Export canceled or failed', 'error');
    }
  },

  async importDataFile(overwrite) {
    if (overwrite && !confirm('This will overwrite all existing reminders. Proceed?')) {
      return;
    }
    try {
      const res = await ipcRenderer.invoke('import-reminders-file', { overwrite });
      if (res && res.success) {
        this.toast(`Successfully imported ${res.count} items!`, 'success');
        await this.loadReminders();
        await this.loadEvents();
        this.renderDashboard();
      }
    } catch (e) {
      this.toast('Failed to import file', 'error');
    }
  },

  // ── Activity Logs ────────────────────────────────────────────────
  async loadLogs() {
    const container = document.getElementById('log-container');
    if (!container) return;
    try {
      const logs = await ipcRenderer.invoke('get-logs');
      if (logs.length === 0) {
        container.innerHTML = '<div class="empty-state">No activity yet. Reminders will appear here when triggered.</div>';
        return;
      }
      container.innerHTML = logs.map(l => {
        const t = new Date(l.triggered_at).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit' });
        const actionLabel = this.getActionLabel(l.action_taken);
        const status = l.status || 'completed';
        const cat = l.reminder_category || 'Health';

        return `<div class="log-entry">
          <span class="log-time">${t}</span>
          <span class="log-name">${this.escHtml(l.reminder_name || 'Reminder')}</span>
          <span class="cat-pill cat-${cat}">${cat}</span>
          <span class="log-action">${actionLabel}</span>
          <span class="log-status-pill log-status-${status}">${status}</span>
        </div>`;
      }).join('');
    } catch (e) {
      container.innerHTML = '<div class="empty-state">Could not load logs</div>';
    }
  },

  // ── Settings Page ────────────────────────────────────────────────
  async loadSettingsPage() {
    await this.loadStartupSetting();
    const defaultSound = await ipcRenderer.invoke('get-setting', 'default_sound');
    if (defaultSound && document.getElementById('setting-default-sound')) {
      document.getElementById('setting-default-sound').value = defaultSound;
    }
  },

  async saveSetting(key, value) {
    await ipcRenderer.invoke('set-setting', { key, value });
    this.toast('Settings saved', 'success');
  },

  // ── Software Updates (GitHub Releases) ───────────────────────────
  async checkForUpdates() {
    const btn = document.getElementById('btn-check-updates');
    const statusText = document.getElementById('update-status-text');
    const resultBox = document.getElementById('update-result-box');
    const progressWrap = document.getElementById('update-progress-wrap');

    if (btn) {
      btn.disabled = true;
      btn.textContent = '⏳ Checking...';
    }
    if (statusText) {
      statusText.innerHTML = `Current version: <strong>v${this.escHtml(State.appVersion)}</strong> — Checking GitHub Releases...`;
    }
    if (progressWrap) progressWrap.style.display = 'none';

    try {
      const res = await ipcRenderer.invoke('check-for-updates');
      State.updateInfo = res;

      if (!res || !res.success) {
        if (statusText) {
          statusText.innerHTML = `Current version: <strong>v${this.escHtml(State.appVersion)}</strong> — <span style="color:var(--red);">Check failed: ${this.escHtml(res?.error || 'Network error')}</span>`;
        }
        if (resultBox) resultBox.style.display = 'none';
        this.toast('Could not check for updates', 'error');
        return;
      }

      if (res.updateAvailable) {
        if (statusText) {
          statusText.innerHTML = `Current version: <strong>v${this.escHtml(res.currentVersion)}</strong> — <span style="color:var(--green); font-weight:600;">🎉 New version v${this.escHtml(res.latestVersion)} is available!</span>`;
        }
        if (resultBox) {
          resultBox.style.display = 'block';
          document.getElementById('update-release-title').textContent = res.releaseName || `Scheduler Bot v${res.latestVersion}`;
          document.getElementById('update-version-badge').textContent = `v${res.latestVersion}`;
          const dateStr = res.publishedAt ? new Date(res.publishedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
          const sizeStr = res.setupSizeMB ? ` • ${res.setupSizeMB} MB` : '';
          document.getElementById('update-release-meta').textContent = `Latest Release${dateStr ? ' • Published ' + dateStr : ''}${sizeStr}`;
          document.getElementById('update-release-notes').textContent = res.releaseNotes || 'Bug fixes, performance improvements, and new features.';
          const dlBtn = document.getElementById('btn-download-update');
          if (dlBtn) {
            dlBtn.disabled = false;
            dlBtn.textContent = res.setupDownloadUrl ? '📥 Download & Install Update' : '📥 Download Latest Release';
            dlBtn.onclick = () => this.downloadAndInstallUpdate();
          }
        }
        this.toast(`New update v${res.latestVersion} available!`, 'success');
      } else {
        if (statusText) {
          statusText.innerHTML = `Current version: <strong>v${this.escHtml(res.currentVersion)}</strong> — <span style="color:var(--green);">✅ You are on the latest version!</span>`;
        }
        if (resultBox) resultBox.style.display = 'none';
        this.toast('You already have the latest version!', 'success');
      }
    } catch (e) {
      console.error('Update check error:', e);
      if (statusText) {
        statusText.innerHTML = `Current version: <strong>v${this.escHtml(State.appVersion)}</strong> — <span style="color:var(--red);">Error checking updates</span>`;
      }
      this.toast('Update check failed: ' + (e.message || e), 'error');
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = '🔄 Check for Updates';
      }
    }
  },

  async downloadAndInstallUpdate() {
    const info = State.updateInfo;
    if (!info || !info.setupDownloadUrl) {
      return this.openReleaseInBrowser();
    }

    const dlBtn = document.getElementById('btn-download-update');
    const progressWrap = document.getElementById('update-progress-wrap');
    const progressFill = document.getElementById('update-progress-fill');
    const progressLabel = document.getElementById('update-progress-label');

    if (dlBtn) {
      dlBtn.disabled = true;
      dlBtn.textContent = '⏳ Downloading...';
    }
    if (progressWrap) progressWrap.style.display = 'block';
    if (progressFill) progressFill.style.width = '5%';
    if (progressLabel) progressLabel.textContent = 'Connecting to GitHub Releases...';

    try {
      const res = await ipcRenderer.invoke('download-update', {
        url: info.setupDownloadUrl,
        fileName: info.setupFileName
      });

      if (res && res.success && res.filePath) {
        State.downloadedUpdatePath = res.filePath;
        if (progressFill) progressFill.style.width = '100%';
        if (progressLabel) progressLabel.textContent = `✅ Downloaded to Downloads folder: ${info.setupFileName}`;
        if (dlBtn) {
          dlBtn.disabled = false;
          dlBtn.textContent = '🚀 Install & Restart Now';
          dlBtn.onclick = () => this.installDownloadedUpdate();
        }
        this.toast('Update downloaded! Click "Install & Restart Now" to update.', 'success');
      } else {
        throw new Error(res?.error || 'Download failed');
      }
    } catch (e) {
      console.error('Download update error:', e);
      if (progressLabel) progressLabel.textContent = '❌ Download error: ' + (e.message || e);
      if (dlBtn) {
        dlBtn.disabled = false;
        dlBtn.textContent = '📥 Retry Download';
      }
      this.toast('Download failed — try Download in Browser', 'error');
    }
  },

  async installDownloadedUpdate() {
    if (!State.downloadedUpdatePath) return;
    this.toast('Launching installer and closing Scheduler Bot...', 'info');
    const res = await ipcRenderer.invoke('install-update', State.downloadedUpdatePath);
    if (!res || !res.success) {
      this.toast('Could not launch installer: ' + (res?.error || 'Unknown error'), 'error');
    }
  },

  openReleaseInBrowser() {
    const url = State.updateInfo?.releaseUrl || 'https://github.com/Nandhuconqueror/scheduler-bot/releases/latest';
    ipcRenderer.invoke('open-external-url', url);
    this.toast('Opening GitHub Releases in browser...', 'info');
  },

  // ── User Profile & Mandatory Onboarding ──────────────────────────
  async loadProfile() {
    try {
      State.profile = await ipcRenderer.invoke('get-profile');
      this.renderProfileUI();
      if (!State.profile || !State.profile.first_name || !State.profile.last_name || !State.profile.role || !State.profile.profile_completed) {
        this.openOnboardingModal();
      }
    } catch (e) {
      console.warn('Error loading profile:', e);
    }
  },

  openOnboardingModal() {
    const overlay = document.getElementById('onboarding-modal-overlay');
    if (overlay) {
      if (State.profile) {
        const fn = document.getElementById('ob-first-name');
        const ln = document.getElementById('ob-last-name');
        const rl = document.getElementById('ob-role');
        if (fn && State.profile.first_name) fn.value = State.profile.first_name;
        if (ln && State.profile.last_name) ln.value = State.profile.last_name;
        if (rl && State.profile.role) rl.value = State.profile.role;
      }
      overlay.classList.add('open');
      setTimeout(() => document.getElementById('ob-first-name')?.focus(), 120);
    }
  },

  async saveOnboardingProfile() {
    const firstName = document.getElementById('ob-first-name')?.value.trim() || '';
    const lastName = document.getElementById('ob-last-name')?.value.trim() || '';
    const role = document.getElementById('ob-role')?.value.trim() || '';

    if (!firstName) { this.toast('Please enter your First Name', 'error'); document.getElementById('ob-first-name')?.focus(); return; }
    if (!lastName) { this.toast('Please enter your Last Name', 'error'); document.getElementById('ob-last-name')?.focus(); return; }
    if (!role) { this.toast('Please enter your Role', 'error'); document.getElementById('ob-role')?.focus(); return; }

    try {
      const existing = State.profile || {};
      State.profile = await ipcRenderer.invoke('save-profile', {
        ...existing,
        first_name: firstName,
        last_name: lastName,
        role
      });
      document.getElementById('onboarding-modal-overlay')?.classList.remove('open');
      this.renderProfileUI();
      this.renderProfilePage();
      this.toast(`Welcome, ${firstName}! Your profile is ready.`, 'success');
    } catch (e) {
      console.error('saveOnboardingProfile error:', e);
      this.toast('Failed to save profile: ' + (e.message || e), 'error');
    }
  },

  renderProfileUI() {
    const p = State.profile;
    const initials = p && p.first_name
      ? `${(p.first_name[0] || '').toUpperCase()}${(p.last_name?.[0] || '').toUpperCase()}`
      : 'U';
    const fullName = p && p.first_name ? `${p.first_name} ${p.last_name || ''}`.trim() : 'Set up Profile';
    const role = p && p.role ? p.role : 'Click to personalize';
    const color = (p && p.avatar_color) || '#0078D4';

    const sbAvatar = document.getElementById('sidebar-avatar');
    const sbName = document.getElementById('sidebar-profile-name');
    const sbRole = document.getElementById('sidebar-profile-role');
    if (sbAvatar) {
      sbAvatar.textContent = initials;
      sbAvatar.style.background = color;
    }
    if (sbName) sbName.textContent = fullName;
    if (sbRole) sbRole.textContent = role;

    const dashName = document.getElementById('dash-user-name');
    const dashRole = document.getElementById('dash-user-role');
    if (dashName) {
      dashName.textContent = (p && p.first_name) ? p.first_name : 'User';
    }
    if (dashRole) {
      if (p && p.role) {
        dashRole.textContent = p.role;
        dashRole.style.display = 'inline-block';
      } else {
        dashRole.style.display = 'none';
      }
    }

    const heroAvatar = document.getElementById('profile-avatar-lg');
    const heroName = document.getElementById('profile-hero-name');
    const heroRole = document.getElementById('profile-hero-role');
    const heroDept = document.getElementById('profile-hero-dept');
    const heroBio = document.getElementById('profile-hero-bio');

    if (heroAvatar) {
      heroAvatar.textContent = initials;
      heroAvatar.style.background = color;
    }
    if (heroName) heroName.textContent = p && p.first_name ? fullName : 'Welcome, User';
    if (heroRole) heroRole.textContent = p && p.role ? p.role : 'Role not set';
    if (heroDept) {
      if (p && p.department) {
        heroDept.textContent = p.department;
        heroDept.style.display = 'inline-block';
      } else {
        heroDept.style.display = 'none';
      }
    }
    if (heroBio) {
      heroBio.textContent = (p && p.bio) ? p.bio : 'Add your bio, work email, and schedule preferences below.';
    }
  },

  renderProfilePage() {
    this.renderProfileUI();
    const p = State.profile || {};
    const setVal = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.value = val || '';
    };
    setVal('prof-first-name', p.first_name || '');
    setVal('prof-last-name', p.last_name || '');
    setVal('prof-role', p.role || '');
    setVal('prof-department', p.department || '');
    setVal('prof-email', p.email || '');
    setVal('prof-phone', p.phone || '');
    setVal('prof-work-hours', p.work_hours || '09:00 - 18:15');
    setVal('prof-bio', p.bio || '');
    this.selectAvatarColor(p.avatar_color || '#0078D4', false);
  },

  selectAvatarColor(color, updatePreview = true) {
    const input = document.getElementById('prof-avatar-color');
    if (input) input.value = color;
    document.querySelectorAll('#avatar-color-picker .color-swatch').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.color === color);
    });
    if (updatePreview) {
      const heroAvatar = document.getElementById('profile-avatar-lg');
      if (heroAvatar) heroAvatar.style.background = color;
    }
  },

  async saveProfileFromPage() {
    const firstName = document.getElementById('prof-first-name')?.value.trim() || '';
    const lastName = document.getElementById('prof-last-name')?.value.trim() || '';
    const role = document.getElementById('prof-role')?.value.trim() || '';

    if (!firstName) { this.toast('First Name is required', 'error'); return; }
    if (!lastName) { this.toast('Last Name is required', 'error'); return; }
    if (!role) { this.toast('Role is required', 'error'); return; }

    const data = {
      first_name: firstName,
      last_name: lastName,
      role,
      department: document.getElementById('prof-department')?.value.trim() || '',
      email: document.getElementById('prof-email')?.value.trim() || '',
      phone: document.getElementById('prof-phone')?.value.trim() || '',
      work_hours: document.getElementById('prof-work-hours')?.value.trim() || '09:00 - 18:15',
      bio: document.getElementById('prof-bio')?.value.trim() || '',
      avatar_color: document.getElementById('prof-avatar-color')?.value || '#0078D4'
    };

    try {
      State.profile = await ipcRenderer.invoke('save-profile', data);
      this.renderProfileUI();
      this.toast('Profile saved successfully! ✅', 'success');
    } catch (e) {
      console.error('Save profile error:', e);
      this.toast('Could not save profile: ' + (e.message || e), 'error');
    }
  },

  // ── Todo List Module ─────────────────────────────────────────────
  async loadTodos() {
    try {
      State.todos = await ipcRenderer.invoke('get-todos') || [];
    } catch (e) {
      console.error('Error loading todos:', e);
      State.todos = [];
    }
    this.updateTodoBadge();
  },

  updateTodoBadge() {
    const pendingCount = State.todos.filter(t => !t.is_completed).length;
    const badge = document.getElementById('badge-todos');
    if (badge) {
      badge.textContent = pendingCount;
      badge.style.display = pendingCount > 0 ? '' : 'none';
    }
    const dashCount = document.getElementById('dashboard-todo-count');
    if (dashCount) {
      dashCount.textContent = `${pendingCount} pending`;
    }
  },

  setTodoFilter(filter) {
    State.todoFilter = filter;
    document.querySelectorAll('#todo-filter-bar .filter-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.todoFilter === filter);
    });
    this.renderTodosPage();
  },

  onTodoSearchChange(val) {
    State.todoSearchQuery = (val || '').toLowerCase().trim();
    this.renderTodosPage();
  },

  _formatTodoDueBadge(dueDate, isCompleted) {
    if (!dueDate) return '';
    const todayStr = this.getLocalDateStr();
    if (dueDate === todayStr) {
      return '<span class="todo-due-tag due-today">📅 Today</span>';
    }
    if (!isCompleted && dueDate < todayStr) {
      return `<span class="todo-due-tag due-overdue">⚠️ Overdue (${dueDate})</span>`;
    }
    const formatted = new Date(dueDate + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
    return `<span class="todo-due-tag">📅 ${formatted}</span>`;
  },

  renderDashboardTodos() {
    const container = document.getElementById('dashboard-todos-list');
    if (!container) return;
    this.updateTodoBadge();

    if (!State.todos || State.todos.length === 0) {
      container.innerHTML = `<div class="bento-todo-dark-empty">No tasks yet. Click <strong>+</strong> below to add a Todo!</div>`;
      return;
    }

    const sorted = [...State.todos].slice(0, 4);
    container.innerHTML = sorted.map(t => {
      const doneClass = t.is_completed ? 'is-done' : '';
      const prioDot = t.priority === 'High' ? '#FF4438' : (t.priority === 'Medium' ? '#FBBF24' : '#34D399');
      return `
        <div class="bento-todo-dark-row ${doneClass}">
          <input type="checkbox" ${t.is_completed ? 'checked' : ''} onchange="App.toggleTodoCompleted(${t.id})" />
          <span class="bento-todo-dark-title" onclick="App.openTodoModal(${t.id})">${this.escHtml(t.title)}</span>
          <span class="bento-prio-dot" style="background:${prioDot};" title="${this.escHtml(t.priority || 'Medium')} Priority"></span>
        </div>
      `;
    }).join('');
  },

  renderTodosPage() {
    const container = document.getElementById('todos-list');
    if (!container) return;

    const total = State.todos.length;
    const completed = State.todos.filter(t => t.is_completed).length;
    const pending = total - completed;

    const elTotal = document.getElementById('todo-stat-total');
    const elPending = document.getElementById('todo-stat-pending');
    const elCompleted = document.getElementById('todo-stat-completed');
    if (elTotal) elTotal.textContent = total;
    if (elPending) elPending.textContent = pending;
    if (elCompleted) elCompleted.textContent = completed;

    let filtered = [...State.todos];
    if (State.todoFilter === 'pending') {
      filtered = filtered.filter(t => !t.is_completed);
    } else if (State.todoFilter === 'completed') {
      filtered = filtered.filter(t => t.is_completed);
    } else if (State.todoFilter === 'High') {
      filtered = filtered.filter(t => t.priority === 'High' && !t.is_completed);
    }

    if (State.todoSearchQuery) {
      filtered = filtered.filter(t =>
        (t.title || '').toLowerCase().includes(State.todoSearchQuery) ||
        (t.description || '').toLowerCase().includes(State.todoSearchQuery) ||
        (t.category || '').toLowerCase().includes(State.todoSearchQuery)
      );
    }

    if (filtered.length === 0) {
      container.innerHTML = `
        <div class="empty-state" style="padding:36px;">
          ${State.todos.length === 0
            ? 'Your Todo List is empty! Click <strong>"+ New Todo"</strong> to create your first task.'
            : 'No tasks match the current filter or search.'}
        </div>
      `;
      return;
    }

    container.innerHTML = filtered.map(t => {
      const doneClass = t.is_completed ? 'todo-done' : '';
      const prioClass = `prio-${(t.priority || 'Medium').toLowerCase()}`;
      const dueTag = this._formatTodoDueBadge(t.due_date, t.is_completed);
      return `
        <div class="todo-item-card ${doneClass} animate-in">
          <label class="todo-check-wrap" title="Mark complete">
            <input type="checkbox" ${t.is_completed ? 'checked' : ''} onchange="App.toggleTodoCompleted(${t.id})" />
          </label>
          <div class="todo-item-content">
            <div class="todo-item-top">
              <span class="todo-item-title">${this.escHtml(t.title)}</span>
              <div class="todo-item-badges">
                <span class="todo-prio-pill ${prioClass}">${this.escHtml(t.priority || 'Medium')}</span>
                <span class="cat-pill cat-${this.escHtml(t.category || 'Work')}">${this.escHtml(t.category || 'Work')}</span>
                ${dueTag}
              </div>
            </div>
            ${t.description ? `<p class="todo-item-desc">${this.escHtml(t.description)}</p>` : ''}
          </div>
          <div class="todo-item-actions">
            <button class="btn-icon" title="Edit Task" onclick="App.openTodoModal(${t.id})">✏️</button>
            <button class="btn-icon danger" title="Delete Task" onclick="App.deleteTodo(${t.id})">🗑</button>
          </div>
        </div>
      `;
    }).join('');
  },

  openTodoModal(id = null) {
    State.editingTodoId = id !== null && id !== undefined ? Number(id) : null;
    const titleEl = document.getElementById('todo-modal-title');
    const form = document.getElementById('todo-form');
    if (!form) return;

    if (State.editingTodoId !== null) {
      const t = State.todos.find(item => Number(item.id) === State.editingTodoId);
      if (!t) return;
      if (titleEl) titleEl.textContent = '✏️ Edit Todo Task';
      document.getElementById('edit-todo-id').value = String(t.id);
      document.getElementById('todo-title').value = t.title || '';
      document.getElementById('todo-description').value = t.description || '';
      document.getElementById('todo-priority').value = t.priority || 'Medium';
      document.getElementById('todo-category').value = t.category || 'Work';
      document.getElementById('todo-due-date').value = t.due_date || '';
    } else {
      if (titleEl) titleEl.textContent = '✅ New Todo Task';
      form.reset();
      document.getElementById('edit-todo-id').value = '';
      document.getElementById('todo-priority').value = 'Medium';
      document.getElementById('todo-category').value = 'Work';
      document.getElementById('todo-due-date').value = this.getLocalDateStr();
    }

    document.getElementById('todo-modal-overlay')?.classList.add('open');
    setTimeout(() => document.getElementById('todo-title')?.focus(), 100);
  },

  closeTodoModal() {
    document.getElementById('todo-modal-overlay')?.classList.remove('open');
    State.editingTodoId = null;
  },

  closeTodoModalOuter(e) {
    if (e.target === document.getElementById('todo-modal-overlay')) {
      this.closeTodoModal();
    }
  },

  async saveTodo() {
    const title = document.getElementById('todo-title').value.trim();
    if (!title) {
      this.toast('Please enter a task title', 'error');
      return;
    }

    const existing = State.editingTodoId !== null
      ? State.todos.find(t => Number(t.id) === State.editingTodoId)
      : null;

    const data = {
      title,
      description: document.getElementById('todo-description').value.trim(),
      priority: document.getElementById('todo-priority').value || 'Medium',
      category: document.getElementById('todo-category').value || 'Work',
      due_date: document.getElementById('todo-due-date').value || '',
      is_completed: existing ? existing.is_completed : 0
    };

    try {
      if (State.editingTodoId !== null) {
        await ipcRenderer.invoke('update-todo', { id: State.editingTodoId, data });
        this.toast('Todo task updated!', 'success');
      } else {
        await ipcRenderer.invoke('create-todo', data);
        this.toast('Todo task added!', 'success');
      }
      this.closeTodoModal();
      await this.loadTodos();
      this.renderTodosPage();
      this.renderDashboard();
    } catch (e) {
      console.error('Save todo error:', e);
      this.toast('Failed to save todo: ' + (e.message || e), 'error');
    }
  },

  async toggleTodoCompleted(id) {
    try {
      const updated = await ipcRenderer.invoke('toggle-todo', Number(id));
      await this.loadTodos();
      this.renderTodosPage();
      this.renderDashboard();
      if (updated && updated.is_completed) {
        this.toast('✅ Task completed!', 'success');
      } else {
        this.toast('Task marked as pending', 'info');
      }
    } catch (e) {
      console.error('Toggle todo error:', e);
      this.toast('Could not update task status', 'error');
    }
  },

  async deleteTodo(id) {
    if (!confirm('Are you sure you want to delete this task?')) return;
    try {
      await ipcRenderer.invoke('delete-todo', Number(id));
      this.toast('Todo deleted', 'info');
      await this.loadTodos();
      this.renderTodosPage();
      this.renderDashboard();
    } catch (e) {
      this.toast('Failed to delete todo', 'error');
    }
  },

  // ── Reminder Modal ───────────────────────────────────────────────
  openReminderModal(id = null) {
    State.editingId = id !== null && id !== undefined ? Number(id) : null;
    const title = document.getElementById('modal-title');
    const form = document.getElementById('reminder-form');

    if (State.editingId !== null) {
      const r = State.reminders.find(r => Number(r.id) === State.editingId);
      if (!r) return;
      title.textContent = 'Edit Reminder Routine';
      document.getElementById('edit-id').value = String(State.editingId);
      document.getElementById('f-name').value = r.name || '';
      document.getElementById('f-description').value = r.description || '';
      document.getElementById('f-category').value = r.category || 'Health';
      document.getElementById('f-tags').value = r.tags || '';
      document.getElementById('f-interval').value = r.interval_minutes || 30;
      document.getElementById('f-start-time').value = r.start_time || '09:00';
      document.getElementById('f-end-time').value = r.end_time || '18:15';
      document.getElementById('f-action').value = r.action || 'notify';
      document.getElementById('f-sound-file').value = r.sound_file || 'chime';
      document.getElementById('f-display-target').value = r.display_target || 'all';
      document.getElementById('f-sound').checked = r.sound_enabled !== 0;
      document.getElementById('f-active').checked = r.active !== 0;
      State.selectedDays = r.days ? String(r.days).split(',').map(Number).filter(n => !isNaN(n)) : [1,2,3,4,5];
    } else {
      title.textContent = 'New Reminder Routine';
      form.reset();
      document.getElementById('edit-id').value = '';
      document.getElementById('f-category').value = 'Health';
      document.getElementById('f-tags').value = '';
      document.getElementById('f-interval').value = 30;
      document.getElementById('f-start-time').value = '09:00';
      document.getElementById('f-end-time').value = '18:15';
      document.getElementById('f-sound-file').value = 'chime';
      document.getElementById('f-display-target').value = 'all';
      document.getElementById('f-sound').checked = true;
      document.getElementById('f-active').checked = true;
      State.selectedDays = [1,2,3,4,5];
    }

    this.renderDayPicker();
    document.getElementById('modal-overlay').classList.add('open');
    setTimeout(() => document.getElementById('f-name').focus(), 100);
  },

  closeReminderModal() {
    document.getElementById('modal-overlay').classList.remove('open');
    State.editingId = null;
    document.getElementById('edit-id').value = '';
  },

  closeModal(e) {
    if (e.target === document.getElementById('modal-overlay')) {
      this.closeReminderModal();
    }
  },

  renderDayPicker() {
    document.querySelectorAll('.day-btn').forEach(btn => {
      const day = parseInt(btn.dataset.day);
      btn.classList.toggle('selected', State.selectedDays.includes(day));
      btn.onclick = () => {
        if (State.selectedDays.includes(day)) {
          if (State.selectedDays.length > 1) State.selectedDays = State.selectedDays.filter(d => d !== day);
        } else {
          State.selectedDays.push(day);
        }
        this.renderDayPicker();
      };
    });
  },

  async saveReminder() {
    const name = document.getElementById('f-name').value.trim();
    if (!name) { this.toast('Please enter a reminder name', 'error'); return; }

    const editIdVal = document.getElementById('edit-id').value;
    const editingId = State.editingId !== null && State.editingId !== undefined
      ? Number(State.editingId)
      : (editIdVal ? Number(editIdVal) : null);

    const existingReminder = editingId !== null ? State.reminders.find(r => Number(r.id) === editingId) : null;

    const days = State.selectedDays && State.selectedDays.length > 0
      ? [...State.selectedDays].sort((a,b) => a - b).join(',')
      : '1,2,3,4,5';

    const data = {
      name,
      description: document.getElementById('f-description').value.trim(),
      category: document.getElementById('f-category').value || 'General',
      tags: document.getElementById('f-tags').value.trim(),
      type: existingReminder?.type || 'custom',
      interval_minutes: parseInt(document.getElementById('f-interval').value) || 30,
      start_time: document.getElementById('f-start-time').value || '09:00',
      end_time: document.getElementById('f-end-time').value || '18:15',
      days,
      action: document.getElementById('f-action').value || 'notify',
      sound_file: document.getElementById('f-sound-file').value || 'chime',
      display_target: document.getElementById('f-display-target').value || 'all',
      sound_enabled: document.getElementById('f-sound').checked ? 1 : 0,
      active: document.getElementById('f-active').checked ? 1 : 0
    };

    try {
      if (editingId !== null) {
        await ipcRenderer.invoke('update-reminder', { id: editingId, data });
        this.toast('Routine updated successfully!', 'success');
      } else {
        await ipcRenderer.invoke('create-reminder', data);
        this.toast('New routine scheduled!', 'success');
      }
      this.closeReminderModal();
      await this.loadReminders();
      this.renderRemindersList();
      this.renderDashboard();
    } catch (e) {
      console.error('Failed to save reminder:', e);
      this.toast('Failed to save reminder: ' + (e.message || e), 'error');
    }
  },

  async toggleReminder(id) {
    try {
      await ipcRenderer.invoke('toggle-reminder', id);
      await this.loadReminders();
      this.renderRemindersList();
      this.renderDashboard();
    } catch (e) {
      this.toast('Failed to toggle reminder', 'error');
    }
  },

  async deleteReminder(id) {
    const r = State.reminders.find(r => Number(r.id) === Number(id));
    if (!confirm(`Delete routine "${r?.name}"?`)) return;
    try {
      await ipcRenderer.invoke('delete-reminder', id);
      this.toast('Routine deleted', 'info');
      await this.loadReminders();
      this.renderRemindersList();
      this.renderDashboard();
    } catch (e) {
      this.toast('Failed to delete', 'error');
    }
  },

  async testReminder(id) {
    this.toast('Triggering test break...', 'info');
    await ipcRenderer.invoke('test-reminder', id);
  },

  // ── Quick System Actions & Workspace Memory ──────────────────────
  async restoreWorkspace() {
    this.toast('Restoring all workspace windows...', 'info');
    const res = await ipcRenderer.invoke('restore-workspace');
    if (res && res.success) {
      this.toast('Workspace layout restored successfully! 🪟', 'success');
    }
    await this.updateWorkspaceStatusUI();
  },

  async minimizeWorkspace() {
    this.toast('Minimizing windows & capturing workspace layout...', 'info');
    await ipcRenderer.invoke('minimize-workspace');
    this.toast('Workspace layout saved! Click Restore anytime to resume. 💾', 'info');
    await this.updateWorkspaceStatusUI();
  },

  async updateWorkspaceStatusUI() {
    try {
      const status = await ipcRenderer.invoke('get-workspace-status');
      const autoRestoreSetting = await ipcRenderer.invoke('get-setting', 'auto_restore_windows');
      const isAuto = autoRestoreSetting !== '0';

      const badge = document.getElementById('workspace-status-badge');
      const stateText = document.getElementById('workspace-state-text');
      const lastTime = document.getElementById('workspace-last-time');
      const autoText = document.getElementById('workspace-auto-text');
      const restoreBtn = document.getElementById('btn-restore-workspace');
      const autoCheckbox = document.getElementById('setting-auto-restore');

      if (autoCheckbox) {
        autoCheckbox.checked = isAuto;
      }

      if (autoText) {
        autoText.textContent = isAuto ? 'Enabled' : 'Manual';
      }

      if (status && status.hasSnapshot) {
        if (badge) {
          badge.className = 'section-badge badge-minimized';
          badge.textContent = '🟡 Windows Minimized • Layout Saved';
        }
        if (stateText) stateText.textContent = 'Windows Minimized';
        if (lastTime) lastTime.textContent = status.minimizedAt || 'Just now';
        if (restoreBtn) {
          restoreBtn.classList.add('pulse-glow');
        }
      } else {
        if (badge) {
          badge.className = 'section-badge badge-ready';
          badge.textContent = '🟢 Ready • Layout Monitored';
        }
        if (stateText) stateText.textContent = 'Ready (Desktop Active)';
        if (lastTime) lastTime.textContent = status?.minimizedAt ? `Previous: ${status.minimizedAt}` : 'None';
        if (restoreBtn) {
          restoreBtn.classList.remove('pulse-glow');
        }
      }
    } catch (e) {
      console.warn('Workspace status update error:', e);
    }
  },

  async minimizeAll() {
    return this.minimizeWorkspace();
  },

  async lockScreen() {
    this.toast('Locking screen in 2 seconds...', 'info');
    setTimeout(async () => {
      await ipcRenderer.invoke('action-lock-screen');
    }, 2000);
  },

  async testWaterBreak() {
    const r = State.reminders.find(r => r.type === 'water_break');
    if (r) await ipcRenderer.invoke('test-reminder', r.id);
    else this.toast('Water break routine not found', 'error');
  },

  // ── IPC Events ───────────────────────────────────────────────────
  listenForEvents() {
    ipcRenderer.on('reminder-triggered', async (_, data) => {
      this.toast(`⏰ ${data.reminder.name} triggered!`, 'info');
      await this.loadReminders();
      this.renderDashboard();
    });

    ipcRenderer.on('event-triggered', async (_, data) => {
      this.toast(`📅 Meeting alert: ${data.event.title}!`, 'info');
      await this.loadEvents();
      this.renderDashboard();
      if (document.getElementById('page-calendar')?.classList.contains('active')) {
        this.renderCalendarView();
      }
    });

    ipcRenderer.on('overlay-dismissed', async (_, data) => {
      if (data.action.startsWith('snooze')) {
        const mins = data.action.replace('snooze', '');
        this.toast(`Snoozed for ${mins} minutes`, 'info');
      } else if (data.action === 'completed' || data.action === 'completed-restore') {
        if (data.restored) {
          this.toast('Great break! Workspace restored automatically 👏🪟', 'success');
        } else {
          this.toast('Great job taking your break! 👏', 'success');
        }
      }
      await this.updateWorkspaceStatusUI();
    });

    ipcRenderer.on('workspace-status-changed', async () => {
      await this.updateWorkspaceStatusUI();
    });

    ipcRenderer.on('theme-changed', (_, theme) => {
      this.setTheme(theme, false);
    });

    ipcRenderer.on('events-updated', async () => {
      await this.loadEvents();
      this.renderCalendarView();
      this.renderDashboard();
    });

    ipcRenderer.on('event-completed', async () => {
      await this.loadEvents();
      this.renderCalendarView();
      this.renderDashboard();
      this.toast('Event completed from alert! ✅', 'success');
    });

    ipcRenderer.on('overlay-theme-changed', (_, theme) => {
      this.setOverlayTheme(theme);
    });

    ipcRenderer.on('lunch-status-changed', (_, status) => {
      this.updateLunchUI(status);
    });

    ipcRenderer.on('update-download-progress', (_, progress) => {
      const fill = document.getElementById('update-progress-fill');
      const label = document.getElementById('update-progress-label');
      if (fill && progress.percent != null) {
        fill.style.width = `${progress.percent}%`;
      }
      if (label && progress.percent != null) {
        label.textContent = `Downloading update... ${progress.percent}% (${progress.downloadedMB} MB / ${progress.totalMB} MB)`;
      }
    });
  },

  // ── Quick Lunch & Away-from-Desk Mode ──────────────────────────
  lunchState: {
    selectedDuration: 45,
    active: false,
    endTime: null,
    countdownTimer: null
  },

  selectLunchDuration(mins) {
    this.lunchState.selectedDuration = mins;
    document.querySelectorAll('.lunch-pill').forEach(pill => {
      pill.classList.toggle('active', parseInt(pill.dataset.mins, 10) === mins);
    });
  },

  async startLunchMode() {
    const mins = this.lunchState.selectedDuration || 45;
    const res = await ipcRenderer.invoke('start-lunch-mode', mins);
    this.toast(`🍱 Enjoy your lunch! Reminders paused for ${mins} minutes.`, 'info');
    this.updateLunchUI(res);
  },

  async stopLunchMode() {
    const res = await ipcRenderer.invoke('stop-lunch-mode');
    this.toast('👋 Welcome back from lunch! Normal routines resumed.', 'success');
    this.updateLunchUI(res);
  },

  async loadLunchStatus() {
    try {
      const res = await ipcRenderer.invoke('get-lunch-status');
      this.updateLunchUI(res);
    } catch (e) {
      console.warn('Load lunch status error:', e);
    }
  },

  updateLunchUI(status) {
    if (!status) return;
    this.lunchState.active = !!status.active;
    this.lunchState.endTime = status.endTime ? new Date(status.endTime) : null;

    const card = document.getElementById('lunch-banner-card');
    const badge = document.getElementById('lunch-status-badge');
    const desc = document.getElementById('lunch-banner-desc');
    const idleControls = document.getElementById('lunch-controls-idle');
    const activeControls = document.getElementById('lunch-controls-active');

    if (this.lunchState.countdownTimer) {
      clearInterval(this.lunchState.countdownTimer);
      this.lunchState.countdownTimer = null;
    }

    if (this.lunchState.active && this.lunchState.endTime) {
      if (card) card.classList.add('active-lunch');
      if (badge) {
        badge.className = 'lunch-status-badge badge-lunch-active';
        badge.textContent = '🍱 Out to Lunch • Breaks Silenced';
      }
      if (desc) {
        desc.textContent = 'All reminder interruptions and overlay alerts are currently paused while you enjoy your meal.';
      }
      if (idleControls) idleControls.style.display = 'none';
      if (activeControls) activeControls.style.display = 'flex';

      const updateCountdown = () => {
        const remainingMs = this.lunchState.endTime.getTime() - Date.now();
        if (remainingMs <= 0) {
          clearInterval(this.lunchState.countdownTimer);
          this.lunchState.countdownTimer = null;
          this.loadLunchStatus();
          return;
        }
        const totalSecs = Math.floor(remainingMs / 1000);
        const mins = Math.floor(totalSecs / 60);
        const secs = totalSecs % 60;
        const countdownEl = document.getElementById('lunch-countdown-text');
        if (countdownEl) {
          countdownEl.textContent = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
        }
      };

      updateCountdown();
      this.lunchState.countdownTimer = setInterval(updateCountdown, 1000);
    } else {
      if (card) card.classList.remove('active-lunch');
      if (badge) {
        badge.className = 'lunch-status-badge badge-idle';
        badge.textContent = '🟢 Ready • Normal Routine';
      }
      if (desc) {
        desc.textContent = 'Going for a meal? Silence all break overlays with 1 click. When your timer concludes, Scheduler Bot automatically welcomes you back with a posture & hydration refresh.';
      }
      if (idleControls) idleControls.style.display = 'flex';
      if (activeControls) activeControls.style.display = 'none';
    }
  },

  // ── Voice Assistant (Offline) ────────────────────────────────────
  voiceState: {
    recognition: null,
    isListening: false,
    initialized: false
  },

  openVoiceAssistant() {
    const modal = document.getElementById('voice-assistant-modal');
    if (modal) {
      modal.style.display = 'flex';
      const input = document.getElementById('voice-text-input');
      if (input) {
        input.value = '';
        setTimeout(() => input.focus(), 150);
      }
    }
    this.initSpeechRecognition();
  },

  closeVoiceAssistant() {
    this.stopSpeechRecognition();
    const modal = document.getElementById('voice-assistant-modal');
    if (modal) modal.style.display = 'none';
  },

  initSpeechRecognition() {
    if (this.voiceState.initialized) return;
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
      try {
        const sr = new SpeechRecognition();
        sr.continuous = false;
        sr.interimResults = false;
        sr.lang = 'en-US';

        sr.onstart = () => {
          this.voiceState.isListening = true;
          this._updateVoiceUI(true, '🎙️ Listening... speak now');
        };

        sr.onresult = (event) => {
          const transcript = event.results[0][0].transcript;
          this.executeVoiceCommand(transcript);
        };

        sr.onerror = (e) => {
          console.warn('Speech recognition error:', e.error);
          this.voiceState.isListening = false;
          this._updateVoiceUI(false, `Recognition error (${e.error}). You can also type commands directly.`);
        };

        sr.onend = () => {
          this.voiceState.isListening = false;
          this._updateVoiceUI(false, 'Click microphone or type a command');
        };

        this.voiceState.recognition = sr;
        this.voiceState.initialized = true;
      } catch (err) {
        console.warn('Could not initialize SpeechRecognition:', err);
      }
    } else {
      this._updateVoiceUI(false, 'Voice commands ready via quick-chips and natural command input.');
    }
  },

  toggleSpeechRecognition() {
    if (this.voiceState.isListening) {
      this.stopSpeechRecognition();
    } else {
      this.startSpeechRecognition();
    }
  },

  startSpeechRecognition() {
    if (!this.voiceState.initialized) this.initSpeechRecognition();
    if (this.voiceState.recognition) {
      try {
        this.voiceState.recognition.start();
      } catch (e) {
        console.warn('SpeechRecognition start failed, restarting:', e);
        try {
          this.voiceState.recognition.stop();
          setTimeout(() => this.voiceState.recognition.start(), 200);
        } catch (err) {}
      }
    } else {
      this.toast('Speech API: Speak using natural chips or type in the box below!', 'info');
      document.getElementById('voice-text-input')?.focus();
    }
  },

  stopSpeechRecognition() {
    if (this.voiceState.recognition && this.voiceState.isListening) {
      try {
        this.voiceState.recognition.stop();
      } catch (e) {}
    }
    this.voiceState.isListening = false;
    this._updateVoiceUI(false, 'Click microphone or type a command');
  },

  _updateVoiceUI(isListening, statusText) {
    const wave = document.getElementById('voice-wave-box');
    const micBtn = document.getElementById('btn-voice-mic');
    const micIcon = document.getElementById('voice-mic-icon');
    const statusEl = document.getElementById('voice-status-text');

    if (wave) wave.classList.toggle('listening', isListening);
    if (micBtn) micBtn.classList.toggle('listening', isListening);
    if (micIcon) micIcon.textContent = isListening ? '🔴' : '🎙️';
    if (statusEl) statusEl.textContent = statusText;
  },

  submitTypedVoiceCommand() {
    const input = document.getElementById('voice-text-input');
    if (!input || !input.value.trim()) return;
    const text = input.value.trim();
    input.value = '';
    this.executeVoiceCommand(text);
  },

  async executeVoiceCommand(transcript) {
    if (!transcript || !transcript.trim()) return;
    this.stopSpeechRecognition();

    const dialogue = document.getElementById('voice-dialogue');
    if (dialogue) {
      // Append user message
      const userMsg = document.createElement('div');
      userMsg.className = 'voice-msg voice-msg-user';
      userMsg.textContent = `🗣️ "${transcript}"`;
      dialogue.appendChild(userMsg);
      dialogue.scrollTop = dialogue.scrollHeight;
    }

    this._updateVoiceUI(false, '⚙️ Processing command...');

    try {
      const res = await ipcRenderer.invoke('process-voice-command', transcript);

      if (dialogue) {
        const botMsg = document.createElement('div');
        botMsg.className = 'voice-msg voice-msg-assistant';
        botMsg.innerHTML = `🤖 ${this.escHtml(res.reply || 'Command executed.')}`;
        dialogue.appendChild(botMsg);
        dialogue.scrollTop = dialogue.scrollHeight;
      }

      this._updateVoiceUI(false, 'Ready for next command');

      // Spoken voice reply (TTS)
      const ttsToggle = document.getElementById('voice-tts-toggle');
      if (ttsToggle && ttsToggle.checked && res.reply) {
        this.speakResponse(res.reply);
      }

      // Live UI synchronizations
      if (res.action === 'read-agenda' || res.action === 'event-created') {
        await this.loadEvents();
        this.renderDashboard();
        if (document.getElementById('page-calendar')?.classList.contains('active')) {
          this.renderCalendarView();
        }
      }
      if (res.action === 'set-theme' && res.theme) {
        this.setTheme(res.theme, false);
      }
      if (res.action === 'set-overlay-theme' && res.theme) {
        this.setOverlayTheme(res.theme);
      }
      if (res.action === 'restore-workspace' || res.action === 'minimize-workspace') {
        await this.updateWorkspaceStatusUI();
      }
    } catch (err) {
      console.error('Execute voice command error:', err);
      this._updateVoiceUI(false, 'Error executing voice command.');
    }
  },

  speakResponse(text) {
    if (!('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      // Remove emojis from speech text for natural voice pronunciation
      const cleanText = text.replace(/[\u{1F300}-\u{1F6FF}|\u{1F900}-\u{1F9FF}|\u{2600}-\u{26FF}|\u{2700}-\u{27BF}]/gu, '');
      const utterance = new SpeechSynthesisUtterance(cleanText);
      utterance.rate = 1.05;
      utterance.pitch = 1.0;
      utterance.lang = 'en-US';
      window.speechSynthesis.speak(utterance);
    } catch (e) {
      console.warn('Speech synthesis error:', e);
    }
  },

  // ── Helpers ──────────────────────────────────────────────────────
  getActionLabel(action) {
    const map = {
      notify: '🔔 Notify',
      minimize_all: '🗗 Minimize All',
      lock_screen: '🔒 Lock Screen'
    };
    return map[action] || action || '🔔 Notify';
  },

  getCategoryEmoji(category) {
    const map = {
      Health: '💧',
      Break: '☕',
      Work: '💼',
      Focus: '⚡',
      Meeting: '📅',
      Personal: '🌱'
    };
    return map[category] || '⏰';
  },

  formatDays(days) {
    if (!days) return '📅 Weekdays';
    const names = { 0: 'Sun', 1: 'Mon', 2: 'Tue', 3: 'Wed', 4: 'Thu', 5: 'Fri', 6: 'Sat' };
    const nums = String(days).split(',').map(Number).sort();
    if (JSON.stringify(nums) === JSON.stringify([1,2,3,4,5])) return '📅 Weekdays';
    if (JSON.stringify(nums) === JSON.stringify([0,1,2,3,4,5,6])) return '📅 Every Day';
    return '📅 ' + nums.map(n => names[n]).join(', ');
  },

  escHtml(str) {
    return String(str || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  },

  toast(msg, type = 'info') {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.className = `toast show ${type}`;
    clearTimeout(el._timer);
    el._timer = setTimeout(() => el.classList.remove('show'), 3200);
  }
};

// Boot
document.addEventListener('DOMContentLoaded', () => App.init());
