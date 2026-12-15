// One plain script: the tests and the showcase page run it on its own.
export default {
  build: {
    modulePreload: false,
    rolldownOptions: {
      transform: { define: { "import.meta": "{}" } },
      output: { codeSplitting: false },
    },
  },
};
