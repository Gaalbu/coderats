// Between midnight and 4 am the day depends on what each person did, so the
// tests run a few hours ahead then. Those hours have their own tests.
const Real = Date;
const hour = Number(
  new Real().toLocaleTimeString("en-GB", {
    hour: "2-digit",
    hourCycle: "h23",
    timeZone: "America/Sao_Paulo",
  }),
);
if (hour === 23 || hour < 4) {
  const ahead = 8 * 3600000;
  globalThis.Date = class Date extends Real {
    constructor(...args) {
      if (args.length) super(...args);
      else super(Real.now() + ahead);
    }
    static now() {
      return Real.now() + ahead;
    }
  };
}
