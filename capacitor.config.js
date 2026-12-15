// Address the app opens. Use the public https one for Play Store builds.
const url = process.env.ACAI_URL || process.env.CODERATS_URL;
if (!url) throw Error("Defina ACAI_URL com o endereço do servidor do ACaí");

export default {
  appId: "io.github.gaalbu.coderats",
  appName: "ACaí",
  webDir: "shell",
  backgroundColor: "#241a33",
  server: {
    url,
    cleartext: url.startsWith("http:"),
    errorPath: "index.html",
  },
  plugins: {
    SystemBars: { initialViewportFitValueHint: "cover", style: "DARK" },
    LocalNotifications: { smallIcon: "ic_notify", iconColor: "#ffc93c" },
  },
};
