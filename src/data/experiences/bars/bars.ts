import type { Experience } from "../../../types/experience/experience";
import placeholder from "../../../assets/branding/logo-light-bg.png";
import galileo from "../../../assets/optimized/galileo-taberna.webp";
export const bars: Experience[] = [

{
    experienceId:"BAR-0001",

    slug:"cava",

    title:"Cava",

    type:"bar",

    city:"Huancayo",

    image:"",

    description:"uno de los mejores bares de Huancayo, variedad en vino, vodka, tequila, pisco y más... Es genial en pleno corazón de Huancayo",

    latitude:-12.068018431794457, 

    longitude:-75.20950274213135,

    certificationRadiusMeters: 20,

    rating:5.6,

    tags:["bar"],

    environment:"indoor",
    weatherSensitivity:"low",
    terrain:"paved",

    priceRange:"mid",

    openingHours:"18:00-21:00",

    hasDelivery: false,
admissionFee: 0,
coverImage: placeholder, // O string vacío ""
gallery: [],
isActive: true,
estimatedVisitMinutes: 60

},


{
    experienceId:"BAR-0002",

    slug:"galileo-taberna",

    title:"Galileo Taberna",

    type:"bar",

    city:"Huancayo",

    image:galileo,

    description:"El ambiente es increíble. La música es precisa, excelente si les gusta el rock, la comida es muy rica y la atención al cliente es buenísima",

    latitude:-12.069724748253861, 

    longitude:-75.21269449551589,

    certificationRadiusMeters: 20,

    rating:6.6,

    tags:["bar"],

    environment:"indoor",
    weatherSensitivity:"low",
    terrain:"paved",

    priceRange:"mid",

    openingHours:"18:00-00:00",
    hasDelivery: false,
admissionFee: 0,
coverImage: galileo,
    coverAspectRatio: "16 / 9",
gallery: [],
isActive: true,
estimatedVisitMinutes: 60

},


{
    experienceId:"BAR-0003",

    slug:"azotea-18",

    title:"Azotea 18",

    type:"bar",

    city:"Huancayo",

    image:"",

    description:"Rooftop bar con una vista increíble de la ciudad, buena música y un ambiente relajado. Ideal para disfrutar de una noche con amigos.",

    latitude:-12.07062373372751, 

    longitude:-75.2154783044692,

    certificationRadiusMeters: 20,

    rating:5.4,

    tags:["bar"],

    // Está en el último piso, pero el ambiente de atención es interior.
    environment:"indoor",
    weatherSensitivity:"low",
    terrain:"paved",

    priceRange:"mid",

    openingHours:"12:00-00:00",
    hasDelivery: false,
admissionFee: 0,
coverImage: placeholder, // O string vacío ""
gallery: [],
isActive: true,
lastUpdated:"2026-09-11",
operationalVerification:{
  verifiedAt:"2026-09-11",
  precision:"day",
  evidenceSource:"Confirmación directa del Fundador: el ambiente de atención está en el último piso, pero es interior."
},
estimatedVisitMinutes: 60

}
];
