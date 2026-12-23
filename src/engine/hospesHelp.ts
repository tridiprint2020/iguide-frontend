// Las palabras clave son bilingües; el idioma de la respuesta lo elige la interfaz.
const topics = [
  {
    id: "suggestions",
    question: "¿Por qué Hospes me recomienda este lugar?",
    answer: "En el itinerario, Hospes combina tus intereses con el tiempo disponible, los traslados, los horarios y el clima. Abre «Opciones descartadas» para ver por qué un lugar quedó fuera.",
    keywords: "recomienda recomiendas recomendacion recomendaciones sugiere sugieres sugerencia sugerencias descarta descartadas intereses horarios cerrado abierto recommend recommends recommendation suggestions suggest excluded opening hours closed",
  },
  {
    id: "gps",
    question: "¿Por qué no aparece mi ubicación?",
    answer: "Activa la ubicación del teléfono. En el navegador, revisa que I·GUIDE tenga permiso para usarla. Vuelve al mapa y espera a que el GPS encuentre tu posición.",
    keywords: "ubicacion ubicame localizar gps posicion permisos permiso mapa senal localizacion location locate position permission permissions map signal",
  },
  {
    id: "mission",
    question: "¿Cómo inicio una misión y registro mi llegada?",
    answer: "Abre la ficha del lugar, inicia la misión y permite el acceso a tu ubicación. Al llegar, abre la misión y espera la confirmación del GPS. La foto es opcional.",
    keywords: "iniciar inicio empiezo mision misiones llegada llegue confirmar foto camara recuerdo memorycard start missions mission arrival arrive camera photo",
  },
  {
    id: "weather",
    question: "¿Cómo paso del clima al itinerario?",
    answer: "En Inicio, abre el pronóstico y toca mañana, tarde o noche del día que quieres salir. Revisa la fecha y las horas del plan. Si se prevé lluvia, Hospes prioriza lugares bajo techo.",
    keywords: "clima pronostico lluvia llueve llover franja franjas tiempo weather forecast rain raining slot",
  },
  {
    id: "transport",
    question: "¿Puedo elegir entre caminar, transporte o taxi?",
    answer: "En Itinerario, elige cómo te moverás antes de armar el plan. Si cambias de opción, vuelve a armarlo para recalcular los traslados. Los tiempos son aproximados.",
    keywords: "caminando caminar pie transporte taxi traslados traslado movilidad bus walk walking transport transportation travel transit",
  },
  {
    id: "sharing",
    question: "¿Cómo comparto mi itinerario?",
    answer: "Abre el plan, toca Compartir y elige WhatsApp o copia el enlace. Antes de enviarlo, puedes abrirlo en otra pestaña para revisar las paradas y los horarios.",
    keywords: "comparto compartir envia enviar enlace enlaces link whatsapp itinerario itinerarios plan planes share sharing send links itinerary itineraries plans",
  },
  {
    id: "favorites",
    question: "¿Cómo quito una reacción sin perder el lugar?",
    answer: "En Favoritos, toca de nuevo la reacción marcada. Las demás se mantienen. Si quitas la última, el lugar sigue en «Guardados».",
    keywords: "favoritos favorito reaccion reacciones quitar quito desactivar encanto recomendable imperdible gusta recomendar guardados favorites favorite favourites reaction reactions remove liked loved recommended",
  },
  {
    id: "booking",
    question: "¿Puedo hacer una reserva con Hospes?",
    answer: "Hospes no hace reservas. Consulta la ficha del local y confirma la disponibilidad directamente con el establecimiento antes de ir.",
    keywords: "reserva reservas reservar mesa booking book reservation reservations table",
  },
  {
    // Fuente: CDC Yellow Book 2026, «High-Altitude Travel and Altitude Illness».
    id: "altitude",
    question: "¿Qué hago con el soroche (mal de altura)?",
    answer: "Huancayo está a unos 3 250 m y Huaytapallana pasa los 4 500 m: el soroche le puede dar a cualquiera, aunque esté en forma. Los dos primeros días camina suave, toma agua y evita el alcohol. Señales: dolor de cabeza con náusea, mareo o mucho cansancio. Si las tienes, no subas más; si empeoran, baja. Confusión, torpeza al caminar o falta de aire en reposo son una emergencia: baja y busca atención médica de inmediato. Antes de Huaytapallana, pasa al menos uno o dos días en Huancayo. Si tienes una enfermedad del corazón o de los pulmones, o ya tuviste soroche fuerte, consulta a tu médico antes de viajar. Si tienes un oxímetro de dedo, o tu tour lleva uno, mídete en Huancayo antes de subir y durante el paseo. En altura la lectura siempre es más baja que en la costa; si es mucho más baja que la de tus acompañantes, no subas. Ojo: los síntomas mandan, una buena lectura no descarta el soroche.",
    keywords: "oximetro oximeter saturacion oxygen soroche altura apunamiento aclimatacion aclimatarme aclimatar mareo huaytapallana nevado altitude sickness acclimatize acclimatization dizzy",
  },
];

export function findHospesHelp(query: string) {
  if (!query.trim()) return topics;

  const words = new Set(
    query.toLowerCase()
      .normalize("NFD")
      .replace(/\p{M}/gu, "")
      .match(/[a-z0-9]{3,}/g) ?? []
  );

  // Contar solo términos relevantes: «cómo» o «dónde» no eligen una respuesta.
  return topics
    .map((topic) => ({
      topic,
      matches: topic.keywords.split(" ").filter((word) => words.has(word)).length,
    }))
    .filter(({ matches }) => matches > 0)
    .sort((a, b) => b.matches - a.matches)
    .map(({ topic }) => topic);
}
