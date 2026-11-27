# Etichete Safiya

Aplicație Windows (offline) pentru printarea etichetelor Safiya pe imprimanta termică **HPRT HD600**, pe etichete de **60 × 58 mm**. Printează direct, fără fereastra de dialog.

## Instalare

1. Rulează `Etichete Safiya Setup 1.0.0.exe`.
2. Aplicația nu este semnată digital, așa că **Windows SmartScreen va afișa un avertisment** la prima instalare („Windows a protejat computerul”). Apasă **More info / Mai multe informații → Run anyway / Rulează oricum**.
3. Alege folderul (sau lasă-l pe cel propus) și termină instalarea. Se creează scurtături pe Desktop și în Start Menu.

Aplicația funcționează complet fără internet, iar fontul etichetei (Archivo Narrow) e inclus în aplicație.

## Setarea imprimantei (o singură dată)

1. Instalează driverul HPRT HD600 pentru Windows.
2. În aplicație: **Setări → Imprimantă** → alege imprimanta HPRT. Dacă există, este aleasă automat prima imprimantă care conține „HPRT”.
3. Apasă **Printează o etichetă de test**. Linia continuă trebuie să cadă pe marginea etichetei, iar cea punctată la 2 mm în interior.
4. Dacă eticheta iese micșorată, rotită sau decalată, creează în driver un *stock* de 60 × 58 mm:
   **Start → Setări → Bluetooth și dispozitive → Imprimante și scanere → HPRT HD600 → Preferințe imprimare → Page Setup / Stock → New…** (lățime 60 mm, înălțime 58 mm, orientare Portrait) → selectează-l → **Apply**.
5. Dacă tot nu merge, poți folosi butonul **Printează cu fereastră de dialog**. Acolo alegi mărimea 60 × 58 mm, margini *Niciuna* și scalare 100%.

## Folosire

Bara din stânga are două părți: **Producție** (Printare, Istoric), pentru lucrul de zi cu zi, și **Birou** (Template-uri, Setări), pentru modificări.

- **Printare:** scrii primele litere ale produsului (Ctrl+F) și apeși Enter, sau apeși pe placa lui. Produsele folosite des în ultimele 30 de zile apar primele. Verifici data producției, expirarea și lotul, alegi câte etichete vrei (−/+ sau 10/20/50) și apeși **Enter** sau butonul mare. Eticheta pleacă direct la imprimantă, iar butonul arată „Se printează…”, apoi „Trimis”.
- **Peste 50 de etichete** aplicația cere o confirmare, ca o greșeală de tastare să nu golească rola.
- **Casete goale:** butonul lasă cele 3 casete libere, pentru completat cu pixul.
- **Listă de printat:** „+ Adaugă în listă” strânge mai multe produse, iar „Printează lista” le trimite pe toate deodată. Lista se golește după printare.
- **Mărește eticheta:** clic pe miniatură arată eticheta mare, exact cum se printează.
- **Istoric:** fiecare printare se salvează (data și ora, produsul, producția, expirarea, lotul sau „casete goale”, numărul de etichete, imprimanta). Poți filtra după perioadă și produs, iar **Exportă CSV** creează un fișier care se deschide corect în Excel.

## Unde sunt datele

Toate datele sunt în folderul `%APPDATA%\Etichete Safiya\`. Butonul **Setări → Deschide folderul cu date** îl deschide direct.

| Fișier | Conținut |
|---|---|
| `data.json` | template-urile (produsele) și setările |
| `history.json` | istoricul printărilor |
| `backups\` | copii automate, câte una la fiecare pornire (se păstrează ultimele 30) |

Dezinstalarea aplicației **nu** șterge datele.

## Backup

- **Automat:** la fiecare pornire se salvează o copie datată în `backups\`.
- **Manual:** **Setări → Exportă backup** salvează un fișier `.json`, iar **Importă backup** îl încarcă. Înainte de import se face automat un backup al datelor curente.
- Se pot importa și backup-urile făcute cu vechea versiune din browser (`Etichete-Safiya.html`).
- **Pentru mutarea pe alt calculator:** exportă backup-ul pe PC-ul vechi și importă-l pe cel nou.

---

## Pentru dezvoltare

Ai nevoie de Node.js 20 sau mai nou.

```bash
npm install
```

```bash
npm run dev
```

Pornește aplicația. F12 deschide DevTools.

```bash
npm test
```

Rulează testele: auto-fit pe toate cele 47 de produse, PDF de 60 × 58 mm, stocare, backup și CSV. Rezultatele ajung în `tests/out/`.

```bash
npm run dist
```

Creează `dist/Etichete Safiya Setup x.y.z.exe`.

### Structura

```
main.js                 procesul principal (fereastră, IPC, o singură instanță)
preload.js              API-ul expus ferestrei (contextIsolation)
src/main/storage.js     data.json + backup-uri automate
src/main/printing.js    printare directă din fereastră ascunsă + PDF
src/main/history.js     istoric + export CSV
src/renderer/           interfața: index.html, styles.css, app.js, label.js (eticheta + auto-fit)
src/print/              pagina folosită la printare
reference/              fișierul HTML original
```

### Note despre teste

- **Fit:** fiecare produs este randat în 3 variante (completat / casete goale / cu cantitate netă). Testul verifică faptul că nimic nu iese din etichetă, inclusiv rândul SARE din chenarul nutrițional. Cel mai mic font folosit este 4,65 pt, peste minimul de 3,6 pt.
- **PDF:** motorul PDF din Chromium rotunjește mărimea paginii la o grilă de ~0,34 mm, deci în PDF pagina iese 60,37 × 58,25 mm. Eticheta însă nu e scalată: chenarul ei măsoară 60,0 × 58,0 mm (verificat la 600 dpi). La imprimantă, mărimea ajunge la driver în zecimi de milimetru (600 × 580), adică exact.
