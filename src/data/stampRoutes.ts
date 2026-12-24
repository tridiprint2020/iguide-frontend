// «Ruta de sellos»: historias cortas por estatua dentro de un parque. El GPS confirma que
// estás en el parque; la persona elige la estatua que tiene delante (el GPS no distingue
// estatuas a pocos metros). Cada parada da un sello. Los datos llevan fuente.

export type StampStop = {
  id: string;
  title: string;
  subtitle: string;
  bubbles: string[];
  /** Búsqueda en Spotify/YouTube (no reproducimos música: derechos de autor). */
  listen?: string;
  /** Punto propio de la parada (rutas por la ciudad). Sin él, vale el centro de la ruta. */
  latitude?: number;
  longitude?: number;
  radiusMeters?: number;
};

/** Una etapa de la línea de tiempo: el título se ve siempre; el texto se abre con el sello de su parada. */
export type StampEra = { id: string; title: string; when: string; text: string; stopId: string };

export type StampRoute = {
  id: string;
  title: string;
  /** Misión del parque en el catálogo. */
  experienceSlug: string;
  latitude: number;
  longitude: number;
  /** Radio en que cuentan los sellos. */
  radiusMeters: number;
  welcome: string;
  /** Guardián del parque: se sugiere para la foto final. */
  guardianId?: string;
  guardianName?: string;
  /** Texto del enlace en la ficha del lugar. */
  teaser: string;
  /** La misión se cumple al reunir los sellos, en cualquier orden (XP al terminar). */
  missionXp?: number;
  /** Cierre de una ruta sin guardián. */
  farewell?: string;
  /** Pincelada de historia que se va abriendo con los sellos. */
  eras?: StampEra[];
  stops: StampStop[];
  sources: string[];
};

export const stampRoutes: StampRoute[] = [
  {
    id: "parque-identidad",
    title: "Ruta de sellos · Parque de la Identidad",
    experienceSlug: "parque-identidad",
    latitude: -12.049023174423558,
    longitude: -75.19757160263275,
    radiusMeters: 120,
    welcome: "¡Llegaste al parque más wanka del Perú! Elige la estatua que tienes delante y te cuento su secreto.",
    guardianId: "picaflor",
    guardianName: "Picaflor",
    teaser: "Historias de las estatuas, con sellos y música",
    stops: [
      {
        id: "mate-burilado",
        title: "El gran mate burilado",
        subtitle: "Frente al portal principal",
        bubbles: [
          "¿Ves este mate gigante? Es un mate burilado: cuenta escenas de la vida diaria del valle, como los que se tallan en Cochas.",
          "Dato pícaro: este parque se hizo entre 1992 y 1996, con piedra del valle y obreros sin estudios de diseño. ¡Y mira lo que lograron!",
        ],
      },
      {
        id: "castillo",
        title: "El castillo y el niño",
        subtitle: "La esperanza de la Nación Wanka",
        bubbles: [
          "Mira arriba del castillo: ese niño representa al hijo del dios Wallallo Karhuancho.",
          "Simboliza la esperanza de la Nación Wanka. Así que pórtate bien, que te está mirando. 😉",
        ],
      },
      {
        id: "zenobio-dagha",
        title: "Zenobio Dagha",
        subtitle: "Creador del huaylarsh moderno",
        bubbles: [
          "¿Alguna vez zapateaste un huaylarsh? ¡Fue culpa de este señor! 🎻",
          "Contaba que la gente bailaba cualquier huaynito, sin música fija para el zapateo. Una madrugada tocó, cantó y zapateó hasta crear el huaylarsh moderno.",
          "En 2020 su obra fue declarada Patrimonio Cultural de la Nación. Nada mal para un violinista de Chupuro.",
        ],
        listen: "Zenobio Dagha",
      },
      {
        id: "picaflor-de-los-andes",
        title: "Picaflor de los Andes",
        subtitle: "La voz de los que migraron",
        bubbles: [
          "Él es Víctor Alberto Gil, el Picaflor de los Andes. Sus canciones, como «El Obrero», llegaron al corazón de los trabajadores y los migrantes.",
          "Psst… en este parque vive otro picaflor: el guardián de I·GUIDE. ¿Ya lo encontraste? 🐦",
        ],
        listen: "Picaflor de los Andes",
      },
      {
        id: "flor-pucarina",
        title: "Flor Pucarina",
        subtitle: "La Faraona del Cantar Wanka",
        bubbles: [
          "Ella es Leonor Chávez Rojas, la Flor Pucarina. La llamaron la Faraona del Cantar Wanka.",
          "Escúchala y entenderás por qué una faraona merece estatua de piedra. 👑",
        ],
        listen: "Flor Pucarina",
      },
    ],
    sources: [
      "MINCETUR, inventario turístico (ficha 196): construcción 1992-1996, estatuas de Josué Sánchez Cerrón",
      "Diario Correo: obreros sin formación en diseño; mate burilado al centro",
      "turismoperuano.com: mate burilado frente al portal; castillo con el niño, hijo de Wallallo Karhuancho",
      "Perú21 (2020): Zenobio Dagha y el huaylarsh moderno; Patrimonio Cultural de la Nación",
      "recentmusic / biografía de Picaflor de los Andes: «El Obrero», trabajadores y migrantes",
      "microfinanzas.pe: Flor Pucarina, la Faraona del Cantar Wanka",
    ],
  },
  {
    id: "calle-real",
    title: "Ruta de sellos · Calle Real",
    experienceSlug: "paseo-calle-real",
    latitude: -12.0694,
    longitude: -75.2095,
    radiusMeters: 80,
    welcome: "¡Hola! Hay 5 sellos escondidos en el centro de Huancayo. Empieza por donde quieras: lo que vale es reunirlos todos.",
    teaser: "Junta 5 sellos y empieza por donde quieras",
    missionXp: 150,
    farewell: "Recorriste el corazón de Huancayo y ahora conoces sus secretos. ¡Cuéntaselos a alguien!",
    stops: [
      {
        id: "la-merced",
        title: "Capilla de La Merced",
        subtitle: "Donde nació una Constitución",
        latitude: -12.0662832, longitude: -75.2118096, radiusMeters: 60,
        bubbles: [
          "¡Shhh! Aquí se escribió historia. Esta es la capilla de La Merced, construida en 1809.",
          "En 1839 se reunió aquí el Congreso, en tiempos de Agustín Gamarra, y salió una Constitución para todo el Perú.",
          "Sí, leíste bien: ese año, las reglas del Perú se escribieron en Huancayo. ¡Para que luego digan que todo pasa en Lima! 😏",
        ],
      },
      {
        id: "ramon-castilla",
        title: "Ramón Castilla",
        subtitle: "La firma de la libertad · Plaza Constitución",
        latitude: -12.06796967378847, longitude: -75.21006762901632, radiusMeters: 45,
        bubbles: [
          "Este es Ramón Castilla. El 3 de diciembre de 1854 firmó en Huancayo el decreto que abolió la esclavitud en el Perú.",
          "¿Dónde firmó? En una casa de esta plaza, en la esquina de Real y Giráldez. Ya no la busques: cuentan que la demolieron en 1967.",
          "Ojo: mucho antes de esa firma, las personas esclavizadas ya luchaban por su libertad. El mérito también es suyo.",
        ],
      },
      {
        id: "camino-inca",
        title: "La Calle Real",
        subtitle: "Un camino inca bajo tus pies · Entre las dos plazas",
        latitude: -12.0694, longitude: -75.2095, radiusMeters: 80,
        bubbles: [
          "Mira el piso. La Calle Real creció sobre un antiguo camino inca, parte del Qhapaq Ñan. ¡Llevas rato caminando como chasqui!",
          "Huancayo se fundó como pueblo el 1 de junio de 1572, con nombre largo: Santísima Trinidad de Huancayo.",
          "¿Y «Huancayo»? Suele explicarse como «el lugar de la piedra», por una gran roca. Dónde estaba exactamente… todavía se discute. 😉",
        ],
      },
      {
        id: "huamanmarca",
        title: "Plaza Huamanmarca",
        subtitle: "Donde empezó Huancayo",
        latitude: -12.07082, longitude: -75.20892, radiusMeters: 70,
        bubbles: [
          "«Huaman» es halcón y «marca» es pueblo, en quechua: el pueblo de los halcones. ¡Mira arriba, por si acaso! 🦅",
          "Aquí se fundó Huancayo en 1572. La tradición cuenta que antes hubo una roca sagrada, con un manantial a sus pies.",
          "También es lugar de memoria: aquí fusilaron a los héroes sicaínos Gutarra, Rosado y Samaniego, en la guerra con Chile. Un momento de respeto.",
        ],
      },
      {
        id: "mercado-artesanias",
        title: "Mercado de artesanías",
        subtitle: "Junto a la Plaza Huamanmarca",
        latitude: -12.071061460767067, longitude: -75.20770557819725, radiusMeters: 40,
        bubbles: [
          "¡Llegaste al mercado de artesanías! Aquí el valle se vuelve recuerdo.",
          "Tu reto: elige una pieza hecha a mano y pregunta quién la hizo y de qué pueblo viene. Esa historia no está en la etiqueta.",
          "¿Ya sabes de dónde viene? Entonces te ganaste mi sello. 😉",
        ],
      },
    ],
    // Etapas propuestas por el Fundador. En las recientes se cuentan hechos y se dice que hay debate: sin veredicto.
    eras: [
      { id: "primeros", stopId: "camino-inca", title: "Los primeros habitantes", when: "Hace unos 10 000 años",
        text: "Grupos de cazadores y recolectores ya usaban los refugios rocosos del valle. ¡Mucho antes de Caral!" },
      { id: "preinca", stopId: "camino-inca", title: "Antes de los incas", when: "Desde hace unos 3 000 años",
        text: "Nacieron las aldeas, hubo presencia wari y creció la nación huanca, con su santuario de Wariwillka." },
      { id: "inca", stopId: "camino-inca", title: "El tiempo de los incas", when: "Desde 1450, más o menos",
        text: "Los incas tomaron el valle y lo unieron a su gran camino, el Qhapaq Ñan. Esa ruta es hoy la Calle Real." },
      { id: "espanoles", stopId: "huamanmarca", title: "Huancas y españoles", when: "Desde 1533",
        text: "Curacas huancas se aliaron con los españoles contra los incas. Felipe Guacrapáucar viajó a España y en 1564 el rey le dio un escudo: el que hoy usa Huancayo." },
      { id: "republica", stopId: "la-merced", title: "Una República difícil", when: "Siglo XIX",
        text: "Fueron años de caudillos y guerras. Aun así, en Huancayo se escribió la Constitución de 1839 y se decretó el fin de la esclavitud en 1854." },
      { id: "tren", stopId: "ramon-castilla", title: "El tren y el auge", when: "Desde 1908",
        text: "El 24 de septiembre de 1908 llegó el tren, y con él más comercio y fábricas. También llegaron familias de lejos: la Calle Real se llenó de negocios japoneses. El Hotel Kiya, en la plaza, sigue en manos de su familia." },
      { id: "reforma", stopId: "mercado-artesanias", title: "La reforma agraria", when: "1969 · Gobierno de Velasco",
        text: "Las grandes haciendas pasaron a cooperativas y comunidades. Unos la recuerdan como justicia; otros, como el inicio de la crisis del campo. Todavía se discute." },
      { id: "violencia-cambio", stopId: "mercado-artesanias", title: "Terrorismo y cambio", when: "Años 80 y 90 · Gobierno de Fujimori desde 1990",
        text: "Sendero Luminoso y el MRTA se alzaron contra el Estado y sembraron el terror. En Junín, Sendero mató a maestros, autoridades y familias asháninkas. Militares, policías, ronderos y comunidades les hicieron frente, y muchos dieron la vida. En los 90 cayeron los líderes terroristas, terminó la hiperinflación y llegó la Constitución de 1993. Unos se lo agradecen a Fujimori; otros le reprochan los abusos y la corrupción." },
    ],
    sources: [
      "Diagnóstico territorial de Huancayo: hombre de Callavallauri, 10 000 años; aldeas del valle",
      "MINCETUR (ficha 714): Wariwillka, llegada de la tradición wari y época huanca",
      "M. Perales, Qhapaq Ñan de Hatun Xauxa: los incas llegan al valle hacia 1450",
      "PUCP (blog S. Núñez): escudo concedido a Felipe Guacrapáucar el 18 de marzo de 1564",
      "Andina y Diario Correo: llegada del tren el 24 de septiembre de 1908",
      "Discover Nikkei: los negocios japoneses de la Calle Real; el Fundador: Hotel Kiya",
      "N. Manrique y SciELO Perú: reforma agraria y SAIS Cahuide en Junín",
      "Informe Final de la CVR: valle del Mantaro y Universidad Nacional del Centro; IDE-JETRO: desplazados en Huancayo",
      "LUM: asesinato de maestros y personal del colegio Ramiro Villaverde Lazo, Huancayo, 4 de marzo de 1992; CIDH 1993: matanza de asháninkas y colonos en Satipo",
      "CNN en Español y Ipsos/Perú21 (2024): opiniones enfrentadas sobre el gobierno de Fujimori",
      "PUCP, PuntoEdu: balance del gobierno de Fujimori, una figura que divide",
      "Iglesia de La Merced (Wikipedia; deperu.com): construida en 1809, sede del Congreso de 1839, Monumento Histórico",
      "Placa del monumento a Castilla, transcrita en cimarrones-peru.org: «Dado en la casa del Supremo Gobierno en Huancayo»",
      "dehuancayo.com: casa de Real y Giráldez, demolida en 1967",
      "Calle Real y Huancayo (Wikipedia): camino inca, Qhapaq Ñan y fundación del 1 de junio de 1572",
      "Diario Correo: el origen del nombre Huancayo, incierto y discutido",
      "MINCETUR, inventario turístico (ficha 702): Plaza Huamanmarca, nombre, fundación, roca y manantial (tradición oral), héroes sicaínos",
    ],
  },
];

/** Punto y radio donde se gana el sello de una parada. */
export function stopSpot(route: StampRoute, stop: StampStop): { latitude: number; longitude: number; radiusMeters: number } {
  return stop.latitude !== undefined && stop.longitude !== undefined
    ? { latitude: stop.latitude, longitude: stop.longitude, radiusMeters: stop.radiusMeters ?? 50 }
    : { latitude: route.latitude, longitude: route.longitude, radiusMeters: route.radiusMeters };
}

export function findStampRoute(id: string | undefined): StampRoute | null {
  return stampRoutes.find(route => route.id === id) ?? null;
}

export function findStampRouteForExperience(slug: string | undefined): StampRoute | null {
  return stampRoutes.find(route => route.experienceSlug === slug) ?? null;
}

export function listenLinks(query: string): { spotify: string; youtube: string } {
  const q = encodeURIComponent(query);
  return {
    spotify: `https://open.spotify.com/search/${q}`,
    youtube: `https://www.youtube.com/results?search_query=${q}`,
  };
}
