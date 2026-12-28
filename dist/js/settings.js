// Where the toy cars race today. Words only: the look of each place lives in rooms.js.
const place = (id, name, words, marker, slow, barrier) => ({id, name, words, marker: {one: marker[0], many: marker[1], icon: marker[2]}, slow, barrier});

export const SETTINGS = [
  place('bathroom', 'Bathroom floor', ['Rubber Duck', 'Toothpaste', 'Bubble Bath', 'Soapy', 'Bath Time'], ['rubber duck', 'rubber ducks', '🦆'], 'foam', 'toothpaste'),
  place('kitchen', 'Kitchen floor', ['Cereal', 'Penne', 'Tin Can', 'Milk Carton', 'Breakfast'], ['cherry tomato', 'cherry tomatoes', '🍅'], 'flour', 'penne'),
  place('dining', 'Dining table', ['Gravy', 'Sugar Cube', 'Teaspoon', 'Pudding', 'Gingham'], ['strawberry', 'strawberries', '🍓'], 'crumbs', 'sugar cubes'),
  place('desk', 'Study desk', ['Paperclip', 'Homework', 'Pencil Case', 'Sticky Note', 'Eraser'], ['push pin', 'push pins', '📌'], 'eraser dust', 'pencils'),
  place('playroom', 'Playroom carpet', ['Toy Box', 'Marble', 'Domino', 'Building Block', 'Teddy Bear'], ['skittle', 'skittles', '🎳'], 'shaggy carpet', 'building bricks'),
  place('workbench', 'Garage workbench', ['Sawdust', 'Spanner', 'Loose Screw', 'Paint Tin', 'Tape Measure'], ['bolt', 'bolts', '🔩'], 'sawdust', 'tape measure'),
  place('patio', 'Garden patio', ['Flowerpot', 'Garden Hose', 'Ladybird', 'Watering Can', 'Snail Trail'], ['ladybird', 'ladybirds', '🐞'], 'moss', 'garden hose'),
];

// Map pack only. Kept out of SETTINGS, so no daily track is ever laid out in these.
export const LIVING = place('living', 'Living room floor', ['Living Room'], ['pawn', 'pawns', '♟️'], 'popcorn', 'dominoes');
export const GARAGE = place('garage', 'Garage floor', ['Garage'], ['traffic cone', 'traffic cones', '🚧'], 'grit', 'extension lead');
export const BEDROOM = place('bedroom', 'Bedroom floor', ['Bedroom'], ['glow star', 'glow stars', '⭐'], 'fluff', 'fairy lights');
export const ATTIC = place('attic', 'Attic floor', ['Attic'], ['cotton reel', 'cotton reels', '🧵'], 'dust', 'rope');

// Every seven days visit each place once. The first four days shuffle one group and the last three another,
// so a place never comes back within four days.
const EARLY = ['bathroom', 'dining', 'playroom', 'patio'], LATE = ['kitchen', 'desk', 'workbench'];
export const settingById = id => SETTINGS.find(s => s.id === id);
export function settingOf(day) {
  const week = Math.floor(day / 7), list = [];
  let seed = Math.imul(week + 1, 0x9e3779b1);
  for (const group of [EARLY, LATE]) {
    const left = [...group];
    while (left.length) {
      seed = Math.imul(seed ^ seed >>> 15, 0x2c1b3c6d) + 0x6d2b79f5 | 0;
      list.push(...left.splice(((seed ^ seed >>> 13) >>> 0) % left.length, 1));
    }
  }
  return settingById(list[day - week * 7]);
}
