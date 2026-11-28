// Preload script - exposes safe APIs to renderer
const { contextBridge, ipcRenderer } = require('electron');

// Since contextIsolation is false and nodeIntegration is true,
// renderer has full access. This preload adds convenience methods.
window.addEventListener('DOMContentLoaded', () => {
  // Safe initialization
});
