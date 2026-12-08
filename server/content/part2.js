import PHOTOS from './part2-photos.js';
// Part 2 (Q3-4) Describe a Picture
// Each scene: [setting, emoji groups (space separated, rendered into an illustration), English description of the photo]
// Instructors can override any picture with a real photo URL from the release page.
const easy = [
  ['office', '🧑‍💼💻 ☕ 🪴 🗂️', 'A man in a suit is sitting at a desk and typing on a laptop. A cup of coffee is next to him, and there is a plant beside the desk. Shelves with folders are in the background.'],
  ['park', '👩‍🦰🐕 🌳 🌳 🪑', 'A woman is walking her dog along a path in a park. There are tall green trees on both sides of the path, and an empty bench is on the right.'],
  ['cafe', '👩☕ 👨📖 🍰 🪟', 'Two people are sitting at a table in a cafe. The woman is drinking coffee, and the man is reading a book. There is a piece of cake on the table and a large window behind them.'],
  ['kitchen', '👨‍🍳🍳 🥕🥦 🔪 🍅', 'A chef is cooking something in a frying pan in a kitchen. Vegetables such as carrots, broccoli, and tomatoes are on the counter next to a knife.'],
  ['beach', '⛱️ 👧🏖️ 🌊 ⛵', 'A girl is playing in the sand under a beach umbrella. The ocean is in the background, and a sailboat is floating on the water. It looks like a sunny day.'],
  ['store', '🧑‍🦱🛒 🍎🍌 🥛 🧾', 'A man is pushing a shopping cart in a grocery store. Fruit like apples and bananas is displayed on the shelves, and there is milk in the refrigerator section.'],
  ['classroom', '👩‍🏫📋 🧑‍🎓 👧✏️ 🖥️', 'A teacher is standing at the front of a classroom and pointing at a board. Several students are sitting at their desks and writing in their notebooks.'],
  ['street', '🚶‍♀️ 🚲 🚗 🏢 🚦', 'A woman is walking on the sidewalk of a busy street. A man is riding a bicycle, and some cars are stopped at a traffic light. Tall buildings line the street.'],
  ['library', '📚📚 👩‍🎓📖 💡 🪑', 'A student is reading a book at a long table in a library. Bookshelves full of books are behind her, and a lamp is on the table.'],
  ['garden', '👴🌻 🪴 🚿 🌷', 'An elderly man is watering flowers in a garden. There are sunflowers and tulips around him, and several plant pots are on the ground.'],
  ['restaurant', '🧑‍🍳🍝 👫 🍷 🕯️', 'A couple is having dinner at a restaurant. A waiter is serving them a plate of pasta. There are glasses and a candle on the table.'],
  ['gym', '🏋️‍♂️ 🏃‍♀️ 🚴 🪞', 'People are exercising in a gym. A man is lifting weights, a woman is running on a treadmill, and another person is using an exercise bike. A large mirror covers the wall.'],
  ['station', '🧳👨 🚆 🕒 🪧', 'A man with a suitcase is waiting on a train platform. A train is arriving at the station, and a large clock hangs above the platform.'],
  ['home', '👨‍👩‍👧 🛋️ 📺 🐈', 'A family is sitting together on a sofa in a living room and watching television. A cat is lying on the floor in front of them.'],
  ['market', '🧑‍🌾🥬 🍓🍇 👩🛍️ ⛺', 'A woman is buying vegetables at an outdoor market. The seller is handing her some lettuce. Boxes of strawberries and grapes are displayed under a tent.'],
  ['airport', '✈️ 👩‍✈️🧳 🧍‍♂️🎫 🪑🪑', 'A flight attendant is pulling a suitcase through an airport. A passenger is holding a ticket, and there are rows of seats in the waiting area. An airplane can be seen through the window.'],
  ['park', '🧒⚽ 👦 🌳 ☀️', 'Two boys are playing soccer on the grass in a park. It is a sunny day, and there are trees in the background.'],
  ['office', '👩‍💼📞 🖨️ 📄📄 🗄️', 'A woman is talking on the phone at her desk. There is a printer next to her and a stack of papers on the desk. A filing cabinet stands in the corner.'],
  ['cafe', '🧑‍🍳☕ 🧁🍩 👩‍🦱💳 🪧', 'A barista is making coffee behind the counter of a cafe. A customer is paying with a card. Muffins and donuts are displayed in a glass case.'],
  ['beach', '🏄‍♂️ 🌊🌊 👙🧴 🐚', 'A man is surfing on the waves. On the beach, a woman is putting on sunscreen, and there are some shells in the sand.'],
  ['kitchen', '👩‍🍳🥣 🧁 🥚🥛 🧑‍🧒', 'A mother and her child are baking in the kitchen. The mother is mixing something in a bowl, and eggs and milk are on the table. There are some cupcakes nearby.'],
  ['street', '🧑‍🦯 🚌 🚏 🌧️ ☂️', 'People are waiting at a bus stop on a rainy day. One person is holding an umbrella, and a bus is approaching the stop.'],
  ['store', '👗👔 🧥 🛍️👩 🪞', 'A woman is shopping for clothes in a store. She is holding some shopping bags and looking at a jacket. Shirts and dresses are hanging on racks, and there is a mirror nearby.'],
  ['garden', '👩‍🌾🌱 🧤 🪣 🌳', 'A woman wearing gloves is planting small plants in a garden. A bucket is on the ground beside her, and a tree is in the background.'],
  ['classroom', '👨‍🏫🧪 👩‍🔬 🧑‍🔬🥽 🔬', 'Students are doing an experiment in a science class. They are wearing safety glasses, and the teacher is holding a test tube. A microscope is on the table.'],
  ['home', '🧑‍💻 🛏️ 📚 🪟 🪴', 'A young man is working on a laptop in his bedroom. There is a bed behind him, books on a shelf, and a plant near the window.'],
  ['station', '🚕 🧍‍♀️🧳 🧑‍✈️ 🏨 🌳', 'A woman with a suitcase is waiting for a taxi in front of a hotel. A taxi is pulling up to the curb, and a hotel doorman is standing near the entrance. There is a tree beside the building.'],
];

const medium = [
  ['meeting', '👩‍💼📊 🧑‍💼 👨‍💼💻 👩🏽‍💼📝 ☕☕', 'Four people are having a meeting in a conference room. A woman is standing and presenting a chart on a screen. The others are sitting around a table; one is using a laptop and another is taking notes. Coffee cups are on the table.'],
  ['construction', '👷‍♂️🦺 🏗️ 👷‍♀️📐 🧱🧱 🚧', 'Construction workers wearing hard hats and safety vests are working at a building site. A crane is lifting materials in the background. One worker is looking at plans, and bricks are piled on the ground behind a barrier.'],
  ['warehouse', '🧑‍🏭📦 🚜 📦📦📦 👨‍🔧📋', 'Workers are moving boxes in a large warehouse. One man is driving a forklift, and another is checking a list on a clipboard. Tall shelves are filled with boxes.'],
  ['hospital', '👩‍⚕️🩺 🧑‍🦽 👨‍⚕️📋 🛏️', 'A doctor is examining a patient in a hospital room. A nurse is holding a clipboard, and another patient is in a wheelchair near the door. A bed is by the window.'],
  ['airport', '🧳🧳 👨‍👩‍👦 🛄 🧑‍✈️ 🖥️', 'A family is checking in their luggage at an airport counter. An airline employee is looking at a computer screen. Several suitcases are lined up on the floor, and a pilot is walking by.'],
  ['market', '🐟🦐 🧑‍🍳🔪 👵🛒 👨🧺 ⛱️', 'A fish market is crowded with shoppers. A seller is cutting fish on a table, and an elderly woman is pulling a shopping cart. A man is carrying a basket. Umbrellas shade the stalls.'],
  ['restaurant', '🧑‍🍳🍕 👨‍👩‍👧‍👦 🍔🍟 🧃 🎈', 'A family is eating at a casual restaurant. There are pizza, burgers, and fries on the table. A child is drinking juice, and balloons decorate the room. A cook is working in an open kitchen.'],
  ['harbor', '🚢 ⚓ 🧑‍✈️ 🛥️ 🐦 📦📦', 'A large ship is docked at a harbor. Containers are stacked near the pier, and a small boat is passing by. Seagulls are flying overhead, and a worker is standing on the dock.'],
  ['office', '🧑‍💻🖥️ 👩‍💻🖥️ 🧑‍🦰💬 🪴 🖨️ 🗓️', 'Several employees are working at computers in an open office. Two people are talking near a desk. A calendar hangs on the wall, and a printer and plants are around the room.'],
  ['park', '🧺🍉 👨‍👩‍👧 🪁 🌳🌳 🐕‍🦺', 'A family is having a picnic on a blanket in a park. There is a basket with watermelon. A child is flying a kite, and a dog is running nearby. Large trees provide shade.'],
  ['station', '🚇 🧍‍♀️🧍‍♂️🧍 📱 🗺️ 🎒', 'Passengers are standing on a subway platform waiting for a train. Some are looking at their phones, and one has a backpack. A subway map is on the wall, and a train is pulling in.'],
  ['lab', '👩‍🔬🔬 🧪🧫 👨‍🔬💻 🧯 📊', 'Two scientists are working in a laboratory. A woman is looking through a microscope, and a man is entering data on a computer. Test tubes and dishes are on the bench, and a chart is on the wall.'],
  ['street', '🛵 🧑‍🍳🌮 👥 🏮 🏪', 'People are lined up at a food truck on a city street. A cook is handing out tacos. A scooter is parked nearby, and lanterns hang above the shops.'],
  ['library', '👩‍💼📚 🧑‍🎓💻 👨‍🦳📰 🖨️ 🪑🪑', 'Several people are using a library. A librarian is putting books back on a shelf, a student is studying on a laptop, and an older man is reading a newspaper. A copy machine is in the corner.'],
  ['gym', '🧘‍♀️🧘‍♂️🧘 👩‍🏫 🪟 🌿', 'A group of people are doing yoga in a bright studio. They are sitting on mats with their eyes closed. An instructor is at the front, and large windows let in sunlight.'],
  ['beach', '🏐 🧑‍🤝‍🧑 ⛱️⛱️ 🍦 🌴 🛟', 'Some young people are playing volleyball on a crowded beach. Several umbrellas are set up in the sand, and a man is eating ice cream. Palm trees stand along the shore.'],
  ['construction', '👷 🚧🚧 🚛 🛣️ 🦺', 'Road workers are repairing a street. Orange cones and barriers block one lane, and a large truck is parked beside the road. The workers are wearing reflective vests.'],
  ['kitchen', '👨‍🍳🍲 👩‍🍳🥗 🧑‍🍳🔥 🍽️🍽️ 🧾', 'Chefs are busy in a restaurant kitchen. One is stirring a large pot, another is preparing salads, and a third is cooking over a flame. Plates are lined up, ready to be served.'],
  ['store', '🧑‍💼📱 💻🖥️ 🎧 👩‍🦳 🏷️', 'A salesperson is showing a smartphone to an older woman in an electronics store. Laptops and monitors are displayed on tables, and headphones hang on the wall with price tags.'],
  ['classroom', '🧑‍🏫🗺️ 🙋‍♀️ 🙋‍♂️ 🧑‍🎓📓 🌍', 'A teacher is pointing to a world map during a geography class. Two students are raising their hands to answer a question, and a globe is on the teacher\'s desk.'],
  ['airport', '🛃 👮‍♀️ 🧍‍♂️🛂 🧳 🚪', 'Travelers are waiting in line at passport control. An officer is checking a man\'s passport at a booth. Suitcases are on the floor, and a gate can be seen in the background.'],
  ['hospital', '🧑‍⚕️💉 👧 👩 🧸 🖼️', 'A nurse is giving a young girl a shot at a clinic. The girl\'s mother is holding her hand, and the girl is holding a teddy bear. A picture hangs on the wall.'],
  ['garden', '🧑‍🌾🌳 🪜 🍎🍎 🧺 🚜', 'A farmer is standing on a ladder and picking apples from a tree in an orchard. A basket full of apples is on the ground, and a tractor is parked nearby.'],
  ['meeting', '🧑‍💼🤝👩‍💼 📄 🖊️ 🏢', 'Two businesspeople are shaking hands across a table in an office. Documents and a pen are on the table, suggesting they have just signed an agreement. A city view is visible through the window.'],
  ['home', '🧑‍🔧🔧 🚰 🧰 🧽 🪣', 'A plumber is repairing a sink in a kitchen. He is using a wrench, and a toolbox is open on the floor. A bucket has been placed under the pipes.'],
  ['cafe', '👩‍💻☕ 🧑‍💻 🧑‍🤝‍🧑💬 🪴 🎨', 'A cafe is busy with customers. Two people are working on laptops, while a couple is chatting at a corner table. Paintings decorate the walls, and plants are placed near the windows.'],
  ['harbor', '🎣🧔 🛶 🐟 🌅 🪵', 'A man is fishing from a wooden pier at sunset. A small boat is tied to the pier, and there is a bucket with a fish next to him. The water is calm.'],
];

const hard = [
  ['street', '🚶‍♂️🚶‍♀️🚶 🚕🚙🚌 🚦 🏬🏢 🧑‍💼📱 🌆', 'A busy intersection in a downtown area. Pedestrians are crossing the street at a crosswalk while cars, a taxi, and a bus wait at the traffic light. Some people are talking on their phones. Department stores and office buildings line the street, and the sky is getting dark.'],
  ['market', '🧑‍🍳🍢 🏮🏮 👨‍👩‍👧 🧑‍🤝‍🧑🍜 🛍️ 💡', 'A crowded night market lit by colorful lanterns. Vendors are selling street food such as skewers and noodles from stalls. Families and couples are walking between the stalls, some carrying shopping bags, and others eating at small tables.'],
  ['warehouse', '🤖📦 👩‍🔧💻 🧑‍🏭🚜 📦📦📦📦 🛗 ⚠️', 'A modern distribution center. A robotic arm is moving packages on a conveyor belt while a technician monitors the system on a laptop. A worker is operating a forklift near tall racks stacked with boxes, and warning signs are posted on the walls.'],
  ['meeting', '👩‍💼🎤 👥👥👥 📽️ 🖥️📊 💧 🪧', 'A conference presentation in a large hall. A woman is speaking into a microphone at a podium, and a projector displays a graph on a big screen behind her. The audience is seated in rows, and bottles of water are placed on the speaker\'s table. A banner hangs at the side of the stage.'],
  ['construction', '🏗️🏗️ 👷‍♂️📐 👷‍♀️🦺 🚚 🧱🪵 🏢', 'A large construction project for a high-rise building. Two cranes tower over the site. An engineer is reviewing blueprints with a colleague, while a cement truck pours concrete. Piles of bricks and wood are stacked around the partly completed structure.'],
  ['airport', '✈️✈️ 🧑‍✈️👩‍✈️ 🛫 🧳🧳🧳 🧑‍🔧 🚛', 'An airport runway viewed from the terminal. A plane is taking off while another is parked at a gate. A pilot and a flight attendant are walking toward the gate, ground crew members are loading luggage, and a fuel truck is parked beside one airplane.'],
  ['restaurant', '🧑‍🍳🍣 🍱🍱 👨‍💼👩‍💼 🥢 🍶 🏮 🎋', 'A traditional Japanese restaurant. A chef is preparing sushi behind a wooden counter while several businesspeople sit in front of him. Bento boxes, chopsticks, and small cups are on the counter. Lanterns and bamboo decorations hang from the ceiling.'],
  ['harbor', '🚢🚢 🏗️ 📦📦📦 🚛 👷 🌊 🌫️', 'A busy commercial port on a foggy morning. Two cargo ships are being loaded by large cranes. Thousands of shipping containers are stacked on the dock, and trucks are lined up to transport them. A worker in a safety vest is directing traffic.'],
  ['hospital', '👨‍⚕️👩‍⚕️ 🏥 🛏️🧑‍🦽 💉 🖥️📈 🚑', 'A hospital emergency room. Medical staff in scrubs are attending to a patient on a stretcher. A monitor displays the patient\'s vital signs, and another patient is waiting in a wheelchair. An ambulance has just arrived outside the entrance.'],
  ['lab', '🧑‍🔬🥽 🧪🧪🧪 💻🧬 👩‍🔬📋 🧊 🧤', 'A biotechnology laboratory. Researchers in white coats, gloves, and goggles are conducting experiments. One scientist is carefully pouring liquid into test tubes, while another records results on a clipboard. A computer screen shows a DNA model.'],
  ['station', '🚄 🧳👩‍💼 🧑‍🦯 👨‍👧 🪧🕐 🏛️ 🧑‍🔧', 'A grand train station with a high glass ceiling. A high-speed train is waiting at the platform. A businesswoman is pulling a suitcase, a father is holding his daughter\'s hand, and a station employee is checking the schedule board under a large clock.'],
  ['office', '🧑‍💼🖥️🖥️ 👩‍💼📞 🧑‍💻🎧 📊📈 🪴 🛋️ ☕', 'A modern open-plan office with large windows. Some employees are working at desks with dual monitors, one is wearing a headset during a call, and a woman is talking on the phone. Charts are displayed on wall screens, and there is a lounge area with sofas and a coffee station.'],
  ['park', '🎪 🎠 🧑‍🤝‍🧑🍿 👨‍👩‍👧‍👦🎈 🎡 🌳 🎶', 'An outdoor festival in a park. A Ferris wheel and a merry-go-round can be seen in the background. Families are holding balloons, couples are sharing popcorn, and a band is playing music under a tent. Crowds of people are walking around the event area.'],
  ['kitchen', '👨‍🍳🎥 💡💡 👩‍🎤 🍰🍓 🎬 🎙️', 'A cooking show being filmed in a studio kitchen. A chef is decorating a cake with strawberries while a host speaks to the camera. Bright lights are set up around the kitchen, and a camera operator is recording the scene.'],
  ['beach', '🏖️ 🏨🏨 ⛱️⛱️⛱️ 🚤 🪂 🌊 🧑‍🚒', 'A popular resort beach lined with hotels. Rows of beach umbrellas and lounge chairs are filled with tourists. A speedboat is pulling a parasailer over the sea, and a lifeguard is watching swimmers from a tower.'],
  ['store', '🛒🛒 🧑‍🤝‍🧑 🧾💳 🏷️🏷️ 📦 🧑‍💼 🚪', 'A crowded supermarket during a sale. Shoppers are pushing carts through the aisles, and long lines have formed at the checkout counters. Sale signs are posted on the shelves, and an employee is restocking products from boxes.'],
  ['classroom', '🧑‍🏫💻 🧑‍🎓💻 👩‍🎓🎧 📽️ 🧑‍🎓🤝 📚 🗒️', 'A university computer lab. An instructor is explaining something on a projected screen while students work on computers. Some students are wearing headphones, and two students are discussing a project together. Books and notes are spread on the desks.'],
  ['garden', '🌸🌸 🏯 🧑‍🤝‍🧑📸 👘 🌉 🐟', 'A traditional garden in spring with cherry blossoms in full bloom. A couple is taking photos near a small wooden bridge over a pond with koi fish. A woman in a traditional dress is walking along the path, and a temple is visible in the background.'],
  ['meeting', '💻🧑‍💼 🌐 📹 👩‍💼👨‍💼 🖥️🧑🏾‍💼 📝', 'A video conference in a meeting room. Several colleagues are sitting around a table facing a large screen, where other team members are joining remotely. A camera is mounted above the screen, and people are taking notes on laptops.'],
  ['street', '🧑‍🎨🖼️ 🧑‍🎤🎸 👥 🏛️ 🕊️ ⛲', 'A town square with a fountain in the center. A street artist is painting a picture, and a musician is playing guitar for a small crowd. Pigeons are gathering near the fountain, and an old historic building is in the background.'],
  ['warehouse', '🚛🚛 📦📦 🧑‍🏭📋 🛻 🏭 🧑‍🔧🔧', 'Delivery trucks are parked at the loading docks of a factory. Workers are unloading boxes, and a supervisor is checking items on a clipboard. A mechanic is repairing one of the trucks with a wrench.'],
  ['restaurant', '🍷🧑‍🍳 🕴️ 👰🤵 🎂 🥂 🎻 💐', 'A wedding reception in an elegant banquet hall. The bride and groom are cutting a large cake while guests raise their glasses. A violinist is performing, and flowers decorate every table. A waiter is serving wine.'],
  ['library', '🏛️📚📚 🧑‍🎓🧑‍🎓 💻 🔍 🪜 🧑‍🏫📖', 'A large historic library with tall bookshelves reaching the ceiling. A ladder leans against one of the shelves. Students are studying at long wooden tables with laptops, while a professor is reading a thick book near the window.'],
  ['airport', '🛍️ 🧴💄 🍫 👩‍💼🧳 🧑‍💼💳 🕶️', 'A duty-free shop in an airport terminal. Travelers with carry-on bags are browsing cosmetics, chocolates, and sunglasses. A man is paying with a credit card at the register while a salesperson assists a woman.'],
  ['construction', '🧑‍🔧⚡ 🪜 🔌💡 🏠 🧰 🪚', 'Workers are renovating the inside of a house. An electrician is standing on a ladder and installing a light fixture. Tools and cables are scattered on the floor, and another worker is cutting wood with a saw.'],
  ['park', '🏃‍♂️🏃‍♀️🏃 🏁 🧑‍🤝‍🧑📣 💧 🏅 🌳', 'Runners are taking part in a marathon on a road through a park. Spectators are cheering and holding signs along the route. Volunteers are handing out bottles of water, and a finish line banner can be seen ahead.'],
];

const samples = [
  'This picture was taken in an office. In the middle of the picture, a man in a suit is sitting at a desk. He is typing on a laptop and seems to be concentrating on his work. Next to the laptop, there is a cup of coffee. On the right side, I can see a green plant, and in the background, there are shelves filled with folders. Overall, it looks like a busy working day.',
  'This picture was taken in a park. The first thing I see is a woman walking her dog along a path. She has red hair and looks relaxed. On both sides of the path, there are tall green trees. On the right, there is an empty bench. It seems like a peaceful day, and she is enjoying a walk in nature.',
  'This picture was taken in a cafe. Two people are sitting at a table. On the left, a woman is drinking a cup of coffee. On the right, a man is reading a book. There is a piece of cake on the table between them. Behind them, I can see a large window. They look very comfortable and relaxed.',
  'This picture shows a kitchen. In the center, a chef is cooking something in a frying pan. He is wearing a white uniform and a hat. On the counter next to him, there are some vegetables such as carrots, broccoli, and tomatoes, and a knife. It looks like he is preparing a healthy meal.',
  'This picture was taken at a beach. In the foreground, a girl is playing in the sand under a colorful umbrella. In the background, I can see the blue ocean, and a sailboat is floating on the water. The weather looks sunny and warm. It seems like a perfect day to spend at the beach.',
  'This picture was taken in a grocery store. In the center, a man is pushing a shopping cart. He seems to be looking for something on the shelves. On the left, there are fresh fruits like apples and bananas. In the back, there is milk in the refrigerator section. It looks like he is doing his weekly grocery shopping.',
  'This picture was taken in a classroom. At the front, a teacher is standing and pointing at the board while holding a clipboard. In front of her, several students are sitting at their desks. One girl is writing something in her notebook. The students seem to be paying attention to the lesson.',
  'This picture was taken in a conference room. Four people are having a meeting. On the left, a woman is standing and presenting a chart on a screen. The others are sitting around a table. One man is using a laptop, and another woman is taking notes. There are some coffee cups on the table. It looks like an important business meeting.',
  'This picture was taken at a construction site. In the foreground, some workers are wearing hard hats and safety vests. One of them is looking at a plan. In the background, a crane is lifting building materials. There are bricks piled up on the ground behind an orange barrier. Everyone seems to be working hard.',
  'This picture was taken in a large warehouse. In the center, a man is driving a forklift to move some boxes. On the right, another worker is checking a list on a clipboard. In the background, I can see tall shelves full of boxes. It looks like they are getting ready to ship products.',
  'This picture was taken in a hospital room. On the left, a doctor is examining a patient with a stethoscope. Next to the doctor, a nurse is holding a clipboard. Near the door, another patient is sitting in a wheelchair. There is a bed by the window. The doctor seems very careful and professional.',
  'This picture was taken at an airport check-in counter. A family is checking in their luggage. An airline employee is looking at a computer screen. Several suitcases are lined up on the floor in front of the counter. In the background, a pilot is walking by. The family seems to be going on a trip.',
  'This picture was taken at a fish market. The market is crowded with shoppers. On the left, a seller is cutting fish on a table. In the middle, an elderly woman is pulling a shopping cart, and on the right, a man is carrying a basket. Umbrellas cover the stalls to protect them from the sun.',
  'This picture was taken at a casual restaurant. In the center, a family is eating together. There are pizza, burgers, and fries on the table. A child is drinking juice and looks very happy. Balloons are decorating the room, so it might be a birthday party. In the background, a cook is working in an open kitchen.',
  'This picture shows a busy intersection in a downtown area. In the foreground, many pedestrians are crossing the street at a crosswalk. Some of them are looking at their phones. Cars, a taxi, and a bus are waiting at the traffic light. Tall department stores and office buildings line the street, and the sky is getting dark, so it is probably evening rush hour.',
  'This picture was taken at a crowded night market. The first thing I notice is the colorful lanterns hanging above the stalls. On the left, a vendor is cooking street food such as skewers. In the middle, families and couples are walking between the stalls. Some people are carrying shopping bags, while others are eating noodles at small tables. The atmosphere looks lively and exciting.',
  'This picture shows a modern distribution center. On the left, a robotic arm is moving packages on a conveyor belt. A technician is monitoring the system on her laptop. In the middle, a worker is operating a forklift near tall racks stacked with boxes. Warning signs are posted on the walls for safety. It looks like a highly automated workplace.',
  'This picture was taken in a large conference hall. At the front, a woman is speaking into a microphone at a podium. Behind her, a projector shows a graph on a big screen. The audience is seated in rows and seems to be listening carefully. On the speaker\'s table, there are bottles of water. A banner hangs at the side of the stage.',
  'This picture shows a large construction project for a high-rise building. In the background, two tall cranes tower over the site. In the foreground, an engineer is reviewing blueprints with a colleague. On the right, a cement truck is pouring concrete. Piles of bricks and wood are stacked around the building, which is only partly completed.',
  'This picture was taken at an airport runway. In the background, one plane is taking off, while another is parked at a gate. In the foreground, a pilot and a flight attendant are walking toward the gate. Ground crew members are loading luggage onto the plane, and a fuel truck is parked beside it. It seems like a busy day at the airport.',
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
