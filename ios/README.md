# Lumin for iPhone

Lumin for iOS 17 and later includes two editing modes. Full Studio uses WebKit and the same bundled editor, workers and models as the public site. It runs offline on a loopback-only address. Quick edit & HDR uses SwiftUI, Vision and Core Image. The two modes have independent photo selections and settings. Save or share a photo before opening it in the other mode.

## Personal installation

1. Open a successful **iPhone build** in GitHub Actions and download **Lumin-iPhone**. Extract the outer ZIP once to get Lumin.ipa and Lumin.sha256. The IPA is unsigned. Do not unzip it.
2. Follow the [SideStore setup guide](https://docs.sidestore.io/docs/installation/prerequisites) on your Windows PC and iPhone. Use the official tools and enter your own account details only on your devices.
3. Save Lumin.ipa in Files. With Wi-Fi and the SideStore tunnel active, use **My Apps → +** in SideStore to select Lumin.ipa and sign it.
4. Keep SideStore and Lumin refreshed before the free seven-day profiles expire. Keep backups of important edits before removing the app or changing signing accounts.

## Build

1. Clone the full repository. The app bundles the models in `docs/network.js` and the inference code in `docs/vision.js`.
2. Open `ios/Lumin.xcodeproj` with Xcode on a Mac. Select the Lumin scheme and an iPhone simulator, then run.
3. For a physical iPhone select a signing team under Signing & Capabilities and use a unique bundle ID. Run with the connected iPhone selected as the destination.

The iPhone build workflow creates unsigned device and simulator archives.
Device installation requires signing. This project does not include any
Apple accounts, signing keys or distribution profiles.

## Quick edit checks

- Open a portrait and a landscape from Photos. The preview uses a smaller image, Apple Vision and Core Image, with the restoration model bundled locally. Native and web grades can differ.
- Compare Original and Edited. Move Auto to zero to remove the automatic contribution. The remaining controls apply separately.
- Use Reference to match overall exposure and color cast. Reset clears the reference. Learn settings remembers the current controls for the subject and light range on this device.
- Test Share and Save to Photos with JPEG, 16-bit Display P3 PNG and 10-bit PQ HEIF. Test HDR with a gain-map photo on an HDR display. Ordinary SDR photos have no lost highlight detail to recover. The editor preview is SDR.

Full Studio has additional controls including multi-reference matching,
local masks, batch editing, comparison and optional encrypted project transfer.
Preferences remain separate between the native and web editors.
