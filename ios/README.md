# Lumin for iPhone

This is a native quick editor for iOS 17 and later. For the full browser
editor, open [Lumin](https://aimens-archive.github.io/lumin/) in Safari
and choose Share → Add to Home Screen.

## Build

1. Clone the full repository. The app bundles the models in `docs/network.js` and the inference code in `docs/vision.js`.
2. Open `ios/Lumin.xcodeproj` with Xcode on a Mac. Select the Lumin scheme and an iPhone simulator, then run.
3. For a physical iPhone select a signing team under Signing & Capabilities and use a unique bundle ID. Run with the connected iPhone selected as the destination.

The iPhone build workflow creates unsigned device and simulator archives.
Device installation requires signing. This project does not include any
Apple accounts, signing keys or distribution profiles.

## What to test

- Open a portrait and a landscape from Photos. The preview uses a smaller image, Apple Vision and Core Image, with the restoration model bundled locally. Native and web grades can differ.
- Compare Original and Edited. Move Auto to zero to remove the automatic contribution. The remaining controls apply separately.
- Use Reference to match overall exposure and color cast. Reset clears the reference. Learn settings remembers the current controls for the subject and light range on this device.
- Test Share and Save to Photos with JPEG, 16-bit Display P3 PNG and 10-bit PQ HEIF. Test HDR with a gain-map photo on an HDR display. Ordinary SDR photos have no lost highlight detail to recover. The editor preview is SDR.

The web studio has additional controls including multi-reference matching,
local masks, batch editing, comparison and optional encrypted project transfer.
Preferences remain separate between the native and web editors.
