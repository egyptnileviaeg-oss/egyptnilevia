import type { SeedContent } from "./types";

const de: SeedContent = {
  home: {
    intro: {
      eyebrow: "Reisen mit Egypt Nilevia",
      title: "Ein Land, viele Reisen",
      body: "Tempel, die seit Jahrtausenden stehen, ein Fluss, der noch immer den Takt des Lebens vorgibt, Wüsten aus weißem Kalk und Korallengärten in klarem Wasser. Wir planen jede Reise um den Reisenden herum, damit Sie genau das Ägypten erleben, für das Sie gekommen sind.",
    },
    featuredTours: {
      title: "Rundreisen durch Ägypten",
      intro: "Mehrtägige Touren, die die großen Stätten verbinden und Zeit zum Durchatmen lassen.",
      linkLabel: "Alle Rundreisen",
    },
    featuredExcursions: {
      title: "Tagesausflüge",
      intro: "Halb- und Ganztagesausflüge ab Kairo, Luxor, Assuan und den Urlaubsorten am Roten Meer.",
      linkLabel: "Alle Ausflüge",
    },
    destinations: {
      title: "Reiseziele",
      intro: "Von der Hauptstadt bis zum Nil im Süden und den Riffen des Roten Meeres.",
      linkLabel: "Alle Reiseziele",
    },
    experiences: {
      title: "Finden Sie Ihre Art zu reisen",
      intro: "Wählen Sie nach dem, was Ihnen am meisten Freude macht – um die Details kümmern wir uns.",
    },
    reviews: {
      title: "Stimmen unserer Gäste",
      intro: "Verifizierte Bewertungen von Gästen, die mit uns gereist sind.",
    },
    tailorMade: {
      title: "Ihre Reise, ganz nach Ihren Wünschen",
      body: "Nennen Sie uns Ihre Reisedaten, Ihr Tempo und was Sie unbedingt sehen möchten. Ein Reiseplaner entwirft eine Route für Sie – unverbindlich.",
      buttonLabel: "Jetzt planen",
    },
    journal: {
      title: "Aus dem Reiseführer",
      intro: "Geschichten und praktische Tipps für Ihre Planung.",
      linkLabel: "Zum Reiseführer",
    },
  },
  destinations: {
    cairo: {
      intro:
        "Die Hauptstadt am Nil, mit den Pyramiden von Gizeh am Stadtrand und tausend Jahren islamischer und koptischer Geschichte in ihren Altstadtvierteln.",
      bestTime: "Oktober bis April, wenn die Tage warm und die Abende kühl sind.",
      body: [
        "Die meisten Ägyptenreisen beginnen in Kairo. Vom Plateau von Gizeh blicken die Pyramiden und die Große Sphinx auf die Stadt, und die Nekropolen von Sakkara und Dahschur liegen nur eine kurze Fahrt weiter südlich.",
        "In der Stadt selbst bewahren die großen Museen Schätze aus allen Epochen des alten Ägypten. Das historische Kairo erschließt sich am besten bei langsamen Spaziergängen: Moscheen und Medresen, die Zitadelle auf ihrem Hügel, die Gassen des Khan el-Khalili und die Kirchen des koptischen Kairo.",
        "Zwei bis drei Tage reichen, um das Wichtigste ohne Eile zu sehen.",
      ],
    },
    luxor: {
      intro:
        "Das antike Theben: Tempel säumen das Ostufer, und die Königsgräber liegen in den Hügeln des Westufers.",
      bestTime:
        "Oktober bis April. Sommernachmittage sind sehr heiß, daher beginnen Besichtigungen früh am Tag.",
      body: [
        "Am Ostufer wurden die Tempel von Karnak und Luxor über viele Jahrhunderte errichtet und erweitert. Ein Gang durch die Säulen des großen Saals von Karnak gehört zu den eindrucksvollsten Momenten jeder Ägyptenreise.",
        "Auf der anderen Flussseite gehören das Tal der Könige, der Tempel der Hatschepsut und die Memnonkolosse zur Welt des Jenseits. In der Morgendämmerung steigen Heißluftballons über Felder und Wüstenhügel auf.",
        "Luxor ist zudem Start- oder Zielpunkt der meisten Nilkreuzfahrten nach Assuan.",
      ],
    },
    aswan: {
      intro:
        "Die ruhigste Stadt am Nil, umgeben von Graniteilanden, nubischen Dörfern und den goldenen Dünen des Westufers.",
      bestTime: "November bis Februar, die mildesten Monate im Süden.",
      body: [
        "In Assuan verengt sich der Fluss zwischen Felsen und Inseln. Am schönsten erlebt man ihn am späten Nachmittag auf einer Feluke unter Segeln.",
        "Der Tempel von Philae, vor dem steigenden Wasser gerettet und auf einer eigenen Insel wieder aufgebaut, zählt zu den anmutigsten Ägyptens. Nubische Dörfer empfangen Besucher mit farbenfrohen Häusern und herzlicher Gastfreundschaft.",
        "Assuan ist das Tor zu den Tempeln von Abu Simbel weiter im Süden, erreichbar auf dem Landweg oder per Flugzeug.",
      ],
    },
    alexandria: {
      intro:
        "Ägyptens Stadt am Mittelmeer, gegründet von Alexander dem Großen, mit Meeresbrise, langer Uferpromenade und Schichten griechischer, römischer und moderner Geschichte.",
      bestTime: "April bis Juni und September bis November. Der Sommer ist warm, aber frischer als im Süden.",
      body: [
        "Alexandria blickt aufs Meer, nicht in die Wüste. Die Zitadelle von Qaitbay steht dort, wo sich einst der berühmte Leuchtturm erhob, und die Bibliotheca Alexandrina lässt die Erinnerung an die antike Bibliothek aufleben.",
        "Unter der Erde verbinden die Katakomben von Kom el-Schukafa ägyptischen und römischen Stil. Darüber gehören alte Cafés und Fischrestaurants an der Corniche zum Besuch dazu.",
        "Die Stadt eignet sich für einen Tagesausflug ab Kairo oder für einen entspannten Aufenthalt von ein, zwei Nächten.",
      ],
    },
    hurghada: {
      intro:
        "Der bekannteste Badeort am Roten Meer, mit Riffen eine kurze Bootsfahrt vor der Küste und den Bergen der Ostwüste im Hinterland.",
      bestTime:
        "Ganzjährig. Frühling und Herbst sind am angenehmsten; das Meer ist von Juli bis Oktober am wärmsten.",
      body: [
        "Hurghada zieht sich mit Resorts, Marina und Altstadt an der Küste entlang. Die eigentliche Attraktion liegt vor der Küste: Korallenriffe und Inseln wie Giftun, die man per Boot für einen Tag zum Schnorcheln oder Tauchen erreicht.",
        "Im Landesinneren locken Jeep- und Quad-Safaris, Beduinencamps und sternklare Nächte.",
        "Von Hurghada aus starten Tagesausflüge nach Luxor für alle, die Meer und Tempel verbinden möchten.",
      ],
    },
    "marsa-alam": {
      intro:
        "Das ruhigere, südliche Rote Meer, bekannt für unberührte Riffe, Meeresschildkröten und Delfine.",
      bestTime: "Ganzjährig. Am angenehmsten sind März bis Mai und September bis November.",
      body: [
        "Südlich von Hurghada geht es in Marsa Alam gelassener zu, und es sind weniger Boote unterwegs. Viele Riffe erreicht man direkt vom Strand.",
        "Einige Buchten sind für Meeresschildkröten und Seegraswiesen bekannt, und an vorgelagerten Riffen sammeln sich oft Delfine. Begegnungen mit Tieren sind nie garantiert, und verantwortungsvolle Guides halten respektvollen Abstand.",
        "Ideal für Taucher, Schnorchler und alle, die Erholung am Meer suchen.",
      ],
    },
    "sharm-el-sheikh": {
      intro:
        "An der Südspitze des Sinai, zwischen den Riffen von Ras Mohammed und den roten Bergen der Halbinsel.",
      bestTime: "Ganzjährig. Wintertage sind sonnig und mild; der Sommer ist heiß und ideal fürs Wasser.",
      body: [
        "Sharm el-Sheikh ist Ausgangspunkt für einige der berühmtesten Unterwasserlandschaften des Roten Meeres, darunter die geschützten Riffe des Nationalparks Ras Mohammed und die Straße von Tiran.",
        "Abseits des Wassers laden die Berge des Sinai zu einem nächtlichen Aufstieg auf den Mosesberg ein, um den Sonnenaufgang zu erleben, gefolgt von einem Besuch im Katharinenkloster.",
        "Resorts, Restaurants und die Promenade der Naama Bay sorgen für lebhafte Abende.",
      ],
    },
    "el-gouna": {
      intro:
        "Eine Lagunenstadt am Roten Meer, erbaut auf Inseln und Kanälen, mit Marina, Stränden und beständigem Wind zum Kitesurfen.",
      bestTime:
        "Ganzjährig. Wind zum Kitesurfen weht fast das ganze Jahr, am stärksten vom Frühling bis zum Herbst.",
      body: [
        "Nördlich von Hurghada liegt El Gouna, ein ruhiger Ort aus Lagunen, Brücken und kleinen Hotels. Boote verbinden die Viertel mit dem Zentrum.",
        "Auf den flachen Lagunen sind Kitesurfen und Segeln beliebt, und Riffe und Inseln liegen nur eine kurze Bootsfahrt entfernt.",
        "Ein entspannter Standort für Familien und Paare, die das Meer ohne Trubel suchen.",
      ],
    },
  },
  pages: {
    about: {
      title: "Über Egypt Nilevia",
      description: "Wer wir sind und wie wir Reisen durch Ägypten für jeden Gast planen.",
      body: [
        "Egypt Nilevia gestaltet Reisen durch Ägypten: mehrtägige Rundreisen, Tagesausflüge und Reisen, die für jeden Gast von Grund auf geplant werden.",
        "## So arbeiten wir",
        "Am Anfang steht ein Gespräch. Ihre Reisedaten, Ihr Tempo, die Orte, von denen Sie träumen, und jene, die Sie lieber auslassen, bestimmen den Plan – nicht ein starrer Katalog.",
        "- Jede Anfrage wird von einem Menschen aus unserem Reiseteam gelesen und beantwortet.",
        "- Preise werden in US-Dollar angegeben, mit klarer Angabe, was enthalten ist und was nicht.",
        "- Wir antworten auf dem von Ihnen gewünschten Weg, in der Regel innerhalb eines Werktags.",
        "## Was wir anbieten",
        "Von den Pyramiden von Gizeh und den Tempeln Luxors bis zum Nil bei Assuan und den Riffen des Roten Meeres verbinden wir die Orte, die Ägypten einzigartig machen, in dem Rhythmus, der zu Ihnen passt.",
        "Wenn Sie eine Frage oder eine Reiseidee haben, schreiben Sie uns. Wir helfen gerne und unverbindlich.",
      ],
    },
    "how-to-pay": {
      title: "Bezahlung",
      description: "Zahlungswährung und verfügbare Zahlungsarten für Buchungen bei Egypt Nilevia.",
      body: [
        "Alle Preise bei Egypt Nilevia sind in US-Dollar angegeben, und Zahlungen erfolgen in US-Dollar.",
        "Die derzeit verfügbaren Zahlungsarten finden Sie unten. Die Angaben zu Ihrer Buchung stehen außerdem in Ihrer Bestätigungs-E-Mail.",
      ],
    },
    heritage: {
      title: "Geschichte & Erbe",
      description: "Fünftausend Jahre Geschichte, von den Pyramiden bis zu den Moscheen und Kirchen Kairos.",
      body: [
        "Ägyptens Geschichte ist in Stein geschrieben. Die Pyramiden von Gizeh und Sakkara, die Tempel von Karnak und Abu Simbel und die bemalten Gräber im Tal der Könige gehören zu einer der langlebigsten Zivilisationen der Geschichte.",
        "Die späteren Kapitel sind ebenso reich: das griechische und römische Alexandria, die Klöster der frühen Christen sowie die Moscheen, Medresen und Tore des historischen Kairo.",
        "Mit einem guten Guide und einem durchdachten Tempo werden diese Orte von Namen in einem Buch zu einem Teil Ihrer eigenen Erinnerungen.",
      ],
    },
    "the-nile": {
      title: "Der Nil",
      description:
        "Unterwegs auf dem Fluss, der Ägypten geschaffen hat – mit Kreuzfahrtschiff, Dahabiya oder Feluke.",
      body: [
        "Ohne den Nil gäbe es kein Ägypten. Der Fluss zog ein grünes Band durch die Wüste, und jede Epoche baute ihre Tempel und Städte an seinen Ufern.",
        "Die klassische Route zwischen Luxor und Assuan führt an den Tempeln von Edfu und Kom Ombo vorbei. Man bereist sie auf einem Kreuzfahrtschiff, auf einer traditionellen Segel-Dahabiya oder, für kurze Strecken, auf einer Feluke.",
        "Das Leben an Deck verläuft gemächlich: Fischer bei der Arbeit, Dörfer zwischen Palmen und Sonnenuntergänge über den westlichen Hügeln.",
      ],
    },
    deserts: {
      title: "Wüsten & Oasen",
      description: "Die Oasen und weißen Kalkformationen der Westwüste und Safaris in der Ostwüste.",
      body: [
        "Mehr als neun Zehntel Ägyptens sind Wüste – und die ist alles andere als leer. In der Westwüste sind die Oasen Bahariya und Siwa Inseln aus Palmenhainen und Quellen.",
        "Dazwischen liegen die Schwarze und die Weiße Wüste, wo der Wind den Kalk zu außergewöhnlichen Formen geschliffen hat. Eine Nacht unter den Sternen ist oft der Höhepunkt der Reise.",
        "Näher am Roten Meer bieten die Berge der Ostwüste Jeep-Safaris und Besuche in Beduinencamps ab Hurghada und Marsa Alam.",
      ],
    },
    "red-sea": {
      title: "Riffe am Roten Meer",
      description: "Korallenriffe, Inseln und Meeresleben an Ägyptens Rotmeerküste und im Süden des Sinai.",
      body: [
        "Ägyptens Rotes Meer gehört zu den besten Revieren der Welt zum Schnorcheln und Tauchen. Warmes, klares Wasser und Korallenriffe liegen auf Hunderten Kilometern Küste nah am Ufer.",
        "Rund um Hurghada und El Gouna erreichen Boote Inseln und Riffe in wenigen Minuten. Weiter südlich ist Marsa Alam ruhiger und für Schildkröten und Delfine bekannt. Auf dem Sinai schützt der Nationalpark Ras Mohammed einige der berühmtesten Riffe überhaupt.",
        "Viele Ausflüge eignen sich auch für Einsteiger, und wir wählen Partner, die Riffe und Tierwelt respektieren.",
      ],
    },
  },
  articleCategories: {
    heritage: "Pharaonen, Tempel und die vielen Kulturen, die Ägypten geprägt haben.",
    "the-nile": "Kreuzfahrten, Leben am Fluss und die Städte entlang des Nils.",
    deserts: "Oasen, Wüstenlandschaften und Safaris.",
    "red-sea": "Riffe, Inseln und das Leben am Meer.",
  },
};

export default de;
