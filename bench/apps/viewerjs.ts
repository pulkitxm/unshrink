import Viewer from "viewerjs";
import "viewerjs/dist/viewer.css";

const gallery = document.querySelector<HTMLElement>("#gallery");
if (gallery) {
  new Viewer(gallery, {
    url: (image: HTMLImageElement) => image.closest("a")?.href ?? image.src,
  });
  gallery.addEventListener("click", (event) => event.preventDefault());
}
