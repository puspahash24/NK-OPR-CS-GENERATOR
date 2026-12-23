# OPR-C&S Builder & Dashboard

<img src="icons/icon.svg" width="96" align="right" alt="App icon: ore stockpile in three bands on a conveyor with a check mark">

Builds the **daily Ore Processing Report (OPR)** and the **C&S Plant Report** for Noamundi NRD from the plant, logistics and laboratory reports. It checks both workbooks for errors and shows the **ROM quality dashboard** (on-date and monthly cumulative).

Everything runs inside the browser. No file is uploaded anywhere, and once loaded the app works with no internet connection.

## Use it

* **Online / installable:** open the GitHub Pages link. In Chrome or Edge, click the *Install* icon in the address bar to get a desktop app that opens offline.
* **Fully offline:** download `index.html` and double-click it. That one file contains the whole app (libraries included). The icons and install option need the hosted version; everything else works from the file.

## Daily workflow

1. **Pick the report date** (yesterday by default).
2. **Add the reports.** For each one, Upload the workbook (the right day's sheet is picked automatically), drop it on its card, or Paste the sheet copied from the mail preview.

   | Report | Feeds |
   |---|---|
   | PP1 NIM Daily Production Report | Plant Production: LRP tonnages, jig, H.C., run hours, DC-4 |
   | IOPP NIM Production Report | IOPP fines, slime loss, H.C. feed / concentrate |
   | Bottom-bin Daily Report | NDC-20, 500 TPH, NDC-21, WF-1 tonnage, chemistry, PSD; IOPP tele-stacker / plough split |
   | C&S Product Report (shift-wise) | ISS, Sandvik, Metso KTM tonnage |
   | LIMS exports (OL-1 SPU, IOPP SPU) | All chemistry |
   | OL-1 Product Analysis Report | LRP + ISS / Sandvik / Metso KTM sample nos., moisture, PSD |
   | IOPP Product Analysis Report | IOPP + Metso LT sample nos., moisture, PSD |
   | Logistics (BBIN) report *(optional)* | Backup tonnages if the bottom-bin report isn't filled yet |
   | Your current OPR and C&S workbooks | Written with the day's values, checked, and fed to the dashboard |

3. **Manual entries:** Metso LT (NIM) CF/SF tonnage, and predicted ROM quantity & quality (Dry / Wet / IOPP). Paste the block straight from Excel.
4. **Review** the OPR and C&S tabs. Pending LIMS results are marked.
5. **Checker:** finds missing chemistry against tonnage, mass-balance breaks, PSD totals, impossible chemistry, outliers, copy-paste repeats, sample / shift mismatches and Excel errors. It also compares the day's values with the source reports.
6. **Write & export:** download the updated OPR and C&S workbooks. Only input cells are written, and formulas and formatting are untouched. You can also copy paste blocks or print the daily summary.
7. **ROM dashboard:** opens on the report date with the day's values already recalculated. You don't need to open Excel first.

Theme (light / dark / auto, 8 accent colours, density) is under the ◐ button. Theme, manual entries and dashboard settings are remembered in this browser.

## Data without a source in the reports

* Predicted ROM quantity & quality (Quality Balance B–G, N–S, Z–AE): manual / paste
* Metso LT (NIM) tonnage: manual
* LD (S) B-4, WF-2/3 feeder, shifting fines by shift: not filled automatically

## Repository layout

```
index.html              the app (built, self-contained)
manifest.webmanifest    install metadata
sw.js                   offline cache (bump VERSION after each update)
icons/                  app icon (SVG master + PNG sizes, maskable)
src/                    sources: ui.html, core.js (parsers & mapping), check.js (checker),
                        patch.js (xlsx writer), evalbook.js (formula engine), dash_* (dashboard),
                        xlsx.core.min.js (SheetJS CE 0.18.5), jszip.min.js (JSZip 3), build.py
```

### Updating

Edit the files in `src/`, then run `python3 src/build.py` to regenerate `index.html`. Change `VERSION` in `sw.js` so installed copies pick up the new version.

### Publishing on GitHub Pages

Upload all the files to a repository. Then go to **Settings → Pages → Deploy from a branch → `main` / root**. The app will be at `https://<user>.github.io/<repo>/`.

Third-party libraries: SheetJS Community Edition (Apache-2.0), JSZip (MIT / GPLv3 dual), html2canvas (MIT).
