// Pictures chosen in a form: smaller, as JPEG and shown before sending.
import { toast } from "./dom.js";
import { track } from "./server.js";
let latest = 0;
// `keep` receives "" while there is no picture, and then the picture. Answers
// false when the file could not be read.
export async function readPicture(input, keep, longest = 1600) {
  const version = ++latest,
    file = input.files[0],
    img = input.form.querySelector("img"),
    button = input.form.querySelector(".primary");
  img.hidden = true;
  keep("");
  if (!file) return;
  button.disabled = true;
  try {
    const picture = await createImageBitmap(file),
      c = document.createElement("canvas");
    // The server refuses more than 5 million pixels, whatever the shape.
    const scale = Math.min(
      1,
      longest / Math.max(picture.width, picture.height),
      Math.sqrt(4.8e6 / (picture.width * picture.height)),
    );
    c.width = picture.width * scale;
    c.height = picture.height * scale;
    c.getContext("2d").drawImage(picture, 0, 0, c.width, c.height);
    picture.close();
    if (version !== latest || file !== input.files[0]) return;
    const src = c.toDataURL("image/jpeg", 0.85);
    Object.assign(img, { src, hidden: false });
    button.disabled = false;
    keep(src);
  } catch {
    track("error", "Imagem 0:0");
    toast("Essa imagem não abriu, use JPG ou PNG");
    button.disabled = false;
    keep("");
    return false;
  }
}
