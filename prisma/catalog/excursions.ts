import { PLACES } from "./phrases";
import { type T, tx } from "./text";
import type { CatalogEntry } from "./types";

const B = "https://benutours.com/en/excursions/";
const SEA = ["sea-and-islands"];
const DESERT = ["desert-adventures"];
const RELAX = ["relaxed-escapes"];
const H = ["culture-and-heritage"];
const ASK = {
  en: "Price on request.",
  ar: "السعر عند الطلب.",
  ru: "Цена по запросу.",
  it: "Prezzo su richiesta.",
  de: "Preis auf Anfrage.",
  zh: "价格请咨询。",
  es: "Precio a consultar.",
};
const LOC = ["en", "ar", "ru", "it", "de", "zh", "es"] as const;
type Lc = (typeof LOC)[number];
const P = (k: string) => PLACES[k]!;
const CITY: Record<string, Record<Lc, string>> = {
  hurghada: {
    en: "Hurghada",
    ar: "الغردقة",
    ru: "Хургада",
    it: "Hurghada",
    de: "Hurghada",
    zh: "赫尔格达",
    es: "Hurgada",
  },
  marsa: {
    en: "Marsa Alam",
    ar: "مرسى علم",
    ru: "Марса-Алам",
    it: "Marsa Alam",
    de: "Marsa Alam",
    zh: "马萨阿拉姆",
    es: "Marsa Alam",
  },
};
/** Build seven texts from one function per language; every description ends with "price on request". */
const gen = (f: Record<Lc, () => T>) =>
  tx(
    ...(LOC.map((l) => {
      const [a, b, c] = f[l]();
      return [a, b, `${c} ${ASK[l]}`] as T;
    }) as [T, T, T, T, T, T, T]),
  );
const raw = (...v: [T, T, T, T, T, T, T]) =>
  gen(Object.fromEntries(LOC.map((l, i) => [l, () => v[i]!])) as Record<Lc, () => T>);

type E = Omit<CatalogEntry, "type" | "adult"> & { adult?: null };
const ex = (e: E): CatalogEntry => ({ type: "EXCURSION", adult: null, ...e });

// ── Shared programmes (same format, different place) ──
const island = (k: string) => {
  const n = P(k);
  return gen({
    en: () => [
      `${n.en} Boat Day`,
      `Sail to ${n.en}, relax on the beach and snorkel two reefs.`,
      `A boat from Hurghada takes you to ${n.en} for about an hour and a half on the sand. Two reef stops for snorkelling and lunch on board complete the day.`,
    ],
    ar: () => [
      `يوم بالقارب إلى ${n.ar}`,
      `أبحر إلى ${n.ar} واسترخِ على الشاطئ واغطس عند شعابين.`,
      `يأخذك قارب من الغردقة إلى ${n.ar} لنحو ساعة ونصف على الرمال. ومحطتان للغطس السطحي وغداء على متن القارب.`,
    ],
    ru: () => [
      `${n.ru}: день на яхте`,
      `Отдых на пляже острова и снорклинг на двух рифах.`,
      `Яхта из Хургады доставит вас на ${n.ru} — около полутора часов на песке. Две остановки для снорклинга и обед на борту.`,
    ],
    it: () => [
      `${n.it} in barca`,
      `Spiaggia sull'isola e snorkeling su due barriere.`,
      `Da Hurghada la barca vi porta a ${n.it} per circa un'ora e mezza di spiaggia. Due soste di snorkeling e pranzo a bordo completano la giornata.`,
    ],
    de: () => [
      `Bootstag zur ${n.de}`,
      `Strand auf der Insel und Schnorcheln an zwei Riffen.`,
      `Ein Boot bringt Sie von Hurghada zur ${n.de} für rund anderthalb Stunden am Strand. Zwei Schnorchelstopps und Mittagessen an Bord runden den Tag ab.`,
    ],
    zh: () => [
      `${n.zh}乘船一日游`,
      `登岛享受海滩，并在两处珊瑚礁浮潜。`,
      `从赫尔格达乘船前往${n.zh}，在沙滩停留约一个半小时。另有两次浮潜和船上午餐。`,
    ],
    es: () => [
      `Día en barco a ${n.es}`,
      `Playa en la isla y snorkel en dos arrecifes.`,
      `Un barco desde Hurgada le lleva a ${n.es} para pasar hora y media en la arena. Dos paradas de snorkel y almuerzo a bordo completan el día.`,
    ],
  });
};
const spa = (k: { en: string; ar: string; ru: string; it: string; de: string; zh: string; es: string }) =>
  gen({
    en: () => [
      `${k.en} & Full-Body Massage`,
      `Three hours of sauna, steam, scrub and a 45-minute massage.`,
      `Warm up in the sauna and steam room, then enjoy a ${k.en.toLowerCase()} treatment with scrub and masks. After a hot drink by the jacuzzi, a full-body massage of about 45 minutes ends the session.`,
    ],
    ar: () => [
      `${k.ar} وتدليك كامل للجسم`,
      `ثلاث ساعات من الساونا والبخار والتقشير وتدليك 45 دقيقة.`,
      `ابدأ بالساونا وغرفة البخار، ثم جلسة ${k.ar} مع التقشير والأقنعة. وبعد مشروب ساخن بجوار الجاكوزي يختتم تدليك كامل للجسم لمدة 45 دقيقة تقريبًا.`,
    ],
    ru: () => [
      `${k.ru} и массаж всего тела`,
      `Три часа: сауна, пар, пилинг и массаж 45 минут.`,
      `Сначала сауна и паровая, затем процедура «${k.ru}» с пилингом и масками. После горячего напитка у джакузи — массаж всего тела около 45 минут.`,
    ],
    it: () => [
      `${k.it} e massaggio total body`,
      `Tre ore tra sauna, vapore, scrub e massaggio di 45 minuti.`,
      `Si comincia con sauna e bagno di vapore, poi un trattamento ${k.it.toLowerCase()} con scrub e maschere. Dopo una bevanda calda vicino alla jacuzzi, un massaggio total body di circa 45 minuti.`,
    ],
    de: () => [
      `${k.de} und Ganzkörpermassage`,
      `Drei Stunden Sauna, Dampf, Peeling und 45 Minuten Massage.`,
      `Zuerst Sauna und Dampfbad, dann eine Anwendung „${k.de}“ mit Peeling und Masken. Nach einem Heißgetränk am Whirlpool folgt eine Ganzkörpermassage von etwa 45 Minuten.`,
    ],
    zh: () => [
      `${k.zh}与全身按摩`,
      `三小时桑拿、蒸汽、磨砂与45分钟按摩。`,
      `先享受桑拿和蒸汽浴，再进行${k.zh}磨砂与面膜护理。在按摩池旁喝杯热饮后，以约45分钟的全身按摩结束。`,
    ],
    es: () => [
      `${k.es} y masaje corporal completo`,
      `Tres horas de sauna, vapor, exfoliación y masaje de 45 minutos.`,
      `Empiece con sauna y baño de vapor y siga con un tratamiento de ${k.es.toLowerCase()} con exfoliación y mascarillas. Tras una bebida caliente junto al jacuzzi, un masaje completo de unos 45 minutos.`,
    ],
  });
const SPA_IN = ["pickup", "sauna", "scrub", "hotDrink", "massage"];
const quad = (two: boolean, c: "hurghada" | "marsa") =>
  gen({
    en: () => [
      two ? `Two-Person Quad Safari from ${CITY[c].en}` : `Quad Safari from ${CITY[c].en}`,
      two
        ? "Share a quad with a friend across the desert, with tea at a Bedouin village."
        : "Ride your own quad into the desert, with tea at a Bedouin village.",
      `After a short briefing at the safari centre, you ride ${two ? "a shared quad as driver and passenger" : "your own quad"} along desert tracks to a Bedouin village for tea and fresh bread.${c === "hurghada" ? " The evening ends with a barbecue dinner and a show." : ""} Drivers must be 16 or older.`,
    ],
    ar: () => [
      two ? `سفاري الدراجة الرباعية لشخصين من ${CITY[c].ar}` : `سفاري الدراجة الرباعية من ${CITY[c].ar}`,
      two
        ? "شارك دراجة رباعية مع صديق عبر الصحراء مع شاي في قرية بدوية."
        : "قُد دراجتك الرباعية في الصحراء مع شاي في قرية بدوية.",
      `بعد شرح قصير في مركز السفاري تنطلق ${two ? "على دراجة مشتركة سائقًا وراكبًا" : "على دراجتك الخاصة"} في دروب الصحراء إلى قرية بدوية لتناول الشاي والخبز الطازج.${c === "hurghada" ? " وتختتم الأمسية بعشاء مشويات وعرض." : ""} يجب ألا يقل عمر السائق عن 16 عامًا.`,
    ],
    ru: () => [
      two
        ? `Квадроциклы вдвоём из ${c === "hurghada" ? "Хургады" : "Марса-Алама"}`
        : `Сафари на квадроциклах из ${c === "hurghada" ? "Хургады" : "Марса-Алама"}`,
      two
        ? "Один квадроцикл на двоих, пустыня и чай в бедуинской деревне."
        : "Свой квадроцикл, пустыня и чай в бедуинской деревне.",
      `После инструктажа в сафари-центре вы едете ${two ? "вдвоём на одном квадроцикле" : "на собственном квадроцикле"} по пустынным трассам до бедуинской деревни — чай и свежие лепёшки.${c === "hurghada" ? " Вечер завершают ужин барбекю и шоу." : ""} Водителю должно быть не меньше 16 лет.`,
    ],
    it: () => [
      two ? `Quad in coppia da ${CITY[c].it}` : `Safari in quad da ${CITY[c].it}`,
      two
        ? "Un quad in due nel deserto, con tè in un villaggio beduino."
        : "Un quad tutto per voi nel deserto, con tè in un villaggio beduino.",
      `Dopo un breve briefing al centro safari si parte ${two ? "in due sullo stesso quad" : "con il proprio quad"} lungo le piste fino a un villaggio beduino per tè e pane appena fatto.${c === "hurghada" ? " La serata si chiude con cena barbecue e spettacolo." : ""} Per guidare servono almeno 16 anni.`,
    ],
    de: () => [
      two ? `Quad zu zweit ab ${CITY[c].de}` : `Quad-Safari ab ${CITY[c].de}`,
      two
        ? "Ein Quad für zwei durch die Wüste, mit Tee im Beduinendorf."
        : "Ihr eigenes Quad durch die Wüste, mit Tee im Beduinendorf.",
      `Nach einer kurzen Einweisung im Safari-Zentrum fahren Sie ${two ? "zu zweit auf einem Quad" : "mit Ihrem eigenen Quad"} über Wüstenpisten zu einem Beduinendorf mit Tee und frischem Brot.${c === "hurghada" ? " Den Abschluss bilden Grillabendessen und Show." : ""} Fahrer müssen mindestens 16 Jahre alt sein.`,
    ],
    zh: () => [
      two ? `${CITY[c].zh}双人四驱摩托沙漠游` : `${CITY[c].zh}四驱摩托沙漠游`,
      two ? "两人共乘一辆四驱摩托穿越沙漠，在贝都因村喝茶。" : "独自驾驶四驱摩托穿越沙漠，在贝都因村喝茶。",
      `在沙漠中心简短讲解后，${two ? "两人共乘一辆四驱摩托" : "驾驶自己的四驱摩托"}沿沙漠小路前往贝都因村，品茶并享用新鲜面饼。${c === "hurghada" ? "晚上以烧烤晚餐和表演收尾。" : ""}驾驶者须年满16岁。`,
    ],
    es: () => [
      two ? `Quad para dos desde ${CITY[c].es}` : `Safari en quad desde ${CITY[c].es}`,
      two
        ? "Un quad para dos por el desierto, con té en una aldea beduina."
        : "Su propio quad por el desierto, con té en una aldea beduina.",
      `Tras una breve explicación en el centro de safari, recorra ${two ? "en pareja un mismo quad" : "con su propio quad"} las pistas del desierto hasta una aldea beduina con té y pan recién hecho.${c === "hurghada" ? " La noche termina con cena barbacoa y espectáculo." : ""} El conductor debe tener al menos 16 años.`,
    ],
  });
const dolphins = (k: string, c: "hurghada" | "marsa") => {
  const n = P(k);
  return gen({
    en: () => [
      `${n.en}: Snorkelling with Wild Dolphins`,
      "A boat day to a reef where wild dolphins often rest.",
      `Sail from ${CITY[c].en} to ${n.en}, a reef where spinner dolphins are often seen. Watch them from a respectful distance, then snorkel the reef after lunch on board. Sightings are never guaranteed.`,
    ],
    ar: () => [
      `${n.ar}: غطس مع الدلافين البرية`,
      "يوم بالقارب إلى شعاب كثيرًا ما تستريح فيها الدلافين البرية.",
      `أبحر من ${CITY[c].ar} إلى ${n.ar} حيث تُشاهد الدلافين الدوارة كثيرًا. راقبها من مسافة محترمة، ثم اغطس عند الشعاب بعد الغداء على متن القارب. المشاهدة غير مضمونة دائمًا.`,
    ],
    ru: () => [
      `${n.ru}: снорклинг и дикие дельфины`,
      "Морская прогулка к рифу, где часто отдыхают дикие дельфины.",
      `Из ${c === "hurghada" ? "Хургады" : "Марса-Алама"} вы плывёте к рифу ${n.ru}, где часто видят дельфинов-вертунов. Наблюдайте за ними на расстоянии, а после обеда на борту — снорклинг на рифе. Встреча с дельфинами не гарантирована.`,
    ],
    it: () => [
      `${n.it}: snorkeling con i delfini selvatici`,
      "In barca verso una barriera dove i delfini selvatici riposano spesso.",
      `Da ${CITY[c].it} si naviga fino a ${n.it}, dove si avvistano spesso i delfini stenella. Osservateli a distanza, poi snorkeling sulla barriera dopo il pranzo a bordo. L'avvistamento non è garantito.`,
    ],
    de: () => [
      `${n.de}: Schnorcheln bei wilden Delfinen`,
      "Bootstag zu einem Riff, an dem wilde Delfine oft ruhen.",
      `Ab ${CITY[c].de} fahren Sie zum ${n.de}, wo Spinnerdelfine häufig zu sehen sind. Beobachten Sie sie mit Abstand und schnorcheln Sie nach dem Mittagessen an Bord am Riff. Sichtungen sind nicht garantiert.`,
    ],
    zh: () => [
      `${n.zh}：与野生海豚同游浮潜`,
      "乘船前往野生海豚常栖息的珊瑚礁。",
      `从${CITY[c].zh}出海前往${n.zh}，这里常能见到飞旋海豚。请保持距离观赏，船上午餐后在礁区浮潜。不保证一定能看到海豚。`,
    ],
    es: () => [
      `${n.es}: snorkel con delfines salvajes`,
      "Un día en barco hasta un arrecife donde suelen descansar delfines salvajes.",
      `Desde ${CITY[c].es} se navega hasta ${n.es}, donde a menudo se ven delfines giradores. Obsérvelos a distancia y haga snorkel en el arrecife tras el almuerzo a bordo. El avistamiento no está garantizado.`,
    ],
  });
};
const glass = (c: "hurghada" | "marsa") =>
  gen({
    en: () => [
      `Glass-Bottom Boat from ${CITY[c].en}`,
      "See the reef through underwater windows, no diving needed.",
      `Sit in the air-conditioned viewing deck about three metres below the surface and watch corals and fish slide past the windows.${c === "hurghada" ? " There is also around 30 minutes for snorkelling." : ""} Ideal for children and non-swimmers.`,
    ],
    ar: () => [
      `قارب القاع الزجاجي من ${CITY[c].ar}`,
      "شاهد الشعاب عبر نوافذ تحت الماء دون غوص.",
      `اجلس في قاعة المشاهدة المكيفة على عمق ثلاثة أمتار تقريبًا وشاهد المرجان والأسماك عبر النوافذ.${c === "hurghada" ? " وهناك نحو 30 دقيقة للغطس السطحي." : ""} مثالي للأطفال ولمن لا يجيدون السباحة.`,
    ],
    ru: () => [
      `Лодка со стеклянным дном из ${c === "hurghada" ? "Хургады" : "Марса-Алама"}`,
      "Риф через подводные окна, без погружения.",
      `Устройтесь в кондиционированном салоне примерно в трёх метрах под водой и смотрите на кораллы и рыб за окнами.${c === "hurghada" ? " Есть и около 30 минут для снорклинга." : ""} Подходит детям и тем, кто не плавает.`,
    ],
    it: () => [
      `Barca dal fondo di vetro da ${CITY[c].it}`,
      "La barriera vista dalle finestre subacquee, senza immergersi.",
      `Dalla sala climatizzata a circa tre metri sotto la superficie guardate coralli e pesci scorrere davanti ai vetri.${c === "hurghada" ? " Ci sono anche circa 30 minuti di snorkeling." : ""} Ideale per bambini e per chi non nuota.`,
    ],
    de: () => [
      `Glasbodenboot ab ${CITY[c].de}`,
      "Das Riff durch Unterwasserfenster sehen, ganz ohne Tauchen.",
      `Im klimatisierten Aussichtsraum rund drei Meter unter der Oberfläche ziehen Korallen und Fische an den Fenstern vorbei.${c === "hurghada" ? " Dazu gibt es etwa 30 Minuten zum Schnorcheln." : ""} Ideal für Kinder und Nichtschwimmer.`,
    ],
    zh: () => [
      `${CITY[c].zh}玻璃底船`,
      "透过水下窗观赏珊瑚礁，无需潜水。",
      `坐在水下约三米的空调观景舱，看珊瑚与鱼群从窗外游过。${c === "hurghada" ? "另有约30分钟浮潜时间。" : ""}适合儿童和不会游泳的游客。`,
    ],
    es: () => [
      `Barco con fondo de cristal desde ${CITY[c].es}`,
      "El arrecife por ventanas submarinas, sin bucear.",
      `Desde la sala climatizada, a unos tres metros bajo la superficie, verá pasar corales y peces tras los cristales.${c === "hurghada" ? " También hay unos 30 minutos de snorkel." : ""} Ideal para niños y quienes no nadan.`,
    ],
  });
const nefertari = (k: string, c: "hurghada" | "marsa") => {
  const n = P(k);
  return gen({
    en: () => [
      `Nefertari Semi-Submarine from ${CITY[c].en}`,
      "Panoramic underwater windows, guided snorkelling and a three-course meal.",
      `Cruise to ${n.en} on a boat with a panoramic underwater deck, then join a guided snorkel of about 45 minutes. A three-course meal with fish or chicken is served on board.`,
    ],
    ar: () => [
      `نصف الغواصة نفرتاري من ${CITY[c].ar}`,
      "نوافذ بانورامية تحت الماء وغطس مع مرشد ووجبة من ثلاثة أطباق.",
      `أبحر إلى ${n.ar} على قارب بسطح بانورامي تحت الماء، ثم انضم إلى جلسة غطس مع مرشد لنحو 45 دقيقة. وتقدَّم وجبة من ثلاثة أطباق بالسمك أو الدجاج.`,
    ],
    ru: () => [
      `Полуподводная лодка «Нефертари» из ${c === "hurghada" ? "Хургады" : "Марса-Алама"}`,
      "Панорамные подводные окна, снорклинг с гидом и обед из трёх блюд.",
      `Прогулка к месту ${n.ru} на судне с панорамной подводной палубой и снорклинг с гидом около 45 минут. На борту — обед из трёх блюд с рыбой или курицей.`,
    ],
    it: () => [
      `Semisommergibile Nefertari da ${CITY[c].it}`,
      "Finestre panoramiche subacquee, snorkeling guidato e pranzo di tre portate.",
      `Navigate verso ${n.it} su una barca con ponte panoramico subacqueo, poi snorkeling guidato di circa 45 minuti. A bordo un pasto di tre portate con pesce o pollo.`,
    ],
    de: () => [
      `Halb-U-Boot Nefertari ab ${CITY[c].de}`,
      "Panorama-Unterwasserfenster, geführtes Schnorcheln und Drei-Gänge-Menü.",
      `Mit einem Boot mit Panorama-Unterwasserdeck geht es zur ${n.de}, danach etwa 45 Minuten geführtes Schnorcheln. An Bord gibt es ein Drei-Gänge-Menü mit Fisch oder Huhn.`,
    ],
    zh: () => [
      `${CITY[c].zh}纳菲尔塔利半潜船`,
      "水下全景窗、向导浮潜与三道式餐食。",
      `乘坐带水下全景舱的船前往${n.zh}，随后由向导带领浮潜约45分钟。船上提供鱼或鸡肉三道式餐食。`,
    ],
    es: () => [
      `Semisumergible Nefertari desde ${CITY[c].es}`,
      "Ventanas panorámicas submarinas, snorkel guiado y menú de tres platos.",
      `Navegue hasta ${n.es} en un barco con cubierta panorámica submarina y haga unos 45 minutos de snorkel guiado. A bordo se sirve un menú de tres platos con pescado o pollo.`,
    ],
  });
};
const cairoRoad = (tahrir: boolean) => {
  const m = P(tahrir ? "museum" : "gem");
  return gen({
    en: () => [
      `Giza & ${m.en} from Marsa Alam`,
      "A long overland day to the pyramids and Egypt's great collection.",
      `Leave Marsa Alam overnight by minibus along the Galala road. In Giza you visit the ${m.en} with an English-speaking guide, then the pyramids and the Sphinx, with a buffet lunch before the drive back.`,
    ],
    ar: () => [
      `الجيزة و${m.ar} من مرسى علم`,
      "يوم طويل برًا إلى الأهرامات وأعظم مجموعات مصر الأثرية.",
      `انطلق من مرسى علم ليلًا بالميني باص عبر طريق الجلالة. في الجيزة تزور ${m.ar} مع مرشد يتحدث الإنجليزية، ثم الأهرامات وأبو الهول، مع غداء بوفيه قبل العودة.`,
    ],
    ru: () => [
      `Гиза и ${m.ru} из Марса-Алама`,
      "Долгий наземный день к пирамидам и великой коллекции Египта.",
      `Ночью на микроавтобусе из Марса-Алама по дороге Галала. В Гизе — ${m.ru} с англоговорящим гидом, затем пирамиды и Сфинкс; обед «шведский стол» перед обратной дорогой.`,
    ],
    it: () => [
      `Giza e ${m.it} da Marsa Alam`,
      "Una lunga giornata via terra fino alle piramidi e alla grande collezione egizia.",
      `Partenza notturna da Marsa Alam in minibus lungo la strada di Galala. A Giza visita al ${m.it} con guida in inglese, poi piramidi e Sfinge, con pranzo a buffet prima del rientro.`,
    ],
    de: () => [
      `Gizeh und ${m.de} ab Marsa Alam`,
      "Ein langer Tag über Land zu den Pyramiden und Ägyptens großer Sammlung.",
      `Nachts geht es im Minibus von Marsa Alam über die Galala-Straße. In Gizeh besuchen Sie mit englischsprachigem Reiseleiter das ${m.de}, danach Pyramiden und Sphinx, mit Mittagsbuffet vor der Rückfahrt.`,
    ],
    zh: () => [
      `马萨阿拉姆出发吉萨与${m.zh}`,
      "陆路长途一日游，前往金字塔与埃及顶级馆藏。",
      `夜间乘小巴从马萨阿拉姆沿加拉拉公路出发。在吉萨由英语导游带领参观${m.zh}，再游览金字塔和狮身人面像，返程前享用自助午餐。`,
    ],
    es: () => [
      `Guiza y ${m.es} desde Marsa Alam`,
      "Un largo día por tierra hasta las pirámides y la gran colección de Egipto.",
      `Salida nocturna de Marsa Alam en minibús por la carretera de Galala. En Guiza visitará el ${m.es} con guía de habla inglesa, después las pirámides y la Esfinge, con almuerzo bufé antes del regreso.`,
    ],
  });
};
const enquiry = (k: string, v: Record<Lc, [string, string]>) =>
  gen(Object.fromEntries(LOC.map((l) => [l, () => [P(k)[l], v[l][0], v[l][1]] as T])) as Record<Lc, () => T>);

export const EXCURSIONS: CatalogEntry[] = [
  // ── Hurghada ──
  ex({
    code: "EXC-HRG-01",
    slug: "hurghada-cleopatra-bath-and-massage",
    destination: "hurghada",
    categories: RELAX,
    hours: 3,
    stops: [],
    included: SPA_IN,
    excluded: [],
    source: `${B}hurghada-cleopatra-massage-plus`,
    text: spa({
      en: "Cleopatra Bath",
      ar: "حمام كليوباترا",
      ru: "Ванна Клеопатры",
      it: "Bagno di Cleopatra",
      de: "Kleopatra-Bad",
      zh: "埃及艳后浴",
      es: "Baño de Cleopatra",
    }),
  }),
  ex({
    code: "EXC-HRG-02",
    slug: "hurghada-moroccan-bath-and-massage",
    destination: "hurghada",
    categories: RELAX,
    hours: 3,
    stops: [],
    included: SPA_IN,
    excluded: [],
    source: `${B}hurghada-moroccan-bath-massage`,
    text: spa({
      en: "Moroccan Bath",
      ar: "الحمام المغربي",
      ru: "Марокканская баня",
      it: "Hammam marocchino",
      de: "Marokkanisches Bad",
      zh: "摩洛哥浴",
      es: "Baño marroquí",
    }),
  }),
  ex({
    code: "EXC-HRG-03",
    slug: "hurghada-turkish-bath-and-massage",
    destination: "hurghada",
    categories: RELAX,
    hours: 3,
    stops: [],
    included: SPA_IN,
    excluded: [],
    source: `${B}hurghada-turkish-bath-massage`,
    text: spa({
      en: "Turkish Bath",
      ar: "الحمام التركي",
      ru: "Турецкая баня",
      it: "Bagno turco",
      de: "Türkisches Bad",
      zh: "土耳其浴",
      es: "Baño turco",
    }),
  }),
  ex({
    code: "EXC-HRG-04",
    slug: "hurghada-parasailing",
    destination: "hurghada",
    categories: SEA,
    hours: 2,
    stops: [],
    included: ["harness"],
    excluded: [],
    source: `${B}hurghada-coastal-parasailing`,
    text: raw(
      [
        "Parasailing in Hurghada",
        "Fly above the coast behind a speedboat, alone or in pairs.",
        "Strapped into a harness and life jacket, you lift off from the boat and float high above the turquoise water with wide views of the coast. Flights go ahead only when wind and sea allow.",
      ],
      [
        "الباراشوت البحري في الغردقة",
        "حلّق فوق الساحل خلف قارب سريع بمفردك أو مع شخص آخر.",
        "بعد ارتداء الحزام وسترة النجاة ترتفع من القارب وتحلق فوق المياه الفيروزية مع إطلالة واسعة على الساحل. تُنفذ الرحلة فقط عندما تسمح الرياح وحالة البحر.",
      ],
      [
        "Парасейлинг в Хургаде",
        "Полёт над побережьем за катером — одному или вдвоём.",
        "В страховочной системе и спасательном жилете вы поднимаетесь с катера и парите над бирюзовой водой с широким видом на берег. Полёты проводятся только при подходящем ветре и море.",
      ],
      [
        "Parasailing a Hurghada",
        "Volate sopra la costa trainati da un motoscafo, da soli o in coppia.",
        "Con imbracatura e giubbotto vi alzate dalla barca e fluttuate sull'acqua turchese con ampia vista sulla costa. Si vola solo se vento e mare lo permettono.",
      ],
      [
        "Parasailing in Hurghada",
        "Hinter dem Schnellboot über die Küste fliegen, allein oder zu zweit.",
        "Mit Gurt und Schwimmweste heben Sie vom Boot ab und schweben hoch über dem türkisfarbenen Wasser mit weitem Blick auf die Küste. Geflogen wird nur, wenn Wind und See es erlauben.",
      ],
      [
        "赫尔格达海上拖曳伞",
        "由快艇牵引在海岸上空飞翔，可单人或双人。",
        "系好安全带、穿上救生衣后从船上升空，在碧绿海面上空俯瞰海岸。仅在风浪条件允许时进行。",
      ],
      [
        "Parasailing en Hurgada",
        "Vuele sobre la costa tras una lancha, solo o en pareja.",
        "Con arnés y chaleco salvavidas despegará del barco y flotará sobre el agua turquesa con amplias vistas de la costa. Solo se vuela si el viento y el mar lo permiten.",
      ],
    ),
  }),
  ex({
    code: "EXC-HRG-05",
    slug: "hurghada-quad-safari",
    destination: "hurghada",
    categories: DESERT,
    hours: 4,
    stops: ["desert", "bedouinCamp"],
    included: ["pickup", "quadSingle", "tea", "bbq"],
    excluded: [],
    source: `${B}hurghada-desert-quad-trail`,
    text: quad(false, "hurghada"),
  }),
  ex({
    code: "EXC-HRG-06",
    slug: "hurghada-two-person-quad-safari",
    destination: "hurghada",
    categories: DESERT,
    hours: 4,
    stops: ["desert", "bedouinCamp"],
    included: ["pickup", "quadShared", "tea", "bbq"],
    excluded: [],
    source: `${B}hurghada-two-person-desert-quad`,
    text: quad(true, "hurghada"),
  }),
  ex({
    code: "EXC-HRG-07",
    slug: "hurghada-dolphin-show",
    destination: "hurghada",
    categories: RELAX,
    hours: 2,
    stops: [],
    included: [],
    excluded: [],
    source: `${B}hurghada-dolphin-viewing-enquiry`,
    text: raw(
      [
        "Dolphin Show in Hurghada",
        "An easy family outing to watch a dolphin and seal show.",
        "A short visit to a dolphinarium in Hurghada where trained dolphins and seals perform for the audience. This is a show in a venue, not a trip to see wild dolphins at sea.",
      ],
      [
        "عرض الدلافين في الغردقة",
        "نزهة عائلية سهلة لمشاهدة عرض الدلافين وأسود البحر.",
        "زيارة قصيرة لدولفيناريوم في الغردقة حيث تقدم الدلافين وأسود البحر المدربة عروضها. هذا عرض داخل مكان مخصص وليس رحلة لمشاهدة الدلافين البرية في البحر.",
      ],
      [
        "Шоу дельфинов в Хургаде",
        "Лёгкая семейная поездка на шоу дельфинов и морских котиков.",
        "Короткое посещение дельфинария в Хургаде, где выступают дрессированные дельфины и котики. Это шоу в дельфинарии, а не поездка к диким дельфинам в море.",
      ],
      [
        "Spettacolo dei delfini a Hurghada",
        "Un'uscita facile per famiglie con delfini e foche.",
        "Breve visita a un delfinario di Hurghada con esibizioni di delfini e foche addestrati. Si tratta di uno spettacolo, non di un'uscita per vedere delfini selvatici in mare.",
      ],
      [
        "Delfinshow in Hurghada",
        "Ein einfacher Familienausflug zur Delfin- und Robbenshow.",
        "Kurzer Besuch eines Delfinariums in Hurghada mit trainierten Delfinen und Robben. Es handelt sich um eine Show, nicht um einen Ausflug zu wilden Delfinen auf dem Meer.",
      ],
      [
        "赫尔格达海豚表演",
        "轻松的家庭出游，观看海豚和海豹表演。",
        "短暂参观赫尔格达海豚馆，观看训练有素的海豚和海豹表演。这是场馆表演，并非出海观赏野生海豚。",
      ],
      [
        "Espectáculo de delfines en Hurgada",
        "Una salida familiar sencilla para ver delfines y focas.",
        "Breve visita a un delfinario de Hurgada con actuaciones de delfines y focas adiestrados. Es un espectáculo en un recinto, no una salida para ver delfines salvajes en el mar.",
      ],
    ),
  }),
  ex({
    code: "EXC-HRG-08",
    slug: "hurghada-glass-bottom-boat",
    destination: "hurghada",
    categories: SEA,
    hours: 3,
    stops: [],
    included: ["windows", "snorkelStop"],
    excluded: [],
    source: `${B}hurghada-glass-bottom-sea-scope`,
    text: glass("hurghada"),
  }),
  ex({
    code: "EXC-HRG-09",
    slug: "hurghada-grand-aquarium",
    destination: "hurghada",
    categories: RELAX,
    hours: 3,
    stops: ["aquarium"],
    included: [],
    excluded: [],
    source: `${B}hurghada-great-aquarium`,
    text: raw(
      [
        "Hurghada Grand Aquarium",
        "Red Sea life, reptiles and a fossil museum under one roof.",
        "Walk through large tanks of Red Sea fish, a terrarium and a small zoo, then visit the fossil museum with the skeleton of a great marine animal. A calm half-day for families.",
      ],
      [
        "أكواريوم الغردقة الكبير",
        "حياة البحر الأحمر والزواحف ومتحف الحفريات تحت سقف واحد.",
        "تجول بين أحواض كبيرة لأسماك البحر الأحمر وقسم للزواحف وحديقة حيوان صغيرة، ثم زر متحف الحفريات بهيكل حيوان بحري ضخم. نصف يوم هادئ للعائلات.",
      ],
      [
        "Большой аквариум Хургады",
        "Обитатели Красного моря, рептилии и музей окаменелостей.",
        "Большие аквариумы с рыбами Красного моря, террариум и маленький зоопарк, а затем музей окаменелостей со скелетом крупного морского животного. Спокойные полдня для семьи.",
      ],
      [
        "Grande Acquario di Hurghada",
        "Vita del Mar Rosso, rettili e museo dei fossili in un unico luogo.",
        "Grandi vasche con i pesci del Mar Rosso, un terrario e un piccolo zoo, poi il museo dei fossili con lo scheletro di un grande animale marino. Mezza giornata tranquilla per famiglie.",
      ],
      [
        "Großes Aquarium Hurghada",
        "Rotes-Meer-Bewohner, Reptilien und ein Fossilienmuseum.",
        "Große Becken mit Fischen des Roten Meeres, ein Terrarium und ein kleiner Zoo, dazu das Fossilienmuseum mit dem Skelett eines großen Meerestiers. Ein ruhiger halber Tag für Familien.",
      ],
      [
        "赫尔格达大水族馆",
        "红海生物、爬行动物与化石博物馆汇聚一处。",
        "参观红海鱼类大水箱、爬行馆和小型动物园，再到化石博物馆看大型海洋动物骨架。适合家庭的轻松半日游。",
      ],
      [
        "Gran Acuario de Hurgada",
        "Vida del mar Rojo, reptiles y un museo de fósiles.",
        "Recorra grandes tanques con peces del mar Rojo, un terrario y un pequeño zoo, y visite el museo de fósiles con el esqueleto de un gran animal marino. Medio día tranquilo en familia.",
      ],
    ),
  }),
  ex({
    code: "EXC-HRG-10",
    slug: "hurghada-introductory-diving",
    destination: "hurghada",
    categories: SEA,
    hours: 8,
    stops: [],
    included: ["pickup", "dives", "buffet", "softDrinks"],
    excluded: [],
    source: `${B}hurghada-introductory-diving`,
    text: raw(
      [
        "Introductory Diving by Boat",
        "Two first dives with an instructor, no licence needed.",
        "After a safety briefing on board, your instructor takes you on a first dive at a shallow reef. Lunch and a rest follow before a second dive at another site, then the boat returns to port.",
      ],
      [
        "غوص تمهيدي بالقارب",
        "غطستان أوليان مع مدرب دون حاجة إلى رخصة.",
        "بعد شرح السلامة على متن القارب يصحبك المدرب في أول غطسة عند شعاب ضحلة. ثم غداء واستراحة قبل غطسة ثانية في موقع آخر والعودة إلى الميناء.",
      ],
      [
        "Ознакомительный дайвинг с яхты",
        "Два первых погружения с инструктором, без сертификата.",
        "После инструктажа на борту инструктор проведёт первое погружение на мелком рифе. Затем обед и отдых, второе погружение на другом месте и возвращение в порт.",
      ],
      [
        "Immersioni di prova in barca",
        "Due prime immersioni con istruttore, senza brevetto.",
        "Dopo il briefing a bordo l'istruttore vi accompagna nella prima immersione su una barriera poco profonda. Pranzo e pausa, poi una seconda immersione in un altro sito e rientro in porto.",
      ],
      [
        "Schnuppertauchen vom Boot",
        "Zwei erste Tauchgänge mit Tauchlehrer, ohne Brevet.",
        "Nach der Sicherheitseinweisung an Bord führt Sie der Tauchlehrer zum ersten Tauchgang an einem flachen Riff. Nach Mittagessen und Pause folgt ein zweiter Tauchgang an anderer Stelle, dann geht es zurück in den Hafen.",
      ],
      [
        "乘船体验潜水",
        "教练陪同完成两次初次潜水，无需证书。",
        "在船上进行安全讲解后，教练带您在浅礁完成第一次潜水。午餐休息后到另一处潜点进行第二次潜水，然后返港。",
      ],
      [
        "Bautismo de buceo en barco",
        "Dos primeras inmersiones con instructor, sin titulación.",
        "Tras la charla de seguridad a bordo, el instructor le acompaña en una primera inmersión en un arrecife poco profundo. Almuerzo y descanso, una segunda inmersión en otro punto y regreso a puerto.",
      ],
    ),
  }),
  ex({
    code: "EXC-HRG-11",
    slug: "hurghada-mini-egypt-park",
    destination: "hurghada",
    categories: [...H, ...RELAX],
    hours: 3,
    stops: ["miniPark"],
    included: [],
    excluded: [],
    source: `${B}hurghada-mini-park-egypt`,
    text: raw(
      [
        "Mini Egypt Park",
        "All of Egypt's landmarks in miniature, in one walk.",
        "Stroll among more than 55 scale models of Egyptian monuments, from Giza and Abu Simbel to the library of Alexandria and the sights of Cairo and Aswan. A fun way to see the whole country before you travel it.",
      ],
      [
        "حديقة ميني إيجيبت",
        "معالم مصر كلها مصغّرة في جولة واحدة.",
        "تجول بين أكثر من 55 نموذجًا مصغرًا للآثار المصرية، من الجيزة وأبو سمبل إلى مكتبة الإسكندرية ومعالم القاهرة وأسوان. طريقة ممتعة لرؤية البلد كله قبل السفر فيه.",
      ],
      [
        "Парк «Мини-Египет»",
        "Все достопримечательности Египта в миниатюре за одну прогулку.",
        "Более 55 макетов египетских памятников — от Гизы и Абу-Симбела до Александрийской библиотеки, Каира и Асуана. Весёлый способ увидеть всю страну перед путешествием.",
      ],
      [
        "Parco Mini Egitto",
        "Tutti i monumenti d'Egitto in miniatura in una passeggiata.",
        "Passeggiate tra oltre 55 modellini dei monumenti egizi, da Giza e Abu Simbel alla biblioteca di Alessandria, al Cairo e ad Assuan. Un modo divertente per vedere tutto il Paese prima di viaggiarlo.",
      ],
      [
        "Mini-Ägypten-Park",
        "Ägyptens Wahrzeichen im Kleinformat auf einem Spaziergang.",
        "Spazieren Sie zwischen über 55 Modellen ägyptischer Monumente, von Gizeh und Abu Simbel bis zur Bibliothek von Alexandria, Kairo und Assuan. Ein unterhaltsamer Überblick über das ganze Land.",
      ],
      [
        "迷你埃及公园",
        "一次漫步看遍埃及名胜的微缩模型。",
        "漫步于55座以上的埃及古迹模型之间，从吉萨、阿布辛贝到亚历山大图书馆以及开罗和阿斯旺的景点。出发前纵览全国的有趣方式。",
      ],
      [
        "Parque Mini Egipto",
        "Todos los monumentos de Egipto en miniatura en un paseo.",
        "Pasee entre más de 55 maquetas de monumentos egipcios, de Guiza y Abu Simbel a la biblioteca de Alejandría, El Cairo y Asuán. Una forma divertida de ver todo el país antes de recorrerlo.",
      ],
    ),
  }),
  ex({
    code: "EXC-HRG-12",
    slug: "hurghada-nefertari-semi-submarine",
    destination: "hurghada",
    categories: SEA,
    hours: 5,
    stops: ["makadi"],
    included: ["windows", "guidedSnorkel", "meal"],
    excluded: [],
    source: `${B}hurghada-nefertari-boat`,
    text: nefertari("makadi", "hurghada"),
  }),
  ex({
    code: "EXC-HRG-13",
    slug: "hurghada-orange-bay-island",
    destination: "hurghada",
    categories: SEA,
    hours: 8,
    stops: ["orangeBay"],
    included: ["pickup", "islandFee", "boatLunch", "twoSnorkel"],
    excluded: [],
    source: `${B}hurghada-orange-bay-island-snorkeling`,
    text: island("orangeBay"),
  }),
  ex({
    code: "EXC-HRG-14",
    slug: "hurghada-hula-hula-island",
    destination: "hurghada",
    categories: SEA,
    hours: 8,
    stops: ["hulaHula"],
    included: ["pickup", "boatLunch", "twoSnorkel"],
    excluded: [],
    source: `${B}hurghada-hula-hula-island`,
    text: island("hulaHula"),
  }),
  ex({
    code: "EXC-HRG-15",
    slug: "hurghada-paradise-island",
    destination: "hurghada",
    categories: SEA,
    hours: 8,
    stops: ["paradise"],
    included: ["pickup", "boatLunch", "twoSnorkel"],
    excluded: [],
    source: `${B}hurghada-paradise-island`,
    text: island("paradise"),
  }),
  ex({
    code: "EXC-HRG-16",
    slug: "hurghada-orange-bay-and-hula-hula",
    destination: "hurghada",
    categories: SEA,
    hours: 8,
    stops: ["orangeBay", "hulaHula"],
    included: ["pickup", "boatLunch", "snorkelStop"],
    excluded: [],
    source: `${B}hurghada-orange-hula-hula-combination`,
    text: raw(
      [
        "Orange Bay & Hula Hula in One Day",
        "Two island beaches and an hour of snorkelling in between.",
        "Start on the white sand of Orange Bay, snorkel a reef for about an hour, and have lunch on board on the way to Hula Hula island for a second beach stop.",
      ],
      [
        "أورانج باي وهولا هولا في يوم واحد",
        "شاطئا جزيرتين وساعة غطس بينهما.",
        "ابدأ على رمال أورانج باي البيضاء، واغطس عند الشعاب نحو ساعة، وتناول الغداء على متن القارب في الطريق إلى جزيرة هولا هولا للتوقف الثاني.",
      ],
      [
        "Оранж-Бэй и Хула-Хула за один день",
        "Два островных пляжа и час снорклинга между ними.",
        "Начните на белом песке Оранж-Бэй, около часа снорклинга на рифе, обед на борту — и второй пляж на острове Хула-Хула.",
      ],
      [
        "Orange Bay e Hula Hula in un giorno",
        "Due spiagge su isole e un'ora di snorkeling in mezzo.",
        "Si comincia sulla sabbia bianca di Orange Bay, circa un'ora di snorkeling sulla barriera e pranzo a bordo verso l'isola di Hula Hula per la seconda sosta in spiaggia.",
      ],
      [
        "Orange Bay und Hula Hula an einem Tag",
        "Zwei Inselstrände und eine Stunde Schnorcheln dazwischen.",
        "Zuerst der weiße Sand von Orange Bay, dann etwa eine Stunde Schnorcheln am Riff und Mittagessen an Bord auf dem Weg zur Insel Hula Hula für den zweiten Strandstopp.",
      ],
      [
        "一天畅游橙湾与呼啦呼啦岛",
        "两座岛屿海滩，中途浮潜一小时。",
        "先在橙湾白沙滩停留，再浮潜约一小时，在前往呼啦呼啦岛的途中享用船上午餐，并在第二处海滩停留。",
      ],
      [
        "Orange Bay y Hula Hula en un día",
        "Dos playas de isla y una hora de snorkel entre ambas.",
        "Empiece en la arena blanca de Orange Bay, haga snorkel cerca de una hora y almuerce a bordo camino de la isla Hula Hula para la segunda parada en la playa.",
      ],
    ),
  }),
  ex({
    code: "EXC-HRG-17",
    slug: "hurghada-private-speedboat",
    destination: "hurghada",
    categories: SEA,
    hours: 4,
    perGroup: true,
    stops: ["orangeBay", "hulaHula"],
    included: ["pickup", "privateBoat", "snorkelStop"],
    excluded: [],
    source: `${B}hurghada-private-boat-coastal-day`,
    text: raw(
      [
        "Private Speedboat Island Trip",
        "Your own boat for 2 to 5 people, an island of your choice and a reef stop.",
        "Choose Orange Bay or Hula Hula for about an hour ashore, then stop at a reef to snorkel before heading back. About three hours at sea at your own pace. Price per boat.",
      ],
      [
        "رحلة جزيرة بقارب سريع خاص",
        "قاربك الخاص من 2 إلى 5 أشخاص وجزيرة من اختيارك ومحطة غطس.",
        "اختر أورانج باي أو هولا هولا لنحو ساعة على الشاطئ، ثم توقف عند الشعاب للغطس قبل العودة. نحو ثلاث ساعات في البحر على راحتك. السعر للقارب.",
      ],
      [
        "Частный катер к острову",
        "Свой катер на 2–5 человек, остров на выбор и остановка на рифе.",
        "Выберите Оранж-Бэй или Хула-Хула — около часа на берегу, затем снорклинг на рифе и возвращение. Около трёх часов в море в своём ритме. Цена за катер.",
      ],
      [
        "Isola in motoscafo privato",
        "La vostra barca per 2–5 persone, un'isola a scelta e una sosta sulla barriera.",
        "Scegliete Orange Bay o Hula Hula per circa un'ora a terra, poi snorkeling sulla barriera e rientro. Circa tre ore in mare al vostro ritmo. Prezzo per barca.",
      ],
      [
        "Inseltour im privaten Schnellboot",
        "Ihr eigenes Boot für 2 bis 5 Personen, Insel nach Wahl und Riffstopp.",
        "Wählen Sie Orange Bay oder Hula Hula für etwa eine Stunde an Land, danach Schnorcheln am Riff und Rückfahrt. Rund drei Stunden auf See in Ihrem Tempo. Preis pro Boot.",
      ],
      [
        "私人快艇海岛游",
        "2至5人专属快艇，自选海岛并停靠珊瑚礁。",
        "可选橙湾或呼啦呼啦岛，上岸约一小时，再在珊瑚礁浮潜后返回。约三小时海上时光，节奏自由。价格按船计。",
      ],
      [
        "Isla en lancha privada",
        "Su propia lancha para 2 a 5 personas, isla a elegir y parada en el arrecife.",
        "Elija Orange Bay o Hula Hula para pasar una hora en tierra y haga snorkel en un arrecife antes de volver. Unas tres horas en el mar a su ritmo. Precio por lancha.",
      ],
    ),
  }),
  ex({
    code: "EXC-HRG-18",
    slug: "hurghada-horse-riding-desert-and-sea",
    destination: "hurghada",
    categories: DESERT,
    hours: 3,
    stops: ["desert"],
    included: ["pickup", "riding"],
    excluded: [],
    source: `${B}hurghada-responsible-horse-riding`,
    text: raw(
      [
        "Horse Riding, Desert & Sea",
        "About two hours in the saddle, from desert tracks to the shore.",
        "Meet your horse at the stable for a short lesson and the right equipment. The ride follows desert tracks before reaching the coast, with an instructor beside you the whole way. Suitable for beginners.",
      ],
      [
        "ركوب الخيل بين الصحراء والبحر",
        "نحو ساعتين على ظهر الخيل من دروب الصحراء إلى الشاطئ.",
        "تعرّف إلى حصانك في الإسطبل مع درس قصير والمعدات المناسبة. يسير الركوب في دروب الصحراء قبل الوصول إلى الساحل، والمدرب بجانبك طوال الطريق. مناسب للمبتدئين.",
      ],
      [
        "Конная прогулка: пустыня и море",
        "Около двух часов в седле — от пустыни до берега.",
        "В конюшне вы познакомитесь с лошадью, получите короткий урок и снаряжение. Маршрут идёт по пустыне и выходит к морю, инструктор всё время рядом. Подходит новичкам.",
      ],
      [
        "Passeggiata a cavallo tra deserto e mare",
        "Circa due ore in sella, dalle piste del deserto alla riva.",
        "Alla scuderia una breve lezione e l'attrezzatura giusta. Il percorso segue le piste del deserto fino alla costa, con l'istruttore sempre al vostro fianco. Adatto ai principianti.",
      ],
      [
        "Ausritt zwischen Wüste und Meer",
        "Rund zwei Stunden im Sattel, von Wüstenpisten bis ans Ufer.",
        "Im Stall gibt es eine kurze Einweisung und die passende Ausrüstung. Der Ritt führt über Wüstenpisten bis an die Küste, der Reitlehrer ist immer dabei. Auch für Anfänger.",
      ],
      [
        "沙漠与海边骑马",
        "约两小时骑行，从沙漠小径到海岸。",
        "在马厩进行简短教学并配备装备。沿沙漠小径骑行至海边，教练全程陪同。适合初学者。",
      ],
      [
        "Paseo a caballo entre desierto y mar",
        "Unas dos horas a caballo, de las pistas del desierto a la orilla.",
        "En el establo recibirá una breve lección y el equipo adecuado. La ruta recorre el desierto hasta la costa, con el instructor siempre a su lado. Apto para principiantes.",
      ],
    ),
  }),
  ex({
    code: "EXC-HRG-19",
    slug: "hurghada-city-tour",
    destination: "hurghada",
    categories: H,
    hours: 4,
    stops: ["hurghadaTown", "marina"],
    included: ["englishGuide"],
    excluded: [],
    source: `${B}hurghada-city-discovery`,
    text: raw(
      [
        "Hurghada City Tour",
        "Markets, a mosque, a Coptic church and the marina.",
        "Discover the everyday side of Hurghada with a guide: the fruit and fish markets of the old town, the city's largest mosque and St Shenouda Coptic Church, then the new marina, with time left for shopping.",
      ],
      [
        "جولة في مدينة الغردقة",
        "أسواق ومسجد وكنيسة قبطية والمارينا.",
        "اكتشف الوجه اليومي للغردقة مع مرشد: أسواق الفاكهة والسمك في المدينة القديمة، وأكبر مساجدها، وكنيسة الأنبا شنودة القبطية، ثم المارينا الجديدة مع وقت للتسوق.",
      ],
      [
        "Обзорная экскурсия по Хургаде",
        "Рынки, мечеть, коптская церковь и марина.",
        "Повседневная Хургада с гидом: фруктовый и рыбный рынки старого города, крупнейшая мечеть и коптская церковь Святого Шенуды, затем новая марина и время для покупок.",
      ],
      [
        "Tour della città di Hurghada",
        "Mercati, una moschea, una chiesa copta e la marina.",
        "Scoprite la Hurghada di tutti i giorni con una guida: i mercati di frutta e pesce della città vecchia, la moschea più grande e la chiesa copta di San Shenouda, poi la nuova marina con tempo per lo shopping.",
      ],
      [
        "Stadtrundfahrt Hurghada",
        "Märkte, Moschee, koptische Kirche und Marina.",
        "Entdecken Sie mit Reiseleiter den Alltag Hurghadas: Obst- und Fischmarkt der Altstadt, die größte Moschee und die koptische St.-Schenuda-Kirche, dann die neue Marina mit Zeit zum Einkaufen.",
      ],
      [
        "赫尔格达城市游",
        "集市、清真寺、科普特教堂与码头。",
        "随导游探索赫尔格达日常：老城的水果与鱼市、城中最大的清真寺和圣谢努达科普特教堂，再到新码头，并留有购物时间。",
      ],
      [
        "Visita de la ciudad de Hurgada",
        "Mercados, una mezquita, una iglesia copta y el puerto deportivo.",
        "Descubra la Hurgada cotidiana con un guía: los mercados de fruta y pescado del casco antiguo, la mayor mezquita y la iglesia copta de San Shenuda, y luego el nuevo puerto deportivo, con tiempo para compras.",
      ],
    ),
  }),
  ex({
    code: "EXC-HRG-20",
    slug: "hurghada-dolphin-house-snorkelling",
    destination: "hurghada",
    categories: SEA,
    hours: 8,
    stops: ["dolphinHouse"],
    included: ["pickup", "boatLunch", "twoSnorkel"],
    excluded: [],
    source: `${B}hurghada-dolphin-house-observation`,
    text: dolphins("dolphinHouse", "hurghada"),
  }),
  ex({
    code: "EXC-HRG-21",
    slug: "hurghada-quad-buggy-and-jeep-safari",
    destination: "hurghada",
    categories: DESERT,
    hours: 7,
    stops: ["desert", "bedouinCamp"],
    included: ["pickup", "camel", "tea", "bbq"],
    excluded: [],
    source: `${B}hurghada-quad-buggy-jeep-safari`,
    text: raw(
      [
        "Super Safari: Quad, Buggy & Jeep",
        "Quad, dune buggy, jeep and camel in one desert afternoon.",
        "Ride a quad for about 40 minutes and a buggy for 15, then continue by jeep to a Bedouin village for tea, bread and a short camel ride. The day ends with a barbecue dinner and an evening show.",
      ],
      [
        "سوبر سفاري: دراجة رباعية وبجي وجيب",
        "دراجة رباعية وبجي وجيب وجمل في بعد ظهر واحد في الصحراء.",
        "قُد الدراجة الرباعية نحو 40 دقيقة والبجي 15 دقيقة، ثم تابع بالجيب إلى قرية بدوية لتناول الشاي والخبز وركوب الجمل قليلًا. ويختتم اليوم بعشاء مشويات وعرض مسائي.",
      ],
      [
        "Супер-сафари: квадроцикл, багги и джип",
        "Квадроцикл, багги, джип и верблюд за один вечер в пустыне.",
        "Около 40 минут на квадроцикле и 15 на багги, затем на джипе в бедуинскую деревню: чай, лепёшки и короткая прогулка на верблюде. В завершение ужин барбекю и вечернее шоу.",
      ],
      [
        "Super safari: quad, buggy e jeep",
        "Quad, buggy, jeep e cammello in un pomeriggio nel deserto.",
        "Circa 40 minuti in quad e 15 in buggy, poi in jeep fino a un villaggio beduino per tè, pane e un breve giro in cammello. Si chiude con cena barbecue e spettacolo serale.",
      ],
      [
        "Super-Safari: Quad, Buggy und Jeep",
        "Quad, Buggy, Jeep und Kamel an einem Wüstennachmittag.",
        "Etwa 40 Minuten Quad und 15 Minuten Buggy, dann mit dem Jeep zum Beduinendorf mit Tee, Brot und kurzem Kamelritt. Zum Abschluss Grillabendessen und Abendshow.",
      ],
      [
        "超级沙漠游：四驱摩托、沙地车与吉普",
        "一个下午体验四驱摩托、沙地车、吉普和骆驼。",
        "骑四驱摩托约40分钟、沙地车15分钟，再乘吉普前往贝都因村品茶吃面饼并短暂骑骆驼。最后享用烧烤晚餐和晚间表演。",
      ],
      [
        "Súper safari: quad, buggy y jeep",
        "Quad, buggy, jeep y camello en una tarde en el desierto.",
        "Unos 40 minutos en quad y 15 en buggy; después, en jeep hasta una aldea beduina con té, pan y un breve paseo en camello. Termina con cena barbacoa y espectáculo nocturno.",
      ],
    ),
  }),
  ex({
    code: "EXC-HRG-22",
    slug: "hurghada-reef-snorkelling",
    destination: "hurghada",
    categories: SEA,
    stops: [],
    included: [],
    excluded: [],
    source: `${B}hurghada-red-sea-reef-snorkeling`,
    text: raw(
      [
        "Hurghada Reef Snorkelling",
        "A boat trip focused on Hurghada's coral reefs.",
        "Spend time in the water over the shallow coral reefs off Hurghada, watching reef fish without touching or disturbing them. Ask us for the day's route and timings.",
      ],
      [
        "الغطس السطحي عند شعاب الغردقة",
        "رحلة بالقارب تركز على الشعاب المرجانية في الغردقة.",
        "اقضِ وقتًا في الماء فوق الشعاب الضحلة قبالة الغردقة وشاهد أسماك الشعاب دون لمسها أو إزعاجها. اسألنا عن مسار اليوم ومواعيده.",
      ],
      [
        "Снорклинг на рифах Хургады",
        "Морская прогулка, посвящённая коралловым рифам Хургады.",
        "Время в воде над мелкими коралловыми рифами у Хургады — наблюдайте за рыбами, не трогая их. Маршрут и время уточняйте у нас.",
      ],
      [
        "Snorkeling sulle barriere di Hurghada",
        "Una gita in barca dedicata alle barriere coralline di Hurghada.",
        "Tempo in acqua sopra le barriere coralline poco profonde di Hurghada, osservando i pesci senza toccarli né disturbarli. Chiedeteci percorso e orari del giorno.",
      ],
      [
        "Riffschnorcheln in Hurghada",
        "Ein Bootsausflug zu den Korallenriffen von Hurghada.",
        "Verbringen Sie Zeit im Wasser über den flachen Korallenriffen vor Hurghada und beobachten Sie die Fische, ohne sie zu berühren oder zu stören. Route und Zeiten erfahren Sie auf Anfrage.",
      ],
      [
        "赫尔格达珊瑚礁浮潜",
        "以赫尔格达珊瑚礁为重点的乘船游。",
        "在赫尔格达近海浅礁区浮潜，观赏礁鱼，不触碰、不打扰。当天路线与时间请咨询我们。",
      ],
      [
        "Snorkel en los arrecifes de Hurgada",
        "Una salida en barco centrada en los arrecifes de Hurgada.",
        "Pase tiempo en el agua sobre los arrecifes poco profundos de Hurgada, observando los peces sin tocarlos ni molestarlos. Consúltenos la ruta y los horarios del día.",
      ],
    ),
  }),
  // ── Sharm el Sheikh ──
  ex({
    code: "EXC-SSH-01",
    slug: "sharm-ras-mohammed-boat-day",
    destination: "sharm-el-sheikh",
    categories: SEA,
    stops: ["rasMohammed"],
    included: [],
    excluded: [],
    source: `${B}sharm-ras-mohammed-reef-boat-day`,
    text: enquiry("rasMohammed", {
      en: [
        "A boat day among the protected reefs of southern Sinai.",
        "Cruise past the cliffs and reefs of Ras Mohammed National Park and snorkel in clear water rich with coral. Ask us for the day's route.",
      ],
      ar: [
        "يوم بالقارب بين الشعاب المحمية في جنوب سيناء.",
        "أبحر بمحاذاة منحدرات وشعاب محمية رأس محمد واغطس في مياه صافية غنية بالمرجان. اسألنا عن مسار اليوم.",
      ],
      ru: [
        "День на яхте среди охраняемых рифов Южного Синая.",
        "Вдоль скал и рифов национального парка Рас-Мохаммед со снорклингом в прозрачной воде среди кораллов. Маршрут уточняйте у нас.",
      ],
      it: [
        "Una giornata in barca tra le barriere protette del Sinai meridionale.",
        "Navigazione lungo scogliere e barriere del Parco di Ras Mohammed con snorkeling in acque limpide ricche di coralli. Chiedeteci il percorso del giorno.",
      ],
      de: [
        "Ein Bootstag zwischen den geschützten Riffen des Südsinai.",
        "Vorbei an Klippen und Riffen des Nationalparks Ras Mohammed mit Schnorcheln in klarem, korallenreichem Wasser. Route auf Anfrage.",
      ],
      zh: [
        "在南西奈受保护的珊瑚礁间乘船一日游。",
        "沿穆罕默德角国家公园的悬崖与珊瑚礁航行，在清澈海水中浮潜赏珊瑚。当天路线请咨询我们。",
      ],
      es: [
        "Un día en barco entre los arrecifes protegidos del sur del Sinaí.",
        "Navegue junto a los acantilados y arrecifes del parque de Ras Mohammed y haga snorkel en aguas claras llenas de coral. Consúltenos la ruta del día.",
      ],
    }),
  }),
  ex({
    code: "EXC-SSH-02",
    slug: "sharm-sinai-quad-safari",
    destination: "sharm-el-sheikh",
    categories: DESERT,
    stops: ["sinaiDesert"],
    included: [],
    excluded: [],
    source: `${B}sharm-sinai-desert-quad-trail`,
    text: enquiry("sinaiDesert", {
      en: [
        "A paced quad ride through the rocky Sinai desert.",
        "Ride a quad through the mountains and wadis near Sharm el Sheikh, with stops to take in the landscape. Ask us for timings and options.",
      ],
      ar: [
        "جولة بالدراجة الرباعية بإيقاع هادئ في صحراء سيناء الصخرية.",
        "قُد دراجة رباعية بين جبال ووديان قرب شرم الشيخ مع توقفات للاستمتاع بالمنظر. اسألنا عن المواعيد والخيارات.",
      ],
      ru: [
        "Спокойная поездка на квадроцикле по скалистой Синайской пустыне.",
        "Квадроцикл среди гор и вади у Шарм-эль-Шейха с остановками полюбоваться пейзажем. Время и варианты уточняйте у нас.",
      ],
      it: [
        "Un giro in quad senza fretta nel deserto roccioso del Sinai.",
        "In quad tra montagne e wadi vicino a Sharm el Sheikh, con soste per godersi il paesaggio. Chiedeteci orari e opzioni.",
      ],
      de: [
        "Eine ruhige Quadtour durch die felsige Sinai-Wüste.",
        "Mit dem Quad durch Berge und Wadis bei Scharm El-Scheich, mit Stopps für die Landschaft. Zeiten und Optionen auf Anfrage.",
      ],
      zh: [
        "从容骑四驱摩托穿越多岩的西奈沙漠。",
        "在沙姆沙伊赫附近的山岭与干谷间骑行，并停下欣赏风景。时间与选项请咨询我们。",
      ],
      es: [
        "Un paseo en quad sin prisas por el desierto rocoso del Sinaí.",
        "En quad entre montañas y uadis cerca de Sharm el Sheij, con paradas para disfrutar del paisaje. Consúltenos horarios y opciones.",
      ],
    }),
  }),
  ex({
    code: "EXC-SSH-03",
    slug: "sharm-st-catherine-monastery",
    destination: "sharm-el-sheikh",
    categories: H,
    stops: ["catherine"],
    included: [],
    excluded: [],
    source: `${B}sharm-st-catherine-monastery-sinai`,
    text: enquiry("catherine", {
      en: [
        "A day across the Sinai mountains to the ancient monastery.",
        "Drive through the high Sinai mountains to St Catherine's Monastery at the foot of Mount Sinai. Visits depend on the monastery's opening days; ask us for dates.",
      ],
      ar: [
        "يوم عبر جبال سيناء إلى الدير العريق.",
        "انطلق عبر جبال سيناء العالية إلى دير سانت كاترين عند سفح جبل موسى. تعتمد الزيارة على أيام فتح الدير؛ اسألنا عن المواعيد.",
      ],
      ru: [
        "День через Синайские горы к древнему монастырю.",
        "Дорога через высокие Синайские горы к монастырю Святой Екатерины у подножия горы Синай. Посещение зависит от дней работы монастыря — уточняйте даты.",
      ],
      it: [
        "Una giornata tra i monti del Sinai fino all'antico monastero.",
        "Attraverso le alte montagne del Sinai fino al Monastero di Santa Caterina, ai piedi del Monte Sinai. La visita dipende dai giorni di apertura: chiedeteci le date.",
      ],
      de: [
        "Ein Tag durch die Sinai-Berge zum alten Kloster.",
        "Durch das hohe Sinai-Gebirge zum Katharinenkloster am Fuß des Mosesbergs. Besuche hängen von den Öffnungstagen ab; fragen Sie nach Terminen.",
      ],
      zh: [
        "穿越西奈山区前往古老修道院的一日游。",
        "穿越西奈高山前往西奈山脚的圣凯瑟琳修道院。参观取决于修道院开放日，请咨询日期。",
      ],
      es: [
        "Un día a través de las montañas del Sinaí hasta el antiguo monasterio.",
        "Atraviese las altas montañas del Sinaí hasta el monasterio de Santa Catalina, al pie del monte Sinaí. La visita depende de los días de apertura; consúltenos las fechas.",
      ],
    }),
  }),
  ex({
    code: "EXC-SSH-04",
    slug: "sharm-tiran-island-snorkelling",
    destination: "sharm-el-sheikh",
    categories: SEA,
    stops: ["tiran"],
    included: [],
    excluded: [],
    source: `${B}sharm-tiran-strait-snorkeling`,
    text: enquiry("tiran", {
      en: [
        "Snorkel the famous reefs of the Strait of Tiran by boat.",
        "A boat trip from Sharm el Sheikh to the reefs of the Strait of Tiran, among the richest in the Red Sea. Snorkelling is from the boat; there is no landing on the island.",
      ],
      ar: [
        "اغطس عند شعاب مضيق تيران الشهيرة بالقارب.",
        "رحلة بالقارب من شرم الشيخ إلى شعاب مضيق تيران، من أغنى شعاب البحر الأحمر. يكون الغطس من القارب دون النزول إلى الجزيرة.",
      ],
      ru: [
        "Снорклинг на знаменитых рифах Тиранского пролива.",
        "Морская прогулка из Шарм-эль-Шейха к рифам Тиранского пролива, одним из богатейших в Красном море. Снорклинг с борта, высадки на остров нет.",
      ],
      it: [
        "Snorkeling in barca sulle famose barriere dello Stretto di Tiran.",
        "Gita in barca da Sharm el Sheikh alle barriere dello Stretto di Tiran, tra le più ricche del Mar Rosso. Lo snorkeling si fa dalla barca, senza sbarco sull'isola.",
      ],
      de: [
        "Schnorcheln an den berühmten Riffen der Straße von Tiran.",
        "Bootsausflug von Scharm El-Scheich zu den Riffen der Straße von Tiran, die zu den reichsten im Roten Meer zählen. Geschnorchelt wird vom Boot aus, ohne Landgang.",
      ],
      zh: [
        "乘船在著名的蒂朗海峡珊瑚礁浮潜。",
        "从沙姆沙伊赫乘船前往红海最丰富的礁区之一蒂朗海峡。从船上下水浮潜，不登岛。",
      ],
      es: [
        "Snorkel en barco en los famosos arrecifes del estrecho de Tirán.",
        "Salida en barco desde Sharm el Sheij a los arrecifes del estrecho de Tirán, de los más ricos del mar Rojo. El snorkel se hace desde el barco, sin desembarcar en la isla.",
      ],
    }),
  }),
  // ── Marsa Alam ──
  ex({
    code: "EXC-RMF-01",
    slug: "marsa-alam-abu-dabbab-bay",
    destination: "marsa-alam",
    categories: SEA,
    stops: ["abuDabbab"],
    included: [],
    excluded: [],
    source: `${B}marsa-alam-abu-dabbab-bay-snorkeling`,
    text: enquiry("abuDabbab", {
      en: [
        "A relaxed beach and snorkelling day in a sheltered bay.",
        "Swim from the shore into the calm bay of Abu Dabbab, known for sea turtles and seagrass, with beach breaks between swims. Sightings are never guaranteed.",
      ],
      ar: [
        "يوم هادئ على الشاطئ وللغطس السطحي في خليج محمي.",
        "اسبح من الشاطئ في خليج أبو دباب الهادئ المعروف بالسلاحف البحرية والأعشاب البحرية، مع استراحات على الشاطئ. المشاهدة غير مضمونة.",
      ],
      ru: [
        "Спокойный день на пляже и снорклинг в защищённой бухте.",
        "Заход с берега в тихую бухту Абу-Даббаб, известную морскими черепахами и водорослями, с отдыхом на пляже. Встречи не гарантированы.",
      ],
      it: [
        "Una giornata rilassante tra spiaggia e snorkeling in una baia riparata.",
        "Si entra in acqua dalla riva nella calma baia di Abu Dabbab, nota per tartarughe e praterie marine, con pause in spiaggia. Gli avvistamenti non sono garantiti.",
      ],
      de: [
        "Ein entspannter Strand- und Schnorcheltag in einer geschützten Bucht.",
        "Vom Ufer aus in die ruhige Bucht Abu Dabbab, bekannt für Meeresschildkröten und Seegras, mit Strandpausen. Sichtungen nicht garantiert.",
      ],
      zh: [
        "在避风海湾悠闲享受海滩与浮潜。",
        "从岸边下水，在以海龟和海草闻名的阿布达巴布湾浮潜，其间在海滩休息。不保证能看到海龟。",
      ],
      es: [
        "Un día tranquilo de playa y snorkel en una bahía resguardada.",
        "Entre al agua desde la orilla en la bahía de Abu Dabbab, conocida por sus tortugas y praderas marinas, con descansos en la playa. Los avistamientos no están garantizados.",
      ],
    }),
  }),
  ex({
    code: "EXC-RMF-02",
    slug: "marsa-alam-el-quseir-old-town",
    destination: "marsa-alam",
    categories: H,
    hours: 4,
    stops: ["quseir"],
    included: ["englishGuide"],
    excluded: [],
    source: `${B}marsa-alam-al-quseir-coastal-town`,
    text: raw(
      [
        "El Quseir Old Town from Marsa Alam",
        "An Ottoman fortress, old mosques and a historic Red Sea port.",
        "With your guide, explore the fortress of El Quseir, the town's oldest mosque and a Coptic church, then walk through the old port and local market of this historic pilgrim and trading harbour.",
      ],
      [
        "مدينة القصير القديمة من مرسى علم",
        "قلعة عثمانية ومساجد قديمة وميناء تاريخي على البحر الأحمر.",
        "استكشف مع مرشدك قلعة القصير وأقدم مساجد المدينة وكنيسة قبطية، ثم تجول في الميناء القديم والسوق المحلي لهذا المرفأ التاريخي للحجاج والتجارة.",
      ],
      [
        "Старый город Эль-Кусейр из Марса-Алама",
        "Османская крепость, старинные мечети и исторический порт.",
        "С гидом осмотрите крепость Эль-Кусейра, старейшую мечеть города и коптскую церковь, затем пройдите по старому порту и рынку этой исторической гавани паломников и торговцев.",
      ],
      [
        "El Quseir antica da Marsa Alam",
        "Una fortezza ottomana, antiche moschee e uno storico porto del Mar Rosso.",
        "Con la guida esplorate la fortezza di El Quseir, la moschea più antica e una chiesa copta, poi il porto vecchio e il mercato di questo storico scalo di pellegrini e mercanti.",
      ],
      [
        "Altstadt El-Quseir ab Marsa Alam",
        "Eine osmanische Festung, alte Moscheen und ein historischer Hafen.",
        "Mit Reiseleiter erkunden Sie die Festung von El-Quseir, die älteste Moschee und eine koptische Kirche, dann den alten Hafen und den Markt dieser historischen Pilger- und Handelsstadt.",
      ],
      [
        "马萨阿拉姆出发古赛尔老城",
        "奥斯曼要塞、古老清真寺与红海历史港口。",
        "随导游参观古赛尔要塞、城中最古老的清真寺和一座科普特教堂，再漫步于这座历史朝圣与贸易港口的老港和集市。",
      ],
      [
        "Casco antiguo de El Quseir desde Marsa Alam",
        "Una fortaleza otomana, mezquitas antiguas y un puerto histórico.",
        "Con su guía recorra la fortaleza de El Quseir, la mezquita más antigua y una iglesia copta, y pasee por el viejo puerto y el mercado de este histórico puerto de peregrinos y comerciantes.",
      ],
    ),
  }),
  ex({
    code: "EXC-RMF-03",
    slug: "marsa-alam-cairo-and-giza-by-air",
    destination: "marsa-alam",
    categories: H,
    hours: 22,
    stops: ["hurghadaAirport", "gem", "papyrus", "giza", "sphinx", "perfume"],
    included: ["pickup", "englishGuide", "lunch", "flights"],
    excluded: [],
    source: `${B}marsa-alam-cairo-giza-by-air`,
    text: raw(
      [
        "Cairo & Giza by Air from Marsa Alam",
        "Road to Hurghada, a flight to Cairo, the Grand Egyptian Museum and the pyramids.",
        "A night transfer takes you to Hurghada Airport for the flight to Cairo. Your guide shows you the Grand Egyptian Museum, a papyrus workshop and the pyramids and Sphinx of Giza, with lunch included, before you fly back and return to your hotel.",
      ],
      [
        "القاهرة والجيزة بالطائرة من مرسى علم",
        "الطريق إلى الغردقة ثم رحلة إلى القاهرة والمتحف المصري الكبير والأهرامات.",
        "تنقلك سيارة ليلًا إلى مطار الغردقة للسفر إلى القاهرة. يريك المرشد المتحف المصري الكبير وورشة البردي وأهرامات الجيزة وأبو الهول مع الغداء، ثم تعود جوًا إلى فندقك.",
      ],
      [
        "Каир и Гиза на самолёте из Марса-Алама",
        "Дорога в Хургаду, перелёт в Каир, Большой Египетский музей и пирамиды.",
        "Ночной трансфер в аэропорт Хургады и перелёт в Каир. Гид покажет Большой Египетский музей, мастерскую папируса, пирамиды и Сфинкса; обед включён. Затем обратный рейс и дорога в отель.",
      ],
      [
        "Il Cairo e Giza in aereo da Marsa Alam",
        "Strada fino a Hurghada, volo per il Cairo, Grande Museo Egizio e piramidi.",
        "Un trasferimento notturno vi porta all'aeroporto di Hurghada per il volo per il Cairo. La guida vi mostra il Grande Museo Egizio, un laboratorio di papiro, piramidi e Sfinge, pranzo incluso, prima del volo di rientro.",
      ],
      [
        "Kairo und Gizeh per Flug ab Marsa Alam",
        "Fahrt nach Hurghada, Flug nach Kairo, Großes Ägyptisches Museum und Pyramiden.",
        "Ein nächtlicher Transfer bringt Sie zum Flughafen Hurghada und weiter nach Kairo. Ihr Reiseleiter zeigt Ihnen das Große Ägyptische Museum, eine Papyruswerkstatt sowie Pyramiden und Sphinx, Mittagessen inklusive, dann Rückflug.",
      ],
      [
        "马萨阿拉姆乘飞机往返开罗与吉萨",
        "经陆路至赫尔格达，飞往开罗参观大埃及博物馆与金字塔。",
        "夜间送往赫尔格达机场飞往开罗。导游带您参观大埃及博物馆、纸莎草工坊及吉萨金字塔与狮身人面像，含午餐，随后乘机返回酒店。",
      ],
      [
        "El Cairo y Guiza en avión desde Marsa Alam",
        "Carretera a Hurgada, vuelo a El Cairo, Gran Museo Egipcio y pirámides.",
        "Un traslado nocturno le lleva al aeropuerto de Hurgada para volar a El Cairo. Su guía le muestra el Gran Museo Egipcio, un taller de papiro y las pirámides y la Esfinge, con almuerzo incluido, antes del vuelo de regreso.",
      ],
    ),
  }),
  ex({
    code: "EXC-RMF-04",
    slug: "marsa-alam-quad-and-jeep-safari",
    destination: "marsa-alam",
    categories: DESERT,
    hours: 8,
    stops: ["desert", "bedouinCamp"],
    included: ["pickup", "camel", "tea", "bbq"],
    excluded: [],
    source: `${B}marsa-alam-extended-quad-safari`,
    text: raw(
      [
        "Super Safari from Marsa Alam: Quad & Jeep",
        "Quad riding, a camel ride and a jeep journey to a Bedouin village.",
        "Ride a quad for about 45 minutes, try a short camel ride, then travel some 40 km by jeep to a Bedouin village for tea and bread. Dinner from the barbecue and an evening show close the day.",
      ],
      [
        "سوبر سفاري من مرسى علم: دراجة رباعية وجيب",
        "دراجة رباعية وركوب الجمل ورحلة بالجيب إلى قرية بدوية.",
        "قُد الدراجة الرباعية نحو 45 دقيقة، وجرّب ركوب الجمل قليلًا، ثم سافر نحو 40 كم بالجيب إلى قرية بدوية لتناول الشاي والخبز. ويختتم اليوم بعشاء مشويات وعرض مسائي.",
      ],
      [
        "Супер-сафари из Марса-Алама: квадроцикл и джип",
        "Квадроцикл, верблюд и поездка на джипе в бедуинскую деревню.",
        "Около 45 минут на квадроцикле, короткая прогулка на верблюде и около 40 км на джипе до бедуинской деревни — чай и лепёшки. Вечером ужин барбекю и шоу.",
      ],
      [
        "Super safari da Marsa Alam: quad e jeep",
        "Quad, cammello e jeep fino a un villaggio beduino.",
        "Circa 45 minuti in quad, un breve giro in cammello e circa 40 km in jeep fino a un villaggio beduino per tè e pane. Cena barbecue e spettacolo serale chiudono la giornata.",
      ],
      [
        "Super-Safari ab Marsa Alam: Quad und Jeep",
        "Quadfahren, Kamelritt und Jeepfahrt zu einem Beduinendorf.",
        "Etwa 45 Minuten Quad, ein kurzer Kamelritt und rund 40 km mit dem Jeep zu einem Beduinendorf mit Tee und Brot. Grillabendessen und Abendshow beschließen den Tag.",
      ],
      [
        "马萨阿拉姆超级沙漠游：四驱摩托与吉普",
        "四驱摩托、骑骆驼，再乘吉普前往贝都因村。",
        "骑四驱摩托约45分钟，短暂骑骆驼，再乘吉普行驶约40公里前往贝都因村品茶吃面饼。晚上有烧烤晚餐和表演。",
      ],
      [
        "Súper safari desde Marsa Alam: quad y jeep",
        "Quad, camello y jeep hasta una aldea beduina.",
        "Unos 45 minutos en quad, un breve paseo en camello y unos 40 km en jeep hasta una aldea beduina con té y pan. Cena barbacoa y espectáculo nocturno para terminar.",
      ],
    ),
  }),
  ex({
    code: "EXC-RMF-05",
    slug: "marsa-alam-giza-and-grand-egyptian-museum",
    destination: "marsa-alam",
    categories: H,
    hours: 28,
    stops: ["gem", "giza", "sphinx"],
    included: ["pickup", "englishGuide", "buffet"],
    excluded: [],
    source: `${B}marsa-alam-giza-grand-egyptian-museum`,
    text: cairoRoad(false),
  }),
  ex({
    code: "EXC-RMF-06",
    slug: "marsa-alam-giza-and-egyptian-museum-tahrir",
    destination: "marsa-alam",
    categories: H,
    hours: 28,
    stops: ["museum", "giza", "sphinx"],
    included: ["pickup", "englishGuide", "buffet"],
    excluded: [],
    source: `${B}marsa-alam-giza-tahrir-egyptian-museum`,
    text: cairoRoad(true),
  }),
  ex({
    code: "EXC-RMF-07",
    slug: "marsa-alam-glass-bottom-boat",
    destination: "marsa-alam",
    categories: SEA,
    hours: 3,
    stops: [],
    included: ["windows"],
    excluded: [],
    source: `${B}marsa-alam-glass-bottom-boat`,
    text: glass("marsa"),
  }),
  ex({
    code: "EXC-RMF-08",
    slug: "marsa-alam-qulaan-islands-hamata",
    destination: "marsa-alam",
    categories: SEA,
    hours: 10,
    stops: ["hamata"],
    included: ["pickup", "boatLunch", "snorkelStop"],
    excluded: [],
    source: `${B}marsa-alam-hamata-qulaan-islands`,
    text: raw(
      [
        "Qulaan Islands of Hamata",
        "A boat day to three sandy islands in the deep south of the Red Sea.",
        "From the port of Hamata, cruise to the Qulaan islands, small sandbanks surrounded by turquoise water and mangroves. Snorkel the reefs around them and enjoy lunch on board.",
      ],
      [
        "جزر قلعان في حماطة",
        "يوم بالقارب إلى ثلاث جزر رملية في أقصى جنوب البحر الأحمر.",
        "من ميناء حماطة أبحر إلى جزر قلعان، وهي ضفاف رملية صغيرة تحيط بها مياه فيروزية وأشجار المانجروف. اغطس عند الشعاب حولها واستمتع بالغداء على متن القارب.",
      ],
      [
        "Острова Кулаан у Хаматы",
        "День на яхте к трём песчаным островам на юге Красного моря.",
        "Из порта Хамата — к островам Кулаан, песчаным отмелям среди бирюзовой воды и мангровых зарослей. Снорклинг на рифах вокруг и обед на борту.",
      ],
      [
        "Isole Qulaan di Hamata",
        "Una giornata in barca verso tre isole di sabbia nel profondo sud del Mar Rosso.",
        "Dal porto di Hamata si naviga verso le isole Qulaan, piccoli banchi di sabbia tra acque turchesi e mangrovie. Snorkeling sulle barriere intorno e pranzo a bordo.",
      ],
      [
        "Qulaan-Inseln bei Hamata",
        "Ein Bootstag zu drei Sandinseln im tiefen Süden des Roten Meeres.",
        "Vom Hafen Hamata fahren Sie zu den Qulaan-Inseln, kleinen Sandbänken zwischen türkisem Wasser und Mangroven. Schnorcheln an den umliegenden Riffen und Mittagessen an Bord.",
      ],
      [
        "哈马塔古兰群岛",
        "乘船前往红海最南端的三座沙岛。",
        "从哈马塔港出发前往古兰群岛，这些小沙洲被碧绿海水和红树林环绕。在周边珊瑚礁浮潜，并享用船上午餐。",
      ],
      [
        "Islas Qulaan de Hamata",
        "Un día en barco a tres islas de arena en el extremo sur del mar Rojo.",
        "Desde el puerto de Hamata navegue a las islas Qulaan, pequeños bancos de arena entre aguas turquesa y manglares. Snorkel en los arrecifes cercanos y almuerzo a bordo.",
      ],
    ),
  }),
  ex({
    code: "EXC-RMF-09",
    slug: "marsa-alam-luxor-west-bank-and-karnak",
    destination: "marsa-alam",
    categories: H,
    hours: 16,
    stops: ["kings", "hatshepsut", "memnon", "karnak"],
    included: ["pickup", "englishGuide", "buffet"],
    excluded: [],
    source: `${B}marsa-alam-luxor-temples-west-bank`,
    text: raw(
      [
        "Luxor in a Day from Marsa Alam",
        "Valley of the Kings, Hatshepsut, Memnon and Karnak by road.",
        "Leave Marsa Alam early and cross the desert to Luxor. Visit the Valley of the Kings, the Temple of Hatshepsut and the Colossi of Memnon, then after lunch the great temple of Karnak and its sacred lake, before driving back.",
      ],
      [
        "الأقصر في يوم من مرسى علم",
        "وادي الملوك وحتشبسوت وممنون والكرنك برًا.",
        "انطلق مبكرًا من مرسى علم عبر الصحراء إلى الأقصر. زر وادي الملوك ومعبد حتشبسوت وتمثالي ممنون، وبعد الغداء معبد الكرنك وبحيرته المقدسة قبل العودة.",
      ],
      [
        "Луксор за день из Марса-Алама",
        "Долина царей, Хатшепсут, Мемнон и Карнак на автобусе.",
        "Ранний выезд из Марса-Алама через пустыню в Луксор. Долина царей, храм Хатшепсут и Колоссы Мемнона, после обеда — Карнак и его священное озеро, затем обратная дорога.",
      ],
      [
        "Luxor in un giorno da Marsa Alam",
        "Valle dei Re, Hatshepsut, Memnone e Karnak su strada.",
        "Partenza all'alba da Marsa Alam attraverso il deserto fino a Luxor. Valle dei Re, Tempio di Hatshepsut e Colossi di Memnone, poi dopo pranzo il grande tempio di Karnak con il lago sacro e rientro.",
      ],
      [
        "Luxor an einem Tag ab Marsa Alam",
        "Tal der Könige, Hatschepsut, Memnon und Karnak per Bus.",
        "Früh geht es von Marsa Alam durch die Wüste nach Luxor. Tal der Könige, Hatschepsut-Tempel und Memnonkolosse, nach dem Mittagessen der große Karnak-Tempel mit heiligem See, dann Rückfahrt.",
      ],
      [
        "马萨阿拉姆出发卢克索一日游",
        "陆路游览帝王谷、哈特谢普苏特、门农与卡纳克。",
        "清晨从马萨阿拉姆出发穿越沙漠前往卢克索。参观帝王谷、哈特谢普苏特神庙和门农巨像，午餐后游览卡纳克神庙及圣湖，然后返程。",
      ],
      [
        "Luxor en un día desde Marsa Alam",
        "Valle de los Reyes, Hatshepsut, Memnón y Karnak por carretera.",
        "Salida temprana de Marsa Alam a través del desierto hasta Luxor. Valle de los Reyes, templo de Hatshepsut y Colosos de Memnón; tras el almuerzo, el gran templo de Karnak y su lago sagrado, y regreso.",
      ],
    ),
  }),
  ex({
    code: "EXC-RMF-10",
    slug: "marsa-alam-luxor-two-days-with-balloon",
    destination: "marsa-alam",
    categories: [...H, ...RELAX],
    days: 2,
    stops: ["kings", "hatshepsut", "memnon", "karnak", "westBank"],
    included: ["pickup", "englishGuide", "buffet", "hotel", "balloonWx"],
    excluded: [],
    source: `${B}marsa-alam-luxor-two-days-balloon`,
    text: raw(
      [
        "Luxor in Two Days with Balloon Flight",
        "Temples on both banks, a night in Luxor and a sunrise balloon flight.",
        "Day one covers the Valley of the Kings, Hatshepsut, the Colossi of Memnon and Karnak, with a night in a 4-star hotel. Early next morning, weather permitting, float over the West Bank by hot-air balloon before the drive back to Marsa Alam.",
      ],
      [
        "الأقصر في يومين مع رحلة منطاد",
        "معابد الضفتين وليلة في الأقصر ورحلة منطاد عند الشروق.",
        "يشمل اليوم الأول وادي الملوك وحتشبسوت وتمثالي ممنون والكرنك مع ليلة في فندق 4 نجوم. وفي الصباح الباكر، إن سمح الطقس، تحلق بالمنطاد فوق البر الغربي قبل العودة إلى مرسى علم.",
      ],
      [
        "Луксор за два дня с полётом на шаре",
        "Храмы обоих берегов, ночь в Луксоре и рассветный полёт на шаре.",
        "В первый день — Долина царей, Хатшепсут, Колоссы Мемнона и Карнак, ночь в отеле 4*. Ранним утром, если позволит погода, полёт на воздушном шаре над западным берегом и дорога обратно в Марса-Алам.",
      ],
      [
        "Luxor in due giorni con volo in mongolfiera",
        "Templi delle due rive, una notte a Luxor e la mongolfiera all'alba.",
        "Il primo giorno Valle dei Re, Hatshepsut, Colossi di Memnone e Karnak, con notte in hotel 4 stelle. All'alba, meteo permettendo, volo in mongolfiera sulla riva occidentale e rientro a Marsa Alam.",
      ],
      [
        "Luxor in zwei Tagen mit Ballonfahrt",
        "Tempel beider Ufer, eine Nacht in Luxor und Ballonfahrt bei Sonnenaufgang.",
        "Am ersten Tag Tal der Könige, Hatschepsut, Memnonkolosse und Karnak, Übernachtung im 4-Sterne-Hotel. Früh am nächsten Morgen, wenn das Wetter passt, Ballonfahrt über das Westufer und Rückfahrt nach Marsa Alam.",
      ],
      [
        "卢克索两日游含热气球",
        "两岸神庙、卢克索住一晚并于日出乘热气球。",
        "第一天游览帝王谷、哈特谢普苏特神庙、门农巨像和卡纳克神庙，入住四星级酒店。次日清晨若天气允许，乘热气球飞越西岸，随后返回马萨阿拉姆。",
      ],
      [
        "Luxor en dos días con vuelo en globo",
        "Templos de ambas orillas, una noche en Luxor y globo al amanecer.",
        "El primer día, Valle de los Reyes, Hatshepsut, Colosos de Memnón y Karnak, con noche en hotel de 4 estrellas. Al amanecer, si el tiempo lo permite, vuelo en globo sobre la orilla occidental y regreso a Marsa Alam.",
      ],
    ),
  }),
  ex({
    code: "EXC-RMF-11",
    slug: "marsa-alam-marsa-mubarak-bay",
    destination: "marsa-alam",
    categories: SEA,
    hours: 8,
    stops: ["mubarak"],
    included: ["pickup", "boatLunch", "twoSnorkel"],
    excluded: [],
    source: `${B}marsa-alam-marsa-mubarak-bay`,
    text: raw(
      [
        "Marsa Mubarak Bay Snorkelling",
        "A bay known for turtles and dugongs, plus a coral reef after lunch.",
        "Sail from Port Ghalib to Marsa Mubarak and snorkel the bay for about an hour, watching for sea turtles and, with luck, a dugong. After lunch on board, a second stop at a coral reef. Sightings are never guaranteed.",
      ],
      [
        "الغطس السطحي في خليج مرسى مبارك",
        "خليج معروف بالسلاحف وأبقار البحر، وشعاب مرجانية بعد الغداء.",
        "أبحر من بورت غالب إلى مرسى مبارك واغطس في الخليج نحو ساعة بحثًا عن السلاحف البحرية، وربما بقرة البحر. بعد الغداء محطة ثانية عند شعاب مرجانية. المشاهدة غير مضمونة.",
      ],
      [
        "Снорклинг в бухте Марса-Мубарак",
        "Бухта черепах и дюгоней, а после обеда — коралловый риф.",
        "Из Порт-Галиба — в бухту Марса-Мубарак: около часа снорклинга в поисках черепах и, если повезёт, дюгоня. После обеда на борту — вторая остановка у кораллового рифа. Встречи не гарантированы.",
      ],
      [
        "Snorkeling nella baia di Marsa Mubarak",
        "Una baia nota per tartarughe e dugonghi, e una barriera dopo pranzo.",
        "Da Port Ghalib a Marsa Mubarak per circa un'ora di snorkeling nella baia, tra tartarughe e, con fortuna, un dugongo. Dopo il pranzo a bordo, seconda sosta su una barriera corallina. Avvistamenti non garantiti.",
      ],
      [
        "Schnorcheln in der Bucht Marsa Mubarak",
        "Eine Bucht für Schildkröten und Dugongs, nach dem Essen ein Korallenriff.",
        "Von Port Ghalib nach Marsa Mubarak und rund eine Stunde Schnorcheln in der Bucht mit Meeresschildkröten und mit Glück einem Dugong. Nach dem Mittagessen an Bord ein zweiter Stopp am Korallenriff. Sichtungen nicht garantiert.",
      ],
      [
        "马萨穆巴拉克湾浮潜",
        "以海龟和儒艮闻名的海湾，午餐后再访珊瑚礁。",
        "从加利卜港出发前往马萨穆巴拉克湾浮潜约一小时，寻找海龟，幸运的话还能见到儒艮。船上午餐后前往第二处珊瑚礁。不保证一定能看到。",
      ],
      [
        "Snorkel en la bahía de Marsa Mubarak",
        "Una bahía famosa por tortugas y dugongos, y un arrecife tras el almuerzo.",
        "Desde Port Ghalib hasta Marsa Mubarak para una hora de snorkel en la bahía buscando tortugas y, con suerte, un dugongo. Tras el almuerzo a bordo, segunda parada en un arrecife de coral. No se garantizan avistamientos.",
      ],
    ),
  }),
  ex({
    code: "EXC-RMF-12",
    slug: "marsa-alam-nefertari-semi-submarine",
    destination: "marsa-alam",
    categories: SEA,
    hours: 5,
    stops: ["mubarak"],
    included: ["windows", "guidedSnorkel", "meal"],
    excluded: [],
    source: `${B}marsa-alam-nefertari-boat`,
    text: nefertari("mubarak", "marsa"),
  }),
  ex({
    code: "EXC-RMF-13",
    slug: "marsa-alam-samadai-dolphin-house",
    destination: "marsa-alam",
    categories: SEA,
    hours: 8,
    stops: ["samadai"],
    included: ["pickup", "boatLunch", "snorkelStop"],
    excluded: [],
    source: `${B}marsa-alam-samadai-reef-observation`,
    text: dolphins("samadai", "marsa"),
  }),
  ex({
    code: "EXC-RMF-14",
    slug: "marsa-alam-sataya-dolphin-reef",
    destination: "marsa-alam",
    categories: SEA,
    hours: 12,
    stops: ["sataya"],
    included: ["pickup", "boatLunch", "snorkelStop"],
    excluded: [],
    source: `${B}marsa-alam-sataya-reef-observation`,
    text: dolphins("sataya", "marsa"),
  }),
  ex({
    code: "EXC-RMF-15",
    slug: "marsa-alam-quad-safari",
    destination: "marsa-alam",
    categories: DESERT,
    hours: 4,
    stops: ["desert", "bedouinCamp"],
    included: ["pickup", "quadSingle", "tea"],
    excluded: [],
    source: `${B}marsa-alam-single-rider-desert-quad`,
    text: quad(false, "marsa"),
  }),
  ex({
    code: "EXC-RMF-16",
    slug: "marsa-alam-two-person-quad-safari",
    destination: "marsa-alam",
    categories: DESERT,
    hours: 4,
    stops: ["desert", "bedouinCamp"],
    included: ["quadShared", "camel"],
    excluded: [],
    source: `${B}marsa-alam-two-person-desert-quad`,
    text: quad(true, "marsa"),
  }),
  // ── El Gouna ──
  ex({
    code: "EXC-GOU-01",
    slug: "el-gouna-lagoons-and-marina",
    destination: "el-gouna",
    categories: RELAX,
    stops: ["gouna"],
    included: [],
    excluded: [],
    source: `${B}el-gouna-lagoons-marina-discovery`,
    text: enquiry("gouna", {
      en: [
        "Bridges, lagoons and the marina of Egypt's Red Sea lagoon town.",
        "Explore El Gouna's network of lagoons, little bridges and the lively marina with its cafés and yachts. A relaxed outing; ask us for timings.",
      ],
      ar: [
        "جسور وبحيرات ومارينا مدينة البحيرات على البحر الأحمر.",
        "استكشف شبكة بحيرات الجونة وجسورها الصغيرة والمارينا النابضة بالمقاهي واليخوت. نزهة هادئة؛ اسألنا عن المواعيد.",
      ],
      ru: [
        "Мосты, лагуны и марина города на лагунах Красного моря.",
        "Прогулка по лагунам Эль-Гуны, маленьким мостам и оживлённой марине с кафе и яхтами. Спокойная поездка; время уточняйте у нас.",
      ],
      it: [
        "Ponti, lagune e marina della città lagunare del Mar Rosso.",
        "Esplorate la rete di lagune e piccoli ponti di El Gouna e la vivace marina con caffè e yacht. Un'uscita rilassante; chiedeteci gli orari.",
      ],
      de: [
        "Brücken, Lagunen und die Marina der Lagunenstadt am Roten Meer.",
        "Entdecken Sie El Gounas Lagunen, kleinen Brücken und die lebhafte Marina mit Cafés und Yachten. Ein entspannter Ausflug; Zeiten auf Anfrage.",
      ],
      zh: [
        "红海泻湖小城的桥梁、泻湖与码头。",
        "探索古纳的泻湖网络、小桥以及满是咖啡馆和游艇的热闹码头。轻松的出游，时间请咨询我们。",
      ],
      es: [
        "Puentes, lagunas y el puerto deportivo de la ciudad lagunar del mar Rojo.",
        "Recorra la red de lagunas y pequeños puentes de El Gouna y su animado puerto con cafés y yates. Una salida tranquila; consúltenos los horarios.",
      ],
    }),
  }),
];
