# AgosRosa: Drainage & Canal Waste Classifier

ELECT IT-E1 Final Project, Group 10. A mobile-friendly web app that classifies the
visible condition of roadside drains and canals from a photo, then prepares an
incident report for the barangay.

## Current status (UI/UX update)

| Part | Status |
|---|---|
| Screens (Home, Inspect, Result, History, Report, About/Privacy) | Built |
| Camera / gallery input, preview, retake, remove, validation | Built |
| Severity mapping and 70% uncertainty rule | Built |
| Report form, report text, copy to clipboard | Built |
| Model loading and real inference code (`js/classifier.js`) | Written and tested with throwaway test models only |
| **Your trained model files in `model/`** | **Not yet added, so the app shows "Not yet integrated"** |
| Optional GPS, save report as image, native share | Built (Stage 4) |
| Offline app shell (service worker, manifest, icons, offline page) | Built (Stage 5). Model caching is prepared but untested until the model exists |

| Scan-line loading, real processing states, animated result and confidence bar | Built (UI/UX update) |
| In-app camera (preview, capture, retake), toasts, page/card animations | Built (UI/UX update) |
| On-device classification history | Built (UI/UX update) |

The app does not show any AI result until the real exported model is connected.

### UI/UX update notes
- **Loading states** are tied to real work: Preparing image, Loading model (only if the model is really still loading), Analyzing image. No fake delays.
- **History** stores only the label, confidence and date/time in this browser (localStorage). No photos, GPS or report details. Users can delete entries or clear all.
- **In-app camera** needs HTTPS or localhost; otherwise the phone's camera app is used.
- **Reduced motion**: animations switch off if the device asks for it.
- **Offline cache**: this update bumps `SHELL_VERSION` to `v2` in `service-worker.js`. Keep your own `ASSET_VERSION`, and do not overwrite your `model/` folder.

## How to run

Open the `AgosRosa` folder in VS Code, install the **Live Server** extension, right-click
`index.html` and choose **Open with Live Server**. (From Stage 3 on, the app must be
served over `http://localhost` or HTTPS. Double-clicking `index.html` will not load the model.)

To look at the result and report screens before the model exists, open
`http://localhost:5500/index.html?preview=1` (the port may differ). A yellow banner
shows that the numbers are sample data, not AI output.

## Adding your model

1. In Teachable Machine: Export Model, TensorFlow.js tab, Download my model, then unzip.
2. Copy `model.json`, `metadata.json` and `weights.bin` into the `model/` folder (keep these file names;
   if the weights file has another name, tell the developer).
3. Reload the app. The About page and Inspect screen show the model status:
   "Integrated, not yet tested" means the model loaded and its classes matched.
   The app matches classes **by name** (Clear, Clogged with Solid Waste, Obstructed by Leaves/Silt), not by order.
4. Change `ASSET_VERSION` in `service-worker.js` whenever the model files change.
5. Only after the Phase 3 tests are done and recorded, set `TESTED = true` in `js/classifier.js`.

Libraries in `js/lib/` (Apache-2.0 licensed): TensorFlow.js 1.3.1 and @teachablemachine/image 0.8.5,
the versions Teachable Machine's own export instructions use. They are stored locally so offline use works.

## Offline support – things to know

- The service worker only runs on `http://localhost` or HTTPS (GitHub Pages is HTTPS).
- Page files use "network first": when online you always get the newest files, and a saved copy is used offline.
- The model (`model/`) and libraries (`js/lib/`) use "cache first". **When you replace the model files, change
  `ASSET_VERSION` in `service-worker.js` (v1 to v2)** so phones download the new model.
- While editing code with Live Server, if the browser keeps showing old files: DevTools, Application tab,
  Service Workers, tick **Update on reload** (or click Unregister).
- To test offline: open the app online once, then DevTools, Network tab, choose **Offline**, and reload.

## Folder guide

```
index.html        the single page that holds all screens
css/styles.css    all styling (colors are CSS variables at the top)
js/utils.js       helpers and shared state
js/severity.js    classes, severity levels, actions, 70% rule
js/classifier.js  model loading and real inference
js/history.js     on-device classification history
js/camera.js      camera/gallery input and preview
js/result.js      result screen
js/report.js      report form and text
js/app.js         screen navigation
model/            exported Teachable Machine files go here (Stage 3)
dataset/          class folders for the photo dataset
```
