# Aplicație Windows „Etichete Safiya” — brief pentru Claude Code

## Context

Avem un program de etichete care funcționează deja, într-un singur fișier: `Etichete-Safiya.html` (pus în rădăcina proiectului). Rulează în Chrome și printează pe o imprimantă termică **HPRT HD600 (driver ZPL)**, pe etichete de **60 × 58 mm**, pentru mezelurile Safiya (S.C. Bastet Trading SRL).

Ce face acum fișierul (păstrează toate funcțiile):
- **Printare:** cauți produsul, introduci data producției (implicit azi) și lotul; data expirării se calculează din zilele de valabilitate ale produsului. Ai și o listă de printare pentru mai multe produse odată, plus bifa „Casete goale” care lasă cele 3 casete libere pentru pix.
- **Template-uri:** 47 de produse cu ingrediente (alergenii îngroșați cu `*text*`), condiții de păstrare, valabilitate în zile, linia „Nu conține carne de porc…” și valorile nutriționale (kcal, grăsime, acizi grași, carbohidrați, zaharuri, proteine, sare).
- **Setări:** dimensiune etichetă, margine, font maxim/minim, text subsol, format lot, logo SAFIYA on/off, export/import backup JSON.
- **Eticheta:** titlu + logo SAFIYA (PNG alb-negru, base64 în fișier) în dreapta sus, ingrediente, linia de porc, păstrare, chenarul cu valori nutriționale în stânga, casetele PRODUS LA / EXPIRĂ LA / LOT în dreapta, subsolul cu firmă, telefon și adresă.
- **Auto-fit:** fontul de bază scade până încape tot (funcțiile `fit()` și `overflows()`), apoi încă 0,25 pt ca margine de siguranță.

**Nu modifica** textele produselor, valorile nutriționale, layout-ul etichetei sau logica auto-fit, decât dacă e strict necesar pentru portare. Dacă ceva trebuie schimbat, întreabă-mă întâi.

## Obiectiv

O aplicație desktop Windows, offline, cu installer `.exe`, care printează direct pe HPRT **fără fereastra de print a Chrome-ului** și fără setări manuale de hârtie.

## Stack

- **Electron** + **electron-builder** (target NSIS, installer cu shortcut pe desktop și în Start Menu).
- Renderer-ul refolosește HTML/CSS/JS-ul existent, împărțit curat în fișiere (`index.html`, `styles.css`, `app.js`, `label.js` pentru randare și fit).
- Activează `contextIsolation: true` și `nodeIntegration: false`, cu un `preload.js` care expune un API mic prin `contextBridge`.

## Cerințe

### 1. Stocare date
- Înlocuiește `localStorage` cu un fișier JSON în `app.getPath('userData')` (`data.json`), citit și scris prin IPC. Păstrează exact structura actuală `{settings, templates, last, nutV}`.
- **Prima pornire:** datele implicite (cele 47 de produse) vin din `PRODUSE_INITIALE`, ca acum.
- **Backup automat:** la fiecare pornire, salvează o copie datată în `userData/backups/` și păstrează ultimele 30.
- **Export/import:** acum descarcă și încarcă JSON prin `dialog.showSaveDialog` / `showOpenDialog`. Importul trebuie să accepte backup-urile făcute cu versiunea din browser.

### 2. Printare directă (partea cea mai importantă)
- Printarea se face dintr-un `BrowserWindow` ascuns, care încarcă doar etichetele, cu același CSS. Folosește:
  `webContents.print({ silent: true, deviceName, printBackground: true, margins: { marginType: 'none' }, pageSize: { width: W*1000, height: H*1000 } })`
  W și H vin din setări în mm, deci `pageSize` e în microni.
- Fiecare etichetă e o pagină. Pentru mai multe exemplare, randează N pagini; nu te baza pe `copies`, pentru că unele drivere îl ignoră.
- **În Setări:** un dropdown cu imprimantele (`webContents.getPrintersAsync()`), salvat în setări. Implicit, prima imprimantă care conține „HPRT”.
- **Buton „Printează o etichetă de test”:** un dreptunghi pe marginile etichetei, plus text cu dimensiunea, ca să verific alinierea.
- **Fallback:** un buton „Printează cu fereastră de dialog” (`silent: false`).
- **Dacă driverul nu acceptă `pageSize` custom:** afișează un mesaj clar care explică cum creezi stock-ul de 60×58 mm în *Printing preferences* la HPRT.
- **Fără scalare:** eticheta trebuie să iasă exact 60×58 mm. Verifică cu un PDF generat cu `printToPDF` și aceleași opțiuni.

### 3. Font inclus în aplicație
Auto-fit-ul depinde de metricile fontului, iar acum fontul diferă de la un PC la altul (Arial Narrow vs Arial). Include local un font condensat cu licență liberă, **Archivo Narrow** (OFL), în variantele 400/600/700 ca woff2 cu `@font-face`, și folosește-l pe etichetă. Fără Google Fonts online: aplicația trebuie să meargă fără internet. Verifică să aibă diacriticele românești (ș ț ă î â, cu virgulă dedesubt).

### 4. Istoric printări (trasabilitate)
- **Tab nou „Istoric”:** fiecare printare se salvează cu data și ora, produsul, data producției, expirarea, lotul (sau „casete goale”) și numărul de etichete.
- **Funcții:** filtrare după perioadă și produs, plus export CSV (separator `;`, UTF-8 cu BOM, ca să se deschidă corect în Excel).

### 5. Fereastră și finisaje
- **Pornire:** o singură instanță (`requestSingleInstanceLock`); fereastra își amintește mărimea și poziția; titlul e „Etichete Safiya”.
- **Iconiță:** făcută din logo-ul SAFIYA (`safiya-bw.png`, inclus) — `.ico` cu 16/32/48/256 px.
- **Meniu:** ascunde meniul implicit Electron. Interfața e în română.
- **Tastatură:** scurtăturile existente rămân (Enter = printează, Ctrl+F = caută).

### 6. Build
- `npm run dev` pentru dezvoltare; `npm run dist` → `dist/Etichete Safiya Setup x.y.z.exe`.
- Fără auto-update și fără semnare de cod. Scrie în README că Windows SmartScreen va avertiza la prima instalare („More info → Run anyway”).
- Pune un README scurt în română: instalare, unde sunt datele, cum faci backup, setarea imprimantei.

### 7. Teste
- **Fit:** un script (Playwright pentru Electron sau test în renderer) care parcurge toate cele 47 de produse cu fontul inclus și verifică faptul că nimic nu iese din etichetă, inclusiv rândul SARE din chenarul nutrițional. Raportează cel mai mic font folosit.
- **PDF:** generează un PDF cu 3 produse prin `printToPDF` și verifică dimensiunea paginii (60×58 mm).

## Criterii de acceptare
1. Installer-ul `.exe` instalează aplicația, iar aceasta pornește offline.
2. Aleg produsul, data și lotul, apăs Enter, iar eticheta iese direct pe HPRT, la dimensiunea corectă, fără nicio fereastră.
3. Toate cele 47 de produse încap pe etichetă.
4. Datele rămân după repornire, iar backup-urile se fac automat.
5. Istoricul se salvează și se exportă în CSV.

Lucrează pe pași mici și arată-mi rezultatul după fiecare etapă: 1) structura proiectului și renderer-ul portat, 2) stocarea, 3) printarea, 4) fontul și testul de fit, 5) istoricul, 6) build-ul.
