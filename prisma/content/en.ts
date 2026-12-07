import type { SeedContent } from "./types";

const en: SeedContent = {
  home: {
    intro: {
      eyebrow: "Travel with Egypt Nilevia",
      title: "One country, many journeys",
      body: "Temples that have stood for millennia, a river that still sets the pace of life, deserts of white chalk and coral gardens in clear water. We plan each trip around the traveller, so the Egypt you see is the one you came for.",
    },
    featuredTours: {
      title: "Journeys across Egypt",
      intro: "Multi-day tours that link the great sites with time to rest in between.",
      linkLabel: "All tours",
    },
    featuredExcursions: {
      title: "Day excursions",
      intro: "Half-day and full-day trips from Cairo, Luxor, Aswan and the Red Sea resorts.",
      linkLabel: "All excursions",
    },
    destinations: {
      title: "Where to go",
      intro: "From the capital to the southern Nile and the reefs of the Red Sea.",
      linkLabel: "All destinations",
    },
    experiences: {
      title: "Find your kind of trip",
      intro: "Choose by what you enjoy most, then let us fill in the details.",
    },
    reviews: {
      title: "From our travellers",
      intro: "Verified reviews from guests who travelled with us.",
    },
    tailorMade: {
      title: "Your journey, designed around you",
      body: "Tell us your dates, your pace and what you would love to see. A travel designer will build a route for you, with no obligation.",
      buttonLabel: "Start planning",
    },
    journal: {
      title: "From the travel guide",
      intro: "Stories and practical advice to help you plan.",
      linkLabel: "Read the travel guide",
    },
  },
  destinations: {
    cairo: {
      intro:
        "The capital on the Nile, with the pyramids of Giza at its edge and a thousand years of Islamic and Coptic history in its old quarters.",
      bestTime: "October to April, when days are warm and evenings are cool.",
      body: [
        "Most journeys through Egypt begin in Cairo. On the plateau of Giza the pyramids and the Great Sphinx overlook the city, and the necropolises of Saqqara and Dahshur lie a short drive to the south.",
        "In the city itself, the great museums hold treasures from every age of ancient Egypt. Historic Cairo rewards slow walks: mosques and madrasas, the Citadel on its hill, the lanes of Khan el-Khalili and the churches of Coptic Cairo.",
        "Two or three days give time for the essentials without rushing.",
      ],
    },
    luxor: {
      intro:
        "Ancient Thebes, where temples line the east bank and the royal tombs are cut into the hills of the west.",
      bestTime: "October to April. Summer afternoons are very hot, so visits start early in the day.",
      body: [
        "On the east bank, the temples of Karnak and Luxor were built and enlarged over many centuries. Walking among the columns of Karnak's great hall is one of the defining moments of any trip to Egypt.",
        "Across the river, the Valley of the Kings, the temple of Hatshepsut and the Colossi of Memnon belong to the world of the afterlife. At dawn, hot-air balloons rise over the fields and the desert hills.",
        "Luxor is also the starting or finishing point of most Nile cruises to Aswan.",
      ],
    },
    aswan: {
      intro:
        "The calmest city on the Nile, framed by granite islands, Nubian villages and the golden dunes of the west bank.",
      bestTime: "November to February, the mildest months of the year in the south.",
      body: [
        "In Aswan the river narrows between rocks and islands, and the best way to see it is from a felucca under sail in the late afternoon.",
        "The temple of Philae, rescued from the rising waters and rebuilt on its own island, is one of the most graceful in Egypt. Nubian villages welcome visitors with colourful houses and warm hospitality.",
        "Aswan is the gateway to the temples of Abu Simbel, further south by road or by air.",
      ],
    },
    alexandria: {
      intro:
        "Egypt's Mediterranean city, founded by Alexander the Great, with sea breezes, a long corniche and layers of Greek, Roman and modern history.",
      bestTime: "April to June and September to November. Summer is warm but fresher than the south.",
      body: [
        "Alexandria faces the sea rather than the desert. The Citadel of Qaitbay stands where the famous lighthouse once rose, and the Bibliotheca Alexandrina revives the memory of the ancient library.",
        "Underground, the catacombs of Kom el-Shoqafa mix Egyptian and Roman styles. Above ground, old cafés and fish restaurants along the corniche are part of the visit.",
        "It is an easy day trip from Cairo, or a relaxed stay of a night or two.",
      ],
    },
    hurghada: {
      intro:
        "The Red Sea's best-known resort, with reefs a short boat ride from shore and the mountains of the Eastern Desert behind.",
      bestTime: "All year. Spring and autumn are the most pleasant; the sea is warmest from July to October.",
      body: [
        "Hurghada stretches along the coast with resorts, a marina and an old town. Its real attraction lies offshore: coral reefs and islands such as Giftun, reached by boat for a day of snorkelling or diving.",
        "Inland, the desert offers jeep and quad safaris, Bedouin camps and starry nights.",
        "Day trips to Luxor run from Hurghada for travellers who want to combine the sea with the temples.",
      ],
    },
    "marsa-alam": {
      intro: "The quieter, southern Red Sea, known for untouched reefs, sea turtles and dolphins.",
      bestTime: "All year. The most comfortable months are March to May and September to November.",
      body: [
        "South of Hurghada, Marsa Alam has a calmer pace and fewer boats on the water. Many reefs can be reached straight from the beach.",
        "Some bays are known for sea turtles and seagrass meadows, and dolphins often gather at offshore reefs. Encounters with wildlife are never guaranteed, and responsible guides keep a respectful distance.",
        "It suits divers, snorkellers and anyone looking for rest by the sea.",
      ],
    },
    "sharm-el-sheikh": {
      intro:
        "At the southern tip of Sinai, between the reefs of Ras Mohammed and the red mountains of the peninsula.",
      bestTime: "All year. Winter days are sunny and mild; summer is hot and ideal for the water.",
      body: [
        "Sharm el-Sheikh is a base for some of the Red Sea's most celebrated underwater landscapes, including the protected reefs of Ras Mohammed National Park and the Strait of Tiran.",
        "Away from the water, the Sinai mountains invite a night ascent of Mount Sinai to watch the sunrise, followed by a visit to Saint Catherine's Monastery.",
        "Resorts, restaurants and the promenade of Naama Bay keep the evenings lively.",
      ],
    },
    "el-gouna": {
      intro:
        "A lagoon town on the Red Sea, built across islands and canals, with a marina, beaches and steady winds for kitesurfing.",
      bestTime: "All year. Wind for kitesurfing blows most of the year, strongest from spring to autumn.",
      body: [
        "North of Hurghada, El Gouna is a car-light town of lagoons, bridges and small hotels. Boats link its districts and the downtown area.",
        "Kitesurfing and sailing are popular on the shallow lagoons, and reefs and islands are a short boat ride away.",
        "It is a relaxed base for families and for couples who want the sea without the bustle.",
      ],
    },
  },
  pages: {
    about: {
      title: "About Egypt Nilevia",
      description: "Who we are, how we plan private journeys across Egypt and what you can expect when you travel with us.",
      body: [
        "Egypt Nilevia designs journeys across Egypt: multi-day tours, day excursions and trips planned from scratch for each traveller. We are a small team that knows the country from the inside, and we plan every trip as if we were travelling with you.",
        "## How we work",
        "We start with a conversation. Your dates, your pace, the places you dream of and the ones you would rather skip shape the plan, not a fixed catalogue.",
        "- Every enquiry is read and answered by a person on our travel team.",
        "- Prices are shown in US dollars per person, with what is included and excluded stated clearly.",
        "- We reply by the method you prefer, usually within one working day.",
        "- Nothing is charged until your plan is confirmed and you have agreed to it.",
        "## What we offer",
        "From the pyramids of Giza and the temples of Luxor to the Nile at Aswan and the reefs of the Red Sea, we connect the places that make Egypt unique with the rhythm that suits you.",
        "Some travellers want a classic first journey: Cairo, a Nile cruise and Abu Simbel. Others come back for the Western Desert, the quiet of Siwa or a week by the sea in Marsa Alam. Many simply have one free day in a city and want to use it well. We plan all three with the same care.",
        "## Our promise",
        "Clear information before you book, honest advice when something is not worth the time, and a real person to talk to from the first message to the last day of your trip.",
        "If you have a question or an idea for a trip, write to us. We are happy to help, with no obligation.",
      ],
    },
    "how-to-pay": {
      title: "How to pay",
      description: "Payment currency, when you pay and the payment methods available for Egypt Nilevia bookings.",
      body: [
        "All prices on Egypt Nilevia are in US dollars, and payments are made in US dollars.",
        "## When you pay",
        "Most of our tours and excursions are booked on request. You send your dates and travellers, our team checks availability with the guides, drivers and hotels involved, and we confirm the details with you first.",
        "Once you have accepted the confirmed plan, we send a secure payment link or the payment details for your chosen method. Nothing is charged before you have agreed to the plan.",
        "## After you pay",
        "- You receive a confirmation email with your booking reference.",
        "- A receipt for every payment is available in your account and from the link in the email.",
        "- You can follow your booking at any time on the Track your booking page.",
        "## Payment methods",
        "The payment methods currently available are listed below. The details for your booking are also included in your confirmation email. If you would like to pay another way, ask us before you book.",
      ],
    },
    heritage: {
      title: "History & Heritage",
      description: "Five thousand years of history, from the pyramids and the temples of Luxor to Alexandria and Historic Cairo.",
      body: [
        "Egypt's story is written in stone. The pyramids of Giza and Saqqara, the temples of Karnak and Abu Simbel and the painted tombs of the Valley of the Kings belong to one of the longest-lived civilisations in history.",
        "## The age of the pharaohs",
        "At Giza and Saqqara you stand where the first great stone monuments rose more than four and a half thousand years ago. In Luxor, ancient Thebes, the temples of Karnak and Luxor fill the east bank, while the royal tombs and the temple of Hatshepsut lie across the river. Further south, Edfu, Kom Ombo, Philae and Abu Simbel complete the classic journey along the Nile.",
        "## Greeks, Romans and early Christians",
        "Alexandria, founded by Alexander the Great, was the capital of the Ptolemies and the home of the great Library. Its catacombs, the Roman theatre and the modern Bibliotheca recall that history. In the deserts, the monasteries of Wadi Natrun and the Red Sea mountains are among the oldest in the world.",
        "## Islamic and Historic Cairo",
        "Medieval Cairo is a living museum: the Citadel of Saladin, the mosques of Ibn Tulun and Sultan Hassan, the gates of Fatimid Cairo and the lanes of Khan el-Khalili, where workshops still use old crafts.",
        "## Seeing it well",
        "A good Egyptologist guide, early starts before the heat and the crowds, and a plan that leaves time to look make all the difference. With the right pace, these places stop being names in a book and become part of your own memories.",
      ],
    },
    "the-nile": {
      title: "The Nile",
      description: "Travelling the river that made Egypt, by cruise ship, dahabiya or felucca, from Luxor to Aswan and beyond.",
      body: [
        "Without the Nile there would be no Egypt. The river carved a green ribbon through the desert, and every era built its temples and cities along its banks.",
        "## Luxor to Aswan",
        "The classic route between Luxor and Aswan takes three to five days and passes the temples of Edfu and Kom Ombo. Most journeys combine it with time in Luxor for the Valley of the Kings and Karnak, and with Aswan for Philae, the Nubian villages and the trip to Abu Simbel.",
        "## Ways to travel the river",
        "- Cruise ships offer comfortable cabins, a sun deck and guided visits included at each stop.",
        "- Dahabiyas are traditional sailing boats with a handful of cabins, quieter moorings and a slower rhythm.",
        "- Feluccas, the white-sailed boats of Aswan and Luxor, are perfect for an hour at sunset or a short trip between islands.",
        "## Life on the river",
        "Life on deck moves slowly: fishermen at work, villages among the palm trees, children waving from the banks and sunsets over the western hills. It is the part of the journey many travellers remember most.",
      ],
    },
    deserts: {
      title: "Deserts & Oases",
      description: "The Western Desert's oases and white chalk formations, Siwa, and safaris in the Eastern Desert.",
      body: [
        "More than nine tenths of Egypt is desert, and it is far from empty. In the Western Desert, the oases of Bahariya and Siwa are islands of palm groves and springs.",
        "## The White and Black Deserts",
        "Between Bahariya and Farafra lie the Black Desert, with its dark volcanic hills, and the White Desert, where wind has shaped chalk into mushrooms, towers and waves. A night in camp under the stars is often the highlight of the trip.",
        "## Siwa",
        "Close to the Libyan border, Siwa has its own language, its own architecture of mud-brick and salt, warm springs and salt lakes. The ruins of the Oracle of Amun, consulted by Alexander the Great, stand above the palm groves.",
        "## The Eastern Desert",
        "Closer to the Red Sea, the mountains of the Eastern Desert offer jeep and quad safaris, visits to Bedouin camps and clear night skies, within easy reach of Hurghada and Marsa Alam.",
        "## Planning a desert trip",
        "The best months are October to April, when days are warm and nights are cool. We work with experienced desert drivers and camps, and we plan the route around your comfort and the season.",
      ],
    },
    "red-sea": {
      title: "Red Sea Reefs",
      description: "Coral reefs, islands and marine life along Egypt's Red Sea coast, from Hurghada to Marsa Alam and Sinai.",
      body: [
        "Egypt's Red Sea is one of the world's great places for snorkelling and diving. Warm, clear water and coral reefs lie close to the shore along hundreds of kilometres of coast.",
        "## Hurghada and El Gouna",
        "Boats reach islands and reefs in minutes. Giftun Island, Orange Bay and the reefs around them are popular day trips, with snorkelling stops, beaches and lunch on board.",
        "## Marsa Alam",
        "Further south, Marsa Alam is quieter, with untouched reefs, sea turtles in the bays and, at times, dolphins in the lagoons offshore.",
        "## Sinai",
        "In Sinai, Ras Mohammed National Park protects some of the most celebrated reefs of all. From Sharm el-Sheikh and Dahab you can also climb Mount Sinai for sunrise or visit Saint Catherine's Monastery.",
        "## Responsible time in the water",
        "Many trips welcome beginners and children. We choose operators who respect the reefs and their wildlife: no touching or standing on coral, reef-safe sun protection and small groups where possible.",
      ],
    },
  },
  articleCategories: {
    heritage: "Pharaohs, temples and the many civilisations that shaped Egypt.",
    "the-nile": "Cruises, river life and the cities along the Nile.",
    deserts: "Oases, desert landscapes and safaris.",
    "red-sea": "Reefs, islands and life by the sea.",
  },
};

export default en;
