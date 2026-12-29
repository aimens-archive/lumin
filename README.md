# Lumin

[Open Lumin](https://aimens-archive.github.io/lumin/) and tap **Compare** to drag the divider across the sample. Open your own photo to get an edit fitted to its lighting, colors and subject. Lumin tries variations of the grade and checks the results for clipped highlights, crushed shadows and color shifts. Tap the scene name to inspect the automatic changes.

On iPhone, open the link in Safari and use **Share → Add to Home Screen**. Under **Light**, **Color**, **Effects** or **Masks**, tap the expand icon beside the slider to keep your photo large while adjusting it. Press and hold + or − for small continuous changes. Undo reverses the whole gesture.

## Editing a photo

- **Auto** fits the first grade to the photo. Tap the scene name to see what changed and which subjects Lumin detected. The first pass is available while detailed masks are still being computed.
- **Light → Relight** adjusts the light around a detected subject while keeping the background separate. Where the subject is uncertain, Lumin uses a soft central adjustment. Review the result with Compare.
- Open multiple photos and choose **Grade all**. Album consistency pulls similar scenes toward their group’s median brightness, contrast and color. Night shots and high-key scenes stay in separate groups. Choose Off for independent results or enable sharing the current look across the set. The ZIP contains JPEGs up to 3072 px on the long edge.
- **Export** offers 16-bit Display P3 PNG when the browser exposes a wide-color canvas. Lumin uses an sRGB preview and retains extra source colors at clipped channels when the decoder exposes them. Web exports are SDR. Exporting to a 16-bit file cannot restore detail lost in an 8-bit original.

## Personal edits

- **Match style** takes one or more references. Choose color, tone, lighting and grain separately. Lighting measures color casts in shadows, midtones and highlights. Give the first reference extra weight for a blend that favors one photo. **Match regions** compares skin, sky, foliage, water, background and shadows when both photos contain them. Check mask edges before exporting.
- **Learn my edits** remembers your adjustments for similar photos. A portrait and a night scene can have different preferences. Find more learning tools under **More** on a phone.
- **Learn from photo pairs** accepts originals followed by your edited copies. Match filenames and crops. Lumin stores adjustment examples for up to 200 photos.
- **Choose between two edits** shows two alternatives in random order. The selected edit and the direction of your vote inform the next Auto search for a similar scene. Clear edit history removes both kinds of example.
- **My Auto results** optionally records whether you kept the automatic settings at first export, over the last 100 opened photos you exported. The 80% target is a personal goal. Counts stay local. Batch ZIPs and the demo are excluded.
- **Blind comparison** shuffles Lumin and your other editor’s results. Select the originals and matching edits in filename order. Pick A, B or Tie and optionally select the reason. You can save the results as JSON. You supply the other editor’s exports.
- **Projects** saves an editable copy in this browser. Clearing site data removes local projects and preferences. Keep your originals. Large RAW files may open at reduced dimensions on phones.

## Optional device transfer

Editing and learning run in the browser. No account is needed. Sync is manual and uses encrypted copies on Supabase.

1. Open **Projects → Sync devices** and select **New code**. Save the code privately. Lumin forgets it on reload. Anyone with the code can open, replace or remove the synced copies. Lost codes cannot be recovered.
2. Choose **My style and preferences** to send learned adjustments, scene measurements, ratings and look profiles without photos. Or select one of three project slots, then choose a saved project. Each slot holds about 10 MB. A project includes the original file, its metadata and the editable settings.
3. Tap **Send**. On another device paste the same code, select the same slot and tap **Receive**. Projects arrive as new local copies. Preferences merge, with local entries taking priority on conflicts.
4. **Remove copy** clears the selected remote slot and keeps local copies. Shared storage is limited. Keep a separate backup of important photos and edits.

## How automatic correction works

A small neural network estimates changes in brightness, contrast, saturation and warmth. Its predictions are one input to scene analysis and grading. It learned from measurements of 78 pairs of Wikimedia Commons photo revisions and 32 simulated variations per pair. Another 14 photo pairs were held out. On those real revisions mean absolute parameter error was 0.0477, compared with 0.0495 for leaving the controls unchanged. This measures adjustment prediction only. The examples favor architecture and landscapes and have limited portrait coverage.

Two additional networks use 3,072 stock photos with ten simulated changes each. One estimates restoration settings, while the other ranks candidate edits by how closely their tonal and color statistics resemble intact photos. In 3,480 comparisons across 348 held-out photos, the ranking model scored the intact photo higher 2,561 times (73.6%). This measures sensitivity to simulated defects. Only your own comparisons can measure whether you like the results.

The final render is a separate test. On the 14 real revision pairs, Lumin’s mean absolute RGB difference from the photographer’s later version was 7.35 levels out of 255, compared with 6.34 for the unedited input. Lumin got closer in two cases, tied in two and moved farther away in ten. These photos helped guide development. Pixel similarity cannot tell us which edit a viewer prefers. The editor includes blind comparison for that.

Detailed scene masks combine a quantized DeepLab model with face and person detection. Each detected face supplies a local color sample for skin protection. These models run in the browser. They can miss fine edges, infer the wrong subject or mistake colored lighting for an unwanted cast.

[Photo credits and model license](training/CREDITS.md) · [Revision dates and splits](training/sources.csv) · [Third-party components](docs/vendor/licenses.txt)

## Native project

A separate [iPhone quick editor](ios/README.md) includes SwiftUI, Core Image, local correction models and an experimental HDR export path. It requires a signed build for device use. The public Pages editor works independently.

## Run and test

Serve the editor with `python3 -m http.server 8000 --directory docs` and open [localhost:8000](http://localhost:8000/). There is no build step.

Run the engine tests with `node --test tests/*.cjs` on Node.js 22 or newer. For the full check, install Playwright and Chromium, then run `bash scripts/check.sh`. The browser tests use isolated local storage and an in-memory sync service. Preview timings cover CPU rendering only.

```sh
npm install --no-save --ignore-scripts playwright@1.56.1
npx playwright install chromium webkit
CHECK_WEBKIT=1 bash scripts/check.sh
```

To refit the correction model from the included measurements, install NumPy and scikit-learn and run `python3 training/train.py`. [The extraction script](training/extract.py) documents how to rebuild the measurements from the credited revisions.
