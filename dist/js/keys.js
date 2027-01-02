// What the player drives with: the keys of the keyboard, and the buttons and sticks of a controller.
// Every action has up to two on each, and always at least one. A key goes by where it is on the keyboard.
// On a controller `b0` is a button and `a0-` one way of a stick, numbered as the browser does.
export const ACTIONS = {gas: 'Gas', left: 'Steer left', right: 'Steer right', slide: 'Drift', brake: 'Brake', restart: 'Restart lap', pause: 'Pause'};
export const DRIVING = ['gas', 'left', 'right', 'slide', 'brake'];
// These press the buttons of a menu, so there they do nothing else.
export const PRESSES = ['Space', 'Enter', 'NumpadEnter'];
// Every place for a key or a button that can be changed.
const slots = (on, fixed = () => false) => Object.keys(ACTIONS).flatMap(action => [0, 1].map(slot => ({on, action, slot}))).filter(s => !fixed(s));

// The first key of Pause is Escape, which stays: whatever else is set, there is a way out.
// Ctrl, Alt and the F keys belong to the browser, and Tab to getting around the menus.
export const KEYBOARD = {
  usual: () => ({gas: ['ArrowUp', 'KeyW'], left: ['ArrowLeft', 'KeyA'], right: ['ArrowRight', 'KeyD'], slide: ['Space', null], brake: ['ArrowDown', 'KeyS'], restart: ['KeyR', null], pause: ['Escape', 'KeyP']}),
  slots: slots('keys', s => s.action === 'pause' && !s.slot),
  can: code => /^(Key[A-Z]|Digit\d|Numpad\w+|Arrow(Up|Down|Left|Right)|Shift(Left|Right)|Space|Enter|Backspace|Delete|Insert|Home|End|Page(Up|Down)|Minus|Equal|Bracket(Left|Right)|Backslash|Semicolon|Quote|Backquote|Comma|Period|Slash|Intl\w+)$/.test(code),
};
export const PAD = {
  usual: () => ({gas: ['b7', null], left: ['a0-', 'b14'], right: ['a0+', 'b15'], slide: ['b0', 'b5'], brake: ['b6', null], restart: ['b3', null], pause: ['b9', null]}),
  slots: slots('pad'),
  can: code => /^(b\d\d?|a\d\d?[+-])$/.test(code),
};

// What was stored, or the usual ones if anything about it is off.
export function readKeys(data, {usual, slots, can} = KEYBOARD) {
  const keys = usual(), seen = new Set();
  for (const {action, slot} of slots) {
    const code = data?.[action]?.[slot] ?? null;
    if (code !== null && (typeof code !== 'string' || !can(code) || seen.has(code))) return usual();
    seen.add(code);
    keys[action][slot] = code;
  }
  return Object.values(keys).every(pair => pair.some(Boolean)) ? keys : usual();
}
export const actionOf = (keys, code) => Object.keys(ACTIONS).find(action => keys[action].includes(code));
// Gives a key to an action. Another action that had it loses it, or gets the old key in return if that was its only one.
// Tells which action that was and what it got. `refused` means there was nothing to give in return, and nothing has changed.
export function rebind(keys, action, slot, code) {
  const old = keys[action][slot], other = actionOf(keys, code);
  let got = null;
  if (other) {
    const pair = keys[other];
    if (other === action || pair.filter(Boolean).length === 1) got = old;
    if (other !== action && pair.filter(Boolean).length === 1 && !old) return {other, refused: true};
    pair[pair.indexOf(code)] = got;
  }
  keys[action][slot] = code;
  return {other: other === action ? undefined : other, got};
}
// What to call a key when nobody knows what is printed on it.
const NAMES = {ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Escape: 'Esc', ShiftLeft: 'Left Shift', ShiftRight: 'Right Shift'};
export const keyName = code => NAMES[code] ?? code.replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'Num ').replace(/([a-z])([A-Z\d])/g, '$1 $2');

// How far a button or a stick is pressed that way, from 0 to 1. Some controllers report a cross as a stick that rests beyond 1, which is nothing.
export function raw(pad, code) {
  const n = parseInt(code.slice(1));
  if (code[0] === 'b') { const b = pad.buttons[n]; return b ? b.value || Number(b.pressed) : 0; }
  const v = pad.axes[n] || 0;
  return Math.abs(v) > 1.05 ? 0 : Math.min(1, Math.max(0, code.endsWith('-') ? -v : v));
}
// The same for driving. A stick at rest is never quite still and a worn one does not go all the way, so both ends have some slack.
// What is between them is even, so the car turns as much as the stick does.
const SLACK = .1, FULL = .95;
export const level = (pad, code) => Math.min(1, Math.max(0, (raw(pad, code) - SLACK) / (FULL - SLACK)));
export const codesOf = pad => [...Array.from(pad.buttons, (_, i) => 'b' + i), ...Array.from(pad.axes, (_, i) => ['a' + i + '-', 'a' + i + '+']).flat()];

// The names of the buttons. Browsers put those of most controllers in the same order, but only the name of the controller hints at what is printed on them.
const REST = ['Left stick press', 'Right stick press', 'D-pad ↑', 'D-pad ↓', 'D-pad ←', 'D-pad →'], LONG = ['Left bumper', 'Right bumper', 'Left trigger', 'Right trigger'];
const BRANDS = [
  [/054c|playstation|dualshock|dualsense|sony/i, ['Cross', 'Circle', 'Square', 'Triangle', 'L1', 'R1', 'L2', 'R2', 'Share', 'Options', ...REST]],
  [/057e|nintendo|switch|joy-?con/i, ['B', 'A', 'Y', 'X', 'L', 'R', 'ZL', 'ZR', '−', '+', ...REST]],
  [/045e|xbox|xinput|^$/i, ['A', 'B', 'X', 'Y', ...LONG, 'View', 'Menu', ...REST]],
  [/./, ['Button 1', 'Button 2', 'Button 3', 'Button 4', ...LONG, 'Select', 'Start', ...REST]],
];
const WAYS = ['←', '→', '↑', '↓'], STICKS = ['Left stick', 'Right stick'];
const sorted = pad => !pad || pad.mapping === 'standard';
const stickName = (pad, n) => sorted(pad) && n < 4 ? STICKS[n >> 1] : 'Axis ' + (n + 1);
// Without a controller these are the names on one for an Xbox.
export function padName(code, pad) {
  const n = parseInt(code.slice(1)), plus = code.endsWith('+');
  if (code[0] === 'a') return stickName(pad, n) + ' ' + (sorted(pad) && n < 4 ? WAYS[n % 2 * 2 + plus] : plus ? '+' : '−');
  return sorted(pad) && BRANDS.find(([id]) => id.test(pad?.id ?? ''))[1][n] || 'Button ' + (n + 1);
}
// Both ways of one stick have a single name.
export const steerName = (left, right, pad) => left[0] === 'a' && right[0] === 'a' && left.slice(0, -1) === right.slice(0, -1) ? stickName(pad, parseInt(left.slice(1))) : padName(left, pad) + ' ' + padName(right, pad);
