// Fereastra își amintește mărimea și poziția (userData/window-state.json).
const fs = require('fs');
const path = require('path');
const { screen } = require('electron');

let file;
const DEF = { width: 1280, height: 860 };

function load(dir) {
  file = path.join(dir, 'window-state.json');
  try {
    const s = JSON.parse(fs.readFileSync(file, 'utf8'));
    const b = s.bounds;
    // Se folosește poziția doar dacă fereastra e încă pe un ecran existent.
    const visible = b && screen.getAllDisplays().some(({ workArea: a }) =>
      b.x < a.x + a.width - 50 && b.x + b.width > a.x + 50 && b.y >= a.y - 10 && b.y < a.y + a.height - 50);
    return visible ? { ...b, maximized: !!s.maximized } : { width: b?.width || DEF.width, height: b?.height || DEF.height, maximized: !!s.maximized };
  } catch (_) {
    return { ...DEF };
  }
}

function track(win) {
  const save = () => {
    try { fs.writeFileSync(file, JSON.stringify({ bounds: win.getNormalBounds(), maximized: win.isMaximized() })); } catch (_) {}
  };
  win.on('close', save);
}

module.exports = { load, track };
