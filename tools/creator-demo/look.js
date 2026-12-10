const options = (entries) => entries.map(([id, label]) => ({ id, label }));

const fabric = options([
  ['#e1ba76', 'Marigold'], ['#bd6957', 'Clay'], ['#f0d8ac', 'Oat'],
  ['#668478', 'Sea glass'], ['#8e9b64', 'Fern'], ['#4b647b', 'Indigo'],
  ['#916681', 'Heather']
]);

export const catalog = [
  { title: 'Appearance', rows: [
    ['body', 'Body', options([['girl', 'Girl'], ['guy', 'Guy']])],
    ['hair', 'Hair style', options([
      ['bob', 'Side-swept bob'], ['quiff', 'Tide quiff'], ['braids', 'Twin braids'], ['bun', 'High bun'],
      ['crop', 'Close crop'], ['curls', 'Cloud curls'], ['shag', 'Windblown shag'], ['ponytail', 'Ponytail']
    ])],
    ['hairColor', 'Hair colour', options([
      ['#e1ab52', 'Honey blond'], ['#d3a365', 'Sandy blond'], ['#ecd2a2', 'Flax'],
      ['#a85638', 'Copper'], ['#674037', 'Chestnut'], ['#332829', 'Ink'], ['#b4aeb8', 'Silver']
    ])],
    ['skin', 'Skin tone', options([
      ['#f2c4a0', 'Peach'], ['#e3a980', 'Apricot'], ['#c38961', 'Caramel'],
      ['#a96a49', 'Bronze'], ['#804c38', 'Umber'], ['#59392f', 'Espresso']
    ])],
    ['face', 'Face', options([['freckles', 'Freckles'], ['smile', 'Grin'], ['sleepy', 'Sleepy'], ['beard', 'Beard']])]
  ] },
  { title: 'Wardrobe', rows: [
    ['top', 'Top', options([['tee', 'T-shirt'], ['sweater', 'Sweater'], ['jacket', 'Jacket'], ['dress', 'Dress'], ['overalls', 'Overalls']])],
    ['topColor', 'Top colour', fabric],
    ['bottom', 'Bottom', options([['trousers', 'Trousers'], ['shorts', 'Shorts'], ['skirt', 'Skirt']])],
    ['bottomColor', 'Bottom colour', fabric],
    ['shoes', 'Shoes', options([['boots', 'Boots'], ['sneakers', 'Sneakers'], ['loafers', 'Loafers']])],
    ['hat', 'Hat', options([['none', 'No hat'], ['beanie', 'Beanie'], ['bucket', 'Bucket hat']])]
  ] }
];

export const defaults = {
  girl: {
    body: 'girl', hair: 'bob', hairColor: '#e1ab52', skin: '#f2c4a0', face: 'freckles',
    top: 'sweater', topColor: '#bd6957', bottom: 'skirt', bottomColor: '#668478', shoes: 'boots', hat: 'none'
  },
  guy: {
    body: 'guy', hair: 'quiff', hairColor: '#d3a365', skin: '#e3a980', face: 'smile',
    top: 'jacket', topColor: '#668478', bottom: 'trousers', bottomColor: '#e1ba76', shoes: 'sneakers', hat: 'none'
  }
};

export function randomLook() {
  const look = {};
  for (const { rows } of catalog) {
    for (const [key, , choices] of rows) {
      look[key] = choices[Math.floor(Math.random() * choices.length)].id;
    }
  }
  return look;
}
