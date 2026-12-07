/**
 * Starter city guides in English (D-065), original Egypt Nilevia copy. The seed adds a guide only to a
 * destination that has none yet, so guides written in the dashboard are never replaced.
 */
type Item = [title: string, text: string];
export type GuideSeed = {
  excerpt: string;
  intro: string;
  about: string;
  history: string;
  attractions: Item[];
  thingsToDo: Item[];
  bestTime: string;
  food: Item[];
  tips: Item[];
  stay: string;
};

export const GUIDES_EN: Record<string, GuideSeed> = {
  cairo: {
    excerpt: "Pyramids, bazaars and a thousand minarets: how to make the most of Egypt's great capital.",
    intro: "Cairo is loud, generous and endlessly layered. In a single day you can stand before the Great Pyramid, walk medieval lanes and watch the sun set over the Nile from a felucca.",
    about: "Africa's largest city spreads along both banks of the Nile, with Giza and its pyramids on the west bank and Islamic and Coptic Cairo to the east. Most visitors spend two to four days here, usually at the start or end of a longer journey.",
    history: "The plateau of Giza was the royal cemetery of the Old Kingdom more than 4,500 years ago, and Saqqara and Memphis lie just to the south. The city itself grew around Fustat and the Fatimid capital of al-Qahira, founded in 969, whose walls and gates still stand.",
    attractions: [
      ["The Pyramids of Giza and the Sphinx", "The last surviving wonder of the ancient world. Go early, walk around the plateau to the panoramic viewpoint and consider entering one of the pyramids."],
      ["Grand Egyptian Museum", "The new museum beside Giza brings together the treasures of Tutankhamun and thousands of other objects in vast, light-filled galleries."],
      ["Saqqara and Memphis", "The Step Pyramid of Djoser, the oldest great stone building, and beautifully carved tombs, usually combined with the open-air museum at Memphis."],
      ["Islamic Cairo and Khan el-Khalili", "The Citadel, the mosques of Sultan Hassan and Ibn Tulun, al-Muizz Street and the old bazaar, best explored on foot in the late afternoon."],
      ["Coptic Cairo", "The Hanging Church, the Ben Ezra Synagogue and the Coptic Museum inside the Roman fortress of Babylon."],
    ],
    thingsToDo: [
      ["Sail a felucca at sunset", "An hour on the Nile in a traditional sailing boat is the calmest way to see the city."],
      ["Visit the pyramids at first light", "Arriving at opening time means cooler air and far fewer people."],
      ["Shop for crafts", "Brass lanterns, inlaid boxes, cotton and spices in Khan el-Khalili and the workshops around it."],
    ],
    bestTime: "October to April brings warm days and cool evenings. Summers are hot, so plan outdoor sights for the early morning.",
    food: [
      ["Koshari", "Egypt's favourite street dish of rice, lentils, pasta, chickpeas and spiced tomato sauce."],
      ["Ful and ta'ameya", "Slow-cooked fava beans and Egyptian falafel, the classic Cairo breakfast."],
      ["Grills by the Nile", "Kofta, kebab and fresh bread at a riverside restaurant in the evening."],
    ],
    tips: [
      ["Allow for traffic", "Distances are short but traffic is heavy; a private driver saves time and energy."],
      ["Dress for mosques", "Cover shoulders and knees; women will need a scarf in some mosques."],
      ["Carry small notes", "Useful for tips, toilets and small purchases."],
    ],
    stay: "Two nights is the minimum to see Giza, the museum and Islamic Cairo; three or four let you add Saqqara and Coptic Cairo at an easy pace.",
  },
  luxor: {
    excerpt: "Temples, royal tombs and sunrise balloons in ancient Thebes, the world's greatest open-air museum.",
    intro: "Luxor is where ancient Egypt feels closest. The temples of Karnak and Luxor fill the east bank, and across the river lie the Valley of the Kings and the great mortuary temples.",
    about: "The town is compact and easy to explore. The east bank is the living city with hotels and the corniche; the west bank keeps a rural calm among sugar cane fields and the Theban hills. Many Nile cruises start or end here.",
    history: "As Thebes, Luxor was the religious capital of Egypt during the New Kingdom, when pharaohs such as Hatshepsut, Thutmose III, Amenhotep III and Ramesses II built on a colossal scale and were buried in hidden tombs in the hills.",
    attractions: [
      ["Karnak Temple", "A vast complex built over two thousand years, with the Great Hypostyle Hall and its 134 giant columns."],
      ["Luxor Temple", "Linked to Karnak by the Avenue of Sphinxes and especially beautiful when lit at dusk."],
      ["Valley of the Kings", "Royal tombs with vivid painted walls; the ticket covers three tombs, with Tutankhamun and Seti I extra."],
      ["Temple of Hatshepsut", "Terraced into the cliffs of Deir el-Bahari, the temple of Egypt's most famous female pharaoh."],
      ["Colossi of Memnon and Medinet Habu", "Twin statues on the plain and a superbly preserved temple of Ramesses III."],
    ],
    thingsToDo: [
      ["Hot-air balloon at sunrise", "Float over the west bank temples and green fields as the sun comes up."],
      ["Cycle the west bank", "Quiet roads between villages, canals and monuments."],
      ["Felucca to Banana Island", "A short sail with time among the palm trees."],
    ],
    bestTime: "October to April. Summer visits work well with early starts and a midday rest.",
    food: [
      ["Feteer", "Flaky layered pastry, sweet with honey or savoury with cheese."],
      ["Molokhia", "A green herb soup served with rice and chicken or rabbit."],
      ["Rooftop dinners", "Several restaurants look across the river to the Theban hills."],
    ],
    tips: [
      ["Start early", "Tombs and temples are coolest and quietest right after opening."],
      ["Use a licensed Egyptologist", "The stories behind the reliefs make the visits far richer."],
      ["Keep cash for tombs", "Some extra tickets and photography permits are sold separately."],
    ],
    stay: "Two full days cover the highlights of both banks; three allow for a balloon flight and the quieter tombs.",
  },
  aswan: {
    excerpt: "Granite islands, Nubian villages and the road to Abu Simbel on the most beautiful stretch of the Nile.",
    intro: "Aswan is the gentlest of Egypt's cities. The Nile narrows between golden dunes and granite boulders, white sails cross the water and the pace slows down.",
    about: "Egypt's southernmost city is the gateway to Nubia and Abu Simbel. Most Nile cruises begin or end here, and many travellers add a night or two to enjoy the river.",
    history: "Aswan marked Egypt's southern frontier for millennia and supplied the granite for obelisks and statues across the country. The building of the High Dam in the 1960s led to the rescue of Philae and Abu Simbel, moved stone by stone above the rising waters.",
    attractions: [
      ["Abu Simbel", "The two rock temples of Ramesses II and Nefertari, about three hours south by road or a short flight."],
      ["Philae Temple", "The temple of Isis on its island, reached by boat; also beautiful at the evening sound and light show."],
      ["The Unfinished Obelisk", "A giant obelisk abandoned in the quarry, showing how the ancients worked granite."],
      ["Elephantine Island", "Ruins of ancient Yebu, a Nubian village and the Nilometer."],
      ["Kitchener's Island", "A botanical garden with plants from around the world."],
    ],
    thingsToDo: [
      ["Visit a Nubian village", "Colourful houses, local hospitality and tea on the west bank."],
      ["Sail among the islands", "A felucca or motorboat through the cataract islands at sunset."],
      ["Climb to the Tombs of the Nobles", "Rock tombs above the river with sweeping views."],
    ],
    bestTime: "October to March is ideal. Summers are very hot; plan Abu Simbel and outdoor visits for early morning.",
    food: [
      ["Nubian dishes", "Slow-cooked stews in clay pots, flatbreads and spiced lentils."],
      ["Fresh Nile fish", "Grilled with herbs at riverside restaurants."],
      ["Karkadeh", "Hibiscus tea, served chilled in summer and hot in winter."],
    ],
    tips: [
      ["Plan Abu Simbel carefully", "Road trips leave very early; flying gives more time at the temples."],
      ["Bring sun protection", "The light is strong even in winter."],
      ["Ask before photographing people", "Especially in the villages."],
    ],
    stay: "Two nights give time for Philae, the islands and a Nubian village; add one more for Abu Simbel.",
  },
  alexandria: {
    excerpt: "Egypt's Mediterranean city of Alexander, Cleopatra and the great Library, with seafood on the corniche.",
    intro: "Alexandria looks to the sea. Its long corniche, cafés and faded villas carry the memory of a cosmopolitan port where Greek, Roman, Arab and European histories meet.",
    about: "Egypt's second city lies about three hours from Cairo and is easily visited on a long day trip or an overnight stay. Its climate is mild, cooled by the sea breeze.",
    history: "Founded by Alexander the Great in 331 BC, the city became the capital of the Ptolemies and the intellectual centre of the ancient world, home of the Library and the Pharos lighthouse, one of the Seven Wonders.",
    attractions: [
      ["Bibliotheca Alexandrina", "A striking modern library and museum complex inspired by its ancient predecessor."],
      ["Citadel of Qaitbay", "A 15th-century fortress built on the site of the ancient lighthouse."],
      ["Catacombs of Kom el-Shoqafa", "Underground tombs mixing Egyptian, Greek and Roman styles."],
      ["Pompey's Pillar and the Serapeum", "A single granite column nearly 27 metres tall above the ruins of a great temple."],
      ["Montaza Palace Gardens", "Royal gardens by the sea, ideal for a walk."],
    ],
    thingsToDo: [
      ["Walk the corniche", "From the eastern harbour to Qaitbay, with fishing boats and sea views."],
      ["Coffee in a historic café", "Old-world cafés and patisseries from the city's cosmopolitan past."],
      ["Visit the Roman theatre", "The small marble amphitheatre of Kom el-Dikka."],
    ],
    bestTime: "Spring and autumn are lovely; summer is warm but fresher than Cairo; winter can be rainy and windy.",
    food: [
      ["Seafood by weight", "Choose your fish and have it grilled, fried or baked in a harbour restaurant."],
      ["Liver sandwiches", "Alexandria's spicy street favourite."],
      ["Sweets and ice cream", "Long-established patisseries along the corniche."],
    ],
    tips: [
      ["Start early from Cairo", "The drive takes about three hours each way."],
      ["Combine sights by area", "The catacombs and Pompey's Pillar are close to each other."],
      ["Bring a light jacket", "Evenings by the sea can be breezy."],
    ],
    stay: "A long day trip from Cairo covers the highlights; one night lets you enjoy the corniche at sunset.",
  },
  hurghada: {
    excerpt: "Islands, coral reefs and desert safaris on Egypt's liveliest Red Sea coast.",
    intro: "Hurghada is the Red Sea made easy: warm water all year, reefs a short boat ride away and the mountains of the Eastern Desert on the horizon.",
    about: "A long resort coast stretches for kilometres, with the old town of El Dahar, the marina and quieter bays to the north and south. It is also a base for day trips to Luxor.",
    history: "A fishing village until the late 20th century, Hurghada grew into one of Egypt's main beach destinations. The Eastern Desert behind it holds Roman quarry roads and the early Christian monasteries of Saint Anthony and Saint Paul.",
    attractions: [
      ["Giftun Islands", "A protected island area with white beaches and some of the best snorkelling near the city."],
      ["Orange Bay", "A popular island beach with turquoise water, usually visited by boat."],
      ["Hurghada Marina", "Restaurants, cafés and evening walks by the yachts."],
      ["El Dahar old town", "The traditional market and the city's oldest neighbourhood."],
      ["Mahmya and Paradise Island", "Day trips with snorkelling, sand and lunch."],
    ],
    thingsToDo: [
      ["Snorkelling boat trip", "A day at sea with two or three reef stops."],
      ["Desert safari", "Jeep or quad into the mountains, a Bedouin camp and the stars."],
      ["Day trip to Luxor", "The temples and tombs of ancient Thebes in a long, rewarding day."],
    ],
    bestTime: "All year. March to May and September to November are the most pleasant; winter water is cooler.",
    food: [
      ["Fresh fish and seafood", "Grilled at the marina or in El Dahar's local restaurants."],
      ["Bedouin bread and tea", "Served at desert camps after sunset."],
    ],
    tips: [
      ["Protect the reef", "Do not touch or stand on coral; use reef-safe sun protection."],
      ["Book boat trips early", "Calm days fill quickly in high season."],
      ["Mind the wind", "Afternoons are often windy; mornings are calmer at sea."],
    ],
    stay: "Four to seven nights suit a sea holiday with one or two excursions; add a night in Luxor for a fuller culture fix.",
  },
  "marsa-alam": {
    excerpt: "Quiet bays, sea turtles and untouched reefs on Egypt's southern Red Sea coast.",
    intro: "Marsa Alam is the Red Sea at its most natural: long empty beaches, coral reefs straight from the shore and bays where turtles graze on sea grass.",
    about: "Far south of Hurghada, Marsa Alam is a coast of small resorts rather than a town, with its own international airport. It suits divers, snorkellers and anyone looking for calm.",
    history: "The region was known in antiquity for its gold and emerald mines, worked by the pharaohs and the Romans. Traces of mining camps and ancient routes remain in the desert valleys inland.",
    attractions: [
      ["Abu Dabbab Bay", "A sheltered bay famous for sea turtles and, at times, dugongs."],
      ["Samadai Reef (Dolphin House)", "A protected horseshoe reef where spinner dolphins often rest."],
      ["Wadi el Gemal National Park", "Desert valleys, mangroves and wildlife between the mountains and the sea."],
      ["Sharm el Luli", "A bay with soft sand and remarkably clear water."],
      ["Elphinstone Reef", "A world-famous dive site for experienced divers."],
    ],
    thingsToDo: [
      ["Snorkel with turtles", "Gentle shore snorkelling with a guide."],
      ["Dolphin reef trip", "A boat trip to Samadai with strict, respectful rules."],
      ["Stargazing in the desert", "Some of the darkest skies in Egypt."],
    ],
    bestTime: "All year. Spring and autumn are ideal; summer is hot but the sea is at its best.",
    food: [
      ["Grilled fish", "Simple and fresh in beach restaurants."],
      ["Bedouin dinners", "Slow-cooked meat and bread at desert camps."],
    ],
    tips: [
      ["Keep distance from wildlife", "Never chase or touch turtles and dolphins."],
      ["Fly direct if you can", "Marsa Alam is far from Cairo by road."],
      ["Bring your own mask", "A well-fitting mask makes snorkelling far more comfortable."],
    ],
    stay: "Five to seven nights let you enjoy the reefs at a relaxed pace.",
  },
  "sharm-el-sheikh": {
    excerpt: "Ras Mohammed's reefs, the mountains of Sinai and lively evenings at Naama Bay.",
    intro: "Sharm el-Sheikh sits where the desert mountains of Sinai meet some of the richest coral reefs on earth.",
    about: "At the southern tip of the Sinai Peninsula, Sharm stretches along a series of bays, with Naama Bay at its lively centre and the Old Market in the south. Dahab and Saint Catherine are within reach for day trips.",
    history: "Sinai has been a crossroads for thousands of years. Mount Sinai and Saint Catherine's Monastery, one of the oldest working monasteries in the world, have drawn pilgrims since the 6th century.",
    attractions: [
      ["Ras Mohammed National Park", "Coral walls, reef sharks and shoals of fish in one of the Red Sea's most celebrated parks."],
      ["Tiran Island reefs", "Four famous reefs in the Strait of Tiran, reached by boat."],
      ["Naama Bay", "The resort's heart, with a promenade, cafés and evening life."],
      ["Saint Catherine's Monastery", "A historic monastery at the foot of Mount Sinai."],
      ["Mount Sinai", "A night climb to watch the sunrise over the granite peaks."],
    ],
    thingsToDo: [
      ["Snorkelling or diving trip", "A boat day to Ras Mohammed or Tiran."],
      ["Sunrise on Mount Sinai", "A memorable, demanding climb with a local guide."],
      ["Day trip to Dahab", "A laid-back town famous for the Blue Hole and the Lagoon."],
    ],
    bestTime: "All year; October to May is most comfortable on land.",
    food: [
      ["Seafood in the Old Market", "Local restaurants serving the day's catch."],
      ["Bedouin tea", "Sage or mint tea at mountain stops."],
    ],
    tips: [
      ["Pack warm layers for Sinai", "Mountain nights are cold, even when the coast is warm."],
      ["Protect the reef", "No touching coral; follow the park rules."],
      ["Book early starts", "Boats and climbs leave at dawn."],
    ],
    stay: "Four to seven nights for the sea; add a night at Saint Catherine for the mountain.",
  },
  "el-gouna": {
    excerpt: "Lagoons, kitesurfing and car-free charm in a waterside town on the Red Sea.",
    intro: "El Gouna is built on water: canals and lagoons link its neighbourhoods, boats replace cars and the sea breeze shapes the days.",
    about: "Just north of Hurghada, El Gouna is a planned town of islands and lagoons with a marina, an old-town square, beaches and golf. It is a favourite for families, kitesurfers and long, easy stays.",
    history: "Founded in the 1990s on empty coastline, El Gouna was designed with local architecture in mind: domes, arches and earthy colours inspired by Nubian and Egyptian village styles.",
    attractions: [
      ["Abu Tig Marina", "Yachts, waterside restaurants and evening walks."],
      ["Downtown El Gouna", "The central square with cafés, shops and markets."],
      ["The lagoons", "Calm, shallow water for paddling and boat rides."],
      ["Mangroovy and Zeytuna beaches", "Wide beaches for relaxing or watching kitesurfers."],
      ["Giftun Islands", "Easily reached by boat for a day of snorkelling."],
    ],
    thingsToDo: [
      ["Learn to kitesurf", "Steady winds and shallow water make it ideal for beginners."],
      ["Lagoon boat tour", "See the town from its canals."],
      ["Desert evening", "A safari into the mountains with dinner under the stars."],
    ],
    bestTime: "All year. Spring and autumn are the most pleasant; summer is hot but breezy.",
    food: [
      ["Marina dining", "International and Egyptian restaurants along the water."],
      ["Fresh juices", "Mango, guava and sugar cane at local cafés."],
    ],
    tips: [
      ["Use the town shuttle", "Buses and boats link most areas."],
      ["Mornings for the sea", "The wind usually picks up in the afternoon."],
      ["Combine with Luxor", "A day or overnight trip adds ancient history."],
    ],
    stay: "Four to seven nights for a relaxed sea holiday with one or two excursions.",
  },
};
