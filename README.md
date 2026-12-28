# unshrink

A tiny image lightbox where the picture on the page grows into the viewer. [Try it on the website.](https://unshrink.pulkit.page)

- The picture itself leaves its place, opens to its full shape, and goes back where it came from. Square crops, rounded corners and circles included.
- 1.4 KB on your page before anyone touches an image. The viewer (9 KB) loads when someone hovers, touches or focuses one, and its gestures (4 KB) follow.
- No dependencies and no stylesheet to add.
- Swipe, pinch, double tap, one-finger zoom, pull to close, wheel, trackpad and keyboard.
- You can grab, reverse or close the picture in the middle of any movement.

All sizes are gzipped.

## Install

```sh
npm install unshrink
```

```html
<a href="/photo-large.webp">
  <img src="/photo-small.webp" alt="A ridge at dawn" />
</a>
```

```js
import { unshrink } from "unshrink";

unshrink("a[href$='.webp']");
```

Links keep working without JavaScript, and opening one in a new tab still opens the image. Images added to the page later work too.

## Targets

`unshrink(target, options)` takes a selector, an element, a list of elements, or a list of images:

```js
const viewer = unshrink([
  { src: "/one.webp", alt: "One", caption: "The first" },
  { src: "/two.webp", alt: "Two" },
]);

viewer.open(1);
```

Elements can carry extra details. All of them are optional:

| Attribute                   | Use                                                         |
| --------------------------- | ----------------------------------------------------------- |
| `data-src`                  | The large image, when the element is not a link             |
| `data-srcset`               | Large sources to choose from. More pixels load as you zoom  |
| `data-width`, `data-height` | Size of the large image, so it never adjusts after loading  |
| `data-caption`              | Caption. Without it, the `figcaption` of the figure is used |

A list entry can also have `content`, an element or a function returning one, to show a video or anything else.

## Options

### Look

| Option         | Default   |                                                                                                        |
| -------------- | --------- | ------------------------------------------------------------------------------------------------------ |
| `backdrop`     | `"dark"`  | `"dark"`, `"light"`, `"blur"`, `"glass"`, `"ambient"` (colours from the picture) or any CSS background |
| `controlStyle` | `"solid"` | `"solid"`, `"glass"` or `"plain"`                                                                      |
| `radius`       | `0`       | Corner radius of the open picture                                                                      |
| `padding`      | automatic | Space around the picture: a number, or a function of the screen size                                   |
| `className`    |           | Added to the viewer                                                                                    |

`blur` and `glass` ask more of the graphics chip than the others. Light bending at the edges of glass buttons shows in Chromium browsers; others show frosted glass. In iOS Safari the strip behind the status bar keeps the colour of the page with `glass`; `blur` fills it.

### Movement

| Option       | Default   |                                                   |
| ------------ | --------- | ------------------------------------------------- |
| `animation`  | `"zoom"`  | `"zoom"`, `"fade"` or `"none"`                    |
| `transition` | `"slide"` | Between pictures: `"slide"`, `"fade"` or `"none"` |
| `duration`   | `420`     | Opening and closing time in milliseconds          |
| `bounce`     | `0`       | `0` to `0.6`                                      |
| `gap`        | `24`      | Space between pictures while swiping              |

People who ask their system for less motion get a short fade.

### Behaviour

| Option                                             | Default      |                                                                     |
| -------------------------------------------------- | ------------ | ------------------------------------------------------------------- |
| `gallery`                                          |              | Selector. Pictures inside the same match form one gallery           |
| `loop`                                             | `true`       | The first picture follows the last                                  |
| `preload`                                          | `true`       | Load the pictures on either side                                    |
| `maxZoom`, `tapZoom`                               | automatic    | Times the fitted size                                               |
| `swipe`, `dragToClose`, `pinchToClose`, `keyboard` | `true`       | Switch a gesture or the keys off                                    |
| `wheelToZoom`                                      | `true`       | A mouse wheel zooms. Trackpads always move and pinch                |
| `history`                                          | `false`      | The back button closes the viewer                                   |
| `imageClick`, `doubleTap`                          | `"zoom"`     | `"zoom"`, `"close"`, `"next"`, `"controls"`, `"none"` or a function |
| `backdropClick`                                    | `"close"`    | Same choices                                                        |
| `tap`                                              | `"controls"` | Same choices                                                        |

### Controls

| Option                                  | Default       |                                                                              |
| --------------------------------------- | ------------- | ---------------------------------------------------------------------------- |
| `counter`, `captions`, `arrows`, `zoom` | `true`        | Show each of them, or not                                                    |
| `share`                                 | touch screens | Uses the share sheet of the device                                           |
| `download`                              | `false`       | Adds a download button                                                       |
| `thumbnails`                            | `false`       | A strip of every picture in the gallery                                      |
| `slideshow`                             |               | Milliseconds per picture. Adds a play button                                 |
| `autoplay`                              | `false`       | Start the slideshow at once                                                  |
| `hideControlsAfter`                     |               | Milliseconds without movement                                                |
| `buttons`                               |               | `[{ label, icon, onClick }]`, where `icon` is an SVG path on a 24 by 24 grid |
| `labels`                                | English       | Every label, for translation                                                 |

On touch screens the controls move to the bottom, within reach of a thumb.

### Hooks

`item(element, item)` changes what an element opens. `onOpen`, `onChange` and `onClose` receive the viewer.

## Viewer

`open(index)`, `close()`, `next()`, `previous()`, `go(index)`, `zoomTo(scale)`, `toggleZoom()`, `destroy()`, and the values `index`, `item`, `isOpen` and `element`.

## Colours

```css
.unshrink {
  --unshrink-background: #101014;
  --unshrink-color: #fff;
  --unshrink-control: rgb(20 20 22 / 0.6);
  --unshrink-control-hover: rgb(60 60 64 / 0.8);
  --unshrink-font: inherit;
}
```

## Keys

| Key                             |                           |
| ------------------------------- | ------------------------- |
| Left, Right, Page Up, Page Down | Change picture            |
| Up, Down                        | Move a zoomed picture     |
| `+`, `-`, `0`, `z`              | Zoom in, out, fit, toggle |
| Escape                          | Close                     |

## Trackpad and mouse

| Gesture                | At full view                | Zoomed in              |
| ---------------------- | --------------------------- | ---------------------- |
| Pinch                  | Zoom, or pinch in to close  | Zoom under the pointer |
| Two fingers sideways   | Next or previous, following | Move the picture       |
| Two fingers up or down | Pull away to close          | Move the picture       |
| Mouse wheel            | Zoom                        | Zoom                   |

## Browsers

Chrome and Edge 92, Safari 15.4, Firefox 98, and newer. In older browsers the link simply opens the image.

## Benchmarks

Gzipped script and styles, and main thread work on a processor slowed four times, against five other lightboxes on the same page. The [website](https://unshrink.pulkit.page/benchmarks) has the charts, and every sample is in [`bench`](bench). `bun run bench` repeats them after `bun install` in that folder.

## Development

```sh
bun install
bunx playwright install chromium firefox webkit
bun run dev
bun run check
```

To release, change the version in `package.json`. Once that reaches `main` and the checks pass, it goes to npm and gets a GitHub release.

## License

MIT
