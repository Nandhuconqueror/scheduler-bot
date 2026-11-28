const { exec } = require('child_process');
const { BrowserWindow, screen } = require('electron');
const path = require('path');
const fs = require('fs');

/**
 * Active workspace state tracking for Phase 4 Smart Multi-Window Restoration
 */
let workspaceState = {
  hasSnapshot: false,
  minimizedAt: null,
  timestamp: 0
};

/**
 * Minimize all open windows and capture workspace layout
 */
function minimizeAllWindows() {
  return new Promise((resolve) => {
    workspaceState = {
      hasSnapshot: true,
      minimizedAt: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      timestamp: Date.now()
    };

    // Use native Windows Shell MinimizeAll which registers every open window's
    // exact monitor coordinates, maximized/normal state, and z-order in Explorer's undo stack
    const ps = `(New-Object -ComObject Shell.Application).MinimizeAll()`;
    exec(`powershell -WindowStyle Hidden -Command "${ps}"`, (err) => {
      if (err) {
        console.error('Shell MinimizeAll error, attempting fallback:', err);
        exec('rundll32.exe user32.dll,UpdatePerUserSystemParameters 1, True', () => resolve(false));
      } else {
        resolve(true);
      }
    });
  });
}

/**
 * Restore all minimized windows to their original positions and monitors (Phase 4)
 */
function restoreWorkspaceWindows() {
  return new Promise((resolve) => {
    // 1. Invoke native UndoMinimizeALL to restore multi-monitor layout with 100% fidelity
    const psUndo = `(New-Object -ComObject Shell.Application).UndoMinimizeALL()`;
    exec(`powershell -WindowStyle Hidden -Command "${psUndo}"`, (err) => {
      workspaceState.hasSnapshot = false;
      if (err) {
        console.warn('Shell UndoMinimizeALL failed, trying Win32 ShowWindow fallback:', err);
        // Fallback: enumerate visible windows and restore them with SW_RESTORE (9)
        const psFallback = `
          Add-Type -TypeDefinition @"
            using System;
            using System.Runtime.InteropServices;
            public class WinRestorer {
              [DllImport("user32.dll")]
              public static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);
              [DllImport("user32.dll")]
              public static extern bool EnumWindows(EnumWindowsProc lpEnumFunc, IntPtr lParam);
              public delegate bool EnumWindowsProc(IntPtr hWnd, IntPtr lParam);
            }
"@
          [WinRestorer]::EnumWindows([WinRestorer+EnumWindowsProc]{
            param($hwnd, $lparam)
            [WinRestorer]::ShowWindow($hwnd, 9)
            return $true
          }, [IntPtr]::Zero)
        `;
        exec(`powershell -WindowStyle Hidden -Command "${psFallback.replace(/\n/g, ' ')}"`, () => {
          resolve(true);
        });
      } else {
        resolve(true);
      }
    });
  });
}

/**
 * Get current workspace memory snapshot status
 */
function getWorkspaceStatus() {
  return {
    hasSnapshot: workspaceState.hasSnapshot,
    minimizedAt: workspaceState.minimizedAt,
    timestamp: workspaceState.timestamp
  };
}

/**
 * Lock the Windows screen
 */
function lockScreen() {
  return new Promise((resolve) => {
    exec('rundll32.exe user32.dll,LockWorkStation', (err) => {
      resolve(!err);
    });
  });
}

/**
 * Active overlay windows tracked for multi-monitor dismissal
 */
let activeOverlays = [];

/**
 * Show a full-screen overlay reminder window across target display(s)
 * @param {BrowserWindow} mainWindow
 * @param {object} reminder
 * @param {string} [overlayTheme='default']  Phase 5 theme key
 */
function showReminderOverlay(mainWindow, reminder, overlayTheme = 'default') {
  return new Promise((resolve) => {
    // Close any previous overlays
    closeAllOverlays();

    const allDisplays = screen.getAllDisplays();
    const primary = screen.getPrimaryDisplay();

    let targetDisplays = [];
    const targetMode = reminder.display_target || 'all';

    if (targetMode === 'all') {
      targetDisplays = allDisplays;
    } else if (targetMode === 'primary') {
      targetDisplays = [primary];
    } else {
      // Find display by id or index
      const found = allDisplays.find(d => String(d.id) === String(targetMode));
      targetDisplays = found ? [found] : [primary];
    }

    const html = generateOverlayHTML(reminder, overlayTheme);
    const dataUri = `data:text/html;charset=utf-8,${encodeURIComponent(html)}`;

    targetDisplays.forEach((disp, idx) => {
      const { width, height } = disp.workAreaSize;
      const overlayWin = new BrowserWindow({
        width,
        height,
        x: disp.bounds.x,
        y: disp.bounds.y,
        frame: false,
        alwaysOnTop: true,
        skipTaskbar: true,
        transparent: false,
        resizable: false,
        movable: false,
        fullscreen: false,
        backgroundColor: '#0f172a',
        webPreferences: {
          nodeIntegration: true,
          contextIsolation: false
        }
      });

      overlayWin.loadURL(dataUri);
      overlayWin.setAlwaysOnTop(true, 'screen-saver');
      if (idx === 0) overlayWin.focus();

      activeOverlays.push(overlayWin);
    });

    // Auto close after 90 seconds
    const autoCloseTimer = setTimeout(() => {
      closeAllOverlays();
      resolve('dismissed');
    }, 90000);

    const onDismissHandler = () => {
      clearTimeout(autoCloseTimer);
      closeAllOverlays();
      resolve('dismissed');
    };

    if (activeOverlays.length > 0) {
      activeOverlays[0].on('closed', onDismissHandler);
    }
  });
}

function closeAllOverlays() {
  activeOverlays.forEach(win => {
    if (win && !win.isDestroyed()) {
      try { win.close(); } catch (e) {}
    }
  });
  activeOverlays = [];
}

// ─── Overlay Theme Definitions (Phase 5) ────────────────────────────────────
const OVERLAY_THEMES = {
  minimal: {
    name: 'Minimal',
    bodyBg: 'linear-gradient(135deg, #18181b 0%, #09090b 100%)',
    bodyColor: '#fafafa',
    cardBg: 'rgba(24,24,27,0.90)',
    cardBorder: 'rgba(255,255,255,0.08)',
    accentColor: '#a1a1aa',
    pillBg: 'rgba(161,161,170,0.15)',
    pillColor: '#a1a1aa',
    pillBorder: 'rgba(161,161,170,0.3)',
    btnDone: 'linear-gradient(135deg,#52525b,#3f3f46)',
    progressGrad: 'linear-gradient(90deg,#71717a,#a1a1aa)',
    extra: ''
  },
  'space-explorer': {
    name: 'Space Explorer',
    bodyBg: 'radial-gradient(ellipse at 20% 50%, #0d1b4b 0%, #030014 60%, #0a0a1a 100%)',
    bodyColor: '#e0e7ff',
    cardBg: 'rgba(13,27,75,0.75)',
    cardBorder: 'rgba(129,140,248,0.3)',
    accentColor: '#818cf8',
    pillBg: 'rgba(129,140,248,0.15)',
    pillColor: '#a5b4fc',
    pillBorder: 'rgba(129,140,248,0.4)',
    btnDone: 'linear-gradient(135deg,#4f46e5,#7c3aed)',
    progressGrad: 'linear-gradient(90deg,#818cf8,#c084fc)',
    extra: `
      .star { position:fixed; border-radius:50%; background:#fff; animation:twinkle var(--d) ease-in-out infinite; }
      @keyframes twinkle { 0%,100%{opacity:0.2;transform:scale(1)} 50%{opacity:1;transform:scale(1.4)} }
    `
  },
  'zen-garden': {
    name: 'Zen Garden',
    bodyBg: 'linear-gradient(160deg,#064e3b 0%,#065f46 40%,#047857 80%,#064e3b 100%)',
    bodyColor: '#ecfdf5',
    cardBg: 'rgba(6,78,59,0.75)',
    cardBorder: 'rgba(52,211,153,0.3)',
    accentColor: '#34d399',
    pillBg: 'rgba(52,211,153,0.15)',
    pillColor: '#6ee7b7',
    pillBorder: 'rgba(52,211,153,0.4)',
    btnDone: 'linear-gradient(135deg,#059669,#047857)',
    progressGrad: 'linear-gradient(90deg,#34d399,#6ee7b7)',
    extra: `
      .petal { position:fixed; font-size:28px; opacity:0; animation:fall var(--d) linear infinite; }
      @keyframes fall { 0%{opacity:0;transform:translateY(-60px) rotate(0deg)} 20%{opacity:0.7} 100%{opacity:0;transform:translateY(110vh) rotate(360deg)} }
    `
  },
  'neon-arcade': {
    name: 'Neon Arcade',
    bodyBg: 'linear-gradient(135deg,#0f0a1e 0%,#1a0533 50%,#0f0a1e 100%)',
    bodyColor: '#fff',
    cardBg: 'rgba(15,10,30,0.85)',
    cardBorder: 'rgba(236,72,153,0.5)',
    accentColor: '#f0abfc',
    pillBg: 'rgba(236,72,153,0.2)',
    pillColor: '#f0abfc',
    pillBorder: 'rgba(236,72,153,0.5)',
    btnDone: 'linear-gradient(135deg,#c026d3,#7c3aed)',
    progressGrad: 'linear-gradient(90deg,#ec4899,#c084fc,#38bdf8)',
    extra: `
      .neon-glow { text-shadow:0 0 10px #f0abfc,0 0 20px #c084fc,0 0 40px #818cf8; }
      .container { box-shadow:0 0 40px rgba(192,38,211,0.4),0 0 80px rgba(124,58,237,0.2),inset 0 0 60px rgba(192,38,211,0.05) !important; border-color:rgba(236,72,153,0.5) !important; }
      @keyframes scanline { 0%{transform:translateY(-100%)} 100%{transform:translateY(100vh)} }
      .scanline { position:fixed;top:0;left:0;width:100%;height:2px;background:rgba(240,171,252,0.15);animation:scanline 3s linear infinite; }
    `
  },
  'forest-walk': {
    name: 'Forest Walk',
    bodyBg: 'linear-gradient(180deg,#78350f 0%,#92400e 20%,#166534 50%,#14532d 100%)',
    bodyColor: '#fef3c7',
    cardBg: 'rgba(21,128,61,0.70)',
    cardBorder: 'rgba(253,224,71,0.3)',
    accentColor: '#fbbf24',
    pillBg: 'rgba(251,191,36,0.15)',
    pillColor: '#fde68a',
    pillBorder: 'rgba(251,191,36,0.4)',
    btnDone: 'linear-gradient(135deg,#b45309,#92400e)',
    progressGrad: 'linear-gradient(90deg,#fbbf24,#f59e0b)',
    extra: `
      .leaf { position:fixed; font-size:22px; opacity:0; animation:sway var(--d) ease-in-out infinite; }
      @keyframes sway { 0%{opacity:0;transform:translateX(0) translateY(-40px) rotate(-10deg)} 50%{opacity:0.8;transform:translateX(30px) translateY(50vh) rotate(15deg)} 100%{opacity:0;transform:translateX(-10px) translateY(110vh) rotate(-5deg)} }
    `
  }
};

function getThemeDecorationHTML(themeKey) {
  if (themeKey === 'space-explorer') {
    let stars = '';
    for (let i = 0; i < 60; i++) {
      const size = Math.random() * 2.5 + 0.5;
      stars += `<div class="star" style="left:${Math.random()*100}%;top:${Math.random()*100}%;width:${size}px;height:${size}px;--d:${(Math.random()*3+1).toFixed(1)}s;animation-delay:${(Math.random()*4).toFixed(1)}s"></div>`;
    }
    return stars;
  }
  if (themeKey === 'zen-garden') {
    const petals = ['🌸','🌺','🍃','🌿'];
    let html = '';
    for (let i = 0; i < 12; i++) {
      html += `<div class="petal" style="left:${Math.random()*95}%;--d:${(Math.random()*8+5).toFixed(1)}s;animation-delay:${(Math.random()*8).toFixed(1)}s">${petals[Math.floor(Math.random()*petals.length)]}</div>`;
    }
    return html;
  }
  if (themeKey === 'neon-arcade') return '<div class="scanline"></div>';
  if (themeKey === 'forest-walk') {
    const leaves = ['🍂','🍁','🌿','🍃'];
    let html = '';
    for (let i = 0; i < 10; i++) {
      html += `<div class="leaf" style="left:${Math.random()*95}%;--d:${(Math.random()*8+4).toFixed(1)}s;animation-delay:${(Math.random()*7).toFixed(1)}s">${leaves[Math.floor(Math.random()*leaves.length)]}</div>`;
    }
    return html;
  }
  return '';
}

function generateOverlayHTML(reminder, themeKey = 'default') {
  const isWater = reminder.type === 'water_break';
  const category = reminder.category || (isWater ? 'Health' : 'General');
  const soundType = reminder.sound_file || 'chime';
  const soundEnabled = reminder.sound_enabled !== 0;

  let emoji = '⏰';
  if (isWater) emoji = '💧';
  else if (category === 'Health') emoji = '🧘';
  else if (category === 'Break') emoji = '☕';
  else if (category === 'Focus') emoji = '⚡';
  else if (category === 'Work') emoji = '💼';
  else if (category === 'Meeting') emoji = '📅';

  const tagsList = reminder.tags ? reminder.tags.split(',').filter(Boolean).map(t => `#${t.trim()}`).join('  ') : '';
  const isMinimizing = reminder.action === 'minimize_all' || workspaceState.hasSnapshot;

  // Resolve theme
  const theme = OVERLAY_THEMES[themeKey] || null;

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body {
    background: ${theme ? theme.bodyBg : 'radial-gradient(circle at center, #1e293b 0%, #0f172a 100%)'};
    color: ${theme ? theme.bodyColor : '#f8fafc'};
    font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 100vh;
    overflow: hidden;
  }
  .container {
    text-align: center;
    animation: fadeIn 0.4s ease;
    max-width: 680px;
    padding: 40px;
    background: ${theme ? theme.cardBg : 'rgba(30,41,59,0.75)'};
    border: 1px solid ${theme ? theme.cardBorder : 'rgba(255,255,255,0.12)'};
    border-radius: 24px;
    box-shadow: 0 25px 50px -12px rgba(0,0,0,0.7);
    backdrop-filter: blur(14px);
    position: relative;
    z-index: 10;
  }
  @keyframes fadeIn { from { opacity:0; transform:scale(0.92); } to { opacity:1; transform:scale(1); } }
  @keyframes bouncePulse { 0%,100%{transform:scale(1)} 50%{transform:scale(1.15)} }
  .emoji { font-size:88px; display:inline-block; margin-bottom:12px; animation:bouncePulse 2.5s infinite; }
  .category-pill {
    display:inline-block;
    background: ${theme ? theme.pillBg : 'rgba(56,189,248,0.15)'};
    color: ${theme ? theme.pillColor : '#38bdf8'};
    border: 1px solid ${theme ? theme.pillBorder : 'rgba(56,189,248,0.3)'};
    padding:4px 14px; border-radius:20px; font-size:13px; font-weight:600;
    margin-bottom:16px; text-transform:uppercase; letter-spacing:0.8px;
  }
  h1 { font-size:38px; font-weight:700; margin-bottom:12px; letter-spacing:-0.5px; }
  .description { font-size:19px; color:${theme ? 'rgba(255,255,255,0.75)' : '#cbd5e1'}; margin-bottom:20px; line-height:1.5; }
  .tags { font-size:13px; color:${theme ? 'rgba(255,255,255,0.5)' : '#94a3b8'}; margin-bottom:20px; }
  .time-display { font-size:15px; color:${theme ? 'rgba(255,255,255,0.4)' : '#64748b'}; margin-bottom:30px; font-weight:500; }
  .workspace-hint {
    background:rgba(56,189,248,0.1); border:1px solid rgba(56,189,248,0.25); border-radius:12px;
    padding:8px 16px; margin-bottom:24px; font-size:13px; color:#bae6fd;
    display:flex; align-items:center; justify-content:center; gap:8px;
  }
  .buttons { display:flex; gap:12px; justify-content:center; flex-wrap:wrap; }
  button { padding:13px 28px; font-size:15px; font-weight:600; border:none; border-radius:50px; cursor:pointer; transition:all 0.2s ease; }
  button:hover { transform:translateY(-2px); box-shadow:0 10px 20px rgba(0,0,0,0.3); }
  button:active { transform:translateY(0); }
  .btn-done { background:${theme ? theme.btnDone : 'linear-gradient(135deg,#10b981,#059669)'}; color:white; box-shadow:0 4px 14px rgba(0,0,0,0.3); }
  .btn-snooze { background:rgba(255,255,255,0.1); color:${theme ? theme.bodyColor : '#e2e8f0'}; border:1px solid rgba(255,255,255,0.2); }
  .btn-snooze:hover { background:rgba(255,255,255,0.2); }
  .theme-label { position:fixed; bottom:16px; right:16px; font-size:11px; opacity:0.4; letter-spacing:0.5px; }
  .progress-bar {
    position:fixed; bottom:0; left:0; height:5px;
    background:${theme ? theme.progressGrad : 'linear-gradient(90deg,#38bdf8,#10b981)'};
    animation:shrink 90s linear forwards; width:100%;
  }
  @keyframes shrink { from{width:100%} to{width:0%} }
  ${theme ? theme.extra : ''}
</style>
</head>
<body>
${getThemeDecorationHTML(themeKey)}
<div class="container">
  <span class="emoji${themeKey === 'neon-arcade' ? ' neon-glow' : ''}">${emoji}</span><br>
  <span class="category-pill">${category}</span>
  <h1>${reminder.name || 'Reminder'}</h1>
  <p class="description">${reminder.description || 'Take a moment for this break!'}</p>
  ${tagsList ? `<p class="tags">${tagsList}</p>` : ''}
  ${isMinimizing ? `<div class="workspace-hint">🪟 Workspace layout preserved • Windows will restore when you click Done</div>` : ''}
  <p class="time-display" id="clock"></p>
  <div class="buttons">
    ${isMinimizing ? `
      <button class="btn-done" onclick="dismiss('completed-restore')">✅ Done & Restore Windows</button>
      <button class="btn-snooze" onclick="dismiss('completed')">Done (Stay Minimized)</button>
    ` : `
      <button class="btn-done" onclick="dismiss('completed')">✅ Done</button>
    `}
    <button class="btn-snooze" onclick="dismiss('snooze5')">⏱ 5 min</button>
    <button class="btn-snooze" onclick="dismiss('snooze10')">⏱ 10 min</button>
  </div>
</div>
${theme ? `<div class="theme-label">🎨 ${theme.name} Theme</div>` : ''}
<div class="progress-bar"></div>

<script>
  const { ipcRenderer } = require('electron');

  // Clock
  function updateClock() {
    const now = new Date();
    document.getElementById('clock').textContent = now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  }
  updateClock();
  setInterval(updateClock, 1000);

  // Play audio synthesizer
  if (${soundEnabled}) {
    playSynthesizerSound('${soundType}');
  }

  function playSynthesizerSound(type) {
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      const ctx = new AudioContext();

      if (type === 'bell') {
        playHarmonic(ctx, 440, 2.5);
      } else if (type === 'zen') {
        playHarmonic(ctx, 330, 3.5);
      } else if (type === 'gentle') {
        playTone(ctx, 523.25, 0.15, 0);
        playTone(ctx, 659.25, 0.3, 0.2);
      } else {
        // 'chime' default 3-note ascending
        playTone(ctx, 523.25, 0.2, 0);
        playTone(ctx, 659.25, 0.2, 0.22);
        playTone(ctx, 783.99, 0.6, 0.44);
      }
    } catch(e) {
      console.warn('Audio error:', e);
    }
  }

  function playTone(ctx, freq, duration, delay) {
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
  }

  function playHarmonic(ctx, freq, duration) {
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

  function dismiss(action) {
    ipcRenderer.send('overlay-dismiss', { action, reminderId: ${reminder.id || 0} });
  }

  ipcRenderer.on('close-overlay', () => window.close());
</script>
</body>
</html>`;
}

/**
 * Play a system beep / notification sound fallback
 */
function playNotificationSound(soundType = 'chime') {
  exec('powershell -WindowStyle Hidden -Command "[System.Media.SystemSounds]::Exclamation.Play()"');
}

module.exports = {
  minimizeAllWindows,
  restoreWorkspaceWindows,
  getWorkspaceStatus,
  lockScreen,
  showReminderOverlay,
  playNotificationSound,
  closeAllOverlays
};
