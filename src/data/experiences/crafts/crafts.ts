import mercadoImage from "../../../assets/optimized/mercado-huamanmarca.webp";
import type { Experience } from "../../../types/experience/experience";
import placeholder from "../../../assets/branding/logo-light-bg.png";
import casaBarro from "../../../assets/optimized/casa-del-barro-wanka.webp";
import casaArtesano from "../../../assets/optimized/casa-del-artesano.webp";
export const crafts: Experience[] = [
    {
    experienceId:"CRA-0001",

    slug:"casa-del-artesano",

    title:"Casa del Artesano",

    type:"craft",

    city:"Huancayo",

    image:casaArtesano,

    description:"Muchas variedad de artesanía, la atención es muy amable y la calidad y precio van de mano.",

    latitude:-12.068546131012889, 
    longitude:-75.21048292482685,
    certificationRadiusMeters: 20,

    rating:6.6,

    tags:["artesanía", "cerámica", "souvenir"],

    environment:"indoor",
    weatherSensitivity:"low",
    terrain:"paved",

    specialty:"Cerámica Wanka",

    openingHours:"09:00-22:00",
   

coverImage: casaArtesano,
    coverAspectRatio: "16 / 9",
gallery: [],
isActive: true,
estimatedVisitMinutes: 60

},

{
    experienceId:"CRA-0002",

    slug:"casa-del-barro-wanka",

    title:"CASA DEL BARRO WANKA",

    type:"craft",

    city:"Huancayo",

    image:casaBarro,

    description:"Muchas variedad de artesanía, la atención personalizada.",

    latitude:-12.068382032402285, 
    longitude:-75.2092520468082,
    certificationRadiusMeters: 20,

    rating:6.6,

    tags:["artesanía"],

    environment:"indoor",
    weatherSensitivity:"low",
    terrain:"paved",

    specialty:"Artesanía Wanka",

    openingHours:"09:00-22:00",
    

coverImage: casaBarro,
    coverAspectRatio: "16 / 9",
gallery: [],
isActive: true,
estimatedVisitMinutes: 60

}
,
{
    experienceId:"CRA-0005",

    slug:"mercado-artesanias-huamanmarca",

    title:"Mercado de artesanías de Huamanmarca",

    type:"craft",

    city:"Huancayo",

    image: mercadoImage,

    description:"Mercado de artesanías junto a la Plaza Huamanmarca, a pocas cuadras de la Plaza Constitución por la Calle Real.",

    latitude:-12.071061460767067,
    longitude:-75.20770557819725,
    link:"https://www.google.com/maps/dir/?api=1&destination=-12.071061460767067,-75.20770557819725",
    certificationRadiusMeters: 30,

    tags:["artesanía", "souvenir", "mercado"],

    environment:"mixed",
    weatherSensitivity:"low",
    terrain:"paved",

    specialty:"Artesanía del Valle del Mantaro",

    // Horario y dirección confirmados por el Fundador (22/12/2026).
    address:"Jr. Ancash 902, Huancayo",
    openingHours:"09:00-20:00",

coverImage: mercadoImage,
coverAspectRatio: "16 / 9",
gallery: [],
isActive: true,
lastUpdated:"2026-12-23",
estimatedVisitMinutes: 45

},

{
  experienceId: "CRA-0006",
  slug: "san-jeronimo-de-tunan",
  title: "San Jerónimo de Tunán, pueblo platero",
  type: "craft",
  city: "San Jerónimo de Tunán",
  image: placeholder,
  description: "Pueblo de plateros: en sus talleres verás trabajar la filigrana, hilos finos de plata convertidos en joyas. Empieza en la plaza, junto a la iglesia, y pregunta por los talleres abiertos. El miércoles es día de feria.",
  // PROMPERÚ: 16 km de Huancayo. Punto: la iglesia. Cada taller tiene su horario.
  latitude: -11.9485126,
  longitude: -75.2822839,
  link: "https://www.google.com/maps/dir/?api=1&destination=-11.9485126,-75.2822839",
  certificationRadiusMeters: 120,
  tags: ["artesanía", "plata", "pueblo"],
  environment: "mixed",
  weatherSensitivity: "medium",
  terrain: "paved",
  specialty: "Filigrana de plata",
  openingHours: "",
  coverImage: placeholder,
  gallery: [],
  isActive: true,
  lastUpdated: "2026-12-28",
  estimatedVisitMinutes: 90,
},

{
  experienceId: "CRA-0007",
  slug: "hualhuas",
  title: "Hualhuas, pueblo tejedor",
  type: "craft",
  city: "Hualhuas",
  image: placeholder,
  description: "Pueblo de tejedores: en sus talleres familiares verás hilar, teñir con plantas y tejer lana de oveja y alpaca en telar. Empieza en la plaza y pide que te muestren el proceso antes de comprar.",
  // PROMPERÚ: 12 km de Huancayo. Punto: la plaza. Cada taller tiene su horario.
  latitude: -11.9724636,
  longitude: -75.2511426,
  link: "https://www.google.com/maps/dir/?api=1&destination=-11.9724636,-75.2511426",
  certificationRadiusMeters: 120,
  tags: ["artesanía", "tejidos", "pueblo"],
  environment: "mixed",
  weatherSensitivity: "medium",
  terrain: "paved",
  specialty: "Tejido en telar",
  openingHours: "",
  coverImage: placeholder,
  gallery: [],
  isActive: true,
  lastUpdated: "2026-12-28",
  estimatedVisitMinutes: 90,
},

{
  experienceId: "CRA-0008",
  slug: "parque-mates-burilados",
  title: "Parque de los Mates Burilados",
  type: "craft",
  city: "Huancayo",
  image: placeholder,
  description: "Parque con mates gigantes tallados con animales y escenas del campo, en Cochas Chico, el pueblo de los mates burilados. La entrada es libre. Cerca están los talleres donde los artesanos tallan la calabaza a mano y venden su trabajo.",
  // Cochas Chico, El Tambo. Horario publicado en Google Maps; por confirmar en campo.
  latitude: -12.0057536,
  longitude: -75.1932867,
  link: "https://www.google.com/maps/dir/?api=1&destination=-12.0057536,-75.1932867",
  certificationRadiusMeters: 80,
  tags: ["artesanía", "mates", "parque"],
  environment: "outdoor",
  weatherSensitivity: "medium",
  terrain: "paved",
  specialty: "Mates burilados",
  openingHours: "08:00-18:00",
  coverImage: placeholder,
  gallery: [],
  isActive: true,
  lastUpdated: "2026-12-28",
  estimatedVisitMinutes: 60,
},
];
