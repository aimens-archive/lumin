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
