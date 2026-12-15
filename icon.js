// Writes the app icons from the same art used in the header.
import sharp from "sharp";
import { logo } from "./art.js";
const colors = {
  "--accent": "#ffc93c",
  "--rat-3": "#d9bdf7",
  "--rat": "#120c1c",
};
const svg = logo
  .replace(/var\((--[\w-]+)\)/g, (_, name) => colors[name])
  .replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" ');
// The maskable one leaves room for round icons on Android.
for (const [name, size, cell] of [
  ["icon-512", 512, 15],
  ["icon-192", 192, 6],
  ["icon-180", 180, 5],
  ["icon-round", 512, 11],
]) {
  const art = await sharp(
    Buffer.from(
      svg.replace("<svg ", `<svg width="${28 * cell}" height="${28 * cell}" `),
    ),
  )
    .png()
    .toBuffer();
  await sharp({
    create: { width: size, height: size, channels: 3, background: "#241a33" },
  })
    .composite([{ input: art }])
    .png({ palette: true })
    .toFile("public/assets/" + name + ".png");
}
