# Niteesh Attiganal Jagadeesh — Engineering Portfolio

Static site: `index.html` + `runtime.js` + `assets/`. No build step.

## Deploy on GitHub Pages

1. On GitHub, create a **public** repository named exactly `niteeshatt.github.io`.
2. Click **uploading an existing file**, drag in everything from this folder
   (`index.html`, `runtime.js`, `.nojekyll`, `README.md` and the `assets` folder), then **Commit changes**.
   - `.nojekyll` is hidden on macOS/Windows: press Cmd+Shift+. (Mac) or enable "Hidden items" (Windows) to see it.
     It's optional, but keeps GitHub from processing the files.
3. Go to **Settings → Pages**. Under *Build and deployment*, set Source to **Deploy from a branch**,
   branch **main**, folder **/ (root)**, then **Save**.
4. After about a minute the site is live at **https://niteeshatt.github.io**.

To update later, upload the changed files to the same repo; Pages redeploys automatically.

## Preview locally

The 3D model is loaded with `fetch`, which browsers block for `file://` pages. Run a local server instead:

```
python3 -m http.server 8000
```

then open http://localhost:8000.

## Adding media

Images, the model and the resume live in `assets/`. Project data (titles, specs, gallery items and their
`src` paths, timeline) is at the top of the `<script>` block in `index.html`.
To fill an empty gallery slot, put the image in `assets/` and set that item's `src` to `'assets/<file>'`.
