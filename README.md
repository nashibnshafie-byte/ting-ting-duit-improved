# TiNG-TiNG DuIT

A minimalist money tracker you can install on Android as an app (PWA). Data stays on your phone (browser local storage). Currency: RM.

## Features
- **Daily tab:** date, amount, item (Food, Petrol, Groceries, Bills, Others + type your own) and optional details such as "nasi lemak malam", "Petronas" or "U Mobile". Shows the day's total and list.
- **Scan a receipt or e-bill:** take a photo, or upload an image or PDF from the phone. The app reads the lines, prices and total, then shows them for you to check and edit before saving. Photos are not stored.
- **Month tab:** pick a month for its total and daily list (odd and even days alternate in colour). Export that month to a spreadsheet.
- **Summary tab:** total for every month (odd and even months alternate in colour). Export everything to a spreadsheet.
- **Export:** creates a `.csv` file in your Downloads. Open it in Excel, Google Sheets or WPS Office.

## Receipt scanning notes
- Text is read on the phone with Tesseract.js (photos) or pdf.js (PDF e-bills). These libraries are downloaded from a CDN the first time you scan, so the first scan needs internet. Later scans usually work offline, but not guaranteed.
- Accuracy depends on the photo: flat, well lit, whole receipt in view. Always check the lines and the totals box before saving.
- PDF e-bills with real text are read very accurately. Scanned PDFs fall back to photo reading.

## Publish on GitHub Pages
1. Create a public repository (e.g. `ting-ting-duit`).
2. Upload everything inside this folder so `index.html` is at the repo root. Keep the `icons` folder.
3. Settings > Pages > Deploy from a branch > `main` > `/ (root)` > Save.
4. Open `https://YOUR-USERNAME.github.io/ting-ting-duit/` in Chrome on Android, then tap **Install** in the header (or Chrome menu > Install app).

## Updating
Replace the files in your repo. Your saved spending is kept. If the phone still shows the old version, increase the number in `CACHE` inside `sw.js` (`tingting-duit-v2` to `v3`).

## Files
- `index.html`, `style.css`, `app.js` - the app
- `scan.js` - receipt and e-bill reader
- `manifest.webmanifest`, `sw.js` - install and offline support
- `icons/` - logo and app icons, `make_icons.py` regenerates them (`pip install pillow`)
