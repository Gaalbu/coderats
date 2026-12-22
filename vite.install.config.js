// The pages outside the app, added to the folder it was built into.
export default {
  publicDir: false,
  build: {
    emptyOutDir: false,
    modulePreload: false,
    rolldownOptions: {
      input: ["instalar.html", "privacidade.html", "excluir-conta.html"],
    },
  },
};
