# combkit lab

**A museum you can walk through in your browser, full of exhibits drawn from the `walk` functions of combkit.**

一座可以在瀏覽器裡走進去逛的博物館：每件展品都是 combkit 裡一個「漫步」函數畫出來的，展示箱底座的說明牌寫著名稱、函數和它在畫什麼。

**▶ Walk in · 線上直接逛：[newton313313.github.io/combkit-lab](https://newton313313.github.io/combkit-lab/)**

combkit lab is built on [**Abyssal Garden**](https://github.com/Noniv/abyssal-garden) by **Maksymilian Dendura**. See [Credits](#credits).

![The hall, with the drained tank in the middle](.github/screenshots/hall.jpg)

## Try it

Open **[newton313313.github.io/combkit-lab](https://newton313313.github.io/combkit-lab/)** in **Chrome** or **Edge** on a computer (Windows or Mac), wait a few seconds while the museum is built, then press **Enter**.

It needs a browser with **WebGPU**. Safari 26 and later have it too, but the museum has not been tried there yet.

To run it offline, download [`index.html`](index.html) and open it: nothing to install.

## What's inside

- **A round hall** under a glowing dome, with two rings of glass display cases: 20 pieces from combkit's walk functions and 50 from its walk017 functions. Each case has a plaque with the piece's name, the function call it comes from and what it shows.
- **Two rows of the five Platonic solids** in their own cases.
- **A drained glass tank** in the middle. Seven large walk017 pieces stand on its floor, each with a plaque on a stone stele. A door with sliding glass leaves and a flight of steps lead in.
- **Click to fly, click to read**: aim at any piece and click, and the camera flies to its front. Paths that cross the glass hop over the rim. Click once more there and a placard beside the piece says what it shows.
- **The full definition**: the placard's button opens a sheet with the piece's exact definition and a step-by-step derivation (in Traditional Chinese). The formulas are written in LaTeX and set by the browser itself, through a small converter to MathML, with no library.
- **Different every visit**: the 21 pieces drawn at random (walks, trees, magnets, swarms) get a new seed each time the page opens. `H` shows the seed; add `?seed=` and that number to the address to see the same ones again.
- **A soundscape** made up live as you listen.

| | |
|---|---|
| ![A walk017 piece on the tank floor](.github/screenshots/tank-piece.jpg) | ![A display case with its plaque](.github/screenshots/case.jpg) |
| ![The door into the tank](.github/screenshots/door.jpg) | ![Another piece in the tank](.github/screenshots/bell.jpg) |

## Controls

| | Keyboard & mouse |
|---|---|
| Look around | Move the mouse |
| Walk | `W` `A` `S` `D` |
| Down / up | `Q` / `E` |
| Faster | Hold `Shift` |
| Fly to a piece | Aim the crosshair at it and click |
| Read about a piece | Click it from in front of it (this frees the mouse); click again, press `Esc`, or walk away, to close |
| See its full definition | The button on that placard |
| Viewpoints | `1` to `6` round the tank, `7` out in the hall |
| Menu | `Esc` |
| Sound on / off | `M` |
| Performance stats | `H` |
| Detail level | **Low**, **Medium** or **High** in the menu (reloads the page) |

Walking, a number key or a held finger stops a flight.

**On a touchscreen:** hold one finger down to walk forward and slide it to steer; a second finger goes faster. Tap a piece to fly to it, and tap again to read about it. The `≡` button opens the menu.

## Build it

The readable source is in [`source`](source). To change something and rebuild `index.html` you need [Node.js](https://nodejs.org) 18 or newer:

```bash
cd source
npm install
npm run build
```

`npm run build:readable` writes an unminified `index.html`, and `npm run build:dev` writes `dev.html` with a fly-through (`F`) and a benchmark (`B`).

| File | What's inside |
|---|---|
| [`source/src/main.js`](source/src/main.js) | Renderer, camera, controls, viewpoints, the exhibit layout, picking and the fly-to path |
| [`source/src/world.js`](source/src/world.js) | The hall, the tank, the door and steps, the cases and pedestals |
| [`source/src/walks.js`](source/src/walks.js) | The 20 combkit walk pieces, and the plaques for every piece |
| [`source/src/x017a.js`](source/src/x017a.js) … [`x017e.js`](source/src/x017e.js) | The 50 walk017 pieces |
| [`source/src/shaders.js`](source/src/shaders.js) | Lighting, glass, plaques and the rest of the look (WGSL) |
| [`source/src/audio.js`](source/src/audio.js) | The soundscape |
| [`source/src/quality.js`](source/src/quality.js) | Detail levels |
| [`source/src/math.js`](source/src/math.js) | Noise, random numbers and mesh helpers |
| [`source/catalog.json`](source/catalog.json) | Every piece's category. It is built into `index.html` as readable JSON (`script#catalog`), and can be changed in either; in the browser's console, `museum.groups()` lists the pieces by category |
| [`source/definitions`](source/definitions) | Every piece's definition and derivation, as text with LaTeX formulas: `# id title`, then the definition, `> formula ;; reason` for each step and `! remark`. They are built into `index.html` as they are (`script#defs`); the build stops at a formula it cannot set |
| [`source/template.html`](source/template.html) | The page around the scene: loading bar, menu and labels |
| [`tools/tour`](tools/tour) | Tools that record a tour video of the museum |

## Credits

combkit lab started as a copy of [**Abyssal Garden**](https://github.com/Noniv/abyssal-garden) by **Maksymilian Dendura** ([GitHub](https://github.com/Noniv) · [Ko-fi](https://ko-fi.com/noniv)), released under the MIT License. Its WebGPU renderer, lighting, sound engine, detail levels, controls and single-file build are the base this museum stands on. The sea is drained here, but go and swim through the original: it is beautiful.

[`prompt.txt`](prompt.txt) is the brief Abyssal Garden was made from, kept as it was.

The exhibits are drawn from the `walk` functions of combkit.

## License

[MIT](LICENSE). The original copyright notice for Abyssal Garden is kept in the license file, as the MIT License asks.
