# Scheduler Bot

> 🤖 Smart Windows Reminder, Calendar & Ergonomics Application — Windows 11 Fluent / Microsoft Store Edition

[![Download for Windows](https://img.shields.io/badge/Download-Windows%20Executable%20(.exe)-0078D4?style=for-the-badge&logo=windows&logoColor=white)](https://github.com/Nandhuconqueror/scheduler-bot/releases/latest)
[![Download Installer](https://img.shields.io/badge/Download-Setup%20Installer%20(.exe)-107C41?style=for-the-badge&logo=windows&logoColor=white)](https://github.com/Nandhuconqueror/scheduler-bot/releases/latest/download/Scheduler-Bot-Setup-1.1.0.exe)
[![Download Portable](https://img.shields.io/badge/Download-Portable%20Version%20(.exe)-6B69D6?style=for-the-badge&logo=windows&logoColor=white)](https://github.com/Nandhuconqueror/scheduler-bot/releases/latest/download/Scheduler-Bot-Portable-1.1.0.exe)

---

### 📥 1-Click Download & Install (For Users)

| Edition | Format | Description | Direct Download |
|---|---|---|---|
| **Windows Installer** *(Recommended)* | `.exe` Setup | Standard Windows installer. Automatically creates desktop & Start Menu shortcuts, and sets up **Auto-Start on Boot**. | [📥 **Download Scheduler-Bot-Setup.exe**](https://github.com/Nandhuconqueror/scheduler-bot/releases/latest/download/Scheduler-Bot-Setup-1.1.0.exe) |
| **Portable Version** | `.exe` Portable | Standalone single-file executable. Runs instantly without installation (great for work PCs). | [📥 **Download Scheduler-Bot-Portable.exe**](https://github.com/Nandhuconqueror/scheduler-bot/releases/latest/download/Scheduler-Bot-Portable-1.1.0.exe) |

> [!TIP]
> 👉 **View all builds and updates:** Visit the [**GitHub Releases Page**](https://github.com/Nandhuconqueror/scheduler-bot/releases) to view changelogs and download specific versions.

---

### 🔄 Auto-Start on Windows Boot (Continuous Running)
Scheduler Bot is designed to keep running silently in the background whenever your system turns on:
- **Starts Automatically on Windows Boot**: Automatically registered with Windows Startup to run silently in the system tray when your PC boots up.
- **Continuous Background Monitoring**: Closing the main window (`✕`) hides it to the Windows System Tray so your water breaks, posture reminders, and calendar alerts continue uninterrupted.
- **Single Instance Guarantee**: Launching the app multiple times restores the existing background instance without duplicating timers or database locks.
- **Toggle Anytime**: You can toggle this behavior anytime under **Settings ⚙️ → Run at Windows Startup**.

---

A high-performance desktop application built with Electron for Windows that helps employees maintain physical wellness, hydration, posture, meeting schedules, and focused work cycles. Designed strictly following the **Windows 11 / Microsoft Store Fluent Design System (WinUI 3)** with Mica surfaces, Acrylic sidebar, Segoe UI Variable typography, ContentDialogs, and elegant dark/light theme palettes.

---

## 🎨 Windows 11 / Microsoft Store UI Redesign Highlights
- **🪟 Mica & Acrylic Material Design**: Authentic Windows 11 depth, subtle translucency, and soft borders (`#202020` Mica dark base, `#282828` Acrylic sidebar, and `#f3f3f3`/`#f8f8f8` crisp light palette).
- **📌 WinUI 3 Navigation View**: Sidebar navigation featuring the signature Windows 11 active indicator pill (`.nav-item.active::before`), icon alignment, and fluent hover physics.
- **🖼️ Microsoft Store Hero Banner**: Dashboard featured cards and Lunch Mode banner styled as high-impact Microsoft Store showcase banners with clean typography and action pills.
- **📊 Fluent Metrics & Command Cards**: Rounded cards (`8px`/`12px` border-radius) with subtle 1px border highlights, gentle elevation shadows, and hover elevation transitions.
- **💬 ContentDialog Modals**: Floating centered dialogs with backdrop blur (`16px`), smooth pop-in animations (`dialogPop`), clean form fields, and unified action footers.
- **🎛️ Windows 11 Toggle Switches**: Smooth toggle switches adhering to native Windows 11 Settings app specifications.

---

## 🚀 Quick Start & Installation

### Prerequisites
- **Node.js**: v18.x or higher (v20+ recommended) — [Download Node.js](https://nodejs.org/)
- **OS**: Windows 10 / 11 (Supports multi-monitor configurations)
- **Git**: Installed on your system — [Download Git](https://git-scm.com/)

### Running from Git Source on Any System

1. **Clone the repository**:
   ```bash
   git clone https://github.com/Nandhuconqueror/scheduler-bot.git
   cd scheduler-bot
   ```

2. **Install project dependencies**:
   ```bash
   npm install
   ```

   > [!TIP]
   > `better-sqlite3` comes with pre-compiled binaries for Electron 28. If you change Node/Electron versions, run:
   > ```bash
   > npm rebuild
   > ```

3. **Run the Application**:
   ```bash
   npm start
   ```
   *On Windows, you can also simply double-click the included `Start Scheduler Bot.bat` launcher.*

---

## ✨ Features Matrix

### ✅ Core Wellness & Automation
| Feature | Details |
|---|---|
| **💧 Default Water Break** | Pre-loaded routine: every 30 min, Mon–Fri, 9:00 AM – 6:15 PM |
| **🗗 Minimize All Windows** | Auto-minimizes all open windows when reminder triggers |
| **🔒 Lock Screen** | Windows workstation lock as an enforced break action |
| **📊 Dashboard** | Live stats, next reminder countdown, quick actions, Todo widget & upcoming list |
| **⏰ Reminder Manager** | Full CRUD with intervals, daily active windows, and toggle control |
| **🔔 Full-Screen Overlay** | Screen-saver overlay with Done / Snooze (5m/10m) actions |
| **📋 Activity Log** | Tracks every triggered break with action and timestamp |
| **🔔 System Tray** | Minimizes to system notification area with right-click status menu |

### 🚀 Themes, Multi-Display & Analytics
| Feature | Details |
|---|---|
| **🎨 Dark & Light Themes** | Instant theme switcher (🌙 Dark / ☀️ Light) via Titlebar & Settings |
| **🔊 Sound Selection & Audio** | Built-in synthesizer chimes (3-Note Chime, Harmonic Bell, Zen Gong, Gentle Pulse) + Custom audio files (`.mp3`, `.wav`) with live audio preview |
| **🖥 Multiple Display Support** | Display reminder overlays across all connected monitors simultaneously with synchronized dismissal |
| **🏷 Reminder Categories & Tags** | Tagging & category organization (`Health`, `Break`, `Work`, `Focus`, `Meeting`, `Personal`) with live search |
| **💾 Export / Import Settings** | Full backup & restore of routines, events, todos, and preferences to JSON |
| **👥 Team Sharing Mode** | Pre-packaged team templates (Developer Ergonomics, Standard Office, Pomodoro Sprint) + 1-click bundle sharing |
| **⚡ Run at Windows Startup** | Native Windows startup registration via Electron `app.setLoginItemSettings` |
| **📈 Weekly Schedule Reports** | Comprehensive compliance analytics, daily bar charts, and breakdown by category |
| **🔄 Check for Updates** | Built-in updater in Settings that checks GitHub Releases and downloads/installs newer `.exe` updates |

### ✅ Smart Todo List
| Feature | Details |
|---|---|
| **📝 Dedicated Todo List Page** | Create, edit, filter (`All`, `Pending`, `Completed`, `High Priority`), search, and manage daily tasks |
| **📊 Dashboard Todo Widget** | View and check off pending Todo items directly from the main Dashboard |
| **🎯 Priority & Due Dates** | Assign `High`, `Medium`, or `Low` priority, categories, notes, and overdue/today due-date badges |
| **⌨️ Quick Dialog Shortcuts** | Open dialogs for Todo, Event, or Reminder and press `Esc` anytime to close cleanly |

### 📅 Calendar & Event Reminder Module
| Feature | Details |
|---|---|
| **🗓 Monthly Interactive Calendar** | Intuitive monthly grid with previous/next navigation, today jump, event indicator dots, and quick-add shortcuts |
| **🎯 Day Agenda & Event Inspector** | Select any calendar date to inspect all events and meetings scheduled for that day |
| **⏰ Automated Event Reminders** | Configurable reminder alerts before event time: At start time, 5 min, 10 min, 15 min, 30 min, or 1 hour prior |
| **🔗 1-Click Meeting Launch** | Direct "Join Meeting" button supporting Google Meet, Zoom, Microsoft Teams, and Webex URLs |
| **⚡ System Actions on Events** | Trigger custom audio chime, screen minimize, or workstation lock when an event reminder fires |
| **📊 Dashboard Today's Agenda** | Live agenda widget on the main dashboard showing today's meetings, time countdowns, meeting links, and completion checkboxes |
| **✅ Event Status & Completion** | Mark events as completed with instant visual feedback and badge indicators |
| **📋 All Created Events & Meetings List** | Dedicated section on the Calendar page listing all scheduled events with relative time tags (Today, Tomorrow, Past, In N days), status filters, 1-click meeting join, and quick "Show on Calendar" date jumping |
| **🔔 System Tray Agenda Integration** | View today's pending events directly from the Windows taskbar tray icon |

### 🪟 Smart Multi-Window Workspace Restoration
| Feature | Details |
|---|---|
| **🪟 Workspace Memory Engine** | Preserves exact multi-monitor layouts, window positions, Z-orders, and maximized states prior to breaks |
| **🔄 1-Click Instant Flow Resumption** | Restores all minimized application windows across multiple displays with native Windows Explorer fidelity |
| **✅ Auto-Restoration on Break Complete** | Automatically brings back all user windows when clicking "Done" on the reminder screen or overlay |
| **🖥 System Tray & Dashboard Integration** | Dedicated Workspace Memory control widget on Dashboard and 1-click restore in Windows System Tray |
| **⚙️ Configurable Auto-Resume** | Toggle auto-restoration in Settings or choose manual resumption anytime |

### 🎨 Custom Overlay Themes & White-Label Branding
| Feature | Details |
|---|---|
| **🖼️ 5 Visual Overlay Themes** | Minimal (Pure Dark), Space Explorer (Indigo Galaxy + Stars), Zen Garden (Emerald Forest + Petals), Neon Arcade (Purple Neon + Scanlines), Forest Walk (Autumn Leaves) |
| **👁️ Live Overlay Preview** | 1-Click "Preview Selected Theme" button in Settings to instantly see full-screen animations |
| **🏢 Custom Company & Brand Name** | Set organization branding to customize all break screens, About dialog, and report headers |
| **💾 Persistent Theme Preferences** | SQLite storage for instant loading across app restarts |

### 🎙️ Natural Voice Assistant — "Hey Scheduler"
| Feature | Details |
|---|---|
| **🎙️ "Hey Scheduler" Offline Voice Engine** | Push-to-talk and natural voice assistant running 100% locally with zero cloud dependencies |
| **🗣️ Natural Voice Commands** | Instant recognition of water breaks, agenda queries, workspace restoration, window minimization, screen lock, and theme changes |
| **🔊 Spoken Audio Responses (TTS)** | Natural speech synthesis confirmations and spoken calendar agenda summaries |
| **🌊 Live Sound Wave HUD** | Real-time audio waveform animation, command transcripts, quick-action suggestion chips, and privacy indicators |
| **⚡ Omnipresent Titlebar & Action Trigger** | 1-Click voice access from Titlebar, Sidebar, and Dashboard Quick Actions |

### 🍱 Quick Lunch & "Away-from-Desk" Food Mode
| Feature | Details |
|---|---|
| **🍱 1-Click Lunch Snooze** | Instant 30 / 45 / 60-minute break timer that silences all interruptions and screen freezes |
| **💡 Pre-Meal Hydration Prompt** | Metabolism and digestive health tips reminding users to drink water before meals |
| **👋 Welcome Back & Posture Check** | Full-screen post-lunch welcome with posture alignment guide and 1-click workspace restoration |
| **🎙️ Voice Command Support** | Trigger via hands-free voice: *"Hey Scheduler, going for lunch 45 minutes"* |
| **⏱️ Live Dashboard Countdown** | Live countdown display showing remaining meal time and instant early resumption button |
| **🔔 System Tray Status Integration** | 1-Click "Go for Lunch" and "Back from Lunch" directly from the Windows taskbar |

---

## 💡 Innovation Roadmap

Here are high-impact innovative features designed to elevate Scheduler Bot into an intelligent enterprise workplace companion:

### 1. 🧠 AI Meeting Prep & Executive Briefing (Powered by Gemini AI)
- **Automatic Context Summaries**: 10 minutes before any scheduled meeting, generate an executive bullet-point brief summarizing the meeting topic, past action items, and relevant discussion points.
- **Smart Agenda Builder**: Generate structured meeting agendas automatically from a one-line event title.
- **Post-Meeting Voice Memos**: Quick voice-to-text recording right after the meeting that parses action items and automatically schedules follow-up reminders.

### 2. 👁️ Smart Ergonomics & AI Vision Posture Guardian (Local & Private)
- **Posture & Slouch Detection**: Optional local on-device camera analysis using MediaPipe/TensorFlow.js (processed 100% locally with zero cloud upload) to detect hunching, screen distance, or bad ergonomics.
- **Blink & 20-20-20 Eye Strain Alerter**: Senses prolonged stare without blinking and guides the user through the 20-20-20 rule (look at something 20 feet away for 20 seconds).
- **Stretching Avatar Guide**: Interactive 3D/animated avatar on full-screen breaks showing quick 30-second shoulder and neck stretches.

### 3. 💬 Team Collaboration & Live Presence Sync (Slack & Teams)
- **Automatic Status Sync**: Set employee Slack / Microsoft Teams status to *"In a Break (Back at 11:35 AM)"* or *"In Deep Focus Mode"* automatically when a break or calendar event triggers.
- **Team Water / Stretch Invites**: One-click "Sync Break with Team" that pings your team channel so colleagues take hydration breaks together.
- **Do Not Disturb (DND) Integration**: Mute non-urgent Windows and chat notifications during active Pomodoro focus blocks.

### 4. 🛡️ Deep Focus Shield & Distraction Blocker
- **Digital Distraction Freeze**: During designated focus sprints, temporarily block access to distracting websites (social media, video streaming) and desktop applications.
- **Strict Break Mode**: Option for high-ergonomics enforcement where input (mouse/keyboard) is gently paused for 60 seconds with breathing exercises.

### 5. 🔄 Two-Way Cloud Calendar Sync (Google Calendar & Outlook 365)
- **Bi-directional Cloud Sync**: Connect with Google Calendar, Microsoft 365, and Apple iCloud calendars via CalDAV/OAuth2.
- **Smart Buffer Reminders**: Automatically schedule 5-minute buffer breaks between back-to-back calendar meetings to prevent cognitive fatigue.

### 6. 🏆 Gamification, Hydration Streaks & Wellness Badges
- **Hydration Score & Streak Counter**: Track daily hydration consistency with gamified streaks, level progression, and employee wellness badges (e.g., *"Hydro Master"*, *"Ergonomics Champion"*).
- **Weekly Wellness XP**: Earn XP for on-time breaks and completing calendar milestones; export personal health scorecards.

### 7. 💡 Smart Workplace IoT & Hardware Integration
- **Smart Lighting Integration**: Flash or transition Philips Hue / Nanoleaf room lights to gentle blue during water breaks and amber before meetings.
- **Bluetooth Smart Bottle & Stand Desk Integration**: Connect to Bluetooth standing desks to automatically prompt stand/sit intervals throughout the workday.

### 8. 🎙️ Voice Command & Local Speech Assistant ("Hey Scheduler")
- **Hands-Free Control**: Use natural voice commands without breaking flow: *"Hey Bot, snooze for 10 minutes"*, *"Set water reminder every 40 minutes"*, or *"Add client sync tomorrow at 3 PM"*.
- **Offline Speech Recognition**: Runs locally using lightweight Whisper or Windows Speech API with zero audio data transmitted over the internet.

### 9. 🧠 Burnout Prevention & Dynamic Fatigue Sensing
- **Workload Stress Heuristics**: Analyzes keyboard keystroke intensity, mouse erratic velocity, and rapid window thrashing to detect cognitive fatigue and impending burnout.
- **Adaptive Break Pacing**: Dynamically shortens work intervals and prompts gentle "Cognitive Reset Breaks" during grueling crunch sessions, rather than strictly sticking to static clock timers.

### 10. 🪟 Smart Multi-Window Workspace Restoration (Workspace Memory) ✅ *(Included)*
- **One-Click Workspace Restorer**: Remembers the exact coordinates and layout of all minimized application windows before a break.
- **Instant Flow Resumption**: Once the break ends, automatically restores the dual-monitor window arrangement so the employee resumes work with zero friction.
- **Break Screen Integration**: Auto-restores windows when marking breaks as Done on the full-screen overlay or with a single click from the Dashboard and System Tray.

### 11. 📄 Executive Wellness & Productivity Report Card (PDF / Email)
- **Weekly Digest**: Generates an automated personal health & focus report summarizing hydration adherence, total break minutes, and meeting load.
- **Export & Email Integration**: Export one-click PDF reports or automatically send a weekly wellness summary to personal or HR wellness reimbursement programs.

### 12. 🏢 Enterprise Policy Deployment & Multi-User Admin Portal
- **Centralized MDM / GPO Support**: IT & HR departments can deploy standardized ergonomics and wellness schedules across thousands of corporate workstations.
- **Departmental Templates**: Push engineering-specific Pomodoro intervals, sales meeting buffers, and customer support stretch routines automatically.

### 13. 🎵 Ambient Soundscapes & Binaural Beats Focus Radio
- **Productivity Sound Engine**: Integrated ambient audio players including Rainfall, Gentle Stream, Coffee Shop murmur, and 40Hz Gamma waves for hyper-focus coding.
- **Auto-Ducking**: Soundscapes seamlessly fade out when break overlays trigger or calendar meetings begin.

### 14. 📱 Mobile Companion App & Smartwatch Sync (QR Link)
- **Seamless Phone/Watch Pairing**: Scan a QR code in Settings to sync desktop reminders with the employee's phone or Apple Watch / Wear OS device.
- **Away-from-Desk Alerts**: Sends step count prompts and water intake vibrations even when the employee has stepped away from their computer.

### 15. 🧘 Guided Micro-Workouts & 60-Second Desk Yoga
- **Interactive Exercise Guides**: Visual animated diagrams for wrist carpal-tunnel relief, cervical spine neck rolls, and shoulder blade pinches.
- **Box Breathing & 4-7-8 Visualizer**: Smooth pulsing visual circles guiding users through medically backed relaxation breathing during screen lockouts.

---

## 🌟 AI & Workplace Intelligence Roadmap

Scheduler Bot evolves from a smart desktop tool into a **fully intelligent, context-aware workplace AI companion** — one that understands you, adapts to you, and evolves with your workday.

---

### 1. 🤖 Personal AI Wellness Coach (On-Device LLM)
- **Adaptive Habit Modeling**: Runs a lightweight local LLM (e.g., Gemma 3B via Ollama) that learns your personal rhythm — when you tend to skip breaks, when your focus peaks, and how your hydration consistency trends week-over-week.
- **Dynamic Recommendation Engine**: Instead of fixed 30-minute reminders, the AI dynamically reschedules breaks to sync with natural attention lulls it detects through usage patterns.
- **Conversational Bot Interface**: Embedded chat widget inside the app where you can type *"I have a big deadline at 5 PM, adjust my breaks today"* and the bot intelligently reshuffles your schedule.

---

### 2. 🧬 Biometric Integration & Stress Detection
- **Microsoft Band / Fitbit / Garmin Sync**: Pull live heart rate, skin conductance (GSR), and steps data via health platform APIs to detect physiological signs of stress or fatigue.
- **Stress-Aware Breaks**: When elevated heart rate or low step count is detected, the bot proactively triggers a breathing or stretching reminder — even outside the fixed schedule.
- **Daily Biometric Wellness Report**: Correlate physical activity, break adherence, and meeting density into a beautiful visual health timeline.

---

### 3. 🌐 Multi-Language Support & Regional Time Zone Intelligence
- **Full i18n Localization**: Translate the entire UI — including reminder messages, overlay text, and PDF reports — into 10+ languages (Tamil, Hindi, Spanish, French, German, Japanese, Arabic, etc.).
- **Smart Time Zone Scheduler**: Employees spanning multiple time zones can coordinate shared water break or team stretch sessions automatically accounting for regional differences.
- **Regional Holiday Calendar**: Auto-detects and respects national/regional public holidays to pause or adjust reminders accordingly.

---

### 4. 🎮 Extended Gamification & Full Wellness RPG System
- **Character Avatar & Level Progression**: Employees grow and evolve a personal AI wellness avatar — unlocking new outfits, power-ups, and titles the more consistent their hydration and break streaks.
- **Company-Wide Leaderboard**: An opt-in team wellness board that ranks employees by consistency scores, most breaks taken, and hydration streaks with friendly emojis and badges.
- **Daily Wellness Quests**: Each morning, the bot generates 3 personal missions: *"Take 4 breaks before 1 PM"*, *"Stand up 5 times"*, *"Complete all calendar events on time"* — earning XP on completion.
- **Wellness Achievements System**: 50+ achievements including *"Iron Hydration"*, *"Zero-Snooze Week"*, *"Meeting Maestro"*, and *"Focus Beast"* displayed on the user's profile card.

---

### 5. 📡 Real-Time Network Collaboration Hub (Team Edition)
- **LAN-Based Peer Sync**: Automatically discovers other Scheduler Bot instances running on the same corporate Wi-Fi, enabling real-time break syncing and team-wide reminders with zero external servers.
- **Team Pulse Dashboard**: HR and team leads get a live anonymized view of team wellness score, collective break compliance, and meeting fatigue index across the whole floor.
- **Broadcast Announcements**: Management can push one-time messages (e.g., *"Company birthday cake in the cafeteria at 3 PM!"*) that appear as a friendly overlay on all desktops simultaneously.

---

### 6. 🏗️ Workflow & Task Integration (Jira, Trello, Notion)
- **Deep Task Awareness**: Connect to Jira, Trello, Asana, or Notion via OAuth and pull active sprint tickets and project deadlines directly into the Scheduler Bot calendar.
- **Deadline-Aware Break Buffering**: Automatically tighten break intervals during sprint finales or delivery weeks and loosen them during planning sprints.
- **End-of-Day Task Digest**: At 5:45 PM, generate a smart Pomodoro-style end-of-day recap listing completed tasks, skipped breaks, tomorrow's first meeting, and pending action items.

---

### 7. 🔐 Privacy-First Zero-Knowledge Mode & Enterprise Security
- **Local Encryption at Rest**: Encrypt the entire SQLite database with AES-256 and a user-defined PIN — health logs, meeting notes, and wellness history are never stored in plaintext.
- **Active Directory / LDAP SSO Login**: Enterprise employees log in with their Windows corporate credentials — no separate accounts or passwords needed.
- **Audit Log & Compliance Mode**: For regulated industries (healthcare, finance), generate tamper-evident, timestamped compliance logs of all wellness activity with digital signatures.

---

### 8. 🖥️ Fully Customizable Break Overlay & White-Label Branding ✅ *(Included)*
- **5 Built-In Visual Themes**: Employees choose their preferred full-screen overlay style — Default Dark Blue, Minimal, Space Explorer (indigo galaxy + stars), Zen Garden (emerald forest + falling petals), Neon Arcade (purple neon + scanline fx), or Forest Walk (autumn leaves animation).
- **Company / Brand Name**: Organizations customize the app name shown on overlays and the About page.
- **1-Click Theme Preview**: Preview any overlay theme live without waiting for a real break to trigger.

---

## 🌟 Hyper-Personalized AI & Enterprise Intelligence

Future enterprise capabilities elevate Scheduler Bot into a **fully autonomous, deeply context-aware enterprise wellness platform** that actively learns, predicts, and collaborates at the organizational scale.

---

### 1. 🎙️ Natural Voice Assistant — "Hey Scheduler" (Offline) ✅ *(Included)*
- **Offline Natural Voice Engine**: Push-to-talk and natural language voice processor running 100% locally with zero internet dependency or audio streaming.
- **Natural Commands**: Supports water breaks, workspace restoration, window minimization, agenda readouts, screen locking, theme toggling, and quick meeting creation.
- **Voice Feedback (TTS)**: Spoken voice confirmations with automatic speech synthesis, dialogue transcript history, and live waveform HUD visualizer.

---

### 2. 🧠 Adaptive Neural Break Scheduler (On-Device ML)
- **Keystroke Cadence Modeling**: A lightweight local ML model learns each user's unique typing and mouse rhythm patterns to detect when focus is peaking vs. declining — without keylogging.
- **Flow State Protection**: Detects deep-flow working states and silently delays non-urgent breaks for up to 15 minutes to avoid breaking productivity momentum.
- **Personalized Interval Learning**: Over 2–4 weeks, the model automatically tunes each individual's break frequency to their biological peak performance pattern.

---

### 3. 📊 Executive HR Analytics Platform & People Ops Dashboard
- **Organizational Wellness Heatmap**: An HR admin dashboard displaying team-level wellness scores by department, day of week, and project stage — identifying which teams are most at risk for burnout.
- **Anonymous Employee Wellness Survey Automation**: Monthly 3-question pulse surveys (happiness, energy, stress) with aggregated anonymized trending reports and AI-generated recommendations.
- **Attrition & Fatigue Risk Scoring**: ML model that flags employees showing consistent break-skipping, late-hour activity, and declining meeting engagement — triggering a private HR nudge before things escalate.

---

### 4. 🌍 Global Multi-Tenant SaaS Deployment (Cloud Edition)
- **Scheduler Bot Cloud**: A multi-tenant hosted version where enterprises subscribe and deploy to 1,000+ remote employees simultaneously with zero local IT setup required.
- **Remote Device Policy Push**: IT admins remotely push break schedules, theme restrictions, and mandatory wellness intervals to all enrolled devices via a web control panel.
- **Cross-Platform Expansion**: Extend Scheduler Bot to macOS and Linux employee devices, maintaining feature parity with the Windows desktop app.

---

### 5. 🔬 Deep Integrations: Microsoft 365 Copilot & Google Workspace
- **Calendar Intelligence via Microsoft Graph**: Automatically classify meeting types (1-on-1, sprint planning, all-hands) from Outlook calendar metadata and apply different pre-meeting reminder strategies for each.
- **Google Workspace Meet Automation**: When a Google Meet starts, Scheduler Bot automatically suppresses break alerts for the meeting duration and queues a post-meeting recovery break reminder.
- **Smart Email Digest at Breaks**: During water breaks, display a one-sentence AI summary of unread emails marked important — keeping users informed without disrupting deep focus blocks.

---

### 6. 🧩 Plugin Marketplace & Community SDK
- **Developer API & Plugin System**: Open an SDK so developers can build custom Scheduler Bot plugins — custom overlay animations, third-party health platform connectors, smart home integrations.
- **Community Plugin Marketplace**: An in-app store where users browse, install, and rate community-made themes, reminder packs, and wellness challenge modules.
- **Custom Reminder Pack Distribution**: Wellness coaches, HR teams, and consultants publish branded reminder bundles (e.g., *"Dev Crunch Survival Pack"*, *"New Hire Onboarding Routine"*).

---

### 7. 🩺 Preventive Health Protocol Integration (Medical Grade)
- **Occupational Health Standard Compliance**: Built-in presets aligned with OSHA ergonomics guidelines, ISO 9241 screen fatigue recommendations, and NHS hydration advisories.
- **Doctor / Physiotherapist Prescription Mode**: A healthcare provider can generate a custom break and stretch prescription code that employees enter into the app — loading a personalized recovery regimen.
- **Wearable Health Alert Relay**: Integrates with Apple Health / Google Fit / Garmin Connect to surface real-time biometric alerts (*"Your resting heart rate is elevated — consider a 5-minute walk"*).

---

### 8. 🤝 Smart Meeting Room & Facility Booking Assistant
- **Conference Room Scheduler**: Book available meeting rooms directly from the Scheduler Bot calendar interface using Microsoft Exchange / Google Room APIs.
- **Post-Meeting Room Reset Reminder**: Automatically reminds the last meeting participant to clean the whiteboard, turn off the TV, and report any technical issues.
- **Smart Arrival Buffer Notifications**: Alerts employees to leave their desk 3–5 minutes before in-person meetings factoring in office floor maps and walking distance.

---

### 9. 🔒 Zero-Trust Enterprise Security & Compliance
- **Hardware Security Key (FIDO2) Login**: Employees authenticate Scheduler Bot via a physical YubiKey or Windows Hello biometric for FIDO2-compliant enterprise environments.
- **Data Sovereignty & On-Premises Mode**: Full on-premises deployment option where all wellness data stays inside the corporate firewall — no outbound traffic, fully air-gapped.
- **GDPR / HIPAA / SOC 2 Compliance Audit Reports**: Auto-generate one-click compliance evidence packages for internal and external security audits.

---

### 10. 🌐 Metaverse & Spatial Computing Wellness (Future Frontier)
- **Apple Vision Pro / Meta Quest Integration**: Extend break overlays into spatial computing environments — a soft wellness notification that floats in the user's peripheral 3D space without blocking their virtual workspace.
- **Spatial Calendar**: A 3D holographic calendar displaying today's meetings and breaks in an immersive augmented reality view, navigated by hand gestures.
- **AI-Generated 3D Breathing Spaces**: During breaks, transport the user to a procedurally generated calming 3D environment (mountain summit, ocean shore, forest clearing) with binaural audio for 60-second micro-escapes.

---

## 💼 Practical Employee-Centric Workplace Innovations (Roadmap)

Specifically engineered around the daily realities, pains, and unspoken needs of desk employees — transforming Scheduler Bot into an indispensable daily work ally:

### 1. ☕ Smart Coffee, Tea & Hydration "Buddy Run"
- **Nearby Colleague Sync**: One-click "Coffee / Chai Run" ping that broadcasts a discreet prompt to nearby teammates on your floor: *"Nandha is grabbing water/coffee in 3 minutes — join?"*
- **Order Notepad**: Quickly jot down desk mates' drink preferences (e.g. *"Green tea, no sugar"* or *"Black coffee"*) with 1-click reminders.

### 2. 🧘 Guided Desktop Ergonomic Micro-Stretches (30-Sec Visual Guides)
- **Targeted Muscle Relief**: Interactive GIFs and SVG animations during break overlays showing stretches specifically for:
  - Carpal tunnel wrist flexor stretches (for heavy coders and writers)
  - Cervical spine neck roll & chin tucks (for forward-head phone/laptop posture)
  - Scapular retraction shoulder blade squeezes (counteracting hunching)
- **Rep Counter & Timer**: 30-second countdown with gentle ticking audio pacing the stretch.

### 3. 👁️ 20-20-20 Eye Strain Alerter & Retraining Visualizer
- **Dry Eye Prevention**: Prompts the user every 20 minutes to look at an object 20 feet away for 20 seconds.
- **Pulsing Focal Dot**: Displays a gently expanding and contracting circle across the screen that guides natural eye accommodation and blink lubrication.

### 4. ⏱️ Daily Overtime & Shift Boundary Sentinel
- **Work-Life Balance Protector**: Detects when an employee has worked continuous hours beyond their 8-hour workday (or after 6:30 PM) and surfaces a gentle "Wind Down" prompt.
- **Time In / Time Out Tracker**: Clean local log of daily work duration without invasive monitoring.

### 5. 📝 "Save My Train of Thought" — Shift Handover & Next-Day Scratchpad
- **Mental Flow Bookmark**: When a break triggers or workday ends, a quick pop-up asks: *"What were you just working on?"*
- **Morning Resumption Note**: The next morning at 9:00 AM, the app automatically surfaces yesterday's note: *"Yesterday at 6:15 PM you were editing the API handler in auth.js"*, saving 15 minutes of ramp-up cognitive fatigue.

### 6. 🍱 Quick Lunch & "Away-from-Desk" Food Mode ✅ *(Included)*
- **1-Click Lunch Snooze**: A dedicated "Going for Lunch" button (30 / 45 / 60 minutes) that silences break overlays, sets an away status, and gently welcomes you back with a posture check when the timer ends.
- **Meal Hydration Check**: Reminds employees to drink a glass of water before lunch for metabolic health and digestive priming.
- **Voice & Tray Controls**: Start or end lunch via system tray, Dashboard, or voice: *"Hey Scheduler, going for lunch 45 minutes"*.

### 7. 📵 Meeting Fatigue Detox & Back-to-Back Breather
- **Consecutive Meeting Detector**: Identifies when your calendar has 3 or more back-to-back calls without a gap and automatically reserves a mandatory 5-minute breather between them.
- **Post-Meeting Decompression**: A 60-second guided box breathing screen right after a long call finishes to reset stress cortisol levels.

### 8. 🎵 Focus Ambient Soundscapes Player (Lo-Fi, Rain & Alpha Waves)
- **Built-In Sound Generator**: High-quality soothing background soundscapes directly inside the app:
  - Gentle Mountain Rainfall
  - Cozy Coffee Shop chatter
  - Forest Birds & Stream
  - 432Hz Deep Focus Alpha Waves
- **Smart Auto-Ducking**: Music automatically fades out whenever a meeting starts or a water break overlay appears.

### 9. 🤫 Confidential Personal Break Mode (Privacy Safe)
- **Unlogged Timeout**: For sensitive personal moments (doctor call, family emergency, mental health pause) where the employee wants a break, but does not want the reason or duration logged in corporate report exports.
- **Discreet Blanking**: Instantly screensavers the monitors with a plain dark clock.

### 10. 🎯 Single-Task Pomodoro Sprint Mode (Laser Focus)
- **Distraction Dimmer**: 25-minute Pomodoro focus block where background distractions are dimmed, and a clean minimalist progress line appears at the top of the screen.
- **Break Reward**: 5-minute earned break with hydration celebration upon completing each sprint cycle.

---

## 🚀 How to Run

Double-click **`Start Scheduler Bot.bat`** in the project folder.

Or start from terminal:
```powershell
npm start
```

---

## 🗂 Project Architecture

```
Scheduler Bot/
├── src/
│   ├── main.js          ← Electron main process, window management, multi-monitor, events IPC & system tray
│   ├── database.js      ← SQLite storage (Reminders, Events, Logs, Settings), schema migrations & analytics
│   ├── scheduler.js     ← Dual scheduling engine for recurring intervals & calendar event reminders
│   ├── systemActions.js ← Minimize All, Lock Workstation & Multi-Display Overlays
│   └── preload.js       ← Secure IPC bridge for renderer
├── renderer/
│   ├── index.html       ← Dashboard, Reminders, Calendar & Events, Weekly Reports & Settings
│   ├── style.css        ← Modern CSS token engine (Dark & Light themes, Calendar grid & Event badges)
│   └── app.js           ← UI logic, monthly calendar renderer, Web Audio synthesizer, charts & filters
├── assets/
│   ├── icon.png         ← Application 256x256 brand icon
│   ├── logo.png         ← Header 128x128 logo
│   └── tray-icon.png    ← 32x32 system tray icon
└── Start Scheduler Bot.bat
```
