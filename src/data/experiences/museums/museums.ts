// museums.ts
import type { Experience } from "../../../types/experience/experience";
import wariwillkaImage from "../../../assets/optimized/wariwillka.webp";
export const museums: Experience[] = [

{
    experienceId:"MUS-0001",

    slug:"museo-salesiano-vicente-rasetto",

    title:"Museo Salesiano Vicente Rasetto",

    type:"museum",

    city:"Huancayo",

    image:"",

    // Colecciones: inventario MINCETUR 1179 y Guía de Museos MINCUL 2023.
    description:"Museo ubicado en el Colegio Salesiano Santa Rosa, en El Tambo. Reúne colecciones de historia natural y arqueología, además de fósiles, minerales, monedas y estampillas. Una visita para conocer la biodiversidad y el patrimonio cultural del Perú. Confirma con el museo los horarios, la tarifa y las condiciones para tomar fotografías.",

    address:"Jr. Santa Rosa 299, El Tambo",

    latitude:-12.065556297758183, 

    longitude:-75.21436104549964,

    certificationRadiusMeters: 20,

    // Tarifa actual pendiente de confirmación; no presentar S/0 como dato.

    rating:6.6,

    tags:["museo"],

    environment:"indoor",
    weatherSensitivity:"low",
    terrain:"paved",

    // Horario confirmado por el Fundador (22/12/2026): mañanas de lunes a sábado;
    // tardes de lunes a jueves hasta las 17:00 y el viernes hasta las 18:00; domingo cerrado.
    openingHours:"09:00-13:00",
    weeklySchedule:{
      days:[1,2,3,4,5,6],
      opensAt:"09:00",
      closesAt:"13:00",
      additionalPeriods:[
        { days:[1,2,3,4], opensAt:"15:00", closesAt:"17:00" },
        { days:[5], opensAt:"15:00", closesAt:"18:00" },
      ],
    },
    guidedTours: false,
exhibitions: ["Colección Permanente"],
coverImage: "",
gallery: [],
isActive: true,
lastUpdated: "2026-12-22",
estimatedVisitMinutes: 90

},


{
    experienceId:"MUS-0002",

    slug:"museo-de-sitio-y-santuario-arqueológico-de-wariwillka",

    title:"Museo de Sitio y Santuario Arqueológico de Wariwillka",

    type:"museum",

    city:"Huancayo",

    image:wariwillkaImage,

    description:"Museo creado en 1965, con una momia muy bien conservada y una zona arqueológica.",

    latitude:-12.117197981744543, 

    longitude:-75.20625129646363,

    certificationRadiusMeters: 20,

    admissionFee:0,

    rating:6.6,

    tags:["museo"],

    environment:"mixed",
    weatherSensitivity:"high",
    avoidWhenWet:true,
    terrain:"paved",

    openingHours:"09:00-17:00",
    guidedTours: false,
exhibitions: ["Colección Permanente"],
coverImage: wariwillkaImage,
    coverAspectRatio: "16 / 9",
    coverCredit: {
      author: "PsamatheM",
      sourceUrl: "https://commons.wikimedia.org/wiki/File:Wariwillka_(Huancayo)-nX-23.jpg",
      license: "CC BY-SA 4.0",
      licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
      cropped: true,
    },
gallery: [],
isActive: true,
estimatedVisitMinutes: 90

},

{
  experienceId: "MUS-0003",
  slug: "convento-de-ocopa",
  title: "Convento de Santa Rosa de Ocopa",
  type: "museum",
  city: "Santa Rosa de Ocopa",
  image: "",
  description: "Convento franciscano fundado en 1725, de donde partían los misioneros a la Amazonía. Guarda una biblioteca de unos 20 000 volúmenes, pinturas y un museo. La visita es guiada y dura cerca de una hora. Cierra los martes y al mediodía: llega temprano en cada turno.",
  latitude: -11.8739069,
  longitude: -75.2943142,
  link: "https://www.google.com/maps/dir/?api=1&destination=-11.8739069,-75.2943142",
  certificationRadiusMeters: 60,
  // PROMPERÚ (ytuqueplanes, 2025): adultos S/ 10, universitarios S/ 5, escolares S/ 3, niños S/ 2.
  admissionFee: 10,
  tags: ["museo", "historia", "religioso"],
  environment: "indoor",
  weatherSensitivity: "low",
  terrain: "paved",
  // Guía de Junín, PROMPERÚ: miércoles a lunes, 9:00-11:00 y 15:00-17:00. Martes cerrado.
  openingHours: "09:00-11:00",
  weeklySchedule: { days: [0, 1, 3, 4, 5, 6], opensAt: "09:00", closesAt: "11:00",
    additionalPeriods: [{ days: [0, 1, 3, 4, 5, 6], opensAt: "15:00", closesAt: "17:00" }] },
  guidedTours: true,
  exhibitions: ["Biblioteca", "Pinacoteca", "Museo de historia natural"],
  coverImage: "",
  gallery: [],
  isActive: true,
  lastUpdated: "2026-12-28",
  estimatedVisitMinutes: 60,
},
{
  experienceId: "MUS-0004",
  slug: "yalpana-wasi",
  title: "Yalpana Wasi, Lugar de la Memoria",
  type: "museum",
  city: "Chilca",
  image: "",
  description: "Museo sobre la violencia que vivió la región entre 1980 y 2000, contada con fotos, murales, mates burilados y alfombras. Son cinco pisos por escaleras y el tema es fuerte: piénsalo bien si vas con niños. Abre lunes, miércoles y viernes por la mañana. El ingreso es gratuito. Confirma antes de ir, porque su horario cambia.",
  address: "Jr. Mariscal Castilla 851, Chilca",
  // Popular en Tripadvisor. Punto de Google Maps.
  latitude: -12.0796365,
  longitude: -75.1984756,
  link: "https://www.google.com/maps/dir/?api=1&destination=-12.0796365,-75.1984756",
  certificationRadiusMeters: 60,
  tags: ["museo", "historia"],
  environment: "indoor",
  weatherSensitivity: "low",
  terrain: "paved",
  // Ministerio de Cultura: lunes, miércoles y viernes, 9:30-13:00. Google pone lunes a viernes, 9:00-13:00. Por confirmar en campo.
  openingHours: "09:30-13:00",
  weeklySchedule: { days: [1, 3, 5], opensAt: "09:30", closesAt: "13:00" },
  guidedTours: false,
  exhibitions: ["Exposición permanente"],
  coverImage: "",
  gallery: [],
  isActive: true,
  lastUpdated: "2026-12-31",
  estimatedVisitMinutes: 75,
},
];
