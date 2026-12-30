# Evaluating the automatic grade

The benchmark compares the public [previous version](https://github.com/aimens-archive/lumin/tree/eeb6a3c56f5b9994c37e454319833c14af07b441) with the current Balanced search. All tests start with an empty style profile. Scores use the first automatic choice. There is no post-selection of the best candidate against the target.

## Real edits

The [initial set](sources.csv) and [additional set](revisions.csv) identify original authors, licenses and revision timestamps. Both versions of a pair came from the same uploader. Revision comments described light, contrast or color adjustments. [The alignment check](extract.py) compares luminance correlation and absolute changes on sampled pixels. Some pairs have small crop, sharpness, compression or retouching differences that a color grade cannot recreate.

The revision model fits [aggregate measurements](changes.csv) from 191 pairs. Of the 50 reserved pairs, 14 have been used in development. The other 36 were evaluated separately after tuning. Their 15 uploader accounts are absent from the paired training records. This split does not imply that the same subject or photographer never appears in other public datasets.

For each image, Chromium decoded the 250-pixel-wide Commons thumbnail. The initial analysis used up to 300 pixels on the longest side, the search used up to 72, and the final render used up to 860 without enlarging the source. Face, person and semantic model outputs were cached and shared by both versions. The test measures the rendered grade before camera rotation or JPEG encoding. The [table](comparisons.csv) gives the mean of absolute red, green and blue channel errors per pixel. Average the per-photo means within each group. A win requires a smaller error than the unedited photo. Pixel error is sensitive to alignment and does not measure artistic preference.

To refit the revision model from summary statistics, install NumPy, Pillow and scikit-learn. Run `python3 training/revisions.py --fit-only`. To remeasure, prepare two directories of thumbnails with filenames `<id>-0.jpg` for the newer version and `<id>-1.jpg` for the older one, in the same order as the source tables. Run `python3 training/revisions.py <first-directory> <additional-directory>`. File histories can change, so verify both timestamps. See [credits](CREDITS.md).

## Simulated defects

The recovery model uses the same four PxHere shards and split as [the stock model](stock.py). Run `python3 training/recovery.py <shard-directory>` to extract and fit. Each of the 3,072 training photos supplies five unchanged measurements, twelve single changes and seven mixed changes. No pixels ship in the model. On the 348 reserved stock photos, the raw parameter predictor alone beat a zero-change baseline for contrast. The other three parameters need context. The editor gates their contribution using scene brightness, chroma, clipping and other estimates before comparing rendered candidates.

The separate end-to-end recovery exercise used 198 public Commons photos from earlier development. The first 100 guided tuning and the remaining 98 were used for comparison. This set was already used to evaluate the previous release. These are low-resolution checks, with a 72-pixel long edge and no neural masks. On successive photos the input was darkened with gamma 1.65, flattened with 0.68 × channel + 39, brightened with gamma 0.62, or desaturated to 55% of the color difference from luma. The target was the unchanged thumbnail. This is an internal diagnostic. The sample does not represent full-resolution cameras, heavy sensor noise, all skin tones, or personal taste.

## Personal review

Under **Review Auto**, compare to the original or to a matching edit. A separate review asks whether each result is ready, needs work or should be rejected. Skipped files are excluded and reported separately. Those answers are independent of first-export counts. The browser only stores answers when requested. A meaningful personal target is 80 ready results on 100 unfamiliar, varied photos evaluated without manual adjustments.

## Web enhancement

[detail.py](detail.py) trains four local networks on the same CC0 [PxHere split](stock-ids.csv). Run `OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 python training/detail.py /path/to/shards` with NumPy, Pillow and scikit-learn. The run used Pillow 13.0.0 and scikit-learn 1.8.0. It took 32 epochs per network. Only the weights are needed by the editor.

Each photo supplies a luminance crop with 128 sampled centers per task. The predictors use a normalized 5 by 5 neighborhood. One maps low-resolution input to four residuals for 2× enlargement. Three predict a single residual after synthetic Gaussian noise, JPEG compression or Gaussian blur. The browser uses the predictions as local luminance corrections and also treats chroma noise, checks edges and limits changes to likely skin.

The table shows peak signal-to-noise ratio in dB on 44,544 sample centers from the 348 held-out source images. Each network trained on 393,216 centers from 3,072 other images. The upscaling baseline is Pillow bicubic interpolation. For the other tasks it is the damaged input. Values are pooled over luminance errors before rounding, blending, clipping and grading.

| Task | Baseline | Network |
| --- | ---: | ---: |
| 2× enlargement | 27.38 | 28.33 |
| Noise | 26.11 | 30.01 |
| JPEG | 29.28 | 30.00 |
| Defocus | 28.10 | 32.59 |

These tests measure synthetic defects and single passes. They do not predict the quality of a particular photo, 4K resize, real motion blur, skin texture or invented detail. The larger native restoration and monocular depth models are not loaded by the site. Foreground separation uses the existing segmentation, face and near-field estimates.

The separate grade check used the 198 earlier Commons thumbnails described above, including images used in development. The selected grade reduced the mean absolute RGB error on 162 of 198 degraded thumbnails. Mean error across the set went from 23.06 to 16.91 on a 0–255 scale. This exercise used 72-pixel previews, empty preferences and the color treatment alone. We used the set during tuning. It should not be read as a blind preference score.

[Detail tests](../tests/detail.cjs) compare scalar and SIMD predictions, check seam-free strip boundaries and exercise the noise, edge, alpha and command handling. The [browser exercise](../tests/browser/enhance.cjs) imports a synthetic noisy image, inspects a detail, applies a request, undoes and redoes the change, and verifies the dimensions and bit depths of downloaded PNGs.
