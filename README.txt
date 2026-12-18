KILAUEA WATCH — iPhone web app
================================

WHAT THIS IS
A tiny installable web app (PWA) that puts Kilauea status, UWD tiltmeter plots,
and the three official USGS summit webcams in one place.

DEPLOY IN 2 MINUTES (no coding)
1. Unzip this folder.
2. Go to https://app.netlify.com/drop
3. Drag the whole "kilauea-watch" folder onto the page.
4. Netlify gives you a public https://...netlify.app URL.
5. On your iPhone, open that URL in Safari.
6. Tap Share -> Add to Home Screen.

It then opens full-screen like an app and keeps its shell cached offline.
The webcam and USGS links need internet, as expected.

OTHER FREE HOSTS
- Cloudflare Pages: Workers & Pages -> Create -> Pages -> Upload assets.
- GitHub Pages: push these files to a repo, Settings -> Pages.
- Vercel: drag folder into vercel.com/new.

FILES
index.html ............ the app
manifest.webmanifest .. home-screen metadata
sw.js ................. offline shell cache
icon-180.png .......... iPhone home-screen icon
icon-512.png .......... large icon

EDITING
All text, colors, and links are in index.html. Search for "ADVISORY" or the
metric values to update the status snapshot after a new USGS daily update.

LINKS USED
- Webcams: https://volcanoes.usgs.gov/observatories/hvo/cams/panorama.php?cam=V1cam (and V2/V3)
- UWD plots: https://www.usgs.gov/volcanoes/kilauea/science/monitoring-data-kilauea
- Updates: https://www.usgs.gov/volcanoes/kilauea/volcano-updates

This is an unofficial viewer. Data and imagery belong to USGS.


AUTO-UPDATING DATA
==================
The dashboard reads data.json. A GitHub Actions workflow in
.github/workflows/update-data.yml checks the USGS Kilauea daily update every
30 minutes and rewrites data.json when the tilt or alert values change.

After uploading to GitHub:
1. Settings -> Actions -> General -> Workflow permissions
2. Choose "Read and write permissions" and Save.
3. Actions tab -> "Update Kilauea data" -> Run workflow.

If Actions is not enabled, edit data.json manually after each HVO update.


LIVE DATA ON NETLIFY
====================
The app calls /.netlify/functions/data. That function runs on Netlify's server,
fetches the USGS Kilauea update page and the USGS earthquake catalog, parses the
values, and returns JSON. Because the request comes from Netlify's server rather
than your phone, browser CORS restrictions do not apply.

Deploy:
1. Push this folder to GitHub (files at repository root).
2. Netlify -> Add new site -> Import an existing project -> GitHub -> select repo.
3. Build command: leave empty. Publish directory: .
4. Deploy. Netlify automatically detects netlify/functions.

If the function fails, the app falls back to data.json and shows "fallback" in
the timestamp line. Check Netlify -> Functions -> data -> logs for the error.

No GitHub Actions or manual data edits are required.
