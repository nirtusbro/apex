// The cars, the packs they come in and the parts that go on them. Words and rules only: how they look is in cars.js.
// The room server reads this file too, so nothing here may need a browser.
// None of it changes how a car drives.

// What something costs: `medals` in all, a `gold` medal on one map, or an `apex` medal anywhere. Nothing means it is there from the start.
const car = (id, name, about, paint) => ({id, name, about, paint});
// `paint` is the colour the car comes in. It also marks the car on the map and over its roof, so a white one goes by its stripes.
export const PACKS = [
  {id: 'toybox', name: 'Toy Box', about: 'Where everyone starts', cars: [
    car('comet', 'Comet', 'Tin coupe with a number seven', '#f0301f'),
    car('beetle', 'Beetle', 'Round, yellow and cheerful', '#ffc21a'),
    car('vintage', 'Vintage racer', 'Cigar-shaped, with a peg at the wheel', '#1f9d57'),
    car('hotrod', 'Hot rod', 'More engine than car', '#8a4df0')]},
  {id: 'gravel', name: 'Gravel Kings', about: 'Rally legends', needs: {medals: 6}, cars: [
    car('petit', 'Petit 16', 'Group B hatchback, 1985', '#f4f5f7'),
    car('vier', 'Vier', 'Group B with all the wings, 1985', '#f6f4ee'),
    car('strata', 'Strata', 'The wedge that won rallies, 1974', '#f5f5f2'),
    car('pleiad', 'Pleiad', 'Blue, gold wheels, 1998', '#1d47b8')]},
  {id: 'pass', name: 'Mountain Pass', about: 'Japanese night runners', needs: {medals: 12}, cars: [
    car('panda', 'Panda', 'The drift coupe, 1986', '#f5f6f8'),
    car('midnight', 'Midnight', 'Purple with four round lights, 1999', '#4b2a86'),
    car('rotor', 'Rotor', 'All curves and no pistons, 1993', '#f2c014'),
    car('tensec', 'Ten Second', 'Long bonnet, tall wing, 1994', '#f26a1b')]},
  {id: 'poster', name: 'Bedroom Wall', about: 'Every poster you ever had', needs: {medals: 18}, cars: [
    car('quaranta', 'Quaranta', 'Red, with the wing built in, 1987', '#d8140f'),
    car('cuneo', 'Cuneo', 'Black wedge on gold dials, 1978', '#1a1b21'),
    car('elfer', 'Elfer', 'Engine in the back, ducktail over it, 1973', '#f4f3ec'),
    car('sarthe', 'Sarthe', 'Twenty-four hours in blue and orange, 1968', '#8ec3de')]},
];
export const CARS = PACKS.flatMap(p => p.cars.map(c => ({...c, pack: p})));
export const carById = id => CARS.find(c => c.id === id);
// Cars that come in white would all look the same on the map.
const MARKS = {petit: '#4f9be0', vier: '#f2c21b', strata: '#2fae62', panda: '#aab2bd', elfer: '#66d19a', cuneo: '#c9a13b'};

const part = (id, name, more) => ({id, name, ...more});
const gold = map => ({needs: {gold: map}});
// The first choice of each is what the car comes with.
export const PARTS = {
  paint: {name: 'Paint', list: [part('own', 'Original'),
    part('red', 'Red', {color: '#e0261b'}), part('orange', 'Orange', {color: '#f57a1c'}), part('yellow', 'Yellow', {color: '#ffc81f'}), part('green', 'Green', {color: '#1f9d57'}),
    part('mint', 'Mint', {color: '#8fdcc0'}), part('sky', 'Sky blue', {color: '#56b4ee'}), part('blue', 'Blue', {color: '#2350c7'}), part('purple', 'Purple', {color: '#7c43dc'}),
    part('pink', 'Pink', {color: '#f56fa8'}), part('white', 'White', {color: '#f5f6f8'}), part('black', 'Black', {color: '#1c1e25'})]},
  wheels: {name: 'Wheels', list: [part('own', 'Original'), part('star', 'Five spokes'), part('steel', 'Steel'),
    part('wood', 'Wooden', {needs: {medals: 3}}), part('button', 'Buttons', {needs: {medals: 9}}), part('mesh', 'Gold mesh', {needs: {medals: 15}}), part('fan', 'Turbofans', {needs: {medals: 21}})]},
  wing: {name: 'Wing', list: [part('own', 'Original'), part('none', 'None'), part('duck', 'Ducktail'),
    part('tall', 'Tall wing', {needs: {medals: 4}}), part('ruler', 'Ruler', {needs: {medals: 10}}), part('comb', 'Comb', {needs: {medals: 16}})]},
  hat: {name: 'Hat', list: [part('own', 'None'), part('party', 'Party hat'), part('top', 'Top hat', {needs: {medals: 2}}),
    part('duck', 'Rubber duck', gold('bathroom')), part('chef', 'Chef’s hat', gold('kitchen')), part('pawn', 'Pawn', gold('living')),
    part('cone', 'Traffic cone', gold('garage')), part('star', 'Glow star', gold('bedroom')), part('reel', 'Cotton reel', gold('attic')),
    part('crown', 'Crown', {needs: {apex: 1}})]},
  key: {name: 'Key', list: [part('own', 'Brass', {color: '#f0c25a'}), part('steel', 'Steel', {color: '#dfe4ec'}), part('red', 'Red', {color: '#e0261b'}), part('blue', 'Blue', {color: '#2f6fe4'}), part('black', 'Black', {color: '#2a2d36'}),
    part('glow', 'Night glow', {color: '#d9f26a', needs: {medals: 7}})]},
};
const KINDS = Object.keys(PARTS);
export const partOf = (kind, id) => PARTS[kind].list.find(p => p.id === id) ?? PARTS[kind].list[0];

// A car as it was put together is a line of text, such as `petit.own.mesh.own.duck.own`. That is how it is kept, sent and told apart.
export const START = 'comet.own.own.own.own.own';
export function readLook(text) {
  const [id, ...parts] = typeof text === 'string' && text.length < 100 ? text.split('.') : [];
  return {car: (carById(id) ?? CARS[0]).id, ...Object.fromEntries(KINDS.map((kind, i) => [kind, partOf(kind, parts[i]).id]))};
}
export const writeLook = look => [look.car, ...KINDS.map(kind => look[kind] ?? 'own')].join('.');
// Puts right whatever does not exist, so that any text makes a car.
export const tidyLook = text => writeLook(readLook(text));
// The colour a driver goes by on the map, in lists and over the car.
export const colorOf = text => { const {car: id, paint} = readLook(text); return partOf('paint', paint).color ?? MARKS[id] ?? carById(id).paint; };
// Games and servers from before the packs know four cars, by number. Each newer car goes as one of them there.
const OLD = PACKS[0].cars.map(c => c.id);
export const oldNumber = text => { const {car: id} = readLook(text), at = carById(id).pack.cars.findIndex(c => c.id === id); return Math.max(0, at); };
export const fromNumber = n => tidyLook(OLD[n]);

// --- What is open. `won` is {medals, golds: [map ids], apex: how many} ---
export const NOTHING = {medals: 0, golds: [], apex: 0};
export const isOpen = (needs, won) => !needs || (needs.gold ? won.golds.includes(needs.gold) : needs.apex ? won.apex >= needs.apex : won.medals >= needs.medals);
// Medals once counted stay counted, whatever happens to the laps they came from.
export const mostOf = (a, b) => ({medals: Math.max(a.medals, b.medals), golds: [...new Set([...a.golds, ...b.golds])], apex: Math.max(a.apex, b.apex)});
export function readWon(data) {
  const n = v => Number.isSafeInteger(v) && v > 0 ? v : 0;
  return {medals: n(data?.medals), golds: Array.isArray(data?.golds) ? data.golds.filter(id => typeof id === 'string') : [], apex: n(data?.apex)};
}
// Everything that medals open, as {name, needs}: packs first, then parts.
export const PRIZES = [...PACKS.filter(p => p.needs).map(p => ({id: p.id, name: p.name, needs: p.needs, pack: p})),
  ...KINDS.flatMap(kind => PARTS[kind].list.filter(p => p.needs).map(p => ({id: kind + '-' + p.id, name: p.name, needs: p.needs, kind})))];
// What `after` opens that `before` did not.
export const newlyOpen = (before, after) => PRIZES.filter(p => !isOpen(p.needs, before) && isOpen(p.needs, after));
// A look with whatever is still locked taken off it.
export function allowed(text, won) {
  const look = readLook(text);
  if (!isOpen(carById(look.car).pack.needs, won)) return START;
  for (const kind of KINDS) if (!isOpen(partOf(kind, look[kind]).needs, won)) look[kind] = 'own';
  return writeLook(look);
}
