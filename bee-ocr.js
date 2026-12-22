// Reads a beecrowd screenshot on this server. No photo goes to another
// service, and the language file ships with the package.
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { beeSeen } from "./beecrowd.js";

const langPath = join(
  dirname(fileURLToPath(import.meta.url)),
  "node_modules/@tesseract.js-data/eng/4.0.0_best_int",
);
// One table block first. Automatic layout handles pages with other content.
const layouts = ["6", "3"];

async function read(photo, receipt) {
  // Heavy, and most people never send a screenshot.
  const [{ default: sharp }, { createWorker }] = await Promise.all([
    import("sharp"),
    import("tesseract.js"),
  ]);
  const { width, height } = await sharp(photo).metadata();
  const image = await sharp(photo)
    .resize({
      width: Math.round(width * Math.min(2, 4000 / Math.max(width, height))),
    })
    .grayscale()
    .normalise()
    .png({ compressionLevel: 1 })
    .toBuffer();
  const worker = await createWorker("eng", 1, {
    langPath,
    cacheMethod: "none",
    errorHandler() {},
  });
  let timer;
  const late = new Promise((_, reject) => {
    timer = setTimeout(() => reject(Error("tempo esgotado")), 15000);
  });
  try {
    for (const tessedit_pageseg_mode of layouts) {
      await worker.setParameters({ tessedit_pageseg_mode });
      const { data } = await Promise.race([worker.recognize(image), late]);
      if (beeSeen(data.text, receipt)) return true;
    }
    return false;
  } finally {
    clearTimeout(timer);
    await worker.terminate();
  }
}

// A failed reading never blocks the workout. It only leaves the photo XP.
export const readsReceipt = (photo, receipt) =>
  read(photo, receipt).catch((e) => {
    console.error("Leitura do beecrowd:", e.message);
    return false;
  });
