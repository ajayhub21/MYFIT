/**
 * Works out the calories and protein of every food in the app and writes src/data/foodTable.ts.
 *
 *   node scripts/make-foods.mjs
 *
 * Where the numbers come from, per 100 g:
 *  - usda():   USDA FoodData Central (public domain), survey foods 2021-2023 and SR Legacy.
 *  - label():  the pack or the maker's site, for branded things such as milk, biscuits and whey.
 *  - recipe(): a usual home recipe. Raw ingredients in grams (USDA values), divided by the weight
 *              of the cooked dish. This is how Tamil dishes that no table lists are worked out.
 */
import { writeFileSync } from 'node:fs'

/** Raw ingredients: kcal and protein per 100 g. */
const raw = {
  rice: [365, 7.13], // Rice, white, long-grain, regular, raw
  idliRice: [374, 7.51], // Rice, white, long-grain, parboiled, dry
  riceFlour: [366, 5.95],
  cookedRice: [130, 2.69],
  urad: [341, 25.2], // Mungo beans, mature seeds, raw
  toor: [343, 21.7], // Pigeon peas (red gram), mature seeds, raw
  moong: [347, 23.9],
  chana: [378, 20.5], // Chickpeas (Bengal gram), mature seeds, raw
  rajmaDry: [333, 23.6],
  besan: [387, 22.4],
  chanaBoiled: [164, 8.86],
  moongBoiled: [105, 7.02],
  cowpeasBoiled: [116, 7.73],
  soyaDry: [345, 52], // Pack label: soya chunks
  atta: [336, 11.4], // Mean of USDA soft and hard whole wheat flour, close to atta labels
  maida: [364, 10.33],
  rava: [360, 12.68],
  vermicelli: [371, 13.04],
  ragi: [321, 7.2], // ICMR-NIN: finger millet
  kambu: [348, 10.9], // ICMR-NIN: pearl millet
  oats: [379, 13.15],
  cornflakes: [365, 6.4],
  pastaBoiled: [158, 5.8],
  noodlesBoiled: [137, 4.51],
  puffedRice: [402, 6.3],
  noodlesDry: [450, 9.5], // Pack labels: masala noodles
  coconut: [354, 3.33],
  coconutMilk: [230, 2.29],
  oil: [884, 0],
  ghee: [876, 0.28],
  butter: [717, 0.85],
  cream: [244, 2.5],
  mayonnaise: [680, 0.96],
  sugar: [387, 0],
  jaggery: [380, 0.12],
  jam: [278, 0.37],
  onion: [40, 1.1],
  tomato: [18, 0.88],
  potato: [77, 2.05],
  carrot: [41, 0.93],
  cabbage: [25, 1.28],
  cucumber: [15, 0.65],
  beans: [31, 1.83],
  vegetables: [42, 1.8], // Mean of carrot, beans, peas, potato, drumstick and cabbage
  brinjal: [25, 0.98],
  okra: [33, 1.93],
  spinach: [23, 2.86],
  cauliflower: [25, 1.92],
  mushroom: [31, 2.9],
  corn: [86, 3.27],
  peas: [81, 5.42],
  cassava: [160, 1.36],
  plantain: [152, 1.25],
  tamarind: [239, 2.8],
  herbs: [35, 3.3], // Mint, coriander and curry leaves
  spices: [300, 12], // Coriander, chilli, cumin and pepper powder
  peanut: [567, 25.8],
  cashew: [553, 18.2],
  almond: [579, 21.2],
  sesame: [573, 17.7],
  roastedGram: [369, 22.5], // ICMR-NIN: roasted Bengal gram
  egg: [143, 12.56],
  chicken: [119, 21.4], // Meat only, raw
  chickenCooked: [190, 28.9], // Meat only, roasted
  mutton: [130, 20], // Goat, raw, with a little fat
  fish: [105, 20.3], // King mackerel (vanjaram), raw
  prawn: [85, 20.1],
  crab: [87, 18.1],
  milk: [60, 3.2], // Aavin toned milk
  richMilk: [90, 3.4], // Aavin full cream milk
  curd: [61, 3.47],
  paneer: [296, 19], // Pack labels
  cheese: [311, 20], // Pack label: processed cheese
  maltPowder: [378, 8], // Pack labels: Boost, Horlicks, Bournvita
  whey: [400, 78], // Pack labels
  bread: [266, 8.85],
  bun: [279, 9.5],
  banana: [97, 0.74],
  mango: [60, 0.82],
}

const table = []
const values = (name) => raw[name] ?? table.find(({ id }) => id === name)?.per
const usda = (kcal, protein) => [kcal, protein]
const label = usda
function recipe(cooked, ingredients) {
  const total = [0, 0]
  for (const [name, grams] of Object.entries(ingredients)) {
    const per = values(name)
    if (!per) throw new Error(`Unknown ingredient: ${name}`)
    for (const i of [0, 1]) total[i] += (per[i] * grams) / cooked
  }
  return total
}

/** units: 'piece 40, cup 200'. The first one is suggested. Drinks are measured in ml. */
function add(diet, id, name, also, per, units, liquid = false) {
  table.push({ id, name, also, diet, per, liquid, units: units ? units.split(', ').map((unit) => [unit.slice(0, unit.lastIndexOf(' ')), Number(unit.slice(unit.lastIndexOf(' ') + 1))]) : [] })
}
const veg = (...food) => add('veg', ...food)
const egg = (...food) => add('egg', ...food)
const meat = (...food) => add('nonveg', ...food)
const drink = (id, name, also, per, units) => add('veg', id, name, also, per, units, true)

// Dal, kuzhambu and vegetables: first, because other dishes use them.
veg('sambar', 'Sambar', 'sambhar, kuzhambu, tiffin sambar', recipe(640, { toor: 60, vegetables: 100, onion: 30, tomato: 40, tamarind: 6, oil: 10, spices: 10 }), 'cup 200, ladle 80')
veg('rasam', 'Rasam', 'saaru, charu, pepper rasam, tomato rasam', recipe(520, { toor: 10, tomato: 60, tamarind: 8, oil: 5, spices: 5 }), 'cup 200, ladle 80')
veg('paruppu', 'Paruppu with ghee', 'plain dal, cooked toor dal, paruppu sadam', recipe(190, { toor: 50, ghee: 4 }), 'ladle 80, cup 200')
veg('dal', 'Dal tadka', 'dal fry, dhal, lentil curry, parippu', recipe(240, { toor: 50, oil: 6, onion: 20, tomato: 30 }), 'cup 200, ladle 80')
veg('dal-makhani', 'Dal makhani', 'black dal, butter dal', recipe(260, { urad: 40, rajmaDry: 10, butter: 15, cream: 20, tomato: 40, onion: 20 }), 'cup 200')
veg('vatha-kuzhambu', 'Vatha kuzhambu', 'kara kuzhambu, puli kuzhambu, kaara kulambu, tamarind curry', recipe(380, { oil: 22, onion: 60, tamarind: 15, vegetables: 50, coconut: 10, spices: 12 }), 'ladle 80, cup 200')
veg('mor-kuzhambu', 'Mor kuzhambu', 'buttermilk curry, kadhi, more kulambu, pulissery', recipe(390, { curd: 200, coconut: 25, oil: 5, vegetables: 60, chana: 4 }), 'ladle 80, cup 200')
veg('kootu', 'Vegetable kootu', 'cabbage kootu, chow chow kootu, dal vegetables', recipe(330, { vegetables: 150, moong: 30, coconut: 15, oil: 5 }), 'cup 150')
veg('poriyal', 'Vegetable poriyal', 'beans poriyal, carrot poriyal, cabbage poriyal, beetroot poriyal, thoran, sabzi, vegetable fry', recipe(150, { vegetables: 150, coconut: 12, oil: 6, urad: 2 }), 'cup 100')
veg('potato-fry', 'Potato fry', 'urulai varuval, aloo fry, potato roast', recipe(132, { potato: 150, oil: 14 }), 'cup 120')
veg('ladies-finger-fry', 'Ladies finger fry', 'vendakkai, okra, bhindi', recipe(115, { okra: 150, oil: 12, onion: 20 }), 'cup 100')
veg('brinjal-curry', 'Brinjal curry', 'ennai kathirikkai, eggplant, baingan, kathirikkai kuzhambu', recipe(190, { brinjal: 150, oil: 15, onion: 30, peanut: 6, tamarind: 4 }), 'cup 150')
veg('avial', 'Avial', 'aviyal, mixed vegetables with coconut', recipe(330, { vegetables: 200, coconut: 40, curd: 40, oil: 8 }), 'cup 150')
veg('keerai', 'Keerai masiyal', 'spinach, greens, palak, keerai kadaiyal, saag', recipe(235, { spinach: 200, toor: 15, oil: 5, coconut: 5 }), 'cup 150')
veg('veg-kurma', 'Vegetable kurma', 'korma, veg gravy, mixed vegetable curry', recipe(360, { vegetables: 150, coconut: 30, cashew: 5, onion: 40, tomato: 30, oil: 10 }), 'cup 180')
veg('salna', 'Salna', 'parotta gravy, plain gravy, empty salna', recipe(340, { onion: 60, tomato: 60, coconut: 20, oil: 14, spices: 8 }), 'ladle 80, cup 200')
veg('chana-masala', 'Chana masala', 'chole, channa, chickpea curry, kondakadalai curry', recipe(330, { chana: 60, onion: 60, tomato: 60, oil: 12 }), 'cup 200')
veg('rajma', 'Rajma', 'kidney bean curry, rajma masala', recipe(330, { rajmaDry: 60, onion: 60, tomato: 60, oil: 12 }), 'cup 200')
veg('aloo-gobi', 'Aloo gobi', 'potato cauliflower curry', recipe(165, { potato: 75, cauliflower: 75, oil: 10, onion: 20 }), 'cup 150')
veg('mushroom-masala', 'Mushroom masala', 'kaalan, mushroom curry', recipe(190, { mushroom: 120, onion: 50, tomato: 40, oil: 12 }), 'cup 180')
veg('soya-curry', 'Soya chunks curry', 'meal maker, soya bean curry, soya gravy', recipe(165, { soyaDry: 30, onion: 30, tomato: 25, oil: 5 }), 'cup 165')
veg('paneer-curry', 'Paneer curry', 'kadai paneer, paneer gravy, matar paneer', recipe(230, { paneer: 100, onion: 50, tomato: 60, oil: 14 }), 'cup 180')
veg('paneer-butter-masala', 'Paneer butter masala', 'paneer makhani, shahi paneer', recipe(320, { paneer: 100, butter: 15, cream: 25, tomato: 100, onion: 40, cashew: 10, oil: 5 }), 'cup 180')
veg('palak-paneer', 'Palak paneer', 'spinach paneer', recipe(370, { paneer: 100, spinach: 200, onion: 40, tomato: 40, oil: 12 }), 'cup 180')
veg('paneer-tikka', 'Paneer tikka', 'grilled paneer', recipe(125, { paneer: 100, curd: 20, onion: 20, oil: 5 }), 'piece 25, plate 150')
veg('chilli-paneer', 'Chilli paneer', 'paneer 65, paneer manchurian', recipe(175, { paneer: 100, maida: 10, oil: 15, onion: 40 }), 'cup 150')
veg('gobi-manchurian', 'Gobi manchurian', 'cauliflower manchurian', recipe(160, { cauliflower: 100, maida: 25, oil: 18, onion: 15 }), 'cup 150, plate 250')
veg('gobi-65', 'Gobi 65', 'cauliflower fry, cauliflower 65, cauliflower chilli', recipe(125, { cauliflower: 100, maida: 20, oil: 18 }), 'cup 100, plate 180')

// Chutneys and sides
veg('coconut-chutney', 'Coconut chutney', 'thengai chutney, white chutney', recipe(150, { coconut: 60, roastedGram: 15, oil: 4 }), 'spoon 18, ladle 60')
veg('tomato-chutney', 'Tomato chutney', 'onion chutney, kara chutney, thakkali chutney, red chutney', recipe(150, { tomato: 100, onion: 60, oil: 12, urad: 4, chana: 4 }), 'spoon 18, ladle 60')
veg('mint-chutney', 'Mint chutney', 'coriander chutney, pudina, kothamalli, green chutney', recipe(100, { herbs: 40, coconut: 20, oil: 4, urad: 4 }), 'spoon 18, ladle 60')
veg('peanut-chutney', 'Peanut chutney', 'kadalai chutney, groundnut chutney', recipe(105, { peanut: 40, oil: 4, onion: 10 }), 'spoon 18, ladle 60')
veg('idli-podi', 'Idli podi', 'milagai podi, gunpowder, chutney powder', recipe(95, { urad: 40, chana: 40, sesame: 15, oil: 3 }), 'spoon 8')
veg('idli-podi-oil', 'Idli podi with oil', 'milagai podi with gingelly oil', recipe(18, { 'idli-podi': 10, oil: 8 }), 'spoon 18')
veg('appalam', 'Appalam', 'papad, pappadam, fried papad', recipe(7, { urad: 5, oil: 2 }), 'piece 7')
veg('pickle', 'Pickle', 'oorugai, mango pickle, lemon pickle, achar', recipe(95, { mango: 60, oil: 20, spices: 5 }), 'spoon 15')
veg('raita', 'Raita', 'onion raita, cucumber raita, thayir pachadi', recipe(125, { curd: 100, onion: 25 }), 'cup 125')

// Tiffin
veg('idli', 'Idli', 'idly, steamed rice cake', recipe(270, { idliRice: 80, urad: 20 }), 'piece 40, mini idli 12')
veg('rava-idli', 'Rava idli', 'rava idly, semolina idli', recipe(290, { rava: 100, curd: 100, oil: 8, cashew: 4 }), 'piece 50')
veg('podi-idli', 'Podi idli', 'idli with podi, ghee podi idli', recipe(112, { idli: 100, 'idli-podi': 5, oil: 7 }), 'piece 45, plate 180')
veg('sambar-idli', 'Sambar idli', 'mini idli sambar', recipe(200, { idli: 80, sambar: 120, ghee: 2 }), 'plate 250')
veg('dosa', 'Dosa', 'dosai, plain dosa, thosai, kal dosa, sada dosa', recipe(75, { idliRice: 31, urad: 8, oil: 4 }), 'dosa 75, restaurant dosa 120')
veg('masala-dosa', 'Masala dosa', 'masal dosai, potato dosa', recipe(190, { idliRice: 37, urad: 9.5, oil: 12, potato: 80, onion: 20 }), 'dosa 190, restaurant dosa 270')
veg('ghee-roast', 'Ghee roast dosa', 'nei roast, paper roast, butter dosa', recipe(100, { idliRice: 45, urad: 11, ghee: 12 }), 'dosa 100, restaurant dosa 140')
veg('podi-dosa', 'Podi dosa', 'podi dosai', recipe(84, { idliRice: 31, urad: 8, oil: 6, 'idli-podi': 6 }), 'dosa 84')
egg('egg-dosa', 'Egg dosa', 'muttai dosai, mutta dosa', recipe(122, { idliRice: 31, urad: 8, oil: 4, egg: 50 }), 'dosa 122')
veg('rava-dosa', 'Rava dosa', 'onion rava dosa, rava dosai', recipe(110, { rava: 25, riceFlour: 25, maida: 10, oil: 8, onion: 15 }), 'dosa 110')
veg('ragi-dosa', 'Ragi dosa', 'kezhvaragu dosai, finger millet dosa', recipe(78, { ragi: 25, urad: 6, idliRice: 6, oil: 4 }), 'dosa 78')
veg('wheat-dosa', 'Wheat dosa', 'godhumai dosai, atta dosa', recipe(85, { atta: 35, riceFlour: 5, oil: 4 }), 'dosa 85')
veg('uttapam', 'Uttapam', 'oothappam, onion uthappam, vegetable uttapam', recipe(145, { idliRice: 43, urad: 11, onion: 30, oil: 6 }), 'piece 145')
veg('adai', 'Adai', 'adai dosai, lentil dosa', recipe(90, { rice: 25, toor: 10, chana: 10, urad: 5, oil: 6 }), 'piece 90')
veg('pesarattu', 'Pesarattu', 'green gram dosa, moong dosa, moong dal chilla', recipe(85, { moong: 35, rice: 5, oil: 5 }), 'piece 85')
veg('appam', 'Appam', 'aappam, hoppers', recipe(65, { rice: 25, coconutMilk: 10, coconut: 3, sugar: 1 }), 'piece 65')
veg('idiyappam', 'Idiyappam', 'string hoppers, sevai, nool puttu, rice noodles', recipe(230, { riceFlour: 100 }), 'piece 45')
veg('lemon-sevai', 'Lemon sevai', 'lemon idiyappam, elumichai sevai', recipe(245, { riceFlour: 100, oil: 12, peanut: 5, urad: 3 }), 'cup 130')
veg('puttu', 'Puttu', 'steamed rice flour with coconut, kuzhai puttu', recipe(215, { riceFlour: 100, coconut: 25 }), 'cup 120')
veg('ven-pongal', 'Ven pongal', 'pongal, khara pongal, ghee pongal, milagu pongal', recipe(1330, { rice: 200, moong: 100, ghee: 50, cashew: 12 }), 'cup 200, bowl 265')
veg('upma', 'Upma', 'rava upma, uppuma, uppittu, semolina', recipe(410, { rava: 100, oil: 12, onion: 40, urad: 3, chana: 3 }), 'cup 180')
veg('semiya-upma', 'Semiya upma', 'vermicelli upma, semiya', recipe(375, { vermicelli: 100, oil: 12, onion: 40, vegetables: 40, urad: 3 }), 'cup 160')
veg('poha', 'Poha', 'aval upma, flattened rice, aval', recipe(290, { rice: 100, oil: 10, onion: 40, peanut: 10 }), 'cup 150')
veg('poori', 'Poori', 'puri', recipe(29, { atta: 20, oil: 4.5 }), 'piece 29')
veg('poori-masala', 'Potato masala', 'poori masala, urulai masala, aloo sabzi, potato curry', recipe(190, { potato: 100, onion: 40, oil: 6, chana: 2 }), 'cup 180')
veg('medu-vada', 'Medu vada', 'vadai, ulundu vadai, uzhunnu vada', recipe(48, { urad: 25, oil: 6.5, onion: 4 }), 'piece 50')
veg('masala-vada', 'Masala vada', 'paruppu vadai, masal vadai, dal vada, aama vadai', recipe(45, { chana: 28, onion: 8, oil: 6 }), 'piece 45')
veg('sambar-vada', 'Sambar vada', 'sambar vadai', recipe(150, { 'medu-vada': 50, sambar: 100 }), 'piece 150')
veg('curd-vada', 'Curd vada', 'thayir vadai, dahi vada', recipe(120, { 'medu-vada': 50, curd: 70 }), 'piece 120')
veg('kozhukattai', 'Kozhukattai', 'uppu kozhukattai, kara kozhukattai, steamed dumpling', recipe(55, { riceFlour: 22, coconut: 5, oil: 2 }), 'piece 40')
veg('paniyaram', 'Kuzhi paniyaram', 'kara paniyaram, appe, paddu', recipe(100, { idliRice: 38, urad: 9, onion: 10, oil: 7 }), 'piece 25')
veg('ragi-kali', 'Ragi kali', 'ragi mudde, ragi ball, ragi sangati', recipe(370, { ragi: 100, rice: 15 }), 'ball 200')
drink('ragi-koozh', 'Ragi koozh', 'ragi kanji, ragi porridge, ambali', recipe(300, { ragi: 25, rice: 8, curd: 40 }), 'glass 250')
drink('kambu-koozh', 'Kambu koozh', 'bajra porridge, pearl millet porridge', recipe(300, { kambu: 30, curd: 40 }), 'glass 250')
drink('rice-kanji', 'Rice kanji', 'rice porridge, conjee, nombu kanji', recipe(300, { rice: 30, moong: 5 }), 'bowl 300')

// Bread and breakfast bowls
veg('chapati', 'Chapati', 'chappathi, roti, chapathi, wheat roti', recipe(42, { atta: 30, oil: 2.5 }), 'piece 42')
veg('phulka', 'Phulka', 'chapati without oil, sukka roti', recipe(38, { atta: 28 }), 'piece 38')
veg('paratha', 'Paratha', 'plain paratha, wheat parotta', recipe(62, { atta: 40, oil: 8 }), 'piece 62')
veg('aloo-paratha', 'Aloo paratha', 'potato paratha, stuffed paratha, gobi paratha', recipe(118, { atta: 45, potato: 50, oil: 9 }), 'piece 118')
veg('parotta', 'Parotta', 'porotta, barotta, kerala parotta, malabar parotta', recipe(82, { maida: 50, oil: 12, sugar: 1 }), 'piece 82')
veg('naan', 'Naan', 'nan', usda(311, 11.1), 'piece 90')
veg('butter-naan', 'Butter naan', 'garlic naan', recipe(97, { naan: 90, butter: 8 }), 'piece 97')
veg('tandoori-roti', 'Tandoori roti', 'butter roti', recipe(70, { atta: 50 }), 'piece 70')
veg('bhatura', 'Bhatura', 'chole bhature, batura', recipe(78, { maida: 50, curd: 10, oil: 12 }), 'piece 78')
veg('bread', 'White bread', 'bread, bread slice, milk bread, sandwich bread', usda(...raw.bread), 'slice 28')
veg('brown-bread', 'Whole wheat bread', 'brown bread, wheat bread, multigrain bread', usda(254, 12.3), 'slice 30')
veg('bun', 'Bun', 'pav, burger bun, dinner roll', usda(...raw.bun), 'piece 50')
veg('butter-toast', 'Toast with butter', 'bread butter', recipe(31, { bread: 28, butter: 5 }), 'slice 31')
veg('jam-bread', 'Bread with jam', 'jam toast', recipe(38, { bread: 28, jam: 10 }), 'slice 38')
veg('peanut-butter-toast', 'Peanut butter toast', 'bread with peanut butter', recipe(43, { bread: 28, peanut: 16 }), 'slice 43')
egg('bread-omelette', 'Bread omelette', 'bread omelet, egg toast', recipe(165, { bread: 56, egg: 100, oil: 8, onion: 15 }), 'plate 165')
egg('french-toast', 'French toast', 'sweet egg bread, bombay toast', recipe(135, { bread: 56, egg: 50, milk: 30, sugar: 8, butter: 6 }), 'slice 68')
veg('veg-sandwich', 'Vegetable sandwich', 'veg toast sandwich', recipe(120, { bread: 56, potato: 25, cucumber: 20, tomato: 20, butter: 6 }), 'sandwich 120')
veg('cheese-sandwich', 'Grilled cheese sandwich', 'cheese toast', recipe(85, { bread: 56, cheese: 25, butter: 8 }), 'sandwich 85')
egg('egg-sandwich', 'Egg sandwich', 'boiled egg sandwich', recipe(125, { bread: 56, egg: 55, mayonnaise: 12 }), 'sandwich 125')
meat('chicken-sandwich', 'Chicken sandwich', 'grilled chicken sandwich', recipe(140, { bread: 56, chickenCooked: 60, mayonnaise: 12, cabbage: 12 }), 'sandwich 140')
veg('oats-milk', 'Oats with milk', 'oats, oatmeal, oats porridge, oats kanji', recipe(235, { oats: 40, milk: 200 }), 'bowl 235')
veg('oats-water', 'Oats with water', 'oatmeal without milk, oats kanji', recipe(240, { oats: 40 }), 'bowl 240')
veg('oats', 'Oats, dry', 'rolled oats, quaker oats', usda(...raw.oats), 'handful 40, spoon 8')
veg('cornflakes-milk', 'Corn flakes with milk', 'cereal, breakfast cereal, kelloggs, chocos', recipe(230, { cornflakes: 30, milk: 200 }), 'bowl 230')
veg('muesli-milk', 'Muesli with milk', 'granola, breakfast cereal', recipe(245, { milk: 200, oats: 32, almond: 5, sugar: 8 }), 'bowl 245')

// Rice
veg('rice', 'White rice, cooked', 'rice, sadam, saadham, plain rice, steamed rice, ponni rice, chawal', usda(...raw.cookedRice), 'cup 160, plate 300')
veg('brown-rice', 'Brown rice, cooked', 'kaikuthal arisi, hand pounded rice, red rice', usda(123, 2.74), 'cup 160')
veg('millet', 'Millet, cooked', 'thinai, samai, varagu, kuthiraivali, saamai rice', usda(119, 3.51), 'cup 160')
veg('sambar-rice', 'Sambar rice', 'sambar sadam', recipe(218, { cookedRice: 100, sambar: 120, ghee: 3 }), 'cup 220, plate 350')
veg('rasam-rice', 'Rasam rice', 'rasam sadam', recipe(195, { cookedRice: 100, rasam: 100 }), 'cup 220')
veg('curd-rice', 'Curd rice', 'thayir sadam, dahi chawal, bagala bath', recipe(210, { cookedRice: 100, curd: 90, milk: 20, oil: 2 }), 'cup 220, plate 350')
veg('lemon-rice', 'Lemon rice', 'elumichai sadam, chitranna', recipe(114, { cookedRice: 100, oil: 5.5, peanut: 5, chana: 1, urad: 1 }), 'cup 170, plate 300')
veg('tamarind-rice', 'Tamarind rice', 'puliyodarai, puli sadam, pulihora, puliyogare', recipe(122, { cookedRice: 100, oil: 8, peanut: 6, tamarind: 6, chana: 2 }), 'cup 170, plate 300')
veg('tomato-rice', 'Tomato rice', 'thakkali sadam', recipe(145, { cookedRice: 100, tomato: 45, onion: 20, oil: 6 }), 'cup 180, plate 300')
veg('coconut-rice', 'Coconut rice', 'thengai sadam', recipe(127, { cookedRice: 100, coconut: 20, oil: 4, cashew: 3, urad: 1.5 }), 'cup 170, plate 300')
veg('bisi-bele-bath', 'Bisi bele bath', 'sambar sadam hotel style', recipe(760, { rice: 100, toor: 60, vegetables: 100, ghee: 22, tamarind: 6 }), 'cup 220, plate 350')
veg('khichdi', 'Khichdi', 'paruppu sadam, dal rice, kichadi', recipe(450, { rice: 50, moong: 50, ghee: 8, vegetables: 50 }), 'cup 220')
veg('ghee-rice', 'Ghee rice', 'nei soru, neychoru', recipe(285, { rice: 100, ghee: 14, cashew: 5, onion: 15 }), 'cup 160, plate 300')
veg('jeera-rice', 'Jeera rice', 'cumin rice', recipe(275, { rice: 100, oil: 10 }), 'cup 160, plate 300')
veg('veg-pulao', 'Vegetable pulao', 'veg pulav, vegetable rice, peas pulao', recipe(390, { rice: 100, vegetables: 80, oil: 14, onion: 25 }), 'cup 170, plate 300')
veg('veg-biryani', 'Vegetable biryani', 'veg biriyani, brinji, kuska', recipe(470, { rice: 100, vegetables: 100, onion: 50, oil: 20, curd: 20 }), 'cup 180, plate 350')
egg('egg-biryani', 'Egg biryani', 'muttai biriyani', recipe(440, { rice: 100, egg: 75, onion: 50, oil: 22, curd: 20 }), 'plate 350, cup 180')
meat('chicken-biryani', 'Chicken biryani', 'biryani, kozhi biriyani, dum biryani, ambur biryani', recipe(480, { rice: 100, chicken: 110, onion: 50, oil: 24, curd: 25 }), 'plate 350, half plate 200, cup 180')
meat('mutton-biryani', 'Mutton biryani', 'aattu kari biriyani, goat biryani', recipe(475, { rice: 100, mutton: 110, onion: 50, oil: 26, curd: 25 }), 'plate 350, half plate 200, cup 180')
veg('veg-fried-rice', 'Vegetable fried rice', 'veg fried rice, schezwan fried rice', recipe(132, { cookedRice: 100, vegetables: 30, oil: 7 }), 'plate 300, cup 160')
egg('egg-fried-rice', 'Egg fried rice', 'muttai fried rice, egg rice', recipe(150, { cookedRice: 100, egg: 28, vegetables: 20, oil: 7 }), 'plate 300, cup 160')
meat('chicken-fried-rice', 'Chicken fried rice', 'chicken rice', recipe(165, { cookedRice: 100, chickenCooked: 28, egg: 15, vegetables: 20, oil: 8 }), 'plate 320, cup 170')
veg('sweet-pongal', 'Sweet pongal', 'sakkarai pongal, chakkara pongal', recipe(620, { rice: 100, moong: 25, jaggery: 150, ghee: 40, cashew: 10 }), 'cup 150')

// Eggs
egg('boiled-egg', 'Boiled egg', 'avicha muttai, egg, hard boiled egg, muttai', usda(143, 12.4), 'egg 50')
egg('egg-white', 'Egg white', 'egg whites, muttai vellai', usda(52, 10.7), 'egg white 33')
egg('omelette', 'Omelette', 'omelet, muttai omelette, masala omelette', usda(192, 11.56), 'egg 55')
egg('fried-egg', 'Fried egg', 'half boil, full boil, bulls eye, sunny side up, egg fry', usda(192, 11.56), 'egg 55')
egg('egg-podimas', 'Egg podimas', 'scrambled egg, egg bhurji, muttai poriyal, egg burji', recipe(135, { egg: 100, onion: 40, oil: 8 }), 'cup 135')
egg('egg-curry', 'Egg curry', 'muttai kuzhambu, egg masala, egg gravy, egg kurma', recipe(215, { egg: 100, onion: 40, tomato: 40, oil: 8, coconut: 5 }), 'cup with 2 eggs 215')

// Chicken, mutton and fish. Weights are without bones.
meat('chicken-curry', 'Chicken curry', 'chicken, kozhi kuzhambu, chicken kulambu, chicken gravy, chicken chettinad, chicken kurma, naattu kozhi', recipe(205, { chicken: 100, onion: 50, tomato: 40, oil: 11, coconut: 8, spices: 3 }), 'cup 200, ladle 90')
meat('chicken-fry', 'Chicken fry', 'chicken varuval, chicken roast, pepper chicken, chicken sukka, chilli chicken', recipe(95, { chicken: 100, oil: 10, onion: 20, spices: 4 }), 'cup 120, piece 40')
meat('chicken-65', 'Chicken 65', 'chicken lollipop, chicken pakoda, fried boneless chicken', recipe(112, { chicken: 100, maida: 12, oil: 14, curd: 8 }), 'plate 150, piece 20')
meat('fried-chicken', 'Fried chicken', 'kfc, broasted chicken, crispy chicken', usda(268, 21.1), 'piece 100')
meat('tandoori-chicken', 'Tandoori chicken', 'tandoori', recipe(80, { chicken: 100, curd: 15, oil: 4 }), 'piece 90, half chicken 250')
meat('grilled-chicken', 'Grilled chicken with skin', 'barbecue chicken, bbq chicken, roast chicken, alfaham, al faham', usda(239, 27.3), 'quarter 130, half chicken 260')
meat('chicken-breast', 'Chicken breast, cooked', 'boiled chicken breast, grilled chicken breast, boneless chicken', usda(165, 31), 'piece 120')
meat('chicken-tikka', 'Chicken tikka', 'chicken kebab, malai tikka', recipe(85, { chicken: 100, curd: 15, oil: 5 }), 'piece 30, plate 180')
meat('butter-chicken', 'Butter chicken', 'chicken tikka masala, murgh makhani', recipe(240, { chicken: 100, butter: 14, cream: 20, tomato: 80, onion: 30, cashew: 8 }), 'cup 200')
meat('mutton-curry', 'Mutton curry', 'mutton, aattu kari kuzhambu, mutton kulambu, goat curry, mutton gravy, lamb curry', recipe(205, { mutton: 100, onion: 50, tomato: 30, oil: 11, coconut: 8, spices: 3 }), 'cup 200, ladle 90')
meat('mutton-chukka', 'Mutton chukka', 'mutton sukka, mutton fry, mutton varuval, mutton pepper fry', recipe(95, { mutton: 100, onion: 30, oil: 10, spices: 4 }), 'cup 120')
meat('mutton-soup', 'Mutton soup', 'aattukkal soup, bone soup, nalli soup', recipe(240, { mutton: 40, onion: 20, oil: 4, spices: 4 }), 'bowl 240')
meat('fish-curry', 'Fish curry', 'fish, meen kuzhambu, fish kulambu, fish gravy', recipe(250, { fish: 100, onion: 30, tomato: 40, tamarind: 8, oil: 11, coconut: 8, spices: 3 }), 'cup 200, ladle 90')
meat('fish-fry', 'Fish fry', 'meen varuval, vanjaram fry, tawa fish, nethili fry, sardine fry', recipe(92, { fish: 100, oil: 10, riceFlour: 5, spices: 3 }), 'piece 80')
meat('prawn-masala', 'Prawn masala', 'eral thokku, iral, shrimp curry, prawn fry', recipe(165, { prawn: 100, onion: 50, tomato: 40, oil: 11, spices: 3 }), 'cup 165')
meat('crab-masala', 'Crab masala', 'nandu masala, nandu varuval, crab curry', recipe(240, { crab: 100, onion: 40, tomato: 30, coconut: 10, oil: 10, spices: 3 }), 'cup 200')
meat('tuna', 'Tuna, canned in water', 'tuna fish can', usda(86, 19.4), 'can 120')
meat('salmon', 'Salmon, cooked', 'grilled salmon', usda(259, 25.9), 'piece 140')

// Protein foods, beans and sundal
veg('paneer', 'Paneer', 'cottage cheese, raw paneer', label(...raw.paneer), 'cube 15, cup 120')
veg('tofu', 'Tofu', 'soya paneer, bean curd', usda(144, 17.3), 'piece 100')
veg('soya-chunks', 'Soya chunks, boiled', 'meal maker, soya nuggets, nutrela', recipe(300, { soyaDry: 100 }), 'cup 90')
veg('soya-chunks-dry', 'Soya chunks, dry', 'meal maker uncooked, nutrela', label(...raw.soyaDry), 'handful 30')
veg('chana-sundal', 'Chana sundal', 'kondakadalai sundal, chickpea sundal, channa', recipe(110, { chanaBoiled: 100, coconut: 8, oil: 3 }), 'cup 140, handful 60')
veg('green-gram-sundal', 'Green gram sundal', 'pachai payaru sundal, moong sundal, mung bean', recipe(110, { moongBoiled: 100, coconut: 8, oil: 3 }), 'cup 140, handful 60')
veg('karamani-sundal', 'Karamani sundal', 'thatta payaru sundal, black eyed peas, cowpea, lobia', recipe(110, { cowpeasBoiled: 100, coconut: 8, oil: 3 }), 'cup 140, handful 60')
veg('boiled-chana', 'Chickpeas, boiled', 'chana, kondakadalai, garbanzo', usda(...raw.chanaBoiled), 'cup 150')
veg('boiled-moong', 'Green gram, boiled', 'moong, pachai payaru', usda(...raw.moongBoiled), 'cup 150')
veg('boiled-rajma', 'Kidney beans, boiled', 'rajma', usda(127, 8.67), 'cup 150')
veg('sprouts', 'Moong sprouts', 'mulai kattiya payaru, sprouted green gram', usda(30, 3.04), 'cup 90')
veg('roasted-gram', 'Roasted gram', 'pottukadalai, fried gram, bhuna chana, chutney dal', usda(...raw.roastedGram), 'handful 40')
veg('whey', 'Whey protein powder', 'whey, protein powder, protein scoop, isolate', label(...raw.whey), 'scoop 32')
veg('protein-bar', 'Protein bar', 'energy bar', label(370, 30), 'bar 60')
veg('peanut-butter', 'Peanut butter', 'pb, nut butter', usda(598, 22.2), 'tbsp 16')

// Nuts and seeds
veg('peanuts', 'Roasted peanuts', 'verkadalai, groundnut, nilakadalai, moongphali', usda(587, 24.35), 'handful 30')
veg('boiled-peanuts', 'Boiled peanuts', 'avicha verkadalai, peanut sundal', usda(318, 13.5), 'cup 145, handful 50')
veg('almonds', 'Almonds', 'badam', usda(...raw.almond), 'almond 1.2, handful 28')
veg('cashews', 'Cashews', 'mundhiri, kaju', usda(...raw.cashew), 'cashew 1.5, handful 28')
veg('walnuts', 'Walnuts', 'akhrot', usda(654, 15.2), 'half 2, handful 28')
veg('pistachios', 'Pistachios', 'pista', usda(560, 20.2), 'pistachio 0.6, handful 28')
veg('pumpkin-seeds', 'Pumpkin seeds', 'poosani vidhai', usda(574, 29.8), 'spoon 9')
veg('sunflower-seeds', 'Sunflower seeds', '', usda(584, 20.8), 'spoon 9')
veg('chia', 'Chia seeds', '', usda(486, 16.5), 'spoon 12')
veg('flax', 'Flax seeds', 'aali vidhai, alsi', usda(534, 18.3), 'spoon 10')
veg('dates', 'Dates', 'pericham pazham, khajur', usda(282, 2.45), 'date 8')
veg('raisins', 'Raisins', 'kismis, ular dhratchai', usda(299, 3.3), 'spoon 10, handful 30')
veg('dried-fig', 'Dried fig', 'athi pazham, anjeer', usda(277, 3.3), 'fig 10')
veg('makhana', 'Makhana, roasted', 'fox nuts, lotus seeds, thamarai vidhai', label(382, 9.7), 'cup 15')

// Fruit, without skin and seeds
veg('banana', 'Banana', 'vazhaipazham, robusta, morris, kela', usda(...raw.banana), 'banana 110, small banana 60')
veg('nendran', 'Nendran banana', 'nenthiram pazham, kerala banana, plantain, big banana', usda(122, 1.3), 'banana 170')
veg('apple', 'Apple', 'seb', usda(61, 0.17), 'apple 165')
veg('mango', 'Mango', 'mambazham, aam', usda(...raw.mango), 'mango 200, cup 165')
veg('orange', 'Orange', 'aranju, santra, kamala orange', usda(50, 0.92), 'orange 140')
veg('sweet-lime', 'Sweet lime', 'sathukudi, mosambi', usda(43, 0.8), 'fruit 140')
veg('papaya', 'Papaya', 'pappali', usda(43, 0.47), 'cup 145')
veg('guava', 'Guava', 'koyya pazham, amrood', usda(68, 2.55), 'fruit 100')
veg('grapes', 'Grapes', 'dhratchai, angoor', usda(83, 0.9), 'cup 150')
veg('watermelon', 'Watermelon', 'tharboosani, tarbooz', usda(30, 0.61), 'cup 150, slice 280')
veg('muskmelon', 'Muskmelon', 'mulam pazham, cantaloupe, kirni', usda(34, 0.84), 'cup 160')
veg('pineapple', 'Pineapple', 'annasi pazham, ananas', usda(60, 0.46), 'cup 165, slice 56')
veg('pomegranate', 'Pomegranate', 'mathulam pazham, anar', usda(83, 1.67), 'cup 175')
veg('jackfruit', 'Jackfruit', 'pala pazham, kathal', usda(95, 1.72), 'piece 25, cup 165')
veg('sapota', 'Sapota', 'chikoo, sapodilla', usda(83, 0.44), 'fruit 100')
veg('custard-apple', 'Custard apple', 'seetha pazham, sitaphal', usda(94, 2.06), 'fruit 100')
veg('pear', 'Pear', 'perikkai', usda(59, 0.37), 'fruit 160')
veg('kiwi', 'Kiwi', 'kiwi fruit', usda(64, 1.06), 'fruit 70')
veg('strawberries', 'Strawberries', '', usda(36, 0.64), 'cup 150')
veg('amla', 'Amla', 'nellikkai, gooseberry', usda(44, 0.88), 'fruit 30')
veg('avocado', 'Avocado', 'butter fruit, vennai pazham', usda(160, 2), 'half 80')

// Vegetables and salad
veg('sweet-potato', 'Sweet potato, boiled', 'sakkaravalli kizhangu, shakarkandi', usda(76, 1.37), 'medium 150')
veg('boiled-potato', 'Potato, boiled', 'urulai kizhangu, aloo', usda(87, 1.87), 'medium 140')
veg('tapioca', 'Tapioca, boiled', 'maravalli kizhangu, kappa, cassava', recipe(105, { cassava: 100 }), 'cup 150')
veg('corn', 'Sweet corn, boiled', 'makka cholam, corn on the cob, bhutta', usda(96, 3.41), 'cob 100, cup 150')
veg('cucumber', 'Cucumber', 'vellarikkai, kheera', usda(...raw.cucumber), 'medium 200, cup 100')
veg('carrot', 'Carrot', 'gajar', usda(...raw.carrot), 'medium 60, cup 120')
veg('tomato', 'Tomato', 'thakkali', usda(...raw.tomato), 'medium 90')
veg('green-peas', 'Green peas', 'pattani, matar', usda(...raw.peas), 'cup 145')
veg('salad', 'Vegetable salad', 'kosambari, onion cucumber salad, green salad, kachumber', recipe(165, { cucumber: 60, tomato: 50, onion: 25, carrot: 30 }), 'bowl 165')
veg('sprouts-salad', 'Sprouts salad', 'sprouts sundal', recipe(130, { sprouts: 80, onion: 20, tomato: 25, coconut: 5 }), 'bowl 130')
veg('fruit-salad', 'Fruit salad', 'mixed fruit bowl, fruit chaat', recipe(200, { banana: 50, apple: 50, papaya: 50, grapes: 25, pomegranate: 25 }), 'bowl 200')

// Snacks
veg('samosa', 'Samosa', 'samusa, aloo samosa', recipe(70, { maida: 22, potato: 40, peas: 6, oil: 10 }), 'piece 70, small piece 25')
veg('cutlet', 'Vegetable cutlet', 'veg cutlet, tikki, aloo tikki', recipe(68, { potato: 40, vegetables: 20, bread: 8, oil: 7 }), 'piece 60')
veg('bajji', 'Bajji', 'vazhakkai bajji, onion bajji, chilli bajji, bhajiya, bhaji', recipe(46, { besan: 12, riceFlour: 3, plantain: 25, oil: 6.5 }), 'piece 45')
veg('bonda', 'Bonda', 'urulai bonda, potato bonda, aloo bonda, batata vada', recipe(54, { besan: 11, potato: 35, oil: 6.5, onion: 5 }), 'piece 50')
veg('mysore-bonda', 'Mysore bonda', 'mangalore bonda, goli baje, ulundu bonda', recipe(41, { maida: 20, curd: 10, oil: 8, riceFlour: 2 }), 'piece 40')
veg('pakoda', 'Onion pakoda', 'vengaya pakoda, pakora, bhajia, pakkavada', recipe(58, { besan: 25, onion: 30, riceFlour: 5, oil: 11 }), 'plate 100, handful 30')
veg('pani-puri', 'Pani puri', 'golgappa, puchka, gol gappe', recipe(22, { rava: 5, oil: 2, potato: 6, chanaBoiled: 3 }), 'piece 22, plate 132')
veg('bhel-puri', 'Bhel puri', 'masala pori, sev puri, chaat', recipe(105, { puffedRice: 20, besan: 7, oil: 3, onion: 20, potato: 25, tomato: 15, sugar: 5, tamarind: 2 }), 'plate 150')
veg('vada-pav', 'Vada pav', 'wada pav', recipe(130, { bun: 50, potato: 45, besan: 12, oil: 10, 'mint-chutney': 8 }), 'piece 130')
veg('pav-bhaji', 'Pav bhaji', 'pao bhaji', recipe(300, { bun: 80, butter: 15, potato: 80, vegetables: 60, onion: 20, tomato: 30 }), 'plate 300')
veg('veg-puff', 'Vegetable puff', 'veg puffs, bakery puff', recipe(72, { maida: 30, butter: 15, potato: 20, onion: 8 }), 'piece 75')
egg('egg-puff', 'Egg puff', 'egg puffs, muttai puffs', recipe(82, { maida: 30, butter: 15, egg: 25, onion: 10 }), 'piece 85')
meat('chicken-puff', 'Chicken puff', 'chicken puffs', recipe(80, { maida: 30, butter: 15, chicken: 22, onion: 10 }), 'piece 85')
veg('murukku', 'Murukku', 'chakli, thenkuzhal, ribbon pakoda, seedai, thattai', recipe(104, { riceFlour: 70, urad: 15, oil: 27, sesame: 2 }), 'piece 15, handful 30')
veg('mixture', 'Mixture', 'south indian mixture, namkeen, omapodi, sev, chivda, karaboondi', recipe(97, { besan: 45, riceFlour: 10, peanut: 12, oil: 26, roastedGram: 5 }), 'handful 30')
veg('banana-chips', 'Banana chips', 'nendran chips, vazhakkai chips, plantain chips', usda(519, 2.3), 'handful 25')
veg('potato-chips', 'Potato chips', 'lays, bingo, crisps, wafers', usda(532, 6.39), 'small packet 30')
veg('corn-puffs', 'Spicy corn puffs', 'kurkure, cheetos, wheels', usda(557, 6), 'small packet 30')
veg('popcorn', 'Popcorn', 'butter popcorn, theatre popcorn', usda(500, 9), 'cup 11, tub 80')
veg('puffed-rice', 'Puffed rice', 'pori, murmura, arisi pori', usda(...raw.puffedRice), 'cup 15')
veg('peanut-chikki', 'Peanut chikki', 'kadalai mittai, kadalai urundai, groundnut candy', recipe(100, { peanut: 62, jaggery: 40 }), 'piece 25')
veg('sesame-ball', 'Sesame laddu', 'ellu urundai, til laddu', recipe(100, { sesame: 60, jaggery: 42 }), 'piece 20')
veg('marie-biscuit', 'Marie biscuit', 'tea biscuit, arrowroot biscuit', label(440, 7.5), 'biscuit 6')
veg('glucose-biscuit', 'Glucose biscuit', 'parle g, milk biscuit, tiger biscuit, milk bikis', label(454, 6.9), 'biscuit 5.5')
veg('butter-biscuit', 'Butter biscuit', 'good day, cashew biscuit, osmania biscuit, butter cookie', label(497, 6.5), 'biscuit 9')
veg('cream-biscuit', 'Cream biscuit', 'bourbon, oreo, jim jam, dark fantasy', label(486, 5), 'biscuit 11')
veg('digestive-biscuit', 'Digestive biscuit', 'oats biscuit, wheat biscuit', label(480, 7.6), 'biscuit 12')
veg('rusk', 'Rusk', 'toast biscuit', label(420, 10), 'piece 12')
egg('cookie', 'Chocolate chip cookie', 'cookies', usda(488, 5.1), 'cookie 20')

// Fast food
veg('instant-noodles', 'Instant noodles, cooked', 'maggi, yippee, top ramen', recipe(250, { noodlesDry: 70 }), 'packet 250')
veg('veg-noodles', 'Vegetable noodles', 'hakka noodles, chow mein, schezwan noodles', recipe(132, { noodlesBoiled: 100, vegetables: 30, oil: 7 }), 'plate 300')
egg('egg-noodles', 'Egg noodles', 'muttai noodles', recipe(150, { noodlesBoiled: 100, egg: 28, vegetables: 20, oil: 7 }), 'plate 300')
meat('chicken-noodles', 'Chicken noodles', '', recipe(165, { noodlesBoiled: 100, chickenCooked: 28, egg: 15, vegetables: 20, oil: 8 }), 'plate 320')
veg('white-pasta', 'White sauce pasta', 'cheese pasta, macaroni and cheese, alfredo', recipe(195, { pastaBoiled: 100, milk: 60, butter: 8, maida: 5, cheese: 10, vegetables: 20 }), 'plate 250')
veg('red-pasta', 'Tomato pasta', 'red sauce pasta, spaghetti, macaroni', recipe(175, { pastaBoiled: 100, tomato: 60, oil: 7, onion: 15, cheese: 5 }), 'plate 250')
egg('kothu-parotta', 'Egg kothu parotta', 'kothu parotta, muttai kothu parotta, kottu', recipe(300, { parotta: 160, egg: 50, onion: 40, tomato: 15, oil: 8, salna: 40 }), 'plate 300')
meat('chicken-kothu-parotta', 'Chicken kothu parotta', 'chicken kottu', recipe(345, { parotta: 150, 'chicken-curry': 100, egg: 50, onion: 40, oil: 8 }), 'plate 345')
veg('pizza', 'Cheese pizza', 'pizza, margherita, veg pizza, dominos', usda(266, 11.4), 'slice 100, small pizza 300')
meat('chicken-pizza', 'Chicken pizza', 'non veg pizza', usda(262, 12.5), 'slice 110, small pizza 330')
veg('veg-burger', 'Vegetable burger', 'aloo tikki burger, veggie burger', recipe(150, { bun: 60, cutlet: 60, cabbage: 20, mayonnaise: 12 }), 'burger 150')
meat('chicken-burger', 'Chicken burger', 'zinger, chicken patty burger', recipe(160, { bun: 60, 'fried-chicken': 70, cabbage: 20, mayonnaise: 12 }), 'burger 160')
veg('french-fries', 'French fries', 'finger chips, potato fries', usda(312, 3.43), 'small 75, medium 115')
meat('chicken-nuggets', 'Chicken nuggets', 'chicken popcorn', usda(296, 15), 'piece 17')
meat('shawarma', 'Chicken shawarma', 'shawarma roll, chicken wrap', recipe(210, { chickenCooked: 80, bread: 70, mayonnaise: 20, cabbage: 40 }), 'roll 210')
meat('chicken-roll', 'Chicken roll', 'kathi roll, frankie, chicken wrap', recipe(145, { maida: 45, chickenCooked: 50, onion: 20, oil: 10 }), 'roll 150')
egg('egg-roll', 'Egg roll', 'egg frankie, egg kathi roll', recipe(135, { maida: 45, egg: 50, onion: 20, oil: 10 }), 'roll 140')
veg('paneer-roll', 'Paneer roll', 'paneer wrap, paneer frankie', recipe(140, { maida: 45, paneer: 40, onion: 20, oil: 10 }), 'roll 140')
veg('spring-roll', 'Spring roll', 'veg spring roll', recipe(52, { maida: 18, cabbage: 20, carrot: 8, oil: 8 }), 'piece 52')
veg('veg-momo', 'Vegetable momo', 'veg momos, dumplings', recipe(22, { maida: 8, cabbage: 8, carrot: 3, oil: 0.8 }), 'piece 22, plate 132')
meat('chicken-momo', 'Chicken momo', 'chicken momos, chicken dumplings', recipe(24, { maida: 8, chicken: 10, onion: 3, oil: 0.8 }), 'piece 24, plate 144')
veg('tomato-soup', 'Tomato soup', 'cream of tomato soup', recipe(220, { tomato: 120, butter: 5, sugar: 3, maida: 3 }), 'bowl 220')
veg('veg-soup', 'Vegetable soup', 'sweet corn soup, hot and sour soup, clear soup, manchow', recipe(230, { corn: 30, vegetables: 20, maida: 6 }), 'bowl 230')
meat('chicken-soup', 'Chicken soup', 'chicken clear soup, chicken rasam', recipe(230, { chicken: 30, vegetables: 15, maida: 5, egg: 5, oil: 2 }), 'bowl 230')

// Whole meals
veg('veg-meals', 'Vegetarian meals', 'full meals, thali, saapadu, banana leaf meal, unlimited meals', recipe(760, { cookedRice: 260, sambar: 130, rasam: 80, poriyal: 80, kootu: 80, curd: 70, appalam: 7, 'potato-fry': 40 }), 'plate 760')
meat('chicken-meals', 'Chicken meals', 'non veg meals, non veg thali, chicken saapadu', recipe(740, { cookedRice: 260, 'chicken-curry': 200, rasam: 100, poriyal: 80, curd: 70, omelette: 30 }), 'plate 740')
meat('fish-meals', 'Fish meals', 'meen saapadu, fish thali', recipe(740, { cookedRice: 260, 'fish-curry': 160, 'fish-fry': 80, rasam: 90, poriyal: 80, curd: 70 }), 'plate 740')

// Sweets
veg('kesari', 'Rava kesari', 'kesari bath, sooji halwa, sheera', recipe(470, { rava: 100, sugar: 140, ghee: 55, cashew: 10 }), 'piece 60, cup 120')
veg('semiya-payasam', 'Semiya payasam', 'vermicelli kheer, seviyan, payasam', recipe(560, { milk: 500, vermicelli: 40, sugar: 60, ghee: 10, cashew: 10 }), 'cup 150')
veg('rice-kheer', 'Rice kheer', 'paal payasam, arisi payasam, phirni', recipe(450, { milk: 500, rice: 40, sugar: 60 }), 'cup 150')
veg('paruppu-payasam', 'Paruppu payasam', 'dal payasam, jaggery payasam', recipe(420, { moong: 50, jaggery: 80, coconutMilk: 100, ghee: 8, cashew: 6 }), 'cup 150')
veg('gulab-jamun', 'Gulab jamun', 'jamun', label(320, 5.5), 'piece 45')
veg('jalebi', 'Jalebi', 'jangiri, jilebi, imarti', recipe(105, { maida: 40, sugar: 45, oil: 12 }), 'piece 40')
veg('laddu', 'Laddu', 'ladoo, boondi laddu, motichoor', recipe(102, { besan: 35, sugar: 40, ghee: 18, cashew: 3 }), 'piece 40')
veg('rava-laddu', 'Rava laddu', 'rava urundai, sooji ladoo', recipe(100, { rava: 40, sugar: 38, ghee: 14, cashew: 4, milk: 8 }), 'piece 35')
veg('mysore-pak', 'Mysore pak', 'mysurpa, ghee mysore pak', recipe(98, { besan: 22, sugar: 42, ghee: 36 }), 'piece 35')
veg('wheat-halwa', 'Wheat halwa', 'tirunelveli halwa, godhumai halwa, bombay halwa', recipe(120, { maida: 18, sugar: 48, ghee: 22 }), 'piece 50')
veg('carrot-halwa', 'Carrot halwa', 'gajar halwa, gajar ka halwa', recipe(215, { carrot: 150, milk: 150, sugar: 40, ghee: 15, cashew: 5 }), 'cup 120')
veg('palkova', 'Palkova', 'therattipal, milk sweet, peda, burfi, barfi, milk khoa', recipe(180, { richMilk: 500, sugar: 45 }), 'piece 30')
veg('kaju-katli', 'Kaju katli', 'cashew sweet, kaju barfi, mundhiri burfi', recipe(97, { cashew: 55, sugar: 42 }), 'piece 12')
veg('rasgulla', 'Rasgulla', 'rosogolla, rasagulla', label(186, 4), 'piece 45')
veg('rasmalai', 'Rasmalai', 'ras malai', recipe(80, { paneer: 20, milk: 60, sugar: 12 }), 'piece 80')
veg('poli', 'Poli', 'obbattu, puran poli, holige, bobbatlu, boli', recipe(78, { maida: 25, chana: 18, jaggery: 18, ghee: 6 }), 'piece 75')
veg('adhirasam', 'Adhirasam', 'athirasam, ariselu, anarsa', recipe(94, { riceFlour: 45, jaggery: 35, oil: 13 }), 'piece 35')
veg('sweet-kozhukattai', 'Sweet kozhukattai', 'modak, poorna kozhukattai, modhagam', recipe(65, { riceFlour: 20, coconut: 12, jaggery: 12 }), 'piece 45')
veg('sweet-paniyaram', 'Sweet paniyaram', 'nei appam, unniyappam, vella paniyaram', recipe(37, { riceFlour: 15, banana: 8, jaggery: 10, oil: 5 }), 'piece 30')
egg('cake', 'Plain cake', 'tea cake, sponge cake, butter cake, plum cake', usda(388, 5.4), 'slice 45')
egg('cream-cake', 'Cream cake', 'birthday cake, black forest, pastry, chocolate cake', usda(340, 4), 'slice 90')
egg('brownie', 'Brownie', 'chocolate brownie', usda(466, 6.2), 'piece 50')
egg('muffin', 'Muffin', 'cupcake', usda(377, 4.5), 'piece 60')
veg('doughnut', 'Doughnut', 'donut', usda(421, 5.7), 'piece 55')
veg('milk-chocolate', 'Milk chocolate', 'dairy milk, kitkat, 5 star, chocolate bar', usda(535, 7.65), 'small bar 25, big bar 50')
veg('dark-chocolate', 'Dark chocolate', '', usda(598, 7.79), 'square 10, bar 50')
veg('ice-cream', 'Ice cream', 'vanilla ice cream, chocolate ice cream, cone, cup ice cream', usda(207, 3.5), 'scoop 65')
veg('kulfi', 'Kulfi', 'kulfi ice, malai kulfi', label(210, 5.5), 'stick 60')

// Milk and curd
drink('milk', 'Toned milk', 'milk, paal, blue packet milk, cow milk, doodh', label(...raw.milk), 'glass 250, cup 150')
drink('full-cream-milk', 'Full cream milk', 'orange packet milk, buffalo milk, whole milk', label(...raw.richMilk), 'glass 250, cup 150')
drink('low-fat-milk', 'Double toned milk', 'low fat milk, diet milk, slim milk, skimmed milk', label(48, 3.4), 'glass 250, cup 150')
drink('sweet-milk', 'Milk with sugar', 'hot milk, sweet milk', recipe(207, { milk: 200, sugar: 10 }), 'glass 200')
drink('soy-milk', 'Soy milk', 'soya milk, sofit', usda(53, 3.41), 'glass 200')
veg('curd', 'Curd', 'thayir, yogurt, yoghurt, dahi', usda(...raw.curd), 'cup 150, spoon 20')
veg('greek-yogurt', 'Greek yogurt', 'hung curd, protein yogurt', usda(94, 8.78), 'cup 150')
veg('cheese-slice', 'Cheese slice', 'processed cheese, amul cheese, cheese cube', label(...raw.cheese), 'slice 20')
veg('mozzarella', 'Mozzarella', 'pizza cheese', usda(299, 22.2), 'handful 30')
veg('cheddar', 'Cheddar cheese', '', usda(403, 22.9), 'slice 25')

// Drinks
drink('tea', 'Tea with milk and sugar', 'tea, chai, theneer, masala tea, ginger tea', recipe(150, { milk: 60, sugar: 8 }), 'cup 150, small glass 100')
drink('tea-no-sugar', 'Tea with milk, no sugar', 'chai without sugar', recipe(145, { milk: 60 }), 'cup 150')
drink('black-tea', 'Black tea', 'green tea, lemon tea, sulaimani, kattan chai', usda(1, 0), 'cup 200')
drink('coffee', 'Filter coffee with sugar', 'kaapi, milk coffee, degree coffee, coffee', recipe(140, { milk: 100, sugar: 8 }), 'tumbler 140')
drink('coffee-no-sugar', 'Coffee with milk, no sugar', 'filter coffee without sugar, latte, cappuccino', recipe(135, { milk: 100 }), 'cup 140')
drink('black-coffee', 'Black coffee', 'americano, espresso, pre workout coffee', usda(1, 0.12), 'cup 200')
drink('cold-coffee', 'Cold coffee', 'iced coffee, frappe', recipe(255, { milk: 200, sugar: 15, 'ice-cream': 40 }), 'glass 250')
drink('malt-drink', 'Boost or Horlicks with milk', 'bournvita, complan, malt drink, health drink', recipe(220, { milk: 200, maltPowder: 20 }), 'glass 220')
drink('ragi-malt', 'Ragi malt', 'ragi milk, sathu maavu kanji, health mix', recipe(240, { ragi: 20, milk: 150, sugar: 10 }), 'glass 240')
drink('badam-milk', 'Badam milk', 'almond milk, badam paal', recipe(215, { milk: 200, almond: 8, sugar: 15 }), 'glass 200')
drink('rose-milk', 'Rose milk', 'flavoured milk', recipe(215, { milk: 200, sugar: 20 }), 'glass 200')
drink('buttermilk', 'Buttermilk', 'mor, neer mor, chaas, majjige', recipe(100, { curd: 25 }), 'glass 250')
drink('lassi', 'Sweet lassi', 'lassi, mango lassi', recipe(230, { curd: 150, sugar: 18 }), 'glass 230')
drink('banana-shake', 'Banana milkshake', 'banana shake, banana smoothie', recipe(300, { milk: 200, banana: 100, sugar: 10 }), 'glass 300')
drink('peanut-banana-shake', 'Banana peanut butter shake', 'banana peanut milkshake, weight gain shake, mass gainer shake', recipe(360, { milk: 250, banana: 110, 'peanut-butter': 16 }), 'glass 360')
drink('mango-shake', 'Mango milkshake', 'mango shake, mango smoothie', recipe(300, { milk: 200, mango: 100, sugar: 12 }), 'glass 300')
drink('chocolate-shake', 'Chocolate milkshake', 'oreo shake, thick shake, kitkat shake', recipe(270, { milk: 200, 'ice-cream': 50, sugar: 15, 'milk-chocolate': 10 }), 'glass 270')
drink('whey-milk', 'Whey protein with milk', 'protein shake with milk', recipe(280, { milk: 250, whey: 32 }), 'glass 280')
drink('whey-water', 'Whey protein with water', 'protein shake with water', recipe(280, { whey: 32 }), 'glass 280')
drink('coconut-water', 'Tender coconut water', 'elaneer, ilaneer, nariyal pani', usda(18, 0.22), 'coconut 300, glass 250')
drink('sugarcane-juice', 'Sugarcane juice', 'karumbu saaru, ganne ka ras', recipe(250, { sugar: 34 }), 'glass 250')
drink('orange-juice', 'Orange juice', 'fresh juice, sathukudi juice, mosambi juice', usda(45, 0.7), 'glass 250')
drink('fruit-juice', 'Fresh juice with sugar', 'apple juice, pomegranate juice, grape juice, mango juice, watermelon juice', recipe(250, { apple: 120, sugar: 15 }), 'glass 250')
drink('lime-juice', 'Lime juice with sugar', 'elumichai juice, lemon juice, nimbu pani, lime soda, nannari sarbath', recipe(250, { sugar: 20 }), 'glass 250')
drink('packed-juice', 'Mango drink', 'maaza, frooti, slice, packed juice, real juice', label(60, 0.1), 'small pack 160, bottle 250')
drink('cola', 'Cola', 'coke, pepsi, thums up, sprite, 7up, soft drink, paneer soda, goli soda', usda(42, 0), 'glass 250, can 300')
drink('energy-drink', 'Energy drink', 'red bull, monster, sting', usda(45, 0.3), 'can 250')
drink('jigarthanda', 'Jigarthanda', 'madurai jigarthanda, falooda', recipe(300, { richMilk: 180, sugar: 25, 'ice-cream': 60 }), 'glass 300')
drink('beer', 'Beer', '', usda(43, 0.46), 'bottle 330, pint 650')
drink('spirits', 'Whisky, rum, brandy, vodka', 'liquor, alcohol', usda(250, 0), 'peg 30, large peg 60')

// Spoonfuls
veg('ghee', 'Ghee', 'nei, clarified butter', usda(...raw.ghee), 'tsp 5, tbsp 14')
veg('butter', 'Butter', 'vennai, makhan', usda(...raw.butter), 'tsp 5, tbsp 14')
veg('oil', 'Cooking oil', 'gingelly oil, nallennai, coconut oil, groundnut oil, sunflower oil, olive oil', usda(...raw.oil), 'tsp 4.5, tbsp 14')
veg('sugar', 'Sugar', 'sakkarai, cheeni', usda(...raw.sugar), 'tsp 5')
veg('jaggery', 'Jaggery', 'vellam, naattu sakkarai, karuppatti, gur', usda(...raw.jaggery), 'tsp 6, piece 15')
veg('honey', 'Honey', 'then, shahad', usda(304, 0.3), 'tsp 7, tbsp 21')
veg('jam', 'Jam', 'mixed fruit jam, marmalade', usda(...raw.jam), 'tsp 7, tbsp 20')
veg('ketchup', 'Ketchup', 'tomato sauce', usda(101, 1.04), 'tbsp 17')
veg('mayonnaise', 'Mayonnaise', 'mayo, cheese spread', usda(...raw.mayonnaise), 'tbsp 14')
veg('coconut', 'Fresh coconut', 'thengai, grated coconut, nariyal', usda(...raw.coconut), 'piece 30, spoon 6')

/* -------------------------------------------------------------------------- */

const ids = new Set()
for (const { id, per, units } of table) {
  if (ids.has(id)) throw new Error(`Twice in the list: ${id}`)
  ids.add(id)
  if (!units.length || units.some(([name, grams]) => !name || !(grams > 0))) throw new Error(`Check the units of ${id}`)
  if (per[1] * 4 > per[0] * 1.1 + 2) throw new Error(`More protein than calories: ${id}`)
}

const text = (value) => `'${value.replaceAll("'", "\\'")}'`
const rows = [...table]
  .sort((a, b) => a.name.localeCompare(b.name, 'en'))
  .map(
    ({ id, name, also, diet, per: [kcal, protein], units, liquid }) =>
      `  { id: ${text(id)}, name: ${text(name)}, also: ${text(also)}, diet: ${text(diet)}, kcal: ${Math.round(kcal)}, protein: ${Math.round(protein * 10) / 10}, units: [${units.map(([unit, grams]) => `[${text(unit)}, ${grams}]`).join(', ')}]${liquid ? ', liquid: true' : ''} },`,
  )
writeFileSync(
  new URL('../src/data/foodTable.ts', import.meta.url),
  `// Made by scripts/make-foods.mjs, which also says where every number comes from. Do not edit by hand.
import type { Food } from './foods'

/** Calories and protein per 100 g, or per 100 ml of a drink. */
export const foodTable: readonly Food[] = [
${rows.join('\n')}
]
`,
)
console.log(`${table.length} foods`)
