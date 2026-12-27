import type { Item, Options, Target, Unshrink } from "./types.ts";
import type { Session } from "./viewer.ts";

export type {
  Action,
  Backdrop,
  CustomButton,
  Item,
  Labels,
  Options,
  Padding,
  Target,
  Unshrink,
} from "./types.ts";

type Core = typeof import("./viewer.ts");

const intents = ["pointerover", "touchstart", "focusin"];
let core: Promise<Core> | undefined;

async function loadCore(options: Options): Promise<Core> {
  core ??= import("./viewer.ts");
  try {
    const loaded = await core;
    await loaded.prepare(
      options,
      () => import("./gestures.ts"),
      () => import("./extras.ts"),
    );
    return loaded;
  } catch (error) {
    core = undefined;
    throw error;
  }
}

function isPlainClick(event: MouseEvent): boolean {
  const { defaultPrevented, button, metaKey, ctrlKey, shiftKey, altKey } = event;
  return !(defaultPrevented || button || metaKey || ctrlKey || shiftKey || altKey);
}

export function unshrink(target: Target, options: Options = {}): Unshrink {
  const list = typeof target === "string" || target instanceof Element ? [target] : [...target];
  let session: Session | undefined;
  let opening = false;
  let cancelled = false;
  let count = 0;

  const targets = (): (Element | Item)[] =>
    list.flatMap((entry) =>
      typeof entry === "string" ? [...document.querySelectorAll(entry)] : [entry],
    );
  const find = (node: EventTarget | null): Element | undefined => {
    if (!(node instanceof Element)) {
      return;
    }
    if (typeof target === "string") {
      return node.closest(target) ?? undefined;
    }
    return list.find((entry): entry is Element => entry instanceof Element && entry.contains(node));
  };

  const show = async (all: (Element | Item)[], index: number): Promise<void> => {
    if (opening || !(index in all)) {
      return;
    }
    opening = true;
    cancelled = false;
    try {
      const { openSession } = await loadCore(options);
      if (cancelled) {
        return;
      }
      count = all.length;
      session = openSession(viewer, all, index, options, {
        onChange: () => options.onChange?.(viewer),
        onFinish: () => {
          session = undefined;
          options.onClose?.(viewer);
        },
      });
      options.onOpen?.(viewer);
    } finally {
      opening = false;
    }
  };

  const viewer: Unshrink = {
    get index() {
      return session?.index() ?? -1;
    },
    get isOpen() {
      return session !== undefined;
    },
    get item() {
      return session?.item();
    },
    get element() {
      return session?.dialog;
    },
    open: async (index = 0) => {
      if (session) {
        viewer.go(index);
      } else {
        await show(targets(), index);
      }
    },
    close: () => {
      cancelled = true;
      session?.close();
    },
    next: () => session?.move(1),
    previous: () => session?.move(-1),
    go: (index) => {
      if (session && index >= 0 && index < count) {
        session.move(index - session.index());
      }
    },
    zoomTo: (scale) => session?.zoomTo(scale),
    toggleZoom: () => session?.toggleZoom(),
    destroy: () => {
      cancelled = true;
      document.removeEventListener("click", onClick);
      forget();
      session?.finish();
    },
  };

  const onClick = (event: MouseEvent): void => {
    const clicked = isPlainClick(event) ? find(event.target) : undefined;
    if (!clicked || !("showModal" in HTMLDialogElement.prototype)) {
      return;
    }
    event.preventDefault();
    const { gallery } = options;
    const all = gallery
      ? targets().filter(
          (entry) =>
            entry instanceof Element && entry.closest(gallery) === clicked.closest(gallery),
        )
      : targets();
    show(all, all.indexOf(clicked)).catch(() => {
      if (clicked instanceof HTMLAnchorElement) {
        location.assign(clicked.href);
      }
    });
  };
  const onIntent = ({ target: node }: Event): void => {
    if (find(node)) {
      forget();
      loadCore(options).catch(() => {});
    }
  };
  const forget = (): void => {
    for (const type of intents) {
      document.removeEventListener(type, onIntent);
    }
  };

  if (typeof document !== "undefined") {
    document.addEventListener("click", onClick);
    for (const type of intents) {
      document.addEventListener(type, onIntent, { passive: true });
    }
  }
  return viewer;
}
