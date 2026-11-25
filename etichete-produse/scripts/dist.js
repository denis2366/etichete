// Construiește installer-ul Windows: dist/Etichete Safiya Setup x.y.z.exe
// Pe Windows rulează electron-builder normal. Pe Linux/macOS, dezinstalatorul NSIS se extrage
// direct din fișierul .exe (extractorul din electron-builder), fără Wine.
if (process.platform !== 'win32') {
  require('app-builder-lib/out/util/macosVersion').isMacOsCatalina = () => true;
}
const { build, Platform } = require('electron-builder');

build({ targets: Platform.WINDOWS.createTarget(['nsis'], 1 /* x64 */) })
  .then((files) => { console.log('\nGata:\n' + files.filter((f) => f.endsWith('.exe')).join('\n')); })
  .catch((e) => { console.error(e); process.exit(1); });
