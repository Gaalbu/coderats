// The install page, added to the folder the app was built into.
export default {
  publicDir: false,
  build: {
    emptyOutDir: false,
    modulePreload: false,
    rolldownOptions: { input: "instalar.html" },
  },
};
