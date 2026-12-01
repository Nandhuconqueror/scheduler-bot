const path = require('path');
const { app } = require('electron');
let Database;
try {
  Database = require('better-sqlite3');
} catch (e) {
  // fallback handled
}

let db = null;

function getDbPath() {
  const userDataPath = app ? app.getPath('userData') : path.join(__dirname, '../data');
  return path.join(userDataPath, 'scheduler_bot.db');
}

function initDB() {
  if (!Database) {
    console.warn('better-sqlite3 not available, using in-memory store');
    return false;
  }
  try {
    db = new Database(getDbPath());

    // Base tables
    db.exec(`
      CREATE TABLE IF NOT EXISTS reminders (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        description TEXT,
        type TEXT DEFAULT 'custom',
        interval_minutes INTEGER,
        start_time TEXT,
        end_time TEXT,
        days TEXT DEFAULT '1,2,3,4,5',
        action TEXT DEFAULT 'notify',
        sound_enabled INTEGER DEFAULT 1,
        active INTEGER DEFAULT 1,
        category TEXT DEFAULT 'Health',
        tags TEXT DEFAULT '',
        sound_file TEXT DEFAULT 'chime',
        display_target TEXT DEFAULT 'all',
        created_at TEXT DEFAULT (datetime('now')),
        updated_at TEXT DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS events (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        description TEXT DEFAULT '',
        event_date TEXT NOT NULL,
        start_time TEXT NOT NULL,
        end_time TEXT DEFAULT '',
        event_type TEXT DEFAULT 'Meeting',
        meeting_link TEXT DEFAULT '',
        reminder_offset INTEGER DEFAULT 15,
        action TEXT DEFAULT 'notify',
        sound_file TEXT DEFAULT 'bell',
        is_completed INTEGER DEFAULT 0,
        reminder_triggered INTEGER DEFAULT 0,
        created_at TEXT DEFAULT (datetime('now')),
        updated_at TEXT DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS reminder_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        reminder_id INTEGER,
        triggered_at TEXT DEFAULT (datetime('now')),
        action_taken TEXT,
        status TEXT DEFAULT 'completed',
        FOREIGN KEY(reminder_id) REFERENCES reminders(id)
      );

      CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT
      );

      CREATE TABLE IF NOT EXISTS todos (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        description TEXT DEFAULT '',
        priority TEXT DEFAULT 'Medium',
        due_date TEXT DEFAULT '',
        category TEXT DEFAULT 'Work',
        is_completed INTEGER DEFAULT 0,
        created_at TEXT DEFAULT (datetime('now')),
        updated_at TEXT DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS user_profile (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        first_name TEXT NOT NULL DEFAULT '',
        last_name TEXT NOT NULL DEFAULT '',
        role TEXT NOT NULL DEFAULT '',
        department TEXT DEFAULT '',
        email TEXT DEFAULT '',
        phone TEXT DEFAULT '',
        work_hours TEXT DEFAULT '09:00 - 18:15',
        bio TEXT DEFAULT '',
        avatar_color TEXT DEFAULT '#0078D4',
        profile_completed INTEGER DEFAULT 0,
        created_at TEXT DEFAULT (datetime('now')),
        updated_at TEXT DEFAULT (datetime('now'))
      );
    `);

    // Schema migrations for existing databases
    migrateSchema();

    // Default water break reminder if not exists
    const existing = db.prepare("SELECT id FROM reminders WHERE type='water_break' LIMIT 1").get();
    if (!existing) {
      db.prepare(`
        INSERT INTO reminders (name, description, type, interval_minutes, start_time, end_time, days, action, sound_enabled, active, category, tags, sound_file, display_target)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        '💧 Water Break',
        'Stay hydrated! Time for a water break.',
        'water_break',
        30,
        '09:00',
        '18:15',
        '1,2,3,4,5',
        'minimize_all',
        1,
        1,
        'Health',
        'hydration,wellness,daily',
        'chime',
        'all'
      );
    }

    // Default sample event for today if no events exist
    const sampleEventCount = db.prepare("SELECT count(*) as cnt FROM events").get();
    if (sampleEventCount && sampleEventCount.cnt === 0) {
      const todayStr = new Date().toISOString().split('T')[0];
      db.prepare(`
        INSERT INTO events (title, description, event_date, start_time, end_time, event_type, meeting_link, reminder_offset, action, sound_file)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        '🚀 Project Sprint Planning & Sync',
        'Review sprint backlog, priorities, and delivery timeline with the engineering team.',
        todayStr,
        '15:00',
        '16:00',
        'Meeting',
        'https://meet.google.com/',
        15,
        'notify',
        'bell'
      );
    }

    // Default settings
    const defaultSettings = {
      theme: 'dark',
      startup_with_windows: '1',
      minimize_to_tray: '1',
      show_notifications: '1',
      default_sound: 'chime',
      default_display: 'all',
      auto_restore_windows: '1',
      overlay_theme: 'default',
      company_name: 'Scheduler Bot',
      brand_accent: ''
    };
    const insertSetting = db.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)');
    for (const [k, v] of Object.entries(defaultSettings)) {
      insertSetting.run(k, v);
    }

    return true;
  } catch (err) {
    console.error('DB init error:', err);
    return false;
  }
}

function migrateSchema() {
  if (!db) return;
  try {
    const reminderCols = db.prepare("PRAGMA table_info(reminders)").all().map(c => c.name);
    if (!reminderCols.includes('category')) {
      db.exec("ALTER TABLE reminders ADD COLUMN category TEXT DEFAULT 'Health'");
    }
    if (!reminderCols.includes('tags')) {
      db.exec("ALTER TABLE reminders ADD COLUMN tags TEXT DEFAULT ''");
    }
    if (!reminderCols.includes('sound_file')) {
      db.exec("ALTER TABLE reminders ADD COLUMN sound_file TEXT DEFAULT 'chime'");
    }
    if (!reminderCols.includes('display_target')) {
      db.exec("ALTER TABLE reminders ADD COLUMN display_target TEXT DEFAULT 'all'");
    }

    const logCols = db.prepare("PRAGMA table_info(reminder_logs)").all().map(c => c.name);
    if (!logCols.includes('status')) {
      db.exec("ALTER TABLE reminder_logs ADD COLUMN status TEXT DEFAULT 'completed'");
    }

    // Ensure events table exists
    db.exec(`
      CREATE TABLE IF NOT EXISTS events (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        description TEXT DEFAULT '',
        event_date TEXT NOT NULL,
        start_time TEXT NOT NULL,
        end_time TEXT DEFAULT '',
        event_type TEXT DEFAULT 'Meeting',
        meeting_link TEXT DEFAULT '',
        reminder_offset INTEGER DEFAULT 15,
        action TEXT DEFAULT 'notify',
        sound_file TEXT DEFAULT 'bell',
        is_completed INTEGER DEFAULT 0,
        reminder_triggered INTEGER DEFAULT 0,
        created_at TEXT DEFAULT (datetime('now')),
        updated_at TEXT DEFAULT (datetime('now'))
      );
    `);

    // Migrate existing events table — add missing columns if needed
    const evCols = db.prepare("PRAGMA table_info(events)").all().map(c => c.name);
    if (!evCols.includes('is_completed')) {
      db.exec("ALTER TABLE events ADD COLUMN is_completed INTEGER DEFAULT 0");
    }
    if (!evCols.includes('reminder_triggered')) {
      db.exec("ALTER TABLE events ADD COLUMN reminder_triggered INTEGER DEFAULT 0");
    }
    if (!evCols.includes('updated_at')) {
      db.exec("ALTER TABLE events ADD COLUMN updated_at TEXT DEFAULT (datetime('now'))");
    }
    if (!evCols.includes('meeting_link')) {
      db.exec("ALTER TABLE events ADD COLUMN meeting_link TEXT DEFAULT ''");
    }
    if (!evCols.includes('reminder_offset')) {
      db.exec("ALTER TABLE events ADD COLUMN reminder_offset INTEGER DEFAULT 15");
    }
    if (!evCols.includes('action')) {
      db.exec("ALTER TABLE events ADD COLUMN action TEXT DEFAULT 'notify'");
    }
    if (!evCols.includes('sound_file')) {
      db.exec("ALTER TABLE events ADD COLUMN sound_file TEXT DEFAULT 'bell'");
    }

    // Ensure todos table exists for existing databases
    db.exec(`
      CREATE TABLE IF NOT EXISTS todos (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        description TEXT DEFAULT '',
        priority TEXT DEFAULT 'Medium',
        due_date TEXT DEFAULT '',
        category TEXT DEFAULT 'Work',
        is_completed INTEGER DEFAULT 0,
        created_at TEXT DEFAULT (datetime('now')),
        updated_at TEXT DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS user_profile (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        first_name TEXT NOT NULL DEFAULT '',
        last_name TEXT NOT NULL DEFAULT '',
        role TEXT NOT NULL DEFAULT '',
        department TEXT DEFAULT '',
        email TEXT DEFAULT '',
        phone TEXT DEFAULT '',
        work_hours TEXT DEFAULT '09:00 - 18:15',
        bio TEXT DEFAULT '',
        avatar_color TEXT DEFAULT '#0078D4',
        profile_completed INTEGER DEFAULT 0,
        created_at TEXT DEFAULT (datetime('now')),
        updated_at TEXT DEFAULT (datetime('now'))
      );
    `);
  } catch (e) {
    console.warn('Migration warning:', e.message);
  }
}

// ─── Reminders CRUD ───────────────────────────────────────────────
function getAllReminders() {
  if (!db) return getFallbackReminders();
  return db.prepare('SELECT * FROM reminders ORDER BY active DESC, id ASC').all();
}

function getReminderById(id) {
  if (!db) return null;
  return db.prepare('SELECT * FROM reminders WHERE id = ?').get(id);
}

function createReminder(data) {
  if (!db) return null;
  const stmt = db.prepare(`
    INSERT INTO reminders (
      name, description, type, interval_minutes, start_time, end_time, days,
      action, sound_enabled, active, category, tags, sound_file, display_target
    )
    VALUES (
      @name, @description, @type, @interval_minutes, @start_time, @end_time, @days,
      @action, @sound_enabled, @active, @category, @tags, @sound_file, @display_target
    )
  `);
  const result = stmt.run({
    name: data.name,
    description: data.description || '',
    type: data.type || 'custom',
    interval_minutes: Number(data.interval_minutes) || 30,
    start_time: data.start_time || '09:00',
    end_time: data.end_time || '18:15',
    days: data.days || '1,2,3,4,5',
    action: data.action || 'notify',
    sound_enabled: data.sound_enabled ? 1 : 0,
    active: data.active ? 1 : 0,
    category: data.category || 'General',
    tags: data.tags || '',
    sound_file: data.sound_file || 'chime',
    display_target: data.display_target || 'all'
  });
  return getReminderById(result.lastInsertRowid);
}

function updateReminder(id, data) {
  if (!db) return null;
  const numId = Number(id);
  const stmt = db.prepare(`
    UPDATE reminders SET
      name = @name,
      description = @description,
      interval_minutes = @interval_minutes,
      start_time = @start_time,
      end_time = @end_time,
      days = @days,
      action = @action,
      sound_enabled = @sound_enabled,
      active = @active,
      category = @category,
      tags = @tags,
      sound_file = @sound_file,
      display_target = @display_target,
      updated_at = datetime('now')
    WHERE id = @id
  `);
  stmt.run({
    name: data.name,
    description: data.description || '',
    interval_minutes: Number(data.interval_minutes) || 30,
    start_time: data.start_time || '09:00',
    end_time: data.end_time || '18:15',
    days: data.days || '1,2,3,4,5',
    action: data.action || 'notify',
    sound_enabled: data.sound_enabled ? 1 : 0,
    active: data.active ? 1 : 0,
    category: data.category || 'General',
    tags: data.tags || '',
    sound_file: data.sound_file || 'chime',
    display_target: data.display_target || 'all',
    id: numId
  });
  return getReminderById(numId);
}

function deleteReminder(id) {
  if (!db) return false;
  db.prepare('DELETE FROM reminder_logs WHERE reminder_id = ?').run(id);
  db.prepare('DELETE FROM reminders WHERE id = ?').run(id);
  return true;
}

function toggleReminder(id) {
  if (!db) return null;
  const r = getReminderById(id);
  if (!r) return null;
  db.prepare(`UPDATE reminders SET active = ?, updated_at = datetime('now') WHERE id = ?`).run(r.active ? 0 : 1, id);
  return getReminderById(id);
}

// ─── Events & Calendar CRUD ───────────────────────────────────────
function getAllEvents() {
  if (!db) return [];
  return db.prepare('SELECT * FROM events ORDER BY event_date ASC, start_time ASC').all();
}

function getEventById(id) {
  if (!db) return null;
  return db.prepare('SELECT * FROM events WHERE id = ?').get(id);
}

function getEventsForDate(dateStr) {
  if (!db) return [];
  return db.prepare('SELECT * FROM events WHERE event_date = ? ORDER BY start_time ASC').all(dateStr);
}

function getTodayEvents() {
  if (!db) return [];
  const todayStr = new Date().toISOString().split('T')[0];
  return db.prepare('SELECT * FROM events WHERE event_date = ? ORDER BY start_time ASC').all(todayStr);
}

function getUpcomingEvents(limit = 6) {
  if (!db) return [];
  const todayStr = new Date().toISOString().split('T')[0];
  return db.prepare(`
    SELECT * FROM events
    WHERE event_date >= ? AND is_completed = 0
    ORDER BY event_date ASC, start_time ASC
    LIMIT ?
  `).all(todayStr, limit);
}

function createEvent(data) {
  if (!db) return null;
  const stmt = db.prepare(`
    INSERT INTO events (
      title, description, event_date, start_time, end_time, event_type,
      meeting_link, reminder_offset, action, sound_file, is_completed, reminder_triggered
    ) VALUES (
      @title, @description, @event_date, @start_time, @end_time, @event_type,
      @meeting_link, @reminder_offset, @action, @sound_file, 0, 0
    )
  `);
  const res = stmt.run({
    title: data.title,
    description: data.description || '',
    event_date: data.event_date,
    start_time: data.start_time,
    end_time: data.end_time || '',
    event_type: data.event_type || 'Meeting',
    meeting_link: data.meeting_link || '',
    reminder_offset: Number(data.reminder_offset) !== undefined ? Number(data.reminder_offset) : 15,
    action: data.action || 'notify',
    sound_file: data.sound_file || 'bell'
  });
  return getEventById(res.lastInsertRowid);
}

function updateEvent(id, data) {
  if (!db) return null;
  const numId = Number(id);
  const stmt = db.prepare(`
    UPDATE events SET
      title = @title,
      description = @description,
      event_date = @event_date,
      start_time = @start_time,
      end_time = @end_time,
      event_type = @event_type,
      meeting_link = @meeting_link,
      reminder_offset = @reminder_offset,
      action = @action,
      sound_file = @sound_file,
      is_completed = @is_completed,
      updated_at = datetime('now')
    WHERE id = @id
  `);
  stmt.run({
    title: data.title,
    description: data.description || '',
    event_date: data.event_date,
    start_time: data.start_time,
    end_time: data.end_time || '',
    event_type: data.event_type || 'Meeting',
    meeting_link: data.meeting_link || '',
    reminder_offset: Number(data.reminder_offset) !== undefined ? Number(data.reminder_offset) : 15,
    action: data.action || 'notify',
    sound_file: data.sound_file || 'bell',
    is_completed: data.is_completed ? 1 : 0,
    id: numId
  });
  return getEventById(numId);
}

function deleteEvent(id) {
  if (!db) return false;
  db.prepare('DELETE FROM events WHERE id = ?').run(Number(id));
  return true;
}

function toggleEventCompleted(id) {
  if (!db) return null;
  const numId = Number(id);
  if (!numId || isNaN(numId)) return null;
  const ev = getEventById(numId);
  if (!ev) return null;
  const nextVal = ev.is_completed ? 0 : 1;
  try {
    db.prepare(`UPDATE events SET is_completed = ?, updated_at = datetime('now') WHERE id = ?`).run(nextVal, numId);
  } catch (e) {
    // Fallback if updated_at column doesn't exist yet
    db.prepare('UPDATE events SET is_completed = ? WHERE id = ?').run(nextVal, numId);
  }
  return getEventById(numId);
}

function markEventReminderTriggered(id) {
  if (!db) return;
  db.prepare(`UPDATE events SET reminder_triggered = 1, updated_at = datetime('now') WHERE id = ?`).run(Number(id));
}

// ─── Todos CRUD ───────────────────────────────────────────────────
function getAllTodos() {
  if (!db) return [];
  return db.prepare(`
    SELECT * FROM todos
    ORDER BY is_completed ASC,
      CASE priority WHEN 'High' THEN 1 WHEN 'Medium' THEN 2 ELSE 3 END ASC,
      CASE WHEN due_date = '' OR due_date IS NULL THEN 1 ELSE 0 END ASC,
      due_date ASC,
      id DESC
  `).all();
}

function getTodoById(id) {
  if (!db) return null;
  return db.prepare('SELECT * FROM todos WHERE id = ?').get(Number(id));
}

function createTodo(data) {
  if (!db) return null;
  const stmt = db.prepare(`
    INSERT INTO todos (title, description, priority, due_date, category, is_completed)
    VALUES (@title, @description, @priority, @due_date, @category, @is_completed)
  `);
  const result = stmt.run({
    title: data.title,
    description: data.description || '',
    priority: data.priority || 'Medium',
    due_date: data.due_date || '',
    category: data.category || 'Work',
    is_completed: data.is_completed ? 1 : 0
  });
  return getTodoById(result.lastInsertRowid);
}

function updateTodo(id, data) {
  if (!db) return null;
  const numId = Number(id);
  db.prepare(`
    UPDATE todos SET
      title = @title,
      description = @description,
      priority = @priority,
      due_date = @due_date,
      category = @category,
      is_completed = @is_completed,
      updated_at = datetime('now')
    WHERE id = @id
  `).run({
    title: data.title,
    description: data.description || '',
    priority: data.priority || 'Medium',
    due_date: data.due_date || '',
    category: data.category || 'Work',
    is_completed: data.is_completed ? 1 : 0,
    id: numId
  });
  return getTodoById(numId);
}

function toggleTodoCompleted(id) {
  if (!db) return null;
  const numId = Number(id);
  if (!numId || isNaN(numId)) return null;
  const todo = getTodoById(numId);
  if (!todo) return null;
  const nextVal = todo.is_completed ? 0 : 1;
  db.prepare(`UPDATE todos SET is_completed = ?, updated_at = datetime('now') WHERE id = ?`).run(nextVal, numId);
  return getTodoById(numId);
}

function deleteTodo(id) {
  if (!db) return false;
  db.prepare('DELETE FROM todos WHERE id = ?').run(Number(id));
  return true;
}

// ─── Logs & Reports ───────────────────────────────────────────────
function logReminderTrigger(reminderId, actionTaken, status = 'completed') {
  if (!db) return;
  db.prepare('INSERT INTO reminder_logs (reminder_id, action_taken, status) VALUES (?, ?, ?)').run(reminderId, actionTaken, status);
}

function updateLastLogStatus(reminderId, status) {
  if (!db) return;
  const last = db.prepare('SELECT id FROM reminder_logs WHERE reminder_id = ? ORDER BY id DESC LIMIT 1').get(reminderId);
  if (last) {
    db.prepare('UPDATE reminder_logs SET status = ? WHERE id = ?').run(status, last.id);
  }
}

function getRecentLogs(limit = 50) {
  if (!db) return [];
  return db.prepare(`
    SELECT rl.*, r.name as reminder_name, r.category as reminder_category
    FROM reminder_logs rl
    LEFT JOIN reminders r ON rl.reminder_id = r.id
    ORDER BY rl.triggered_at DESC
    LIMIT ?
  `).all(limit);
}

function getWeeklyReport() {
  if (!db) return { dailyStats: [], summary: {} };

  const logs = db.prepare(`
    SELECT
      date(triggered_at) as log_date,
      count(*) as total_triggers,
      sum(case when status = 'completed' then 1 else 0 end) as completed_count,
      sum(case when status = 'snoozed' then 1 else 0 end) as snoozed_count,
      sum(case when status = 'dismissed' then 1 else 0 end) as dismissed_count
    FROM reminder_logs
    WHERE triggered_at >= datetime('now', '-7 days')
    GROUP BY date(triggered_at)
    ORDER BY log_date ASC
  `).all();

  const categoryBreakdown = db.prepare(`
    SELECT
      coalesce(r.category, 'General') as category,
      count(*) as count
    FROM reminder_logs rl
    LEFT JOIN reminders r ON rl.reminder_id = r.id
    WHERE rl.triggered_at >= datetime('now', '-7 days')
    GROUP BY coalesce(r.category, 'General')
  `).all();

  const totalCompleted = logs.reduce((acc, row) => acc + (row.completed_count || 0), 0);
  const totalSnoozed = logs.reduce((acc, row) => acc + (row.snoozed_count || 0), 0);
  const totalTriggers = logs.reduce((acc, row) => acc + (row.total_triggers || 0), 0);
  const complianceRate = totalTriggers > 0 ? Math.round((totalCompleted / totalTriggers) * 100) : 100;

  return {
    dailyStats: logs,
    categoryBreakdown,
    summary: {
      totalCompleted,
      totalSnoozed,
      totalTriggers,
      complianceRate
    }
  };
}

function getSetting(key) {
  if (!db) return null;
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key);
  return row ? row.value : null;
}

function setSetting(key, value) {
  if (!db) return;
  db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)').run(key, String(value));
}

// ─── Export / Import ──────────────────────────────────────────────
function exportData() {
  if (!db) return null;
  const reminders = db.prepare('SELECT * FROM reminders').all();
  const events = db.prepare('SELECT * FROM events').all();
  const todos = db.prepare('SELECT * FROM todos').all();
  const settings = db.prepare('SELECT * FROM settings').all();
  return {
    version: '1.1.0',
    exported_at: new Date().toISOString(),
    reminders,
    events,
    todos,
    settings
  };
}

function importData(data, overwrite = false) {
  if (!db || !data) return { success: false, count: 0 };

  if (overwrite) {
    db.prepare("DELETE FROM reminder_logs").run();
    db.prepare("DELETE FROM reminders").run();
    db.prepare("DELETE FROM events").run();
    db.prepare("DELETE FROM todos").run();
  }

  let count = 0;
  if (Array.isArray(data.reminders)) {
    const insertStmt = db.prepare(`
      INSERT INTO reminders (
        name, description, type, interval_minutes, start_time, end_time, days,
        action, sound_enabled, active, category, tags, sound_file, display_target
      ) VALUES (
        @name, @description, @type, @interval_minutes, @start_time, @end_time, @days,
        @action, @sound_enabled, @active, @category, @tags, @sound_file, @display_target
      )
    `);

    for (const r of data.reminders) {
      if (!overwrite) {
        const exists = db.prepare('SELECT id FROM reminders WHERE name = ?').get(r.name);
        if (exists) continue;
      }
      insertStmt.run({
        name: r.name,
        description: r.description || '',
        type: r.type || 'custom',
        interval_minutes: Number(r.interval_minutes) || 30,
        start_time: r.start_time || '09:00',
        end_time: r.end_time || '18:15',
        days: r.days || '1,2,3,4,5',
        action: r.action || 'notify',
        sound_enabled: r.sound_enabled ? 1 : 0,
        active: r.active ? 1 : 0,
        category: r.category || 'General',
        tags: r.tags || '',
        sound_file: r.sound_file || 'chime',
        display_target: r.display_target || 'all'
      });
      count++;
    }
  }

  if (Array.isArray(data.events)) {
    for (const ev of data.events) {
      createEvent(ev);
      count++;
    }
  }

  if (Array.isArray(data.todos)) {
    for (const t of data.todos) {
      createTodo(t);
      count++;
    }
  }

  return { success: true, count };
}

// ─── Team Templates ───────────────────────────────────────────────
const TEAM_TEMPLATES = [
  {
    id: 'developer_ergonomics',
    title: '💻 Software Engineer & Developer Routine',
    description: 'Designed for coders: frequent 20-20-20 eye breaks, posture realignment, and hydration.',
    reminders: [
      { name: '💧 Water Break', description: 'Drink a glass of water', interval_minutes: 30, start_time: '09:00', end_time: '18:30', days: '1,2,3,4,5', action: 'minimize_all', category: 'Health', tags: 'hydration,ergonomics', sound_file: 'chime' },
      { name: '👀 20-20-20 Eye Rest', description: 'Look at something 20 feet away for 20 seconds', interval_minutes: 20, start_time: '09:30', end_time: '18:00', days: '1,2,3,4,5', action: 'notify', category: 'Health', tags: 'eyes,strain-relief', sound_file: 'gentle' },
      { name: '🧘 Posture & Stand Up', description: 'Stand up, stretch your shoulders and neck', interval_minutes: 60, start_time: '10:00', end_time: '18:00', days: '1,2,3,4,5', action: 'notify', category: 'Break', tags: 'posture,stretch', sound_file: 'bell' },
      { name: '🍱 Lunch & Walk', description: 'Step away from screen for lunch break', interval_minutes: 240, start_time: '13:00', end_time: '14:00', days: '1,2,3,4,5', action: 'lock_screen', category: 'Break', tags: 'lunch,walk', sound_file: 'zen' }
    ]
  },
  {
    id: 'standard_office',
    title: '🏢 Standard Office Routine',
    description: 'Balanced workplace routine for general office, admin, and management teams.',
    reminders: [
      { name: '💧 Water Break', description: 'Hydration check', interval_minutes: 30, start_time: '09:00', end_time: '18:15', days: '1,2,3,4,5', action: 'minimize_all', category: 'Health', tags: 'hydration,focus', sound_file: 'chime' },
      { name: '☕ Afternoon Coffee/Tea Break', description: 'Short mental reset', interval_minutes: 180, start_time: '15:30', end_time: '16:00', days: '1,2,3,4,5', action: 'notify', category: 'Break', tags: 'tea,reset', sound_file: 'bell' },
      { name: '📝 Daily Wrap-up & Tomorrow Planning', description: 'Review tasks and prepare for tomorrow', interval_minutes: 480, start_time: '18:00', end_time: '18:15', days: '1,2,3,4,5', action: 'notify', category: 'Work', tags: 'planning,review', sound_file: 'zen' }
    ]
  },
  {
    id: 'pomodoro_sprint',
    title: '🍅 High-Focus Pomodoro Sprint',
    description: '25 min deep work sprints with 5 min break cycles for peak productivity.',
    reminders: [
      { name: '⚡ Pomodoro 5-Min Rest', description: 'Step away from work! Relax your mind.', interval_minutes: 30, start_time: '09:00', end_time: '17:30', days: '1,2,3,4,5', action: 'minimize_all', category: 'Focus', tags: 'pomodoro,sprint', sound_file: 'chime' },
      { name: '💧 Water Refill', description: 'Refill your water bottle', interval_minutes: 60, start_time: '09:30', end_time: '17:30', days: '1,2,3,4,5', action: 'notify', category: 'Health', tags: 'water,pomodoro', sound_file: 'gentle' }
    ]
  }
];

function getTeamTemplates() {
  return TEAM_TEMPLATES;
}

function applyTeamTemplate(templateId, overwrite = false) {
  const t = TEAM_TEMPLATES.find(tmpl => tmpl.id === templateId);
  if (!t) return { success: false, count: 0 };
  return importData({ reminders: t.reminders }, overwrite);
}

function getFallbackReminders() {
  return [{
    id: 1, name: '💧 Water Break', description: 'Stay hydrated!',
    type: 'water_break', interval_minutes: 30, start_time: '09:00',
    end_time: '18:15', days: '1,2,3,4,5', action: 'minimize_all',
    sound_enabled: 1, active: 1, category: 'Health', tags: 'hydration',
    sound_file: 'chime', display_target: 'all', created_at: new Date().toISOString()
  }];
}

// ─── User Profile CRUD ────────────────────────────────────────────
function getUserProfile() {
  if (!db) return null;
  const row = db.prepare('SELECT * FROM user_profile WHERE id = 1').get();
  return row || null;
}

function saveUserProfile(data) {
  if (!db || !data) return null;
  const firstName = String(data.first_name || '').trim();
  const lastName = String(data.last_name || '').trim();
  const role = String(data.role || '').trim();
  const isCompleted = (firstName && lastName && role) ? 1 : 0;

  db.prepare(`
    INSERT INTO user_profile (
      id, first_name, last_name, role, department, email, phone, work_hours, bio, avatar_color, profile_completed, updated_at
    ) VALUES (
      1, @first_name, @last_name, @role, @department, @email, @phone, @work_hours, @bio, @avatar_color, @profile_completed, datetime('now')
    )
    ON CONFLICT(id) DO UPDATE SET
      first_name = @first_name,
      last_name = @last_name,
      role = @role,
      department = @department,
      email = @email,
      phone = @phone,
      work_hours = @work_hours,
      bio = @bio,
      avatar_color = @avatar_color,
      profile_completed = @profile_completed,
      updated_at = datetime('now')
  `).run({
    first_name: firstName,
    last_name: lastName,
    role,
    department: String(data.department || '').trim(),
    email: String(data.email || '').trim(),
    phone: String(data.phone || '').trim(),
    work_hours: String(data.work_hours || '09:00 - 18:15').trim(),
    bio: String(data.bio || '').trim(),
    avatar_color: String(data.avatar_color || '#0078D4').trim(),
    profile_completed: isCompleted
  });

  return getUserProfile();
}

module.exports = {
  initDB, getAllReminders, getReminderById, createReminder, updateReminder,
  deleteReminder, toggleReminder, getAllEvents, getEventById, getEventsForDate,
  getTodayEvents, getUpcomingEvents, createEvent, updateEvent, deleteEvent,
  toggleEventCompleted, markEventReminderTriggered,
  getAllTodos, getTodoById, createTodo, updateTodo, toggleTodoCompleted, deleteTodo,
  getUserProfile, saveUserProfile,
  logReminderTrigger, updateLastLogStatus, getRecentLogs, getWeeklyReport,
  getSetting, setSetting, exportData, importData, getTeamTemplates, applyTeamTemplate
};
