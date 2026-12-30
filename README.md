# Lumin

[Open Lumin](https://aimens-archive.github.io/lumin/) and tap **Compare** to drag the divider across the sample. Open your own photo to get an edit fitted to its lighting, colors and subject. Lumin tries variations of the grade and checks the results for clipped highlights, crushed shadows and color shifts. Tap the scene name to inspect the automatic changes.

On iPhone, open the link in Safari and use **Share → Add to Home Screen**. Under **Light**, **Color** or **Effects**, tap the expand icon beside the slider to keep your photo large while adjusting it. Press and hold + or − for small continuous changes. Undo reverses the whole gesture.

## Lumin Intelligence on the web

Open a photo and tap **Enhance** beside Export. Lumin samples the original pixels, checks the subject and light, and previews four treatments. A green dot marks the suggestion. Natural can keep the source grade when the extra changes would hurt the result. Cinematic shapes shadow and highlight color, Professional balances tone and subject lighting, and Creative pushes color separation.

- Use **Original** to compare. Tap the picture or **Detail** to inspect a patch before the grade when restoration or upscaling is active. Tap again to return.
- **Restoration** can reduce noise, soften JPEG blocks and recover mildly blurred edges. Auto skips unnecessary processing. Faces and likely skin get a lighter touch.
- **Keep original colors** skips the grade. The text box recognizes requests such as “make this look professionally photographed”, “clean up noise, keep colors” and “upscale to 4K”. These are local editing commands. Check the selected controls before applying.
- **Output** offers the original size, AI 2× and 4K at 3840 pixels on the long edge. Images under 1600 pixels start with 2× suggested. The 4K option can shrink larger images. Small originals can use two learned passes followed by resizing. Missing detail is estimated and badly blurred faces or text may stay blurry.
- Check any crop and leveling suggestions. The crop is optional. **Apply enhancement** replaces the grade, keeps your masks and repairs, and records one undo step. The original file stays intact. The shaded area outside a crop is excluded from export.
- **Export** also offers upscaling independently. Check the dimensions before downloading. Large 2× exports can default to streamed 16-bit PNG. The browser and memory budget limit the available sizes. Restored wide-gamut exports go through sRGB. Batch JPEGs keep the 3072-pixel limit.

Enhancement runs locally. Once the offline copy is ready, the browser can use the bundled models without a connection. The CPU workers process overlapping strips, with WebAssembly SIMD where available. The editor reuses the restored preview while you move sliders. See [model training and checks](training/EVALUATION.md#web-enhancement) for the scope of the tests.

## Editing a photo

- **Auto picks** offers five edits for the photo. The first is the recommended grade. Swipe across the others to try different lighting, depth and color. Lumin compares three strengths for each alternative and rewards visible differences while checking for lost detail. Tap the scene name to see what changed.
- **Films → Library** previews 96 looks on the current image. Search by name or mood and star favorites for this browser. The 80 film-inspired palettes are original interpretations. The other 16 looks include color studies and a neutral starting point.
- **Auto style** previews three new searches on your photo. Subtle favors small corrections. Balanced is the default. Bold tests stronger color separation and directional light. Check **Use this style for future photos** to change the default.
- **Light → Depth separation** adjusts the foreground and background in opposite directions. The estimate combines subject masks, detail and position. **Effects → Sharpen** and **Denoise** work on source pixels and protect edges.
- In **Studio** or **More**, try “slightly lift shadows, cooler sky, warmer lights, keep skin natural, no grain”. Requests are parsed on the device. Use commas between changes and **Undo** to revert all of them in one step.
- **Light → Relight** adjusts the light around a detected subject while keeping the background separate. Where the subject is uncertain, Lumin uses a soft central adjustment. Review the result with Compare.
- Open multiple photos and choose **Grade all**. Individual edits take priority unless you uncheck **Keep individual edits**. Album consistency pulls similar scenes toward their group’s median brightness, contrast and color. Night shots and high-key scenes stay in separate groups. Choose Off for independent results or enable sharing the current look across the set. The ZIP contains JPEGs up to 3072 px on the long edge.
- **Export** offers 16-bit Display P3 PNG when the browser exposes a wide-color canvas. Lumin uses an sRGB preview and retains extra source colors at clipped channels when the decoder exposes them. Web exports are SDR. Exporting to a 16-bit file cannot restore detail lost in an 8-bit original.

## Editing part of a photo

Open **Tools** below the photo. On a phone, pinch to zoom or select **Pan**. Hold the eye to see the original. Tap **Done** to keep an adjustment or the back arrow to discard it.

- **Selective** targets colors near a point. Drag the pin and adjust Size and Color range. Tap Mask to see the selection in red.
- **Add light** places a colored light on the image. Change its strength, color, size, feather, shape and angle. Repeat to add more lights.
- **Radial** makes an ellipse. **Linear** fades from the first handle to the second. **Brush** can start with a tap on an object using Smart pick. **AI masks** starts from a region such as sky, skin or foliage. Use the two brushes to include or exclude areas.
- **AI erase** works best on small distractions. Tap with Smart pick or brush in the selection. The scene model finds connected objects when available. If it cannot isolate a small object, the tool selects neighboring colors instead. Tap Erase and compare Texture, Smooth and Patch before keeping a result. Fills come from surrounding pixels. Check edges, shadows and reflections, especially on large or detailed objects.
- **Layers** lets you adjust, duplicate, reorder, hide or remove up to 12 lights and masks. Repairs can be hidden or removed. Each repair is made from the image as it appeared after earlier repairs.
- Save a project to return to these edits. They stay with that image when you switch grades. Batch look matching skips local layers on other photos. A global LUT contains no spatial adjustments.

## Personal edits

- **Match style** takes one or more references. Choose color, tone, lighting and grain separately. Lighting measures color casts in shadows, midtones and highlights. Give the first reference extra weight for a blend that favors one photo. **Match regions** compares skin, sky, foliage, water, background and shadows when both photos contain them. Check mask edges before exporting.
- **Learn my edits** remembers your adjustments for similar photos. A portrait and a night scene can have different preferences. Find more learning tools under **More** on a phone.
- **Learn from photo pairs** accepts originals followed by your edited copies. Match filenames and crops. Lumin stores adjustment examples for up to 200 photos.
- **Choose between two edits** shows two alternatives in random order. A vote steers the next search for a similar scene. It only saves a full edit when you separately choose to teach it. Clear edit history removes both kinds of example.
- **My Auto results** optionally records whether you kept the automatic settings at first export, over the last 100 opened photos you exported. The 80% target is a personal goal. Counts stay local. Batch ZIPs and the demo are excluded.
- **Review Auto** compares a shuffled pair against the original or a matching edit from another app. Choose **Would I export this?** to judge an entire set, including the photos you reject. You can save answers on this device or download a report without filenames.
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

A new correction network uses 24 examples per stock photograph, including untouched samples. It estimates gamma, contrast, saturation and color cast. A second model learns smaller tone and color shifts from 191 pairs of real photo revisions. Auto compares rendered candidates with each other and the source. It checks the two leading approaches on a denser sample when the input is large enough. Personal examples and A/B preferences influence the final choice.

### Testing the final image

These numbers compare the Balanced grade with a known target using mean absolute RGB error on a 0–255 scale. Smaller is closer. Each photograph has equal weight. The last column counts how often Auto got closer to the target than the untouched input.

| Comparison | Unchanged | Previous | Current | Closer, previous → current |
| --- | ---: | ---: | ---: | ---: |
| 36 new photo revisions | 7.08 | 7.85 | 7.19 | 11 → 18 |
| 14 earlier development pairs | 6.34 | 7.35 | 6.90 | 2 → 3 |
| 98 simulated defects | 23.03 | 21.73 | 17.59 | 65 → 80 |

The 36 new pairs come from 15 uploaders outside the training group. Their original edits are often subtle. On average, leaving them alone still came slightly closer to the later revision. The 14 earlier pairs helped guide design. Simulations test technical recovery. None of these tests measures whether a person would prefer the result. See [the evaluation method](training/EVALUATION.md) and [per-photo results](training/comparisons.csv).

Detailed scene masks combine a quantized DeepLab model with face and person detection. Each detected face supplies a local color sample for skin protection. These models run in the browser. They can miss fine edges, infer the wrong subject or mistake colored lighting for an unwanted cast.

[Photo credits and model license](training/CREDITS.md) · [First revision set](training/sources.csv) · [Additional revision set](training/revisions.csv) · [Third-party components](docs/vendor/licenses.txt)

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
