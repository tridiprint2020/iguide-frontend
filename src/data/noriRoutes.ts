// «Ruta de Nori»: historias cortas por estatua dentro de un parque. El GPS confirma que
// estás en el parque; la persona elige la estatua que tiene delante (el GPS no distingue
// estatuas a pocos metros). Cada parada da un sello. Los datos llevan fuente.

export type NoriStop = {
  id: string;
  title: string;
  subtitle: string;
  bubbles: string[];
  /** Búsqueda en Spotify/YouTube (no reproducimos música: derechos de autor). */
  listen?: string;
};

export type NoriRoute = {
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
  stops: NoriStop[];
  sources: string[];
};

export const noriRoutes: NoriRoute[] = [
  {
    id: "parque-identidad",
    title: "Ruta de Nori · Parque de la Identidad",
    experienceSlug: "parque-identidad",
    latitude: -12.049023174423558,
    longitude: -75.19757160263275,
    radiusMeters: 120,
    welcome: "¡Llegaste al parque más wanka del Perú! Yo soy Nori. Elige la estatua que tienes delante y te cuento su secreto.",
    guardianId: "picaflor",
    guardianName: "Picaflor",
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
];

export function findNoriRoute(id: string | undefined): NoriRoute | null {
  return noriRoutes.find(route => route.id === id) ?? null;
}

export function findNoriRouteForExperience(slug: string | undefined): NoriRoute | null {
  return noriRoutes.find(route => route.experienceSlug === slug) ?? null;
}

export function listenLinks(query: string): { spotify: string; youtube: string } {
  const q = encodeURIComponent(query);
  return {
    spotify: `https://open.spotify.com/search/${q}`,
    youtube: `https://www.youtube.com/results?search_query=${q}`,
  };
}
