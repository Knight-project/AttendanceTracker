module.exports = {
  makeMutable: (val) => ({ value: val }),
  withRepeat: (anim) => anim,
  withSequence: (...anims) => anims[anims.length - 1],
  withTiming: (val) => val,
  withSpring: (val) => val,
  withDelay: (_, anim) => anim,
  cancelAnimation: () => {},
  runOnJS: (fn) => fn,
  runOnUI: (fn) => fn,
  scheduleOnUI: (fn) => fn,
  scheduleOnRN: (fn) => fn,
};
