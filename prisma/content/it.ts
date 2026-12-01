import type { SeedContent } from "./types";

const it: SeedContent = {
  home: {
    intro: {
      eyebrow: "Viaggia con Egypt Nilevia",
      title: "Un solo paese, tanti viaggi",
      body: "Templi che resistono da millenni, un fiume che ancora detta il ritmo della vita, deserti di gesso bianco e giardini di corallo in acque limpide. Progettiamo ogni viaggio attorno al viaggiatore, perché l'Egitto che vedi sia proprio quello per cui sei partito.",
    },
    featuredTours: {
      title: "Viaggi attraverso l'Egitto",
      intro: "Tour di più giorni che collegano i grandi siti lasciando tempo per riposare.",
      linkLabel: "Tutti i tour",
    },
    featuredExcursions: {
      title: "Escursioni in giornata",
      intro:
        "Gite di mezza giornata e di un giorno intero da Il Cairo, Luxor, Assuan e dalle località del Mar Rosso.",
      linkLabel: "Tutte le escursioni",
    },
    destinations: {
      title: "Dove andare",
      intro: "Dalla capitale al Nilo del sud fino alle barriere coralline del Mar Rosso.",
      linkLabel: "Tutte le destinazioni",
    },
    experiences: {
      title: "Scegli il tuo tipo di viaggio",
      intro: "Parti da ciò che ami di più, ai dettagli pensiamo noi.",
    },
    reviews: {
      title: "Dicono di noi",
      intro: "Recensioni verificate di ospiti che hanno viaggiato con noi.",
    },
    tailorMade: {
      title: "Il tuo viaggio, su misura per te",
      body: "Raccontaci le tue date, il tuo ritmo e ciò che sogni di vedere. Un travel designer creerà un itinerario per te, senza alcun impegno.",
      buttonLabel: "Inizia a pianificare",
    },
    journal: {
      title: "Dalla guida di viaggio",
      intro: "Racconti e consigli pratici per organizzare il viaggio.",
      linkLabel: "Leggi la guida",
    },
  },
  destinations: {
    cairo: {
      intro:
        "La capitale sul Nilo, con le piramidi di Giza ai suoi margini e mille anni di storia islamica e copta nei quartieri antichi.",
      bestTime: "Da ottobre ad aprile, quando le giornate sono calde e le serate fresche.",
      body: [
        "La maggior parte dei viaggi in Egitto comincia dal Cairo. Dall'altopiano di Giza le piramidi e la Grande Sfinge dominano la città, e le necropoli di Saqqara e Dahshur si trovano poco più a sud.",
        "In città, i grandi musei custodiscono tesori di ogni epoca dell'antico Egitto. Il Cairo storico si scopre con calma: moschee e madrase, la Cittadella sulla collina, i vicoli di Khan el-Khalili e le chiese del Cairo copto.",
        "Due o tre giorni bastano per vedere l'essenziale senza fretta.",
      ],
    },
    luxor: {
      intro:
        "L'antica Tebe, dove i templi si allineano sulla riva orientale e le tombe dei re sono scavate nelle colline di quella occidentale.",
      bestTime:
        "Da ottobre ad aprile. I pomeriggi estivi sono molto caldi, quindi le visite iniziano presto.",
      body: [
        "Sulla riva orientale, i templi di Karnak e di Luxor furono costruiti e ampliati nel corso di molti secoli. Camminare tra le colonne della grande sala di Karnak è uno dei momenti più intensi di un viaggio in Egitto.",
        "Sull'altra sponda, la Valle dei Re, il tempio di Hatshepsut e i Colossi di Memnone appartengono al mondo dell'aldilà. All'alba, le mongolfiere si alzano sopra i campi e le colline del deserto.",
        "Luxor è anche il punto di partenza o di arrivo della maggior parte delle crociere sul Nilo verso Assuan.",
      ],
    },
    aswan: {
      intro:
        "La città più tranquilla del Nilo, tra isole di granito, villaggi nubiani e le dune dorate della riva occidentale.",
      bestTime: "Da novembre a febbraio, i mesi più miti dell'anno nel sud.",
      body: [
        "Ad Assuan il fiume si stringe tra rocce e isole, e il modo migliore per ammirarlo è a bordo di una feluca a vela nel tardo pomeriggio.",
        "Il tempio di Philae, salvato dall'innalzamento delle acque e ricostruito sulla sua isola, è tra i più eleganti d'Egitto. I villaggi nubiani accolgono i visitatori con case colorate e un'ospitalità calorosa.",
        "Assuan è la porta d'accesso ai templi di Abu Simbel, più a sud, raggiungibili in auto o in aereo.",
      ],
    },
    alexandria: {
      intro:
        "La città mediterranea d'Egitto, fondata da Alessandro Magno, tra brezza marina, un lungo lungomare e strati di storia greca, romana e moderna.",
      bestTime: "Da aprile a giugno e da settembre a novembre. L'estate è calda ma più fresca che al sud.",
      body: [
        "Alessandria guarda il mare, non il deserto. La Cittadella di Qaitbay sorge dove un tempo si ergeva il celebre faro, e la Bibliotheca Alexandrina fa rivivere il ricordo dell'antica biblioteca.",
        "Sottoterra, le catacombe di Kom el-Shoqafa fondono stile egizio e romano. In superficie, i caffè storici e i ristoranti di pesce sul lungomare fanno parte della visita.",
        "È una comoda gita di un giorno dal Cairo, oppure una sosta rilassata di una o due notti.",
      ],
    },
    hurghada: {
      intro:
        "La località più conosciuta del Mar Rosso, con barriere coralline a pochi minuti di barca e le montagne del Deserto Orientale alle spalle.",
      bestTime:
        "Tutto l'anno. Primavera e autunno sono le stagioni più piacevoli; il mare è più caldo da luglio a ottobre.",
      body: [
        "Hurghada si estende lungo la costa con resort, un porto turistico e una città vecchia. Il vero richiamo è al largo: barriere coralline e isole come Giftun, da raggiungere in barca per una giornata di snorkeling o immersioni.",
        "Nell'entroterra il deserto offre safari in jeep e in quad, campi beduini e notti stellate.",
        "Da Hurghada partono escursioni in giornata a Luxor per chi vuole unire il mare ai templi.",
      ],
    },
    "marsa-alam": {
      intro:
        "Il Mar Rosso meridionale, più tranquillo, noto per le barriere intatte, le tartarughe marine e i delfini.",
      bestTime: "Tutto l'anno. I mesi più piacevoli vanno da marzo a maggio e da settembre a novembre.",
      body: [
        "A sud di Hurghada, Marsa Alam ha un ritmo più lento e meno barche in acqua. Molte barriere si raggiungono direttamente dalla spiaggia.",
        "Alcune baie sono note per le tartarughe marine e le praterie di fanerogame, e i delfini si radunano spesso sulle barriere al largo. Gli incontri con la fauna non sono mai garantiti e le guide responsabili mantengono una distanza rispettosa.",
        "È ideale per subacquei, appassionati di snorkeling e chiunque cerchi riposo sul mare.",
      ],
    },
    "sharm-el-sheikh": {
      intro:
        "All'estremità meridionale del Sinai, tra le barriere di Ras Mohammed e le montagne rosse della penisola.",
      bestTime:
        "Tutto l'anno. In inverno le giornate sono soleggiate e miti; l'estate è calda e perfetta per il mare.",
      body: [
        "Sharm el-Sheikh è la base per alcuni dei paesaggi sottomarini più celebri del Mar Rosso, tra cui le barriere protette del Parco Nazionale di Ras Mohammed e lo Stretto di Tiran.",
        "Lontano dall'acqua, le montagne del Sinai invitano a salire di notte sul Monte Sinai per vedere l'alba, seguita dalla visita al Monastero di Santa Caterina.",
        "Resort, ristoranti e la passeggiata di Naama Bay animano le serate.",
      ],
    },
    "el-gouna": {
      intro:
        "Una città di lagune sul Mar Rosso, costruita tra isole e canali, con porto turistico, spiagge e vento costante per il kitesurf.",
      bestTime:
        "Tutto l'anno. Il vento per il kitesurf soffia gran parte dell'anno, più forte dalla primavera all'autunno.",
      body: [
        "A nord di Hurghada, El Gouna è una cittadina tranquilla di lagune, ponti e piccoli hotel. Le barche collegano i quartieri e il centro.",
        "Kitesurf e vela sono molto praticati nelle lagune poco profonde, e barriere e isole sono a breve distanza in barca.",
        "È una base rilassante per famiglie e coppie che vogliono il mare senza confusione.",
      ],
    },
  },
  pages: {
    about: {
      title: "Chi siamo",
      description: "Chi è Egypt Nilevia e come progettiamo viaggi in Egitto attorno a ogni viaggiatore.",
      body: [
        "Egypt Nilevia progetta viaggi in Egitto: tour di più giorni, escursioni in giornata e viaggi creati da zero per ogni viaggiatore.",
        "## Come lavoriamo",
        "Iniziamo con una conversazione. Le tue date, il tuo ritmo, i luoghi che sogni e quelli che preferiresti evitare danno forma al programma, non un catalogo prestabilito.",
        "- Ogni richiesta viene letta e seguita da una persona del nostro team.",
        "- I prezzi sono in dollari statunitensi, con l'indicazione chiara di cosa è incluso e cosa no.",
        "- Rispondiamo con il mezzo che preferisci, di solito entro un giorno lavorativo.",
        "## Cosa offriamo",
        "Dalle piramidi di Giza ai templi di Luxor, dal Nilo ad Assuan alle barriere del Mar Rosso, colleghiamo i luoghi che rendono unico l'Egitto con il ritmo più adatto a te.",
        "Se hai una domanda o un'idea di viaggio, scrivici. Saremo felici di aiutarti, senza impegno.",
      ],
    },
    "how-to-pay": {
      title: "Come pagare",
      description: "Valuta di pagamento e metodi di pagamento disponibili per le prenotazioni Egypt Nilevia.",
      body: [
        "Tutti i prezzi su Egypt Nilevia sono in dollari statunitensi e i pagamenti avvengono in dollari statunitensi.",
        "I metodi di pagamento attualmente disponibili sono elencati qui sotto. I dettagli per la tua prenotazione sono indicati anche nell'email di conferma.",
      ],
    },
    heritage: {
      title: "Storia e patrimonio",
      description: "Cinquemila anni di storia, dalle piramidi alle moschee e alle chiese del Cairo.",
      body: [
        "La storia dell'Egitto è scritta nella pietra. Le piramidi di Giza e Saqqara, i templi di Karnak e Abu Simbel e le tombe dipinte della Valle dei Re appartengono a una delle civiltà più longeve della storia.",
        "I capitoli successivi sono altrettanto ricchi: l'Alessandria greca e romana, i monasteri dei primi cristiani e le moschee, le madrase e le porte del Cairo storico.",
        "Con una buona guida e un ritmo ben studiato, questi luoghi smettono di essere nomi su un libro e diventano parte dei tuoi ricordi.",
      ],
    },
    "the-nile": {
      title: "Il Nilo",
      description: "Viaggiare sul fiume che ha creato l'Egitto, in motonave, dahabiya o feluca.",
      body: [
        "Senza il Nilo non esisterebbe l'Egitto. Il fiume ha tracciato un nastro verde nel deserto, e ogni epoca ha costruito templi e città lungo le sue rive.",
        "Il percorso classico tra Luxor e Assuan tocca i templi di Edfu e Kom Ombo. Si può navigare in motonave, su una tradizionale dahabiya a vela oppure, per tragitti brevi, in feluca.",
        "La vita sul ponte scorre lenta: pescatori al lavoro, villaggi tra le palme e tramonti sulle colline occidentali.",
      ],
    },
    deserts: {
      title: "Deserti e oasi",
      description:
        "Le oasi e le formazioni di gesso bianco del Deserto Occidentale e i safari nel Deserto Orientale.",
      body: [
        "Oltre nove decimi dell'Egitto sono deserto, tutt'altro che vuoto. Nel Deserto Occidentale le oasi di Bahariya e Siwa sono isole di palmeti e sorgenti.",
        "Tra di esse si stendono il Deserto Nero e il Deserto Bianco, dove il vento ha scolpito il gesso in forme straordinarie. Una notte sotto le stelle è spesso il momento più bello del viaggio.",
        "Più vicino al Mar Rosso, le montagne del Deserto Orientale offrono safari in jeep e visite ai campi beduini da Hurghada e Marsa Alam.",
      ],
    },
    "red-sea": {
      title: "Le barriere del Mar Rosso",
      description:
        "Barriere coralline, isole e vita marina lungo la costa egiziana del Mar Rosso e nel Sinai meridionale.",
      body: [
        "Il Mar Rosso egiziano è uno dei luoghi più belli al mondo per snorkeling e immersioni. Acque calde e limpide e barriere coralline si trovano vicino alla riva per centinaia di chilometri di costa.",
        "Intorno a Hurghada ed El Gouna, le barche raggiungono isole e barriere in pochi minuti. Più a sud, Marsa Alam è più tranquilla e nota per tartarughe e delfini. Nel Sinai, il Parco Nazionale di Ras Mohammed protegge alcune delle barriere più celebri in assoluto.",
        "Molte uscite sono adatte ai principianti, e scegliamo operatori che rispettano le barriere e la loro fauna.",
      ],
    },
  },
  articleCategories: {
    heritage: "Faraoni, templi e le tante civiltà che hanno plasmato l'Egitto.",
    "the-nile": "Crociere, vita sul fiume e città lungo il Nilo.",
    deserts: "Oasi, paesaggi desertici e safari.",
    "red-sea": "Barriere coralline, isole e vita sul mare.",
  },
};

export default it;
