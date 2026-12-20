// Responsable del tratamiento (Ley N.° 29733), confirmado por el Fundador el 17 dic 2026.
// Las variables VITE_PRIVACY_* pueden reemplazarlo; la vista web del piloto no las hereda.
const official = {
  controller: "Christian Barragán Tambini (I.GUIDE) · RUC 10400964055",
  address: "Calle Amazonas 490, Huancayo, Perú",
  email: "tridiprint2020@gmail.com",
};
const valid = (email: string | undefined) => !!email && /^[^\s@?&#]+@[^\s@?&#]+\.[^\s@?&#]+$/.test(email);

const controller = import.meta.env.VITE_PRIVACY_CONTROLLER?.trim();
const address = import.meta.env.VITE_PRIVACY_ADDRESS?.trim();
const email = import.meta.env.VITE_PRIVACY_EMAIL?.trim();

// Solo la configuración explícita del despliegue. Habilita servicios que guardan datos (fotos de portada).
export const configuredPrivacyContact =
  controller && address && email && valid(email) ? { controller, address, email } : null;

// Lo que ven las personas en el aviso: la configuración del despliegue o el responsable oficial.
export const privacyContact = configuredPrivacyContact ?? official;

// Inscripción ante la ANPD (constancia INS-2026-8414, 20 dic 2026).
export const dataBankRegistration = {
  name: ["Quejas y reclamos", "Complaints and claims"] as const,
  code: "PN-2026-853",
  date: "20/12/2026",
};
