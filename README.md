# Unit Circle Study

A small study app for unit-circle trig values. It's plain HTML, CSS and JavaScript, with no build step and nothing to install.

## Download (Windows)

**[Download the zip](https://github.com/Xeneon-76/Unit-Circle-Studier/archive/refs/heads/main.zip)**, unzip it, and double-click
**Unit Circle Study.exe** (the θ icon). The app opens in its own window, like a desktop app, with no browser, tabs or
sign-in prompts. Your settings are saved between sessions.

- Keep the .exe in the unzipped folder with the other files (it uses `index.html` and `launcher\webview2`).
  You can right-click it → **Send to → Desktop (create shortcut)**, or pin the open window to the taskbar.
- The first time, Windows may say "Windows protected your PC" because the program isn't signed. Click **More info → Run anyway**.
- **If Windows blocks it** ("Smart App Control blocked an app" / "isn't trusted"): double-click
  **Unit Circle Study (shortcut setup).cmd** instead. It opens the app in its own window and adds a
  **Unit Circle Study** shortcut with the θ icon to your Desktop and Start menu, so after that you open it from there.
  It only uses Windows and Edge/Chrome, which Smart App Control trusts. (If you move the folder, run it again.)
- It runs on WebView2, the browser engine built into Windows 10 and 11. If that's missing, it opens the app in Edge or Chrome.
  On a Mac, open `index.html` instead.

The launcher is a small C# program in `launcher/`. To rebuild it after changing it, run `launcher\build.ps1`
(and `launcher\make-icon.ps1` to redraw the icon). `launcher\webview2` holds Microsoft's WebView2 SDK files
(from the Microsoft.Web.WebView2 NuGet package, BSD-style license in that folder).

## Use it online

https://xeneon-76.github.io/Unit-Circle-Studier/ (once GitHub Pages is turned on). It can be installed from the browser too,
and works offline after the first visit.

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
