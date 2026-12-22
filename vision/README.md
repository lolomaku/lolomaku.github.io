# Standee AR

Scan an acrylic standee and flip it: the camera view shows your back-view PNG. Includes photo and video capture.

## Files

| File | Contents |
|---|---|
| `index.html` | Page markup and library script tags |
| `style.css` | Controls, recording timer, preview modal |
| `script.js` | Standee list, AR scene, flip logic, capture, sharing |

Add these yourself, in the same folder: `targets.mind` and `back-0.png` to `back-4.png`. Optional: front animations (`frontVideo`).

## How flipping works

MindAR recognises a standee by its printed image. **If both sides carry the same print, the camera cannot tell them apart.** There are two ways to handle this, set per standee in `STANDEES`:

1. **Distinct back (reliable).** Give the back a slightly different print and compile it as its own target. Set `backTarget` to its position in `targets.mind`. The back PNG then appears exactly when the back is seen.
2. **Same print (guessed).** Leave `backTarget: null`. The page assumes a flip when the standee turns well away from the camera (`FLIP_MIN_TILT`), disappears for under `FLIP_MAX_GAP` ms, then returns. Fast flips, or a hand covering it, can be missed or wrongly counted, so a **Flip view** button lets the user correct it.

## Compile targets

1. Open https://hiukim.github.io/mind-ar-js-doc/tools/compile
2. Drop in all target images at once. The first is index 0, then 1, and so on. Check the preview order.
3. Download as `targets.mind` and put it next to `index.html`.

Example for 5 standees with the same print on both sides: front images in order, so `frontTarget` is 0 to 4.

## Settings (top of `script.js`)

- `scale` stretches the overlay relative to the print width. Back PNGs should use the same canvas size and framing as the front print, so they line up.
- Up to 2 targets are tracked at once.

## Host it

Upload the folder to GitHub Pages or Netlify and open the `https://` link on your phone. The camera won't work from a double-clicked file. Filenames are case-sensitive.

## Capture

Photos are PNG. Recordings are MP4 where supported, otherwise WebM, with no sound, up to 60 seconds.

## Testing

The JavaScript passed a syntax check. It has not been tested with a camera or on a phone, and the flip guess in particular needs real-world tuning.
