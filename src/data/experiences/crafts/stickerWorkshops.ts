import type { CraftExperience } from "../../../types/experience/experience";

// Pines de las fichas comerciales consultadas el 16-12-2026. Son referencias del
// piloto. Completar arrivalLatitude y arrivalLongitude al medir cada puerta.
export const stickerWorkshops = [
  {
    experienceId: "CRA-0003", slug: "casa-mates-burilados", title: "La Casa de los Mates Burilados",
    address: "Jr. Loreto 190 · Cochas Chico, El Tambo",
    // https://www.google.com/maps/search/?api=1&query=Cochas&query_place_id=ChIJxb3LaX69DpERCKHVZkW9uw8
    latitude: -12.0077826, longitude: -75.1935412,
    description: "En Cochas Chico, el buril dibuja historias sobre el mate. Pin de referencia del taller, pendiente de comprobar en la puerta.",
    image: "/images/collectibles/mate-burilado.webp", coverImage: "/images/collectibles/mate-burilado.webp",
    link: "https://www.facebook.com/LaCasadelosMatesBurilados",
    specialty: "Mate burilado", tags: ["artesanía", "mate burilado", "Cochas Chico"],
  },
  {
    experienceId: "CRA-0004", slug: "inka-roca-hualhuas", title: "Inka Roca",
    address: "Jr. Huancayo 640 · Hualhuas",
    // https://www.google.com/maps/search/?api=1&query=Hualhuas&query_place_id=ChIJfdAFyqO-DpERQrKYvOZyBfM
    latitude: -11.9707556, longitude: -75.2554812,
    description: "En Hualhuas, descubre los colores del tejido en telar. Pin de referencia del taller, pendiente de comprobar en la puerta.",
    image: "/images/collectibles/telar-wanka.webp", coverImage: "/images/collectibles/telar-wanka.webp",
    link: "https://www.facebook.com/inkaroca",
    specialty: "Telar wanka", tags: ["artesanía", "telar", "Hualhuas"],
  },
].map((place): CraftExperience => ({
  ...place, type: "craft", city: "Huancayo", isActive: true,
  openingHours: "", certificationRadiusMeters: 20,
}));
