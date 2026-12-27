# Lumin

[Open Lumin](https://aimens-archive.github.io/lumin/) and tap **Compare** to drag the divider across the sample. Open your own photo to get an edit fitted to its lighting, colors and subject. Lumin tries variations of the grade and checks the results for clipped highlights, crushed shadows and color shifts. Tap the scene name to inspect the automatic changes.

On iPhone, open the link in Safari and use **Share → Add to Home Screen**. Under **Light**, **Color**, **Effects** or **Masks**, tap the expand icon beside the slider to keep your photo large while adjusting it. Press and hold + or − for small continuous changes. Undo reverses the whole gesture.

## Personal edits

- **Match style** takes one or more references. Choose color, tone and grain separately. **Match regions** compares skin, sky, foliage, water, background and shadows when both photos contain them. Check mask edges before exporting.
- **Learn my edits** remembers your adjustments for similar photos. A portrait and a night scene can have different preferences. Find more learning tools under **More** on a phone.
- **Learn from photo pairs** accepts originals followed by your edited copies. Match filenames and crops. Lumin stores adjustment examples for up to 200 photos.
- **Projects** saves an editable copy in this browser. Clearing site data removes local projects and preferences. Keep your originals. Large RAW files may open at reduced dimensions on phones.

## Optional device transfer

Editing and learning run in the browser. No account is needed. Sync is manual and uses encrypted copies on Supabase.

1. Open **Projects → Sync devices** and select **New code**. Save the code privately. Lumin forgets it on reload. Anyone with the code can open, replace or remove the synced copies. Lost codes cannot be recovered.
2. Choose **My style and preferences** to send learned adjustments, scene measurements, ratings and look profiles without photos. Or select one of three project slots, then choose a saved project. Each slot holds about 10 MB. A project includes the original file, its metadata and the editable settings.
3. Tap **Send**. On another device paste the same code, select the same slot and tap **Receive**. Projects arrive as new local copies. Preferences merge, with local entries taking priority on conflicts.
4. **Remove copy** clears the selected remote slot and keeps local copies. Shared storage is limited. Keep a separate backup of important photos and edits.

## How automatic correction works

A small neural network estimates changes in brightness, contrast, saturation and warmth. Its predictions are one input to scene analysis and grading. It learned from measurements of 78 pairs of Wikimedia Commons photo revisions and 32 simulated variations per pair. Another 14 photo pairs were held out. On those real revisions mean absolute parameter error was 0.0477, compared with 0.0495 for leaving the controls unchanged. This measures adjustment prediction only. The examples favor architecture and landscapes and have limited portrait coverage.

[Photo credits and model license](training/CREDITS.md) · [Revision dates and splits](training/sources.csv) · [Third-party components](docs/vendor/licenses.txt)

## Run and test

Serve the editor with `python3 -m http.server 8000 --directory docs` and open [localhost:8000](http://localhost:8000/). There is no build step.

Run the engine tests with `node --test tests/*.cjs` on Node.js 22 or newer. For the full check, install Playwright and Chromium, then run `bash scripts/check.sh`. The browser tests use isolated local storage and an in-memory sync service. Preview timings cover CPU rendering only.

```sh
npm install --no-save --ignore-scripts playwright@1.56.1
npx playwright install chromium webkit
CHECK_WEBKIT=1 bash scripts/check.sh
```

To refit the correction model from the included measurements, install NumPy and scikit-learn and run `python3 training/train.py`. [The extraction script](training/extract.py) documents how to rebuild the measurements from the credited revisions.
