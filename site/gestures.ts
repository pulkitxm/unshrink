import { gallery, type Page, rows } from "./shell.ts";

const devices: [string, string, string, [string, string][]][] = [
  [
    "touch",
    "Touch",
    "The picture stays under your fingers the whole way. On touch screens the buttons sit at the bottom, within reach of a thumb.",
    [
      ["Swipe sideways", "Goes to the next or previous picture. Let go early and it slides back."],
      ["Pinch", "Zooms between your fingers. Pinch in from the full picture to close it."],
      ["Double tap", "Zooms in where you tapped. Do it again to see the whole picture."],
      [
        "Double tap and hold",
        "Slide your thumb down to zoom in and up to zoom out, with one hand.",
      ],
      [
        "Pull up or down",
        "The picture comes loose and shrinks as you pull. Let go to send it back to the page.",
      ],
      [
        "Drag when zoomed",
        "Moves around the picture and glides on. At its edge, the next picture follows.",
      ],
      ["Tap", "Hides the buttons, and shows them again."],
    ],
  ],
  [
    "trackpad",
    "Trackpad",
    "Two fingers move the picture directly, the way they move a page. The glide that a trackpad adds afterwards never scrolls the page behind.",
    [
      ["Pinch", "Zooms where the pointer is. Pinch in from the full picture to close it."],
      [
        "Two fingers sideways",
        "The picture follows. Flick for the next one, or stop early and it returns.",
      ],
      ["Two fingers up or down", "Pulls the picture away to close it."],
      ["Two fingers when zoomed", "Moves around the picture in any direction."],
    ],
  ],
  [
    "mouse",
    "Mouse",
    "One click zooms in where you point, and a click beside the picture closes it.",
    [
      ["Click the picture", "Zooms in on that spot. Click again to see the whole picture."],
      ["Click beside it", "Closes the viewer."],
      ["Wheel", "Zooms in and out where the pointer is."],
      ["Drag sideways", "Goes to the next or previous picture."],
      ["Drag up or down", "Pulls the picture away to close it."],
      ["Drag when zoomed", "Moves around the picture."],
    ],
  ],
  [
    "keyboard",
    "Keyboard",
    "Tab stays inside the viewer, and closing it puts you back on the picture you opened.",
    [
      [
        "<kbd>Left</kbd> <kbd>Right</kbd>",
        "Previous and next picture. Page Up and Page Down do the same.",
      ],
      ["<kbd>+</kbd> <kbd>-</kbd>", "Zoom in and out."],
      ["<kbd>0</kbd>", "Shows the whole picture."],
      ["<kbd>z</kbd>", "Zooms in, or back out."],
      ["<kbd>Up</kbd> <kbd>Down</kbd>", "Move a zoomed picture."],
      ["<kbd>Escape</kbd>", "Closes the viewer."],
    ],
  ],
];

export const gestures: Page = {
  path: "/gestures/",
  title: "unshrink gestures: touch, trackpad, mouse and keyboard",
  description:
    "What swipes, pinches, trackpads, mice and keys do in unshrink, with a gallery to try them on.",
  body: `<section class="wrap hero">
<div class="intro">
<h1>It moves with your hand.</h1>
<p>Every movement can be caught, turned around or let go halfway, on any device. Open a picture and try the ones for yours.</p>
<div class="actions">${devices.map(([id, name]) => `<a class="button" href="#${id}">${name}</a>`).join("")}</div>
</div>
<div class="panel demo" data-demo>${gallery()}</div>
</section>
${devices
  .map(
    ([
      id,
      name,
      text,
      list,
    ]) => `<section class="wrap section device" id="${id}" aria-labelledby="${id}-title">
<div class="section-head"><h2 id="${id}-title">${name}</h2><p>${text}</p></div>
${rows(list)}
</section>`,
  )
  .join("")}
<p class="wrap closing">Clicks and taps can do something else, and each gesture can be switched off. <a href="/docs/#behaviour">See the options</a> or <a href="/playground/">try them in the playground</a>.</p>`,
};
