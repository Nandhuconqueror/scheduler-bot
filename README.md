# Scheduler Bot

> 🤖 Smart Windows Reminder, Calendar, Todo & Ergonomics Application — Windows 11 Fluent / Microsoft Store Edition

[![Download for Windows](https://img.shields.io/badge/Download-Windows%20Executable%20(.exe)-0078D4?style=for-the-badge&logo=windows&logoColor=white)](https://github.com/Nandhuconqueror/scheduler-bot/releases/latest)
[![Download Installer](https://img.shields.io/badge/Download-Setup%20Installer%20(.exe)-107C41?style=for-the-badge&logo=windows&logoColor=white)](https://github.com/Nandhuconqueror/scheduler-bot/releases/latest/download/Scheduler-Bot-Setup-1.1.0.exe)
[![Download Portable](https://img.shields.io/badge/Download-Portable%20Version%20(.exe)-6B69D6?style=for-the-badge&logo=windows&logoColor=white)](https://github.com/Nandhuconqueror/scheduler-bot/releases/latest/download/Scheduler-Bot-Portable-1.1.0.exe)

---

### 📥 1-Click Download & Install (For Users)

| Edition | Format | Description | Direct Download |
|---|---|---|---|
| **Windows Installer** *(Recommended)* | `.exe` Setup | Standard Windows installer. Automatically creates desktop & Start Menu shortcuts, and configures **Auto-Start on Boot**. | [📥 **Download Scheduler-Bot-Setup.exe**](https://github.com/Nandhuconqueror/scheduler-bot/releases/latest/download/Scheduler-Bot-Setup-1.1.0.exe) |
| **Portable Version** | `.exe` Portable | Standalone single-file executable. Runs instantly without installation (ideal for restricted work PCs). | [📥 **Download Scheduler-Bot-Portable.exe**](https://github.com/Nandhuconqueror/scheduler-bot/releases/latest/download/Scheduler-Bot-Portable-1.1.0.exe) |

> [!TIP]
> 👉 **View all releases and updates:** Visit the [**GitHub Releases Page**](https://github.com/Nandhuconqueror/scheduler-bot/releases) or use **Settings ⚙️ → Check for Updates** inside the app to automatically download and install newer versions.

---

### 🔄 Auto-Start on Windows Boot (Continuous Running)
Scheduler Bot is engineered to run continuously in the background whenever your PC turns on:
- **Starts Automatically on Windows Boot**: Registered with Windows Startup (`--hidden`) to launch silently in the system tray upon login.
- **Continuous Background Monitoring**: Closing the main window (`✕`) minimizes the app to the Windows System Tray so hydration breaks, posture checks, calendar alerts, and timers stay active.
- **Single Instance Guarantee**: Re-opening the app focuses the existing background instance without duplicating timers or database locks.
- **Toggle Anytime**: Enable or disable auto-start anytime under **Settings ⚙️ → Start Automatically with Windows**.

---

A desktop wellness & productivity application built with Electron for Windows that helps employees manage hydration, posture breaks, daily tasks, meeting schedules, and focused work sessions. Styled following the **Windows 11 / Microsoft Store Fluent Design System (WinUI 3)** with Mica surfaces, Acrylic sidebar, Segoe UI Variable typography, ContentDialogs, and Dark/Light theme palettes.

---

## 🎨 Windows 11 / Microsoft Store UI Highlights
- **🪟 Mica & Acrylic Material Design**: Subtle translucency and layered elevation (`#202020` Mica dark base, `#282828` Acrylic sidebar, and `#f3f3f3`/`#f8f8f8` crisp light palette).
- **📌 WinUI 3 Navigation View**: Sidebar navigation with the Windows 11 active indicator pill, live notification badges, and fluent hover states.
- **🖼️ Microsoft Store Hero Banner**: Featured Dashboard cards and Quick Lunch banner styled as clean action showcase banners.
- **💬 ContentDialog Modals with `Esc` Support**: Centered frosted dialogs with smooth animations — press **`Esc`** anytime while creating or editing a Reminder, Event, Todo, or Voice dialog to close it immediately.
- **🎛️ Windows 11 Controls**: Smooth toggle switches, category pills, and filter bars adhering to native Windows 11 Settings conventions.

---

## ✅ Implemented Phases & Features

### Phase 1 — Core Wellness & Automation *(Implemented)*
| Feature | Details |
|---|---|
| **💧 Default Water Break** | Pre-loaded routine: every 30 min, Mon–Fri, 9:00 AM – 6:15 PM |
| **🗗 Minimize All Windows** | Auto-minimizes all open windows when a break triggers |
| **🔒 Lock Screen** | Windows workstation lock as an enforced break action |
| **📊 Dashboard** | Live stats, next reminder countdown, quick actions, Todo widget, Today's Agenda & upcoming breaks |
| **⏰ Reminder Manager** | Full CRUD with custom intervals, active day pickers, daily time windows, and toggle control |
| **🔔 Full-Screen Overlay** | Multi-display screen-saver alert with **Done**, **Snooze (5m / 10m)**, **Dismiss**, and keyboard (`Enter`/`Esc`) support |
| **📋 Activity Log** | Tracks every triggered break with action taken, status, and timestamp |
| **🔔 System Tray** | Minimizes to the Windows notification area with live status & quick menu controls |

### Phase 2 — Themes, Multi-Display, Team Sharing & Analytics *(Implemented)*
| Feature | Details |
|---|---|
| **🎨 Dark & Light Themes** | Instant theme switcher (🌙 Dark / ☀️ Light) via Titlebar & Settings |
| **🔊 Sound Selection & Custom Audio** | Built-in Web Audio chimes (*3-Note Chime*, *Tibetan Bell*, *Zen Gong*, *Gentle Pulse*) + custom `.mp3`/`.wav` file support with live preview |
| **🖥 Multiple Display Support** | Displays synchronized break overlays across all connected monitors or a specific monitor |
| **🏷 Reminder Categories & Tags** | Category badges (`Health`, `Break`, `Work`, `Focus`, `Meeting`, `Personal`) with live search & filtering |
| **💾 Export / Import Settings** | Full backup & restore of reminders, events, todos, and preferences as `.json` |
| **👥 Team Sharing Mode** | Pre-packaged workplace routines (*Developer Ergonomics*, *Standard Office*, *Pomodoro Sprint*) + 1-click bundle export/import |
| **⚡ Run at Windows Startup** | Native Windows startup registration (`--hidden` tray boot) with single-instance lock |
| **📈 Weekly Schedule Reports** | Compliance rate, 7-day daily breakdown bar chart, and category distribution analytics |

### Phase 3 — Calendar & Event Reminder Module *(Implemented)*
| Feature | Details |
|---|---|
| **🗓 Monthly Interactive Calendar** | Monthly grid with previous/next month controls, **Today** highlight/jump, and event indicator dots |
| **🎯 Day Agenda & Event Inspector** | Click any calendar date to view or add scheduled events and meetings for that day |
| **⏰ Automated Event Reminders** | Configurable pre-event alerts: At event time, 5m, 10m, 15m, 30m, 1h, or 1 day before (with Snooze & Done from overlay) |
| **🔗 1-Click Meeting Launch** | Direct **Join Meeting** button for Google Meet, Zoom, Microsoft Teams, and Webex links |
| **📋 All Scheduled Events & Meetings List** | Unified list below the calendar with relative tags (`Today`, `Tomorrow`, `In N days`, `Past`), status filters, test alert trigger, and **Show on Calendar** jump |
| **📊 Dashboard Today's Agenda** | Live agenda section on the main Dashboard with completion toggles and meeting links |

### Phase 4 — Smart Multi-Window Workspace Restoration *(Implemented)*
| Feature | Details |
|---|---|
| **🪟 Workspace Memory Engine** | Preserves open multi-monitor window layout, positions, and state prior to break minimization |
| **🔄 1-Click Instant Flow Resumption** | Restores minimized application windows across displays via native Windows Shell integration |
| **✅ Auto-Restore on Break Complete** | Automatically restores windows when clicking **Done & Restore Windows** on break overlays |
| **⚙️ Configurable Auto-Resume** | Toggle automatic restoration anytime in Settings or trigger manually from Dashboard & System Tray |

### Phase 5 — Custom Overlay Themes & White-Label Branding *(Implemented)*
| Feature | Details |
|---|---|
| **🖼️ 6 Visual Overlay Styles** | *Default (Dark Blue)*, *Minimal (Pure Dark)*, *Space Explorer (Animated Stars)*, *Zen Garden (Falling Petals)*, *Neon Arcade (Scanlines)*, and *Forest Walk (Autumn Leaves)* |
| **👁️ Live Overlay Preview** | 1-click **Preview Selected Theme** button in Settings to test full-screen animations immediately |
| **🏢 Custom Company & Brand Name** | Personalize the brand name shown on overlays and the About section |

### Phase 6 — Natural Voice Assistant — "Hey Scheduler" *(Implemented)*
| Feature | Details |
|---|---|
| **🎙️ Offline Voice Engine** | Local voice assistant modal with quick-command chips, text input, and speech recognition support |
| **🗣️ Natural Voice Commands** | Supports water breaks, lunch mode, today's agenda queries, workspace restoration, window minimization, screen lock, theme switching, and quick meeting creation |
| **🔊 Spoken Voice Replies (TTS)** | Speech synthesis responses and live dialogue transcript inside a waveform HUD |

### Phase 7 — Quick Lunch & "Away-from-Desk" Food Mode *(Implemented)*
| Feature | Details |
|---|---|
| **🍱 1-Click Lunch Timer** | Select **30m / 45m / 60m** to silence all break overlays while stepping away for a meal |
| **💡 Pre-Meal Hydration Tips** | Displays rotating hydration & wellness tips in the Lunch banner |
| **👋 Welcome Back & Posture Check** | Live countdown on Dashboard with **I'm Back Early** control, System Tray toggle, and automatic welcome-back break |

### Phase 8 — Todo List, Dialog Shortcuts & Software Auto-Updater (`v1.1.0`) *(Implemented)*
| Feature | Details |
|---|---|
| **✅ Dedicated Todo List Page** | Create, edit, delete, search, and filter tasks (`All Tasks`, `Pending`, `Completed`, `High Priority`) with summary counters |
| **📊 Dashboard Todo List Widget** | View and check off pending tasks directly on the main Dashboard (`My To-Do List`) with priority & due-date badges |
| **⌨️ `Esc` Key Dialog Closing** | Press `Esc` on any create/edit modal (New Todo, New Event, New Reminder, Voice Assistant) to close it cleanly |
| **🔄 Check for Updates in Settings** | Built-in updater in **Settings ⚙️ → Software Updates** that checks GitHub Releases, displays release notes, downloads the latest `.exe` installer with progress bar, and launches the update |

---

## 🚀 Running or Building from Git Source

### Prerequisites
- **Node.js**: v18.x or higher (v20+ recommended) — [Download Node.js](https://nodejs.org/)
- **OS**: Windows 10 / 11 (Supports single & multi-monitor setups)
- **Git**: Installed on your system — [Download Git](https://git-scm.com/)

### Run Locally
1. **Clone the repository**:
   ```bash
   git clone https://github.com/Nandhuconqueror/scheduler-bot.git
   cd scheduler-bot
   ```
2. **Install dependencies**:
   ```bash
   npm install
   ```
   > [!TIP]
   > If you switch Node/Electron versions and `better-sqlite3` needs rebuilding, run `npm rebuild`.
3. **Start the application**:
   ```bash
   npm start
   ```
   *Or double-click `Start Scheduler Bot.bat` on Windows.*

### Build Windows Installer & Portable `.exe`
```bash
npm run dist
```
Generated installers are placed in `dist/`:
- `dist/Scheduler-Bot-Setup-1.1.0.exe` (NSIS Setup Installer)
- `dist/Scheduler-Bot-Portable-1.1.0.exe` (Portable Executable)

---

## 🗂 Project Architecture

```
Scheduler Bot/
├── .github/
│   └── workflows/
│       └── build-release.yml  ← Automated GitHub Actions build & release workflow
├── src/
│   ├── main.js                ← Electron main process, single-instance lock, auto-start, IPC, tray & GitHub updater
│   ├── database.js            ← SQLite storage (Reminders, Events, Todos, Logs, Settings) & schema migrations
│   ├── scheduler.js           ← Dual scheduling engine for recurring breaks, calendar events & lunch mode
│   ├── systemActions.js       ← Minimize All, workspace restore, screen lock & multi-display HTML overlays
│   ├── voiceAssistant.js      ← Offline natural language command processor ("Hey Scheduler")
│   └── preload.js             ← Electron preload script
├── renderer/
│   ├── index.html             ← Dashboard, Calendar & Events, Todo List, Reminders, Reports, Team Sharing & Settings
│   ├── style.css              ← Windows 11 Fluent Design CSS tokens (Dark/Light themes, cards, modals & responsive grid)
│   └── app.js                 ← UI state, interactive calendar, Todo manager, Web Audio chimes, updater & shortcuts
├── assets/
│   ├── icon.png               ← Application 256x256 icon
│   ├── logo.png               ← Header 128x128 logo
│   └── tray-icon.png          ← 32x32 system tray icon
├── package.json               ← Scripts & electron-builder Windows NSIS/Portable config
└── Start Scheduler Bot.bat    ← Windows quick-launch script
```
