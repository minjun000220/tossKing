import PHOTOS from './part2-photos.js';
// Part 2 (Q3-4) Describe a Picture
// Each scene: [setting, emoji groups (space separated, rendered into an illustration), English description of the photo]
// Instructors can override any picture with a real photo URL from the release page.
const easy = [
  ['office', '🧑‍💼💻 ☕ 🪴 🗂️', 'A man in a dark suit and glasses is sitting at a desk and typing on a keyboard. A computer monitor and a mug are on the desk. Other people are working at their desks in the background.'],
  ['park', '👩‍🦰🐕 🌳 🌳 🪑', 'A woman is walking two dogs on leashes along a path in a park. A tall green hedge is behind her, and it looks like a sunny day.'],
  ['cafe', '👩☕ 👨📖 🍰 🪟', 'A man and a woman are sitting at a small round table in a cafe. They are holding white cups and talking to each other. The woman is wearing a yellow top.'],
  ['kitchen', '👨‍🍳🍳 🥕🥦 🔪 🍅', 'A chef in a white uniform and a tall white hat is cooking meat in a frying pan. There are some pots on the counter next to him.'],
  ['beach', '⛱️ 👧🏖️ 🌊 ⛵', 'A girl with long blond hair is playing in the sand at the beach. She is holding a yellow toy shovel. The sea and a cloudy sky are in the background.'],
  ['store', '🧑‍🦱🛒 🍎🍌 🥛 🧾', 'A family is shopping in a supermarket. The father is pushing a shopping cart with a little boy in it, and the mother and another boy are standing next to them. The shelves are full of products.'],
  ['classroom', '👩‍🏫📋 🧑‍🎓 👧✏️ 🖥️', 'A teacher is standing at the front of a classroom next to a screen that says "Welcome to Class." Children are sitting at their desks and looking at the front.'],
  ['street', '🚶‍♀️ 🚲 🚗 🏢 🚦', 'A young woman in a long dark coat and a cap is walking on a wide sidewalk. She is carrying a bag and looking at her phone. An old stone building is on the left.'],
  ['library', '📚📚 👩‍🎓📖 💡 🪑', 'A young man with glasses is sitting on a yellow sofa in front of tall bookshelves. He is reading and taking notes. A small round table is in front of him.'],
  ['garden', '👴🌻 🪴 🚿 🌷', 'A man is watering plants in a garden with a hose. Yellow flowers are growing in front of him, and there are trees in the background. The sunlight looks warm.'],
  ['restaurant', '🧑‍🍳🍝 👫 🍷 🕯️', 'A couple is having dinner at a restaurant. They are smiling and eating, and there are glasses of champagne and plates of food on the table. Plants are behind them.'],
  ['gym', '🏋️‍♂️ 🏃‍♀️ 🚴 🪞', 'People are exercising on machines in a gym. A man in shorts is using an elliptical machine in the front, and other people are working out behind him. Many machines are lined up in rows.'],
  ['station', '🧳👨 🚆 🕒 🪧', 'Passengers are walking along a platform in an underground train station. A red train is stopped on the left. One person is carrying a yellow backpack, and signs hang from the ceiling.'],
  ['home', '👨‍👩‍👧 🛋️ 📺 🐈', 'Two boys are sitting on the carpet and watching television in a living room. A large plant is next to the TV, and a leather sofa is on the right.'],
  ['market', '🧑‍🌾🥬 🍓🍇 👩🛍️ ⛺', 'A woman in a yellow dress is selling fruit at a street stall. Apples and other fruits are piled up in front of her, and a colorful building is behind her.'],
  ['airport', '✈️ 👩‍✈️🧳 🧍‍♂️🎫 🪑🪑', 'A young woman with a backpack is standing in an airport and looking up at the large departure boards. Other travelers with suitcases are walking around the hall.'],
  ['park', '🧒⚽ 👦 🌳 ☀️', 'A boy in a purple and white soccer uniform is running toward a ball on a grass field. A soccer goal and another child are in the background.'],
  ['office', '👩‍💼📞 🖨️ 📄📄 🗄️', 'A woman with blond hair and glasses is talking on the phone at her desk. She is wearing a blue jacket and smiling. A computer monitor is next to her.'],
  ['cafe', '🧑‍🍳☕ 🧁🍩 👩‍🦱💳 🪧', 'A barista in a green apron is pouring hot water from a kettle into a coffee maker. A white cup and some coffee tools are on the counter.'],
  ['beach', '🏄‍♂️ 🌊🌊 👙🧴 🐚', 'A man is surfing on a big wave at sunset. The sky is orange, and water is splashing around his surfboard.'],
  ['kitchen', '👩‍🍳🥣 🧁 🥚🥛 🧑‍🧒', 'A mother and her little daughter are making cookies at a kitchen table. The girl is wearing a polka-dot dress, and there are cookie cutters and a container of flour on the table. A Christmas decoration is in the background.'],
  ['street', '🧑‍🦯 🚌 🚏 🌧️ ☂️', 'People are waiting at a bus stop on a rainy day. Most of them are holding umbrellas, and some have suitcases. A sign with Korean place names is above the shelter.'],
  ['store', '👗👔 🧥 🛍️👩 🪞', 'A smiling woman in a white coat is holding many colorful shopping bags in a clothing store. Clothes are hanging on racks behind her.'],
  ['garden', '👩‍🌾🌱 🧤 🪣 🌳', 'A woman wearing an apron and gloves is kneeling on the grass and planting flowers in a garden. There are pink and purple flowers and some bushes around her.'],
  ['classroom', '👨‍🏫🧪 👩‍🔬 🧑‍🔬🥽 🔬', 'A group of students in white lab coats are doing a science activity in a classroom. They are reading notebooks and looking at a test tube. Chemistry notes are written on the board behind them.'],
  ['home', '🧑‍💻 🛏️ 📚 🪟 🪴', 'A young woman with blond hair is sitting on a bed and typing on a laptop. The bed has white sheets and pillows, and there are lamps on the wall.'],
  ['station', '🚕 🧍‍♀️🧳 🧑‍✈️ 🏨 🌳', 'A woman in an orange top is pulling a suitcase and raising her arm to call a blue taxi. The taxi is coming down the street. There are trees and houses along the road.'],
];

const medium = [
  ['meeting', '👩‍💼📊 🧑‍💼 👨‍💼💻 👩🏽‍💼📝 ☕☕', 'A team is having a meeting around a long table in a bright office. A woman with curly hair is smiling at the camera, and her colleagues are using laptops and looking at papers.'],
  ['construction', '👷‍♂️🦺 🏗️ 👷‍♀️📐 🧱🧱 🚧', 'A construction worker in an orange safety vest and a white hard hat is standing at a building site. A concrete mixer truck and scaffolding are in front of him, and other workers in vests are working nearby.'],
  ['warehouse', '🧑‍🏭📦 🚜 📦📦📦 👨‍🔧📋', 'A young worker in dark blue overalls is pulling a pallet jack loaded with boxes through a busy storage area. Other workers are standing in the background.'],
  ['hospital', '👩‍⚕️🩺 🧑‍🦽 👨‍⚕️📋 🛏️', 'A doctor in a white coat is listening to a patient\'s chest with a stethoscope. The patient is a young woman lying in a hospital bed, and an IV stand is next to the bed.'],
  ['airport', '🧳🧳 👨‍👩‍👦 🛄 🧑‍✈️ 🖥️', 'Passengers are checking in at airport counters. Some of them are standing with suitcases, and red barriers mark the lines. The airport has a high wooden ceiling and large windows.'],
  ['market', '🐟🦐 🧑‍🍳🔪 👵🛒 👨🧺 ⛱️', 'A long counter in a fish market is covered with fresh fish on ice. A fish seller is standing behind the counter, and orange boxes are stacked at the back.'],
  ['restaurant', '🧑‍🍳🍕 👨‍👩‍👧‍👦 🍔🍟 🧃 🎈', 'A group of young friends are eating pizza at a small table on a sidewalk. Some of them are wearing sunglasses, and there are water bottles on the table. People are walking by in the background.'],
  ['harbor', '🚢 ⚓ 🧑‍✈️ 🛥️ 🐦 📦📦', 'Workers are carrying heavy loads on their heads across a narrow wooden walkway at a harbor. Large ships are docked behind them, and the sky is hazy.'],
  ['office', '🧑‍💻🖥️ 👩‍💻🖥️ 🧑‍🦰💬 🪴 🖨️ 🗓️', 'Several employees are working at computers in an open office. A woman is walking down the middle of the room. There are plants on the floor and many lights on the ceiling.'],
  ['park', '🧺🍉 👨‍👩‍👧 🪁 🌳🌳 🐕‍🦺', 'A family is having a picnic on a blanket in a sunny park. A mother and father are sitting with their baby, who is playing with toys. Trees are behind them.'],
  ['station', '🚇 🧍‍♀️🧍‍♂️🧍 📱 🗺️ 🎒', 'A subway platform is crowded with passengers waiting for a train. A yellow train is pulling into the station, and a sign shows the train information.'],
  ['lab', '👩‍🔬🔬 🧪🧫 👨‍🔬💻 🧯 📊', 'Two scientists in white coats are working in a bright laboratory. A woman is working at a bench on the left, and a man is using a machine on the right. Some chairs are in the middle of the room.'],
  ['street', '🛵 🧑‍🍳🌮 👥 🏮 🏪', 'Two men are standing at the window of a food truck to order food. The truck has menu boards on its side, and cars are parked along the street. It is a sunny day.'],
  ['library', '👩‍💼📚 🧑‍🎓💻 👨‍🦳📰 🖨️ 🪑🪑', 'A young woman with short curly hair is typing on a computer in a library. Bookshelves and a desk lamp are behind her, and a man is working at another desk.'],
  ['gym', '🧘‍♀️🧘‍♂️🧘 👩‍🏫 🪟 🌿', 'A group of people are stretching on mats in a gym studio. A man in a red shirt is in the front. Exercise bikes are in the background.'],
  ['beach', '🏐 🧑‍🤝‍🧑 ⛱️⛱️ 🍦 🌴 🛟', 'Some young people are playing volleyball on a sand court. A net is in the middle, and sand is flying into the air. Trees and a blue sky are in the background.'],
  ['construction', '👷 🚧🚧 🚛 🛣️ 🦺', 'Road workers in orange safety clothes are repairing a street. One worker is cutting the road with a saw, and dust is coming up. Other workers are standing near a large machine.'],
  ['kitchen', '👨‍🍳🍲 👩‍🍳🥗 🧑‍🍳🔥 🍽️🍽️ 🧾', 'Several cooks in white jackets are working in a busy restaurant kitchen. They are preparing food at steel counters, and trays of food are ready to be served.'],
  ['store', '🧑‍💼📱 💻🖥️ 🎧 👩‍🦳 🏷️', 'Two young women are looking at items on the shelves of a small gift shop. The shop is full of souvenirs and lit with warm lights.'],
  ['classroom', '🧑‍🏫🗺️ 🙋‍♀️ 🙋‍♂️ 🧑‍🎓📓 🌍', 'A little boy with curly blond hair is touching a huge globe outdoors. An adult is pointing at a country on the globe. Trees are in the background.'],
  ['airport', '🛃 👮‍♀️ 🧍‍♂️🛂 🧳 🚪', 'An airport terminal is crowded with travelers carrying suitcases. A blue information sign and a red sign for shops and restaurants hang from the ceiling.'],
  ['hospital', '🧑‍⚕️💉 👧 👩 🧸 🖼️', 'A health worker is giving an injection to a child in a striped shirt. The child\'s arm is being held still, and the worker is wearing gloves.'],
  ['garden', '🧑‍🌾🌳 🪜 🍎🍎 🧺 🚜', 'A woman with long blond hair is picking an apple from a tree. She is wearing a red plaid shirt, and there are green leaves all around her.'],
  ['meeting', '🧑‍💼🤝👩‍💼 📄 🖊️ 🏢', 'A group of businesspeople in dark suits are meeting around a table. Two of them are shaking hands, and the others are smiling. A laptop is on the table.'],
  ['home', '🧑‍🔧🔧 🚰 🧰 🧽 🪣', 'A plumber in blue overalls is sitting on a kitchen floor and fixing the pipes under a sink. The cabinet doors are open, and a red toolbox is on the floor.'],
  ['cafe', '👩‍💻☕ 🧑‍💻 🧑‍🤝‍🧑💬 🪴 🎨', 'A cafe is busy with customers. People are sitting at round tables and working on laptops or talking. There are plants everywhere and a large sign on the wall.'],
  ['harbor', '🎣🧔 🛶 🐟 🌅 🪵', 'An older man is sitting on a wooden pier at sunset and fixing his fishing gear. Small fishing boats are floating in the calm harbor, and houses are on the shore.'],
];

const hard = [
  ['street', '🚶‍♂️🚶‍♀️🚶 🚕🚙🚌 🚦 🏬🏢 🧑‍💼📱 🌆', 'A huge crowd of people is crossing a big intersection in a city. Tall buildings with billboards and large screens line the street. Some people are carrying bags, and others are waiting at the corners.'],
  ['market', '🧑‍🍳🍢 🏮🏮 👨‍👩‍👧 🧑‍🤝‍🧑🍜 🛍️ 💡', 'A narrow night market street is packed with people. Rows of glowing yellow lanterns hang above the street, and shop signs are on both sides. Visitors are walking slowly between the stalls.'],
  ['warehouse', '🤖📦 👩‍🔧💻 🧑‍🏭🚜 📦📦📦📦 🛗 ⚠️', 'A warehouse worker in an orange safety jacket and gloves is scanning a box with a handheld scanner. The air looks cold and misty, and tall shelves can be seen in the background.'],
  ['meeting', '👩‍💼🎤 👥👥👥 📽️ 🖥️📊 💧 🪧', 'A seminar is being held in a room with a wooden ceiling. Two speakers are sitting at a table at the front, and a slide is projected on a screen behind them. The audience is sitting in teal chairs, and banners stand on both sides.'],
  ['construction', '🏗️🏗️ 👷‍♂️📐 👷‍♀️🦺 🚚 🧱🪵 🏢', 'A man in a black hat and T-shirt is standing on a rooftop with his arms crossed. He is watching tall green cranes building a high-rise. The city skyline is in the background.'],
  ['airport', '✈️✈️ 🧑‍✈️👩‍✈️ 🛫 🧳🧳🧳 🧑‍🔧 🚛', 'A man is pulling a suitcase past the large windows of an airport terminal. He is shown as a dark silhouette. Outside, airplanes are parked on the ground under a blue sky.'],
  ['restaurant', '🧑‍🍳🍣 🍱🍱 👨‍💼👩‍💼 🥢 🍶 🏮 🎋', 'An elderly chef in a white hat and uniform is working behind the counter of a small Japanese restaurant. Customers are sitting at the counter in the foreground, and kitchen tools hang on the wall.'],
  ['harbor', '🚢🚢 🏗️ 📦📦📦 🚛 👷 🌊 🌫️', 'Trucks loaded with shipping containers are lined up at a container port. Two workers in yellow safety vests are standing between the trucks. A large blue crane and stacks of containers are in the background.'],
  ['hospital', '👨‍⚕️👩‍⚕️ 🏥 🛏️🧑‍🦽 💉 🖥️📈 🚑', 'Medical staff in blue scrubs and caps are treating a patient in a hospital room. Many monitors and machines surround them, and bright lamps hang from the ceiling.'],
  ['lab', '🧑‍🔬🥽 🧪🧪🧪 💻🧬 👩‍🔬📋 🧊 🧤', 'Two scientists in white lab coats and hairnets are looking closely at a test tube. A laptop and flasks with green liquid are on the bench in front of them.'],
  ['station', '🚄 🧳👩‍💼 🧑‍🦯 👨‍👧 🪧🕐 🏛️ 🧑‍🔧', 'Many travelers are hurrying along a train platform with suitcases and bags. They look blurry because they are moving fast. A long red and white train is stopped behind them.'],
  ['office', '🧑‍💼🖥️🖥️ 👩‍💼📞 🧑‍💻🎧 📊📈 🪴 🛋️ ☕', 'A young man in a red sweater is sitting on a stool and talking on the phone in a modern office. Another man is working on a laptop at a standing desk behind him. The office has large windows, a brick wall, and plants.'],
  ['park', '🎪 🎠 🧑‍🤝‍🧑🍿 👨‍👩‍👧‍👦🎈 🎡 🌳 🎶', 'A fun fair is crowded with people at night. Brightly lit rides and game booths are on both sides, and a colorful Ferris wheel is in the center. A roller coaster can be seen on the left.'],
  ['kitchen', '👨‍🍳🎥 💡💡 👩‍🎤 🍰🍓 🎬 🎙️', 'A young couple is cooking together in a bright kitchen. The man is cutting vegetables on a board, and the woman is stirring something in a pan. There are a jar of spaghetti and a glass of wine on the counter.'],
  ['beach', '🏖️ 🏨🏨 ⛱️⛱️⛱️ 🚤 🪂 🌊 🧑‍🚒', 'A beach is crowded with people. Many colorful umbrellas are set up on the sand, and people are sunbathing and walking along the shore. Piles of colorful swim rings are in the front.'],
  ['store', '🛒🛒 🧑‍🤝‍🧑 🧾💳 🏷️🏷️ 📦 🧑‍💼 🚪', 'A cashier in a green shirt is helping a customer at a supermarket checkout. The customer is smiling and holding a bag, and drinks and groceries are on the counter. Shoppers are walking in the aisles behind them.'],
  ['classroom', '🧑‍🏫💻 🧑‍🎓💻 👩‍🎓🎧 📽️ 🧑‍🎓🤝 📚 🗒️', 'A man in a white shirt is leaning over to help two women at a computer. One of the women is pointing at the screen. A row of computers is on the desk, and bookshelves are in the background.'],
  ['garden', '🌸🌸 🏯 🧑‍🤝‍🧑📸 👘 🌉 🐟', 'Crowds of people are walking along a wide path under cherry trees in full bloom. The white blossoms form a tunnel over the path, and there are benches and lamp posts along the way.'],
  ['meeting', '💻🧑‍💼 🌐 📹 👩‍💼👨‍💼 🖥️🧑🏾‍💼 📝', 'A woman is sitting at a wooden desk and having a video call. A large monitor in front of her shows nine colleagues. A keyboard, a notebook, a coffee cup, and a plant are on the desk, and sunlight is coming through the window.'],
  ['street', '🧑‍🎨🖼️ 🧑‍🎤🎸 👥 🏛️ 🕊️ ⛲', 'A young man in black is playing the guitar in a large old town square. He is sitting on a bag on the stone ground. Many people are standing and walking behind him, and there are historic buildings in the background.'],
  ['warehouse', '🚛🚛 📦📦 🧑‍🏭📋 🛻 🏭 🧑‍🔧🔧', 'A worker is unloading large sacks from a pickup truck outside a storehouse. The photo is taken from inside the dark building through a big open door. Piles of sacks are on the floor inside.'],
  ['restaurant', '🍷🧑‍🍳 🕴️ 👰🤵 🎂 🥂 🎻 💐', 'A bride and groom are cutting a tall white wedding cake together. They are smiling, and the bride is wearing a tiara. Yellow and white flowers are around them.'],
  ['library', '🏛️📚📚 🧑‍🎓🧑‍🎓 💻 🔍 🪜 🧑‍🏫📖', 'This black-and-white photo shows a long aisle between tall bookshelves in a library. At the end of the aisle, a person is studying at a table by a large window.'],
  ['airport', '🛍️ 🧴💄 🍫 👩‍💼🧳 🧑‍💼💳 🕶️', 'Many travelers are walking with suitcases and backpacks through an airport terminal. They look like dark silhouettes against the huge bright windows. The floor is dark and shiny.'],
  ['construction', '🧑‍🔧⚡ 🪜 🔌💡 🏠 🧰 🪚', 'A worker in a yellow safety vest and a white hard hat is reaching up to fix the metal frame of a ceiling. The building is being renovated, and a ladder and scaffolding are nearby.'],
  ['park', '🏃‍♂️🏃‍♀️🏃 🏁 🧑‍🤝‍🧑📣 💧 🏅 🌳', 'Marathon runners in colorful shirts are running down a street. A woman in a brown jacket is holding out a piece of paper toward the runners, and spectators are watching from the side.'],
];

const samples = [
  'This picture was taken in an office. In the foreground, a man in a dark suit and glasses is sitting at a desk. He is typing on a keyboard and looking at his computer screen. There is a mug on the desk next to him. In the background, other people are also working at their desks. Overall, it looks like a busy working day.',
  'This picture was taken in a park. The first thing I see is a woman walking two dogs along a path. The dogs are on leashes and walking in front of her. Behind her, there is a tall green hedge. It looks like a sunny day, and she seems to be enjoying a walk with her dogs.',
  'This picture was taken in a cafe. A man and a woman are sitting at a small round table. They are both holding white cups and talking to each other. The woman on the right is wearing a yellow top. They look comfortable, so they might be good friends.',
  'This picture shows a kitchen. In the center, a chef is cooking meat in a frying pan. He is wearing a white uniform and a tall white hat. On the counter next to him, there are some pots. He looks very focused on his cooking.',
  'This picture was taken at a beach. In the foreground, a girl with long blond hair is playing in the sand. She is holding a yellow toy shovel. In the background, I can see the sea and a cloudy sky. She seems to be having a lot of fun.',
  'This picture was taken in a supermarket. In the center, a family is shopping together. The father is pushing a shopping cart, and a little boy is sitting in it. The mother and another boy are standing next to them. The shelves around them are full of products. They look very happy.',
  'This picture was taken in a classroom. At the front, a teacher is standing next to a screen that says "Welcome to Class." Several children are sitting at their desks and looking at the front. It seems like the first day of class, and the students are listening carefully.',
  'This picture was taken in a bright office. A team is having a meeting around a long table. In the foreground, a woman with curly hair is smiling at the camera. Her colleagues are sitting around the table, and some of them are using laptops. There are papers on the table. The meeting seems friendly and positive.',
  'This picture was taken at a construction site. In the foreground, a worker is wearing an orange safety vest and a white hard hat. In front of him, there is a concrete mixer truck. In the background, I can see scaffolding and other workers in safety vests. Everyone seems to be working hard.',
  'This picture was taken in a large storage area. In the center, a young worker in dark blue overalls is pulling a pallet jack. The pallet jack is loaded with boxes. In the background, other workers are standing. The picture is a little blurry, so it looks like he is moving quickly.',
  'This picture was taken in a hospital room. On the right, a doctor in a white coat is examining a patient with a stethoscope. The patient is a young woman lying in a hospital bed. Next to the bed, there is an IV stand. The doctor seems very careful and professional.',
  'This picture was taken at an airport check-in area. Several passengers are checking in at the counters. Some of them are standing with their suitcases. In the front, red barriers mark the lines. The airport has a high wooden ceiling and large windows. The passengers seem to be getting ready for their trips.',
  'This picture was taken at a fish market. In the foreground, a long counter is covered with fresh fish on ice. Behind the counter, a fish seller is standing. At the back, there are some orange boxes stacked up. The fish look very fresh.',
  'This picture was taken on a sidewalk outside a restaurant. A group of young friends are eating pizza at a small table. Some of them are wearing sunglasses, and there are water bottles on the table. In the background, people are walking by. They seem to be having a great time together.',
  'This picture shows a busy intersection in a big city. In the foreground, a huge crowd of people is crossing the street. Some of them are carrying bags, and others are waiting at the corners. Tall buildings with billboards and large screens line the street. It is probably a popular shopping area, and the atmosphere looks very lively.',
  'This picture was taken at a crowded night market. The first thing I notice is the rows of glowing yellow lanterns hanging above the street. Below them, the narrow street is packed with people. On both sides, there are shop signs and stalls. The visitors are walking slowly, and the atmosphere looks lively and exciting.',
  'This picture shows a worker in a warehouse. On the right, a man in an orange safety jacket is scanning a box with a handheld scanner. He is wearing gloves, and the air looks cold and misty, so it might be a cold storage area. In the background, I can see tall shelves. He seems to be checking products carefully.',
  'This picture was taken at a seminar. At the front of the room, two speakers are sitting at a table. Behind them, a slide is projected on a screen. The audience is sitting in teal chairs and seems to be listening carefully. There are banners on both sides of the room, and the room has a wooden ceiling.',
  'This picture shows a construction project in a big city. In the foreground, a man in a black hat is standing on a rooftop with his arms crossed. He is watching tall green cranes building a high-rise. In the background, I can see the city skyline. He might be an engineer checking the progress of the project.',
  'This picture was taken in an airport terminal. In the center, a man is pulling a suitcase past the large windows. He looks like a dark silhouette because of the bright light outside. Outside the windows, airplanes are parked under a blue sky. He is probably walking to his gate to catch a flight.',
];

// 실제 사진 (Pixabay). 장면 번호(easy → medium → hard 순서) → { file, user, page }
const ALL = [...easy, ...medium, ...hard];
const mk = (x, difficulty) => {
  const p = PHOTOS[ALL.indexOf(x)];
  return { setting: x[0], scene: x[1], description: x[2], difficulty, ...(p ? { photo: `/photos/p2/${p.file}`, credit: p.user } : {}) };
};
const practiceSrc = [
  ...easy.slice(0, 7).map(x => mk(x, 'easy')),
  ...medium.slice(0, 7).map(x => mk(x, 'medium')),
  ...hard.slice(0, 6).map(x => mk(x, 'hard')),
];
const practice = practiceSrc.map((x, i) => ({ id: `p2-${String(i + 1).padStart(2, '0')}`, title: `Picture ${i + 1}`, ...x, sample: samples[i] }));

const mockPool = {
  easy: easy.slice(7, 27).map(x => mk(x)),
  medium: medium.slice(7, 27).map(x => mk(x)),
  hard: hard.slice(6, 26).map(x => mk(x)),
};

export { practice, mockPool };
