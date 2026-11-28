// Tiny test harness for the engine pages: T(name, fn) where fn returns true to pass.
'use strict';
window.PantheonTestResults = [];
window.PantheonTest = function (name, fn) {
  let ok = false, error = null;
  try { ok = fn() === true; } catch (e) { error = String(e && e.message || e); }
  window.PantheonTestResults.push({ name, ok, error });
};
