# Trig Values Study

A small study app for unit-circle trig values. It's plain HTML, CSS and JavaScript, with no build step and nothing to install.

## Run it

Open `index.html` in a browser, or serve the folder:

```
python -m http.server 8765
```

and visit http://localhost:8765.

## Study

- **Table**: exact values of sin, cos, tan, csc, sec and cot for every common angle from 0° to 360°. Switch to **Arc functions** to see arcsin through arccot, each with its principal range.
- **Unit Circle**: click any common angle to see its point and all six function values. Labels can show radians, degrees or both, and **Show coordinates** labels every point.

## Practice

- Pick **Regular functions** (angle → value) or **Arc functions** (value → angle), then turn individual functions on or off.
- Answer box: typing `/` starts a fraction, and Backspace in an empty denominator removes it. Type `pi` for π and `sqrt` for √, or use the buttons. Press **undefined** when the value doesn't exist.
- When you miss a question, the correct answer appears as text along with a unit-circle popup showing where the angle is.

### Settings (saved in the browser)

The number sliders have momentum: drag them, or flick them and let them glide. Click the number to type an exact value.


- Number of questions
- Angle units: radians, degrees or mixed
- Optional timer, per question or for the whole round, with an adjustable length
- Show correct answers right after a miss, or only at the end of the round

## Theme

Light mode is the default. The button at the top right switches to a black and white dark mode, and the app remembers your choice.

## Files

- `js/trig.js`: exact values, inverse-function table, answer parser
- `js/unitcircle.js`: SVG unit circle
- `js/slider.js`: momentum slider and rolling-digit counter
- `js/study.js`, `js/practice.js`, `js/app.js`: the UI
