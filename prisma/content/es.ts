import type { SeedContent } from "./types";

const es: SeedContent = {
  home: {
    intro: {
      eyebrow: "Viaja con Egypt Nilevia",
      title: "Un país, muchos viajes",
      body: "Templos que llevan milenios en pie, un río que aún marca el ritmo de la vida, desiertos de tiza blanca y jardines de coral en aguas transparentes. Diseñamos cada viaje en torno al viajero, para que el Egipto que veas sea justo el que viniste a buscar.",
    },
    featuredTours: {
      title: "Viajes por Egipto",
      intro: "Circuitos de varios días que enlazan los grandes lugares y dejan tiempo para descansar.",
      linkLabel: "Todos los circuitos",
    },
    featuredExcursions: {
      title: "Excursiones de un día",
      intro:
        "Salidas de medio día y de día completo desde El Cairo, Luxor, Asuán y los destinos del mar Rojo.",
      linkLabel: "Todas las excursiones",
    },
    destinations: {
      title: "Adónde ir",
      intro: "De la capital al Nilo del sur y los arrecifes del mar Rojo.",
      linkLabel: "Todos los destinos",
    },
    experiences: {
      title: "Encuentra tu forma de viajar",
      intro: "Elige por lo que más disfrutas y deja los detalles en nuestras manos.",
    },
    reviews: {
      title: "Lo que dicen nuestros viajeros",
      intro: "Opiniones verificadas de huéspedes que viajaron con nosotros.",
    },
    tailorMade: {
      title: "Tu viaje, diseñado para ti",
      body: "Cuéntanos tus fechas, tu ritmo y lo que sueñas con ver. Un diseñador de viajes preparará una ruta para ti, sin compromiso.",
      buttonLabel: "Empezar a planificar",
    },
    journal: {
      title: "De la guía de viaje",
      intro: "Historias y consejos prácticos para preparar tu viaje.",
      linkLabel: "Leer la guía de viaje",
    },
  },
  destinations: {
    cairo: {
      intro:
        "La capital a orillas del Nilo, con las pirámides de Guiza en sus afueras y mil años de historia islámica y copta en sus barrios antiguos.",
      bestTime: "De octubre a abril, cuando los días son cálidos y las noches frescas.",
      body: [
        "La mayoría de los viajes por Egipto empiezan en El Cairo. Desde la meseta de Guiza, las pirámides y la Gran Esfinge contemplan la ciudad, y las necrópolis de Saqqara y Dahshur quedan a poca distancia hacia el sur.",
        "En la ciudad, los grandes museos guardan tesoros de todas las épocas del antiguo Egipto. El Cairo histórico se disfruta paseando sin prisa: mezquitas y madrasas, la Ciudadela sobre su colina, las callejuelas de Jan el-Jalili y las iglesias del Cairo copto.",
        "Dos o tres días bastan para ver lo esencial sin correr.",
      ],
    },
    luxor: {
      intro:
        "La antigua Tebas, donde los templos se alinean en la orilla oriental y las tumbas reales se excavan en las colinas de la occidental.",
      bestTime:
        "De octubre a abril. Las tardes de verano son muy calurosas, así que las visitas empiezan temprano.",
      body: [
        "En la orilla oriental, los templos de Karnak y Luxor se construyeron y ampliaron a lo largo de muchos siglos. Caminar entre las columnas de la gran sala de Karnak es uno de los momentos más memorables de cualquier viaje a Egipto.",
        "Al otro lado del río, el Valle de los Reyes, el templo de Hatshepsut y los Colosos de Memnón pertenecen al mundo del más allá. Al amanecer, los globos aerostáticos se elevan sobre los campos y las colinas del desierto.",
        "Luxor es además el punto de inicio o final de la mayoría de los cruceros por el Nilo hacia Asuán.",
      ],
    },
    aswan: {
      intro:
        "La ciudad más serena del Nilo, entre islas de granito, aldeas nubias y las dunas doradas de la orilla occidental.",
      bestTime: "De noviembre a febrero, los meses más suaves del año en el sur.",
      body: [
        "En Asuán el río se estrecha entre rocas e islas, y la mejor manera de contemplarlo es a bordo de una faluca a vela al final de la tarde.",
        "El templo de Filae, salvado de la subida de las aguas y reconstruido en su propia isla, es uno de los más elegantes de Egipto. Las aldeas nubias reciben a los visitantes con casas de colores y una hospitalidad cálida.",
        "Asuán es la puerta de entrada a los templos de Abu Simbel, más al sur, por carretera o en avión.",
      ],
    },
    alexandria: {
      intro:
        "La ciudad mediterránea de Egipto, fundada por Alejandro Magno, con brisa marina, un largo paseo marítimo y capas de historia griega, romana y moderna.",
      bestTime:
        "De abril a junio y de septiembre a noviembre. El verano es cálido, pero más fresco que en el sur.",
      body: [
        "Alejandría mira al mar, no al desierto. La Ciudadela de Qaitbay se alza donde estuvo el famoso faro, y la Bibliotheca Alexandrina recupera la memoria de la antigua biblioteca.",
        "Bajo tierra, las catacumbas de Kom el-Shoqafa mezclan estilos egipcio y romano. En la superficie, los cafés antiguos y los restaurantes de pescado de la Corniche forman parte de la visita.",
        "Es una excursión de un día fácil desde El Cairo o una estancia tranquila de una o dos noches.",
      ],
    },
    hurghada: {
      intro:
        "El destino más conocido del mar Rojo, con arrecifes a un corto paseo en barco y las montañas del desierto Oriental a sus espaldas.",
      bestTime:
        "Todo el año. La primavera y el otoño son lo más agradable; el mar está más cálido de julio a octubre.",
      body: [
        "Hurghada se extiende a lo largo de la costa con resorts, un puerto deportivo y un casco antiguo. Su verdadero atractivo está mar adentro: arrecifes de coral e islas como Giftun, a las que se llega en barco para un día de esnórquel o buceo.",
        "Tierra adentro, el desierto ofrece safaris en jeep y quad, campamentos beduinos y noches estrelladas.",
        "Desde Hurghada salen excursiones de un día a Luxor para quien quiera combinar el mar con los templos.",
      ],
    },
    "marsa-alam": {
      intro:
        "El mar Rojo del sur, más tranquilo, conocido por sus arrecifes vírgenes, tortugas marinas y delfines.",
      bestTime: "Todo el año. Los meses más agradables son de marzo a mayo y de septiembre a noviembre.",
      body: [
        "Al sur de Hurghada, Marsa Alam tiene un ritmo más pausado y menos barcos en el agua. A muchos arrecifes se llega directamente desde la playa.",
        "Algunas bahías son conocidas por las tortugas marinas y las praderas de pastos marinos, y los delfines se reúnen a menudo en arrecifes alejados de la costa. Los encuentros con la fauna nunca están garantizados, y los guías responsables mantienen una distancia respetuosa.",
        "Es ideal para buceadores, aficionados al esnórquel y cualquiera que busque descanso junto al mar.",
      ],
    },
    "sharm-el-sheikh": {
      intro:
        "En el extremo sur del Sinaí, entre los arrecifes de Ras Mohammed y las montañas rojas de la península.",
      bestTime:
        "Todo el año. Los días de invierno son soleados y templados; el verano es caluroso e ideal para el agua.",
      body: [
        "Sharm el-Sheij es la base para algunos de los paisajes submarinos más célebres del mar Rojo, como los arrecifes protegidos del Parque Nacional de Ras Mohammed y el estrecho de Tirán.",
        "Lejos del agua, las montañas del Sinaí invitan a subir de noche al monte Sinaí para ver el amanecer y visitar después el monasterio de Santa Catalina.",
        "Los resorts, restaurantes y el paseo de Naama Bay dan vida a las noches.",
      ],
    },
    "el-gouna": {
      intro:
        "Una ciudad de lagunas en el mar Rojo, construida sobre islas y canales, con puerto deportivo, playas y viento constante para el kitesurf.",
      bestTime:
        "Todo el año. El viento para el kitesurf sopla gran parte del año, con más fuerza de primavera a otoño.",
      body: [
        "Al norte de Hurghada, El Gouna es una localidad tranquila de lagunas, puentes y pequeños hoteles. Los barcos conectan sus barrios con el centro.",
        "El kitesurf y la vela son muy populares en las lagunas poco profundas, y los arrecifes e islas quedan a un corto trayecto en barco.",
        "Es una base relajada para familias y parejas que buscan el mar sin bullicio.",
      ],
    },
  },
  pages: {
    about: {
      title: "Sobre Egypt Nilevia",
      description: "Quiénes somos y cómo planificamos viajes por Egipto en torno a cada viajero.",
      body: [
        "Egypt Nilevia diseña viajes por Egipto: circuitos de varios días, excursiones de un día y viajes planificados desde cero para cada viajero.",
        "## Cómo trabajamos",
        "Empezamos con una conversación. Tus fechas, tu ritmo, los lugares con los que sueñas y los que preferirías saltarte dan forma al plan, no un catálogo cerrado.",
        "- Cada consulta la lee y la responde una persona de nuestro equipo de viajes.",
        "- Los precios se indican en dólares estadounidenses, con lo que incluyen y lo que no, explicado con claridad.",
        "- Respondemos por el medio que prefieras, normalmente en un día laborable.",
        "## Qué ofrecemos",
        "De las pirámides de Guiza y los templos de Luxor al Nilo en Asuán y los arrecifes del mar Rojo, unimos los lugares que hacen único a Egipto con el ritmo que mejor te va.",
        "Si tienes una pregunta o una idea de viaje, escríbenos. Te ayudaremos encantados, sin compromiso.",
      ],
    },
    "how-to-pay": {
      title: "Cómo pagar",
      description: "Moneda de pago y métodos de pago disponibles para las reservas de Egypt Nilevia.",
      body: [
        "Todos los precios de Egypt Nilevia están en dólares estadounidenses, y los pagos se realizan en dólares estadounidenses.",
        "Los métodos de pago disponibles actualmente se indican a continuación. Los datos para tu reserva también aparecen en el correo de confirmación.",
      ],
    },
    heritage: {
      title: "Historia y patrimonio",
      description: "Cinco mil años de historia, de las pirámides a las mezquitas e iglesias de El Cairo.",
      body: [
        "La historia de Egipto está escrita en piedra. Las pirámides de Guiza y Saqqara, los templos de Karnak y Abu Simbel y las tumbas pintadas del Valle de los Reyes pertenecen a una de las civilizaciones más longevas de la historia.",
        "Los capítulos posteriores son igual de ricos: la Alejandría griega y romana, los monasterios de los primeros cristianos y las mezquitas, madrasas y puertas del Cairo histórico.",
        "Con un buen guía y un ritmo bien pensado, estos lugares dejan de ser nombres en un libro y pasan a formar parte de tus recuerdos.",
      ],
    },
    "the-nile": {
      title: "El Nilo",
      description: "Recorrer el río que creó Egipto en crucero, dahabiya o faluca.",
      body: [
        "Sin el Nilo no existiría Egipto. El río trazó una franja verde a través del desierto, y cada época levantó sus templos y ciudades en sus orillas.",
        "La ruta clásica entre Luxor y Asuán pasa por los templos de Edfu y Kom Ombo. Puede hacerse en barco de crucero, en una dahabiya tradicional a vela o, para trayectos cortos, en faluca.",
        "La vida en cubierta transcurre despacio: pescadores faenando, aldeas entre palmeras y atardeceres sobre las colinas del oeste.",
      ],
    },
    deserts: {
      title: "Desiertos y oasis",
      description:
        "Los oasis y las formaciones de tiza blanca del desierto Occidental, y los safaris del desierto Oriental.",
      body: [
        "Más de nueve décimas partes de Egipto son desierto, y está lejos de estar vacío. En el desierto Occidental, los oasis de Bahariya y Siwa son islas de palmerales y manantiales.",
        "Entre ellos se extienden el Desierto Negro y el Desierto Blanco, donde el viento ha esculpido la tiza en formas extraordinarias. Una noche bajo las estrellas suele ser lo mejor del viaje.",
        "Más cerca del mar Rojo, las montañas del desierto Oriental ofrecen safaris en jeep y visitas a campamentos beduinos desde Hurghada y Marsa Alam.",
      ],
    },
    "red-sea": {
      title: "Arrecifes del mar Rojo",
      description:
        "Arrecifes de coral, islas y vida marina en la costa egipcia del mar Rojo y el sur del Sinaí.",
      body: [
        "El mar Rojo egipcio es uno de los mejores lugares del mundo para el esnórquel y el buceo. Aguas cálidas y transparentes y arrecifes de coral se encuentran cerca de la orilla a lo largo de cientos de kilómetros de costa.",
        "Alrededor de Hurghada y El Gouna, los barcos llegan a islas y arrecifes en minutos. Más al sur, Marsa Alam es más tranquila y conocida por sus tortugas y delfines. En el Sinaí, el Parque Nacional de Ras Mohammed protege algunos de los arrecifes más célebres.",
        "Muchas salidas son aptas para principiantes, y elegimos operadores que respetan los arrecifes y su fauna.",
      ],
    },
  },
  articleCategories: {
    heritage: "Faraones, templos y las muchas civilizaciones que dieron forma a Egipto.",
    "the-nile": "Cruceros, la vida en el río y las ciudades a orillas del Nilo.",
    deserts: "Oasis, paisajes del desierto y safaris.",
    "red-sea": "Arrecifes, islas y la vida junto al mar.",
  },
};

export default es;
