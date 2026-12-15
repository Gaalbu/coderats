// Writes the app icons from the same art used in the header.
import sharp from "sharp";
import { logo } from "./art.js";
const colors = {
  "--accent": "#ffc93c",
  "--rat-3": "#d9bdf7",
  "--rat": "#120c1c",
};
const raw = logo.replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" ');
const svg = raw.replace(/var\((--[\w-]+)\)/g, (_, name) => colors[name]);
const draw = (source, cell) =>
  sharp(
    Buffer.from(
      source.replace(
        "<svg ",
        `<svg width="${28 * cell}" height="${28 * cell}" `,
      ),
    ),
  )
    .png()
    .toBuffer();
// The maskable one leaves room for round icons on Android.
for (const [name, size, cell] of [
  ["icon-512", 512, 15],
  ["icon-192", 192, 6],
  ["icon-180", 180, 5],
  ["icon-round", 512, 11],
]) {
  const art = await draw(svg, cell);
  await sharp({
    create: { width: size, height: size, channels: 3, background: "#241a33" },
  })
    .composite([{ input: art }])
    .png({ palette: true })
    .toFile("public/assets/" + name + ".png");
}
const res = "android/app/src/main/res/";
// Android masks the launcher icon, so the art stays inside the safe circle.
await sharp(await draw(svg, 8))
  .extend({ top: 104, bottom: 104, left: 104, right: 104, background: "#0000" })
  .png({ palette: true })
  .toFile(res + "drawable-nodpi/ic_launcher_foreground.png");
// Status bar icon: only the white silhouette of the face.
const shape = raw
  .replace(/<path fill="(var\(--(accent|rat)\)|#ff7a90)"[^>]*>/g, "")
  .replace(/<path fill="var\(--rat-3\)"[^>]*>/g, "");
await sharp(await draw(shape, 4))
  .trim()
  .resize(88, 88, { fit: "contain", background: "#0000", kernel: "nearest" })
  .extend({ top: 4, bottom: 4, left: 4, right: 4, background: "#0000" })
  .png()
  .toFile(res + "drawable-xxxhdpi/ic_notify.png");
