# Lumin

[Open Lumin](https://aimens-archive.github.io/lumin/) and try **Compare** on the sample photo. Drag the divider to see what changed. When you open your own photo, Lumin checks the lighting and color, tries several edits and gives you a starting point.

If you like the colors in another photo, use **Match style** to borrow its colors, tone or grain. You can adjust the result before you export it.

## Make it yours

Use **Learn from photo pairs** to show Lumin how you edit. Choose the originals first, then the edited copies. Keep the crops the same and check that the filenames line up. Lumin saves up to 200 examples of your adjustments and uses them on similar photos.

On a phone, look under **More** for learning options. Tap **Light** or **Color** to make adjustments while keeping your photo in view.

## What stays on your device

Photos are processed in your browser. You don't need an account. Learning saves image statistics and adjustments. Saving a project also keeps a local copy of the original photo. Clearing site data removes your projects and preferences.

The small correction model was trained on synthetic examples. Subject detection helps with local adjustments, but masks can miss details. Check the edges before exporting. Large RAW files may open at a reduced size on phones.

## Run locally

From the project folder, run `python -m http.server 8000 --directory docs` and open [localhost:8000](http://localhost:8000/). The editor runs without a build step.

Run the checks with `node --test tests/*.cjs` on Node.js 22 or newer. The optional training script in [training](training/train.py) uses NumPy and scikit-learn to regenerate the correction model.

[Third-party components and licenses](docs/vendor/licenses.txt)
