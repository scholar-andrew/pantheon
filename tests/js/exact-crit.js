// The engine's tests are written with plain arithmetic for critical multipliers ("1.8 x 1.6 = 2.88"). In the app the
// weapon's base multiplier is first put into the game's 12-bit steps (PantheonWeapon.quantCritMultiplier), which moves
// a result by up to a fifth of a percent. The steps are switched off here for the tests' sums and have a test of
// their own in weapon.tests.js, which switches them on for itself.
'use strict';
window.PantheonWeapon.settings.critSteps = false;