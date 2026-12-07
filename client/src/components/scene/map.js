// 문제 데이터의 장면 기호 → 그림 부품
// 문자열 = 사물(OBJ) 이름, {p} = 사람 프리셋, 배열 = 여러 개, null = 그리지 않음
const p = (preset, extra) => ({ p: preset, ...extra });

export const MAP = {
  // 사람
  '🧑‍💼': p('bizM'), '👨‍💼': p('bizM'), '🕴️': p('bizM', { top: '#212529', bottom: '#212529' }), '👩‍💼': p('bizW'),
  '🧑‍🍳': p('chef'), '👨‍🍳': p('chef'), '👩‍🍳': p('chefW'),
  '🧑‍🎓': p('student'), '👩‍🎓': p('studentW'),
  '🧑‍🏫': p('teacherM'), '👨‍🏫': p('teacherM'), '👩‍🏫': p('teacherW'),
  '🧑‍✈️': p('pilot'), '👩‍✈️': p('attendant'),
  '👷': p('worker'), '👷‍♂️': p('worker'), '👷‍♀️': p('workerW'), '🧑‍🏭': p('worker', { hat: 'cap', vest: '#fab005' }),
  '🧑‍🔧': p('mechanic'), '👨‍🔧': p('mechanic'), '👩‍🔧': p('mechanic', { hs: 'pony' }),
  '👩‍⚕️': p('doctorW'), '👨‍⚕️': p('doctor'), '🧑‍⚕️': p('nurse', { hs: 'short' }),
  '👩‍🔬': p('scientistW'), '🧑‍🔬': p('scientist'), '👨‍🔬': p('scientist'),
  '🧑‍🌾': p('farmer'), '👩‍🌾': p('farmerW'),
  '👮‍♀️': p('police'), '🧑‍🚒': p('fire'),
  '👴': p('oldM'), '👨‍🦳': p('oldM', { hs: 'short' }), '👵': p('oldW'), '👩‍🦳': p('oldW'),
  '🧒': p('kid'), '👦': p('boy'), '👧': p('girl'),
  '👨': p('man'), '👩': p('woman'), '🧑': p('man'), '🧔': p('beard'),
  '👩‍🦰': p('woman', { hair: '#c0592b' }), '🧑‍🦰': p('man', { hair: '#c0592b' }), '👩‍🦱': p('woman', { hs: 'curly' }), '🧑‍🦱': p('man', { hs: 'curly' }),
  '🧑‍💻': [p('coder'), 'laptop'], '👩‍💻': [p('coderW'), 'laptop'],
  '🧑‍🎨': p('artist'), '🧑‍🎤': p('singer'), '👩‍🎤': p('singerW'),
  '🙋‍♀️': p('woman', { pose: 'wave' }), '🙋‍♂️': p('man', { pose: 'wave' }),
  '🚶': p('man', { pose: 'walk' }), '🚶‍♂️': p('man', { pose: 'walk' }), '🚶‍♀️': p('woman', { pose: 'walk' }),
  '🏃': p('runner', { top: '#4c6ef5' }), '🏃‍♂️': p('runner'), '🏃‍♀️': p('runnerW'),
  '🧍': p('man'), '🧍‍♂️': p('man'), '🧍‍♀️': p('woman'),
  '🧘': p('yoga', { top: '#ffa94d' }), '🧘‍♀️': p('yoga'), '🧘‍♂️': p('yogaM'),
  '🏋️‍♂️': p('lifter'), '🚴': p('cyclist'), '🏄‍♂️': p('surfer'),
  '🧑‍🦯': p('blind'), '🧑‍🦽': p('wheel'),
  '👰': p('bride'), '🤵': p('groom'), '👘': p('kimono'), '👙': p('swimmer'),
  '👨‍👩‍👧': [p('man'), p('woman'), p('girl')], '👨‍👩‍👧‍👦': [p('man'), p('woman'), p('girl'), p('boy')],
  '👨‍👩‍👦': [p('man'), p('woman'), p('boy')], '👨‍👧': [p('man'), p('girl')], '🧑‍🧒': [p('woman'), p('kid')],
  '👫': [p('man'), p('woman')], '🧑‍🤝‍🧑': [p('man'), p('woman', { hs: 'bob' })], '👥': [p('man'), p('woman', { hs: 'pony' })],
  '🤝': null, '🦺': null, '🥽': null, '🥢': null, '🛣️': null,
  // 소품
  '💻': 'laptop', '🖥️': 'monitor', '📱': 'phone', '📞': 'deskphone', '☕': 'cup', '🍷': 'wine', '🥂': 'champagne',
  '📖': 'openbook', '📚': 'books', '📓': 'notebook', '📄': 'paper', '📋': 'clipboard', '📝': 'notepad', '🗒️': 'notepad',
  '🖊️': 'pen', '✏️': 'pencil', '💳': 'card', '🧾': 'receipt', '🎫': 'ticket', '🗺️': 'map', '📰': 'newspaper',
  '🏷️': 'tag', '🛍️': 'bags', '🎧': 'headphones', '🎤': 'mic', '🎙️': 'standmic', '📸': 'camera', '📹': 'videocam',
  '🎥': 'filmcam', '🎬': 'clapper', '☂️': 'umbrella', '🔪': 'knife', '🍳': 'pan', '🥣': 'bowl', '🥚': 'eggs', '🥛': 'milk',
  '🧴': 'lotion', '🧃': 'juice', '🍶': 'sake', '🕯️': 'candle', '🍰': 'cake', '🎂': 'bigcake', '🧁': 'cupcake', '🍩': 'donut',
  '🍝': 'pasta', '🍜': 'noodles', '🍲': 'soup', '🥗': 'salad', '🍣': 'sushi', '🍽️': 'plate', '🍱': 'bento', '🍕': 'pizza',
  '🍔': 'burger', '🍟': 'fries', '🌮': 'taco', '🍢': 'skewer', '🍿': 'popcorn', '🍦': 'icecream', '🍫': 'chocolate',
  '🍎': 'apple', '🍅': 'tomato', '🍓': 'strawberry', '🍌': 'banana', '🍇': 'grapes', '🍉': 'watermelon', '🥕': 'carrot',
  '🥦': 'broccoli', '🥬': 'lettuce', '🐟': 'fish', '🦐': 'shrimp', '🐚': 'shell', '🧪': 'testtube', '🧫': 'petri',
  '🔬': 'microscope', '💉': 'syringe', '🩺': 'stethoscope', '🧬': 'dna', '🧊': 'ice', '🧤': 'gloves', '🔧': 'wrench',
  '🪚': 'saw', '🔌': 'plug', '⚡': 'bolt', '🧽': 'sponge', '🎨': 'easel', '🔍': 'magnifier', '💄': 'lipstick', '🕶️': 'sunglasses',
  '🏅': 'medal', '📣': 'megaphone', '🎣': 'rod', '🎸': 'guitar', '🎻': 'violin', '💐': 'bouquet', '🧸': 'teddy', '⚽': 'ball',
  '🏐': 'volleyball', '🎈': 'balloons', '💬': 'bubble', '🎶': 'notes', '🌐': 'globe', '🌍': 'globe', '🗓️': 'calendar',
  '📐': 'blueprint', '🚿': 'wateringcan', '💧': 'drop', '🔥': 'fire', '🖼️': 'easel',
  // 바닥
  '📦': 'box', '🧳': 'suitcase', '🛄': 'conveyor', '🎒': 'backpack', '🪑': 'chair', '🛋️': 'sofa', '🛏️': 'bed',
  '🖨️': 'printer', '🗄️': 'cabinet', '🗂️': 'folders', '🪴': 'plant', '🌿': 'herb', '🌱': 'seedling', '🌻': 'sunflower',
  '🌷': 'tulips', '🪣': 'bucket', '🏖️': 'sandcastle', '🪞': 'mirror', '📺': 'tv', '🛒': 'cart', '🧺': 'basket',
  '🧱': 'bricks', '🪵': 'logs', '🚧': 'barrier', '🪜': 'ladder', '🧰': 'toolbox', '🧯': 'extinguisher', '🚜': 'forklift',
  '⛺': 'tent', '⛱️': 'parasol', '🛟': 'lifering', '⚓': 'anchor', '🚦': 'trafficlight', '🚏': 'busstop', '🪧': 'board',
  '⚠️': 'warning', '🏁': 'finish', '⛲': 'fountain', '🚰': 'watercooler', '🤖': 'robot', '📽️': 'projector', '🚪': 'door',
  '🛗': 'elevator', '🛃': 'customs', '🛂': 'customs', '👗': 'clothes', '👔': 'clothes', '🧥': 'clothes',
  '🐕': 'dog', '🐕‍🦺': 'servicedog', '🐈': 'cat', '🚲': 'bike', '🛵': 'scooter', '🚗': 'car', '🚙': 'suv', '🚕': 'taxi',
  '🛻': 'pickup', '🚑': 'ambulance', '🚌': 'bus', '🚛': 'lorry', '🚚': 'delivery', '🚆': 'train', '🚄': 'bullettrain',
  '🚇': 'subway', '⛵': 'sailboat', '🛥️': 'motorboat', '🚤': 'speedboat', '🛶': 'canoe', '🚢': 'ship',
  // 배경
  '🏢': 'office', '🏨': 'hotel', '🏥': 'hospitalb', '🏪': 'storefront', '🏬': 'deptstore', '🏛️': 'museum', '🏯': 'pagoda',
  '🏭': 'factory', '🏠': 'house', '🌆': 'skyline', '🌉': 'bridge', '🎡': 'ferris', '🎪': 'circus', '🎠': 'carousel',
  '🏗️': 'crane', '🌳': 'tree', '🌴': 'palm', '🌸': 'blossom', '🎋': 'bamboo',
  // 벽
  '🪟': 'window', '🕒': 'clock', '🕐': 'clock', '📊': 'chartscreen', '📈': 'linescreen', '🏮': 'lantern', '💡': 'lamp',
  // 하늘
  '☀️': 'sun', '🌅': 'sunset', '🌧️': 'rain', '🌫️': 'fog', '🐦': 'bird', '🕊️': 'dove', '🪁': 'kite', '🪂': 'parachute',
  '✈️': 'airplane', '🛫': 'takeoff', '🌊': 'waves',
};

// 장소마다 다르게 그릴 것
export const BY_SETTING = {
  classroom: { '🖥️': 'whiteboard' },
  meeting: { '🖥️': 'bigscreen', '📊': 'bigscreen' },
  harbor: { '🏗️': 'portcrane', '📦': 'containers' },
  airport: { '✈️': 'plane_park' },
  hospital: { '🛏️': 'hospbed' },
  gym: { '🪞': 'mirror' },
  garden: { '🌉': 'archbridge', '🚿': 'wateringcan' },
  store: { '🪞': 'mirror' },
  kitchen: { '💡': 'spotlight' },
};

const TONES = /[\u{1F3FB}-\u{1F3FF}]/gu;
const TONE_SKIN = { '\u{1F3FB}': '#f5d0b5', '\u{1F3FC}': '#eabf9f', '\u{1F3FD}': '#c68e65', '\u{1F3FE}': '#8d5a3b', '\u{1F3FF}': '#5e3b26' };
const seg = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter() : null;

// '🧑‍💼💻' → [{p:'bizM'}, 'laptop']
export function parseGroup(group, setting) {
  const out = [];
  const parts = seg ? [...seg.segment(group)].map((s) => s.segment) : Array.from(group);
  for (const raw of parts) {
    const tone = raw.match(TONES)?.[0];
    const key = raw.replace(TONES, '');
    const v = BY_SETTING[setting]?.[key] ?? MAP[key] ?? MAP[key.replace(/️/g, '')] ?? MAP[`${key}️`];
    if (v == null) continue;
    for (const x of Array.isArray(v) ? v : [v]) out.push(typeof x === 'object' && tone ? { ...x, skin: TONE_SKIN[tone] } : x);
  }
  return out;
}
