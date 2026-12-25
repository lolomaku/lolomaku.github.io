# LOLOVISION

Clean AR page: no buttons and no scanning frame, just a small label at the top. Each standee gets a transparent PNG placed over it, bottom edges aligned.

## Files

`index.html`, `style.css` and `script.js`. Add `targets.mind` and `overlay-0.png` to `overlay-4.png` yourself.

## Setup

1. Compile your standee prints at https://hiukim.github.io/mind-ar-js-doc/tools/compile (drop them all at once; first = index 0).
2. Save the file as `targets.mind` next to `index.html`.
3. Edit the `STANDEES` list at the top of `script.js`.
4. Host the folder (GitHub Pages or Netlify) and open it over `https://`.

## Alignment

- The PNG is centred on the standee, wider by `scale`, and its bottom edge matches the standee's bottom edge. Its height follows its own proportions.
- To line it up exactly, draw the PNG's canvas so the standee sits at the bottom centre, then adjust `scale`. Use `offsetY` for small corrections.

## Label

Change the text in `index.html` (`#label`). The size and style are in `style.css`.

## Testing

The JavaScript passed a syntax check. It has not been tested with a camera or on a phone.
