import lightGallery from "lightgallery";
import "lightgallery/css/lightgallery.css";
import "lightgallery/css/lg-zoom.css";
import lgZoom from "lightgallery/plugins/zoom";

const gallery = document.querySelector<HTMLElement>("#gallery");
if (gallery) {
  lightGallery(gallery, { selector: "a", plugins: [lgZoom] });
}
