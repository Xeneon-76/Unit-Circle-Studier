# Unit Circle Study

A small study app for unit-circle trig values. It's plain HTML, CSS and JavaScript, with no build step and nothing to install.

## Use it

**Open the app: https://xeneon-76.github.io/Unit-Circle-Studier/**

It runs in the browser with nothing to download. To keep it like an app, use your browser's
**Install** option (the install icon in Chrome/Edge's address bar, or **Share → Add to Home Screen** on iPhone).
Once it has loaded, it also works offline.

## Run it locally

Serve the folder and visit http://localhost:8765:

```
python -m http.server 8765
```

## Study

- **Table**: exact values of sin, cos, tan, csc, sec and cot for every common angle from 0° to 360°. Switch to **Arc functions** to see arcsin through arccot, each with its principal range.
- **Unit Circle**: click any common angle to see its point and all six function values in a panel beside the circle. Labels can show radians, degrees or both, and **Show coordinates** labels every point.

## Practice

- Check **Regular functions** (angle → value), **Arc functions** (value → angle), or both to mix them, and pick which functions from each set to include.
- Answer box: typing `/` starts a fraction, and Backspace in an empty denominator removes it. Type `pi` for π and `sqrt` for √, or use the π and √ buttons. Press **undefined** when the value doesn't exist.
- When you miss a question, the correct answer appears as text along with a unit-circle popup showing where the angle is.

### Settings (saved in the browser)

The sliders are number lines with an orange marker. Drag the marker, or flick it and let it glide. The value shows above the slider; click a box to type an exact value.

- Number of questions
- Angle units: radians, degrees or mixed
- Optional timer, per question or for the whole round; the time limit shows as minutes and seconds
- Coefficients: **None**, **Whole number** (e.g. 3·sin(π/6)) or **Fraction** (e.g. ⅔·arccos(1/2))
- Answer check: **When finished** (review everything at the end) or **After each question** (see whether you were right before moving on)

## Theme

Light mode is the default. Both themes are black and white. The button at the top right switches between light and dark, and the app remembers your choice.

## Files

- `js/trig.js`: exact values, inverse-function table, answer parser
- `js/unitcircle.js`: SVG unit circle
- `js/slider.js`: momentum slider and rolling-digit counter
- `js/study.js`, `js/practice.js`, `js/app.js`: the UI
