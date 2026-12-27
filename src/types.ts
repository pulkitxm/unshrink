export interface Item {
  src?: string | undefined;
  srcset?: string | undefined;
  width?: number | undefined;
  height?: number | undefined;
  alt?: string | undefined;
  caption?: string | Node | undefined;
  thumb?: Element | undefined;
  content?: HTMLElement | (() => HTMLElement) | undefined;
}

export type Target = string | Element | Iterable<Element> | readonly Item[];

export interface Padding {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface Labels {
  viewer: string;
  close: string;
  previous: string;
  next: string;
  zoom: string;
  share: string;
  download: string;
  play: string;
  pause: string;
  show: (index: number) => string;
  error: string;
}

export interface CustomButton {
  label: string;
  icon: string;
  onClick: (viewer: Unshrink) => void;
}

export type Backdrop = "dark" | "light" | "blur" | "glass" | "ambient" | (string & {});

export type Action = "zoom" | "close" | "next" | "controls" | "none" | ((viewer: Unshrink) => void);

export interface Options {
  backdrop?: Backdrop;
  controlStyle?: "solid" | "glass" | "plain";
  radius?: number;
  className?: string;

  animation?: "zoom" | "fade" | "none";
  transition?: "slide" | "fade" | "none";
  duration?: number;
  bounce?: number;

  gallery?: string;
  loop?: boolean;
  gap?: number;
  preload?: boolean;
  padding?: number | ((width: number, height: number) => Padding);
  maxZoom?: number;
  tapZoom?: number;

  dragToClose?: boolean;
  pinchToClose?: boolean;
  swipe?: boolean;
  wheelToZoom?: boolean;
  keyboard?: boolean;
  history?: boolean;
  imageClick?: Action;
  backdropClick?: Action;
  tap?: Action;
  doubleTap?: Action;

  counter?: boolean;
  captions?: boolean;
  arrows?: boolean;
  zoom?: boolean;
  share?: boolean;
  download?: boolean;
  thumbnails?: boolean;
  slideshow?: number;
  autoplay?: boolean;
  hideControlsAfter?: number;
  buttons?: readonly CustomButton[];
  labels?: Partial<Labels>;

  item?: (element: Element, item: Item) => Item;
  onOpen?: (viewer: Unshrink) => void;
  onChange?: (viewer: Unshrink) => void;
  onClose?: (viewer: Unshrink) => void;
}

export interface Unshrink {
  readonly index: number;
  readonly isOpen: boolean;
  readonly item: Item | undefined;
  readonly element: HTMLDialogElement | undefined;
  open: (index?: number) => Promise<void>;
  close: () => void;
  next: () => void;
  previous: () => void;
  go: (index: number) => void;
  zoomTo: (scale: number) => void;
  toggleZoom: () => void;
  destroy: () => void;
}
