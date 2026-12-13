# TiNG-TiNG DuIT

A minimalist, offline money tracker you can install on Android as an app (PWA). All data stays on your phone (browser local storage). Currency: RM.

## Tabs
1. **Daily** – pick a date, enter the amount, choose an item (Food, Petrol, Groceries, Bills, Others + type your own). Shows the day's total and list.
2. **Month** – choose a month to see the total and the daily spending list (odd/even days alternate in colour).
3. **Summary** – total for every month (odd/even months alternate in colour).

## Publish on GitHub Pages
1. Create a new repository on GitHub (e.g. `ting-ting-duit`), public.
2. Upload **everything inside this folder** (so `index.html` is at the repo root). Keep the `icons` folder.
3. Go to **Settings → Pages → Build and deployment**, choose **Deploy from a branch**, branch `main`, folder `/ (root)`, then **Save**.
4. After a minute your app is live at `https://YOUR-USERNAME.github.io/ting-ting-duit/`.

## Install on Android
Open the link in **Chrome**, then tap the **Install** button in the app header (or Chrome menu ⋮ → **Install app**). It will appear on your home screen and work offline.

## Updating the app
After changing any file, increase the number in `CACHE` (`tingting-duit-v1` → `v2`) inside `sw.js` so phones fetch the new version.

## Files
- `index.html`, `style.css`, `app.js` – the app
- `manifest.webmanifest`, `sw.js` – installability and offline support
- `icons/` – logo and app icons
- `make_icons.py` – optional script that regenerates the icons (`pip install pillow`)
