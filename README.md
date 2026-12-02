# AgosRosa: Drainage & Canal Waste Classifier

ELECT IT-E1 Final Project, Group 10. A mobile-friendly web app that classifies the
visible condition of roadside drains and canals from a photo, then prepares an
incident report for the barangay.

## Current status (Stage 2 – Frontend)

| Part | Status |
|---|---|
| Screens (Home, Inspect, Result, Report, About/Privacy) | Built |
| Camera / gallery input, preview, retake, remove, validation | Built |
| Severity mapping and 70% uncertainty rule | Built |
| Report form, report text, copy to clipboard | Built |
| **Trained model (Teachable Machine / TensorFlow.js)** | **Not yet integrated** |
| Save as image, share, optional GPS | Planned (Stage 4) |
| Offline support (service worker) | Planned (Stage 5) |

The app does not show any AI result until the real exported model is connected.

## How to run

Open the `AgosRosa` folder in VS Code, install the **Live Server** extension, right-click
`index.html` and choose **Open with Live Server**. (From Stage 3 on, the app must be
served over `http://localhost` or HTTPS. Double-clicking `index.html` will not load the model.)

To look at the result and report screens before the model exists, open
`http://localhost:5500/index.html?preview=1` (the port may differ). A yellow banner
shows that the numbers are sample data, not AI output.

## Folder guide

```
index.html        the single page that holds all screens
css/styles.css    all styling (colors are CSS variables at the top)
js/utils.js       helpers and shared state
js/severity.js    classes, severity levels, actions, 70% rule
js/classifier.js  model loading (stub until Stage 3)
js/camera.js      camera/gallery input and preview
js/result.js      result screen
js/report.js      report form and text
js/app.js         screen navigation
model/            exported Teachable Machine files go here (Stage 3)
dataset/          class folders for the photo dataset
```
