import { useTranslation } from "react-i18next";
import PageHeader from "../components/ui/PageHeader";
import { privacyContact } from "../data/privacyContact";

export default function LocalPrivacy() {
  const { i18n } = useTranslation();
  const tr = (es: string, en: string) => i18n.resolvedLanguage === "en" ? en : es;
  return (
    <main className="privacy-page">
      <article className="privacy-notice">
        <PageHeader />
        <h1>{tr("Aviso de privacidad", "Privacy notice")}</h1>
        {import.meta.env.VITE_PILOT_WEB === "1" ? (
          <p>{tr("Esta prueba privada de I.GUIDE está alojada en Vercel. Vercel verifica el acceso y puede registrar tu dirección IP y las páginas solicitadas. Usa un apodo y datos de prueba. Las invitaciones a grupos están desactivadas. El informe de sugerencias se prepara en tu dispositivo. Si decides copiarlo o compartirlo, incluye tu texto, la versión, la pantalla y el idioma. Tú eliges la aplicación y el destinatario.",
            "Vercel hosts this private I.GUIDE test. Vercel verifies access and may log your IP address and page requests. Use a nickname and sample data. Group invitations are disabled. Feedback is prepared on this device. If you copy or share it, the report includes your text, version, screen and language. You choose the app and recipient.")}</p>
        ) : <>
        <p>{tr("Piloto privado de I.GUIDE en esta computadora. Usa un apodo y datos de prueba. Los borradores de administración se guardan en este navegador y se pueden quitar desde el editor.",
          "Private I.GUIDE pilot on this computer. Use a nickname and sample data. Editor drafts are kept in this browser and can be removed in the editor.")}</p>
        <section>
          <h2>{tr("Sugerencias y quejas", "Feedback and complaints")}</h2>
          <p>{tr("Al guardar, el servidor de esta computadora crea un archivo en la carpeta datos-privados. Incluye el mensaje, un identificador, el tipo de reporte, la versión, la pantalla, el idioma y la hora. La aplicación no adjunta tu ubicación ni fotos.",
            "Saving creates a file in the datos-privados folder on this computer. It contains the message, an identifier, report type, version, screen, language and time. The app does not attach your location or photos.")}</p>
          <p>{tr("Omite nombres, teléfonos, correos y direcciones. El filtro puede pasar por alto datos personales. Quien tenga acceso a esa carpeta podrá leer los mensajes. Para borrar un reporte, elimina su archivo JSON de la carpeta. Borrar los datos del navegador no lo elimina.",
            "Omit names, phone numbers, emails and addresses. The filter can miss personal details. Anyone with access to that folder can read the messages. Delete the report’s JSON file from the folder to remove it. Clearing browser data does not remove reports.")}</p>
        </section>
        <section>
          <h2>{tr("Grupos", "Groups")}</h2>
          <p>{tr("Quien tenga la invitación puede ver el plan. Comparte el enlace solo con quien deba participar. Cada navegador conserva su clave. El servidor local mantiene en memoria el encuentro, destino, hora, símbolos, claves protegidas y confirmaciones de llegada. El grupo vence seis horas después de la cita o al reiniciar el servidor.",
            "Anyone with an invitation can see the plan. Only share the link with intended participants. Each browser keeps its own key. The local server holds meeting details, destination, time, symbols, hashed keys and arrival confirmations in memory. Groups expire six hours after the meeting or when the server restarts.")}</p>
          <p>{tr("Puedes salir antes de la cita. La verificación de llegada usa el GPS del dispositivo y comunica al grupo la llegada sin enviar las coordenadas.",
            "You can leave before the meeting. Arrival is checked using your device’s GPS. The group receives an arrival confirmation without your coordinates.")}</p>
        </section>
        </>}
        <section>
          <h2>{tr("Permisos y recuerdos", "Permissions and memories")}</h2>
          <p>{tr("El navegador pide permiso para usar la ubicación en recorridos y lugares cercanos, y la cámara para fotos y realidad aumentada. Puedes cambiar los permisos en el navegador. El perfil, favoritos, planes y recorridos se guardan en este navegador. Al borrar los datos del sitio se pierde la información guardada aquí.",
            "The browser asks for location access for routes and nearby places, and camera access for photos and augmented reality. You can change permissions in your browser. Your profile, favourites, plans and routes are kept in this browser. Clearing site data removes the information saved here.")}</p>
          <p>{tr("Revisa tus recuerdos antes de compartirlos. Los archivos descargados y las copias compartidas se conservan en los destinos elegidos.",
            "Review memories before sharing. Downloads and shared copies remain at the destinations you choose.")}</p>
        </section>
        <section>
          <h2>{tr("Conexiones a Internet", "Internet connections")}</h2>
          <p>{tr("OpenStreetMap recibe solicitudes de la zona visible del mapa y Open-Meteo recibe las coordenadas de la consulta del clima. Ambos servicios pueden ver tu dirección IP. Al abrir enlaces externos se aplican los avisos de esos servicios.",
            "OpenStreetMap receives requests for the visible map area and Open-Meteo receives the coordinates of the weather query. Both services can see your IP address. External links follow the destination service’s notice.")}</p>
          <p>{import.meta.env.VITE_PILOT_WEB === "1"
            ? tr("Hospes usa el catálogo local. Tus preguntas se procesan en el dispositivo y la IA externa está desactivada.",
              "Hospes uses the local catalogue. Your questions are processed on this device and external AI is disabled.")
            : tr("Hospes responde con el catálogo local. La IA externa está desactivada por defecto. Si se configura y marcas la casilla de consentimiento, la pregunta se envía a OpenAI para interpretar tu intención. Evita datos personales.",
            "Hospes uses the local catalogue. External AI is off by default. If configured, and only if you tick the consent box, your question is sent to OpenAI to interpret your intent. Avoid personal details.")}</p>
        </section>
        <section>
          <h2>{tr("Contacto", "Contact")}</h2>
          {privacyContact ? <p>{privacyContact.controller} · {privacyContact.address} · <a href={"mailto:"+privacyContact.email}>{privacyContact.email}</a></p> :
            <p>{tr("Este ensayo es de uso interno. Falta confirmar el responsable, su domicilio y el correo de atención antes de invitar a clientes.",
              "This is an internal trial. The controller, address and contact email still need confirmation before customers are invited.")}</p>}
        </section>
      </article>
    </main>
  );
}
