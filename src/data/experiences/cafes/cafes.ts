import type { Experience } from "../../../types/experience/experience";
import placeholder from "../../../assets/branding/logo-light-bg.png";
import laPetiteBakery from "../../../assets/optimized/la-petite-bakery.webp";
import laSerranita from "../../../assets/optimized/la-serranita.webp";
import bicho from "../../../assets/optimized/bicho.webp";
export const cafes: Experience[] = [

{
    experienceId:"CAF-0001",

    slug:"bicho",

    title:"Bicho",

    type:"cafe",

    city:"Huancayo",

    image:bicho,

    // Café de especialidad confirmado por el Fundador el 19/10/2026.
    description:"Cafetería de especialidad de Huancayo, una opción local para disfrutar de un café y hacer una pausa durante tu recorrido por la ciudad.",

    latitude:-12.068743208762504, 

    longitude:-75.21075289115389,

    certificationRadiusMeters: 20,

    rating:6.6,

    tags:["café"],
    environment:"indoor",
    weatherSensitivity:"low",
    terrain:"paved",

    cuisine:"cafetería",

    priceRange:"mid",

    openingHours:"08:00-21:00",
    hasDelivery: false,
admissionFee: 0,
coverImage: bicho,
    coverAspectRatio: "16 / 9",
gallery: [],
isActive: true,
lastUpdated: "2026-12-29",
estimatedVisitMinutes: 60

},

{
    experienceId:"CAF-0002",

    slug:"la-petite-bakery",

    title:"La Petite Bakery",

    type:"cafe",

    city:"Huancayo",

    image:laPetiteBakery,

    description:"El lugar es bonito, la atención es muy amable y el personal se nota detallista, eso se agradece. La presentación también está muy cuidada. ",

    latitude:-12.068481796239867, 

    longitude:-75.21227905401689,

    certificationRadiusMeters: 20,

    rating:6.6,

    tags:["café"],
    environment:"indoor",
    weatherSensitivity:"low",
    terrain:"paved",

    cuisine:"cafetería",

    priceRange:"mid",

    openingHours:"08:00-21:00",
    hasDelivery: false,
admissionFee: 0,
coverImage: laPetiteBakery,
    coverAspectRatio: "16 / 9",
gallery: [],
isActive: true,
estimatedVisitMinutes: 60

},

{
    experienceId:"CAF-0003",

    slug:"t'ika-cafe-bar",

    title:"T'ika Café Lounge",

    type:"cafe",

    city:"Huancayo",

    image:"",

    description:"Lugar super cómodo y ambientado, con mesas y sillas super cómodas para un distraerse de la rutina diaria, tiene una amplia variedad de productos al gusto del consumidor contando tambien con una atención rapida y personal amable.",

    latitude:-12.0593990955144, 
    longitude:-75.20385851555682,
    certificationRadiusMeters: 20,

    rating:6.6,

    tags:["café"],
    environment:"indoor",
    weatherSensitivity:"low",
    terrain:"paved",

    cuisine:"cafetería",

    priceRange:"mid",

    openingHours:"11:00-24:00",
    hasDelivery: false,
admissionFee: 0,
coverImage: placeholder, // O string vacío ""
gallery: [],
isActive: true,
estimatedVisitMinutes: 60

},

{
    experienceId: "CAF-0101",

    slug: "la-serranita",

    title: "La Serranita",

    type: "cafe",

    subtype: "icecream",

    placeCategory: "icecream_shop",

    listingStatus: "access_point",

    city: "Huancayo",

    image: laSerranita,

    description: "Heladería de Huancayo y punto de acceso I·GUIDE.",

    latitude: -12.067779937071837,

    longitude: -75.20962107923576,

    arrivalLatitude: -12.067779937071837,

    arrivalLongitude: -75.20962107923576,

    link: "https://www.google.com/maps/dir/?api=1&destination=-12.067779937071837,-75.20962107923576",

    certificationRadiusMeters: 20,

    rating: 7.3,

    tags: ["heladería"],
    environment: "indoor",
    weatherSensitivity: "low",
    terrain: "paved",

    cuisine: "heladería",

    openingHours: "09:00-21:00",

    weeklySchedule: {
      days: [0, 1, 2, 3, 4, 5, 6],
      opensAt: "09:00",
      closesAt: "21:00",
      closedOnHolidays: false,
    },

    coverImage: laSerranita,
    coverAspectRatio: "16 / 9",

    gallery: [],

    isActive: true,

    lastUpdated: "2026-12-29",

    estimatedVisitMinutes: 60,

    operationalVerification: {
      verifiedAt: "2026-09-08",
      precision: "day",
      evidenceSource:
        "Confirmación del Fundador basada en visita personal realizada aproximadamente tres días antes del 2026-09-11.",
    },

},

{
    experienceId: "CAF-0102",

    slug: "polares-gelato-italiano",

    title: "Polares – Auténtico Gelato Italiano",

    type: "cafe",

    subtype: "icecream",

    placeCategory: "icecream_shop",

    listingStatus: "editorial",

    city: "Huancayo",

    image: placeholder,

    description: "Heladería seleccionada por I·GUIDE en Huancayo.",

    latitude: -12.062358635910979,

    longitude: -75.20661775767118,

    arrivalLatitude: -12.062358635910979,

    arrivalLongitude: -75.20661775767118,

    link: "https://www.google.com/maps/dir/?api=1&destination=-12.062358635910979,-75.20661775767118",

    certificationRadiusMeters: 20,

    rating: 7.7,

    tags: ["heladería"],
    environment: "indoor",
    weatherSensitivity: "low",
    terrain: "paved",

    cuisine: "heladería",

    openingHours: "11:00-18:30",

    weeklySchedule: {
      days: [0, 1, 2, 3, 4, 5, 6],
      opensAt: "11:00",
      closesAt: "18:30",
      closedOnHolidays: true,
    },

    coverImage: placeholder,

    gallery: [],

    isActive: true,

    lastUpdated: "2026-09-11",

    estimatedVisitMinutes: 60,

    operationalVerification: {
      verifiedAt: "2026-08-28",
      precision: "day",
      evidenceSource:
        "Confirmación del Fundador basada en visita personal realizada aproximadamente dos semanas antes del 2026-09-11.",
    },

},

{
  experienceId: "CAF-0103",
  slug: "imaginarte",
  certificationRadiusMeters: 20,
  title: "Imaginarte",
  // Bar artesanal, no un lugar cultural (corrección del Fundador, 22/12/2026).
  type: "bar",
  listingStatus: "pilot_partner",
  city: "Huancayo",
  address: "San Judas Tadeo 545, San Carlos",
  latitude: -12.050103736925946,
  longitude: -75.19981733542967,
  description: "Bar artesanal en San Carlos, con actividades que se anuncian en su página.",
  tags: ["bar", "bar artesanal"],
  environment: "indoor",
  weatherSensitivity: "low",
  weeklySchedule: {
    days: [1, 2, 3, 4],
    opensAt: "14:00",
    closesAt: "21:00",
    additionalPeriods: [{ days: [5, 6], opensAt: "14:00", closesAt: "22:00" }],
  },
  reservationRequired: false,
  admissionRequired: false,
  admissionFee: 0,
  hospesTip: "Algunas actividades tienen un costo aparte. Consulta el precio en el anuncio de cada actividad.",
  programLinks: [
    { platform: "Facebook", url: "https://www.facebook.com/106839109355679/" },
  ],
  image: "",
  coverImage: "",
  isActive: true,
  lastUpdated: "2026-12-22",
  operationalVerification: {
    verifiedAt: "2026-12-02",
    precision: "day",
    evidenceSource: "El fundador confirmó el local, su ubicación, el horario, el cierre dominical, la atención bajo techo sin reserva, el ingreso libre y las actividades con precio aparte. El 22/12/2026 aclaró que es un bar artesanal, no un lugar cultural.",
  },
}

];
