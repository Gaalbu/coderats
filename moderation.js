import { check } from "./accounts.js";
// Loaded with the first photo, so opening the app does not wait for it.
const editor = async () => (await import("sharp")).default;

// Blocked anywhere inside the text.
const parts =
  "caralho buceta boceta piroca xoxota xereca punheta siririca boquete arrombad putaria putaquepariu filhodaputa cuzao cuzinho estupr pedofil porn hentai xvideos pornhub onlyfans blowjob pussy fuck bitch nigger nigga faggot hitler viadinho traveco".split(
    " ",
  );
// Blocked only as whole words, since they show up inside common ones
// such as "computador", "acumular" and "Nazira".
const words = new Set(
  "cu cus puta putas puto putos penis vagina anus dildo cock cunt rape rapist nazi nazista nazismo viado tesao gozada".split(
    " ",
  ),
);
const leet = {
  0: "o",
  1: "i",
  3: "e",
  4: "a",
  5: "s",
  7: "t",
  "@": "a",
  $: "s",
  "!": "i",
};
export function decent(text) {
  const plain = String(text)
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase();
  const swapped = plain.replace(/[013457@$!]/g, (c) => leet[c]);
  return [plain, swapped]
    .flatMap((t) => [t, t.replace(/(.)\1+/g, "$1")])
    .every((t) => {
      const tokens = t.split(/[^a-z]+/).filter(Boolean);
      const joined = tokens.join("");
      return (
        !tokens.some((w) => words.has(w)) &&
        !parts.some((w) => joined.includes(w))
      );
    });
}
export const checkName = (text) =>
  check(decent(text), "Esse nome não rola por aqui, escolha outro");

// The model ships with the package: no photo leaves this computer.
let model;
async function load() {
  const [{ setBackend }, { load }, { MobileNetV2Model }] = await Promise.all([
    import("@tensorflow/tfjs-core"),
    import("nsfwjs/core"),
    import("nsfwjs/models/mobilenet_v2"),
    import("@tensorflow/tfjs-backend-wasm"),
  ]);
  await setBackend("wasm");
  return load("MobileNetV2", { modelDefinitions: [MobileNetV2Model] });
}
export function indecent(guesses) {
  const p = Object.fromEntries(
    guesses.map((g) => [g.className, g.probability]),
  );
  return (p.Porn || 0) + (p.Hentai || 0) >= 0.6 || (p.Sexy || 0) >= 0.85;
}
async function classify(buffer) {
  model ??= load().catch((e) => {
    model = null;
    throw e;
  });
  const net = await model;
  const { tensor3d } = await import("@tensorflow/tfjs-core");
  const sharp = await editor();
  const { data, info } = await sharp(buffer)
    .resize(320, 320, { fit: "inside" })
    .toColourspace("srgb")
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const pixels = tensor3d(
    new Uint8Array(data),
    [info.height, info.width, 3],
    "int32",
  );
  try {
    return await net.classify(pixels, 5);
  } finally {
    pixels.dispose();
  }
}
// Turns an uploaded data URL into a safe JPEG, cropped to a square when asked.
export async function picture(source, size) {
  check(
    typeof source === "string" && source.startsWith("data:image/jpeg;base64,"),
    "Essa foto não serve, use JPG ou PNG",
  );
  const sharp = await editor();
  let image = sharp(Buffer.from(source.split(",")[1], "base64"), {
    limitInputPixels: 5000000,
  });
  if (size) image = image.resize(size, size);
  const buffer = await image
    .jpeg({ quality: 85 })
    .toBuffer()
    .catch(() => null);
  check(buffer, "Essa imagem não abriu, tente outra");
  const { channels } = await sharp(buffer).stats();
  check(
    channels.some((c) => c.stdev > 3),
    "Essa foto é só uma cor lisa, escolha outra",
  );
  const guesses = await classify(buffer).catch((e) => {
    console.error("Filtro de imagem:", e.message);
  });
  check(guesses, "Não deu pra conferir a foto agora, tente de novo", 503);
  check(
    !indecent(guesses),
    "Essa foto parece imprópria e não pode entrar aqui, escolha outra",
  );
  return buffer;
}
