import mercadoImage from "../../../assets/optimized/mercado-huamanmarca.webp";
import type { Experience } from "../../../types/experience/experience";
import placeholder from "../../../assets/branding/logo-light-bg.png";
export const crafts: Experience[] = [
    {
    experienceId:"CRA-0001",

    slug:"casa-del-artesano",

    title:"Casa del Artesano",

    type:"craft",

    city:"Huancayo",

    image:"",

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
   

coverImage: placeholder, // O string vacío ""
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

    image:"",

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
    

coverImage: placeholder, // O string vacío ""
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

}

];
