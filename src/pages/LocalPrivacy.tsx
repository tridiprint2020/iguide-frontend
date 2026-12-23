import { useTranslation } from "react-i18next";
import PageHeader from "../components/ui/PageHeader";
import { privacyContact, dataBankRegistration } from "../data/privacyContact";

export default function LocalPrivacy() {
  const { i18n } = useTranslation();
  const tr = (es: string, en: string) => i18n.resolvedLanguage === "en" ? en : es;
  return (
    <main className="privacy-page">
      <article className="privacy-notice">
        <PageHeader />
        <h1>{tr("Aviso de privacidad", "Privacy notice")}</h1>
        {import.meta.env.VITE_PILOT_WEB === "1" ? (<>
          <p>{tr("Lugares propuestos: si recomiendas un lugar o presentas tu establecimiento, envías su nombre, ubicación, tus comentarios y, si la adjuntas, una foto. Solo los usamos para evaluar el lugar y, si se aprueba, publicarlo. No envíes fotos con personas reconocibles.",
            "Suggested places: if you recommend a place or add your business, you send its name, location, your comments and, if you attach one, a photo. We use them only to review the place and, if approved, publish it. Don’t send photos with recognizable people.")}</p>
          {import.meta.env.VITE_VERCEL_ENV === "production" &&
            <p>{tr("Medición de visitas: Vercel Web Analytics cuenta las visitas de forma anónima y sin cookies (páginas vistas, de qué enlace o QR llegaste y tipo de dispositivo). No recibe tu nombre ni tu ubicación GPS.",
              "Visit measurement: Vercel Web Analytics counts visits anonymously and without cookies (pages viewed, which link or QR brought you, and device type). It does not receive your name or GPS location.")}</p>}
          <p>{tr("Si abres esta prueba privada en Vercel, ese servicio verifica el acceso y puede registrar tu dirección IP y las páginas solicitadas. Usa un apodo y datos de prueba. Las invitaciones a grupos están desactivadas. El informe de sugerencias se prepara en tu dispositivo. Si decides abrirlo en WhatsApp, copiarlo o compartirlo, incluye tu texto, categoría, versión, pantalla, idioma, un código y el lugar de la ficha si corresponde. No adjunta fotos ni tu GPS. El botón de WhatsApp, cuando está disponible, lleva a I·GUIDE. El equipo puede guardar el informe en su bandeja local para darle seguimiento.",
            "When you open this private pilot on Vercel, Vercel verifies access and may log your IP address and page requests. Use a nickname and sample data. Group invitations are disabled. Feedback is prepared on this device. If you copy or share it, the report includes your text, category, version, screen, language, a reference code and any relevant listing. No photos or GPS are attached. The WhatsApp button, when available, opens the I·GUIDE chat. The team may save the report in its local inbox to follow up.")}</p>
        </>) : <>
        <p>{tr("Piloto privado de I·GUIDE en esta computadora. Usa un apodo y datos de prueba. Los borradores de administración se guardan en este navegador y se pueden quitar desde el editor.",
          "Private I·GUIDE pilot on this computer. Use a nickname and sample data. Editor drafts are kept in this browser and can be removed in the editor.")}</p>
        <section>
          <h2>{tr("Sugerencias y quejas", "Feedback and complaints")}</h2>
          <p>{tr("Al guardar, el servidor de esta computadora crea un archivo en la carpeta datos-privados. Incluye el mensaje, un identificador, el tipo de reporte, la versión, la pantalla, el idioma, la hora, el estado y la referencia a la ficha si corresponde. La bandeja requiere un código de acceso y permite importar informes compartidos y exportar los pendientes. La aplicación no adjunta tu ubicación ni fotos.",
            "Saving creates a file in the datos-privados folder on this computer. It contains the message, an identifier, report type, version, screen, language, time, status and the relevant listing if applicable. The inbox requires an access code and allows importing shared reports and exporting open cases. The app does not attach your location or photos.")}</p>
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
          <h2>{tr("Mi prueba y los lugares","My trial and places")}</h2>
          <p>{tr("El conteo empieza apagado. Al activarlo, esta pestaña guarda un código de prueba, funciones usadas y hasta diez fichas, destinos iniciados y llegadas por categoría. Los lugares se identifican por código y pueden revelar dónde estuviste. El resumen omite coordenadas, rutas, horas de visita, consultas y fotos.",
            "Activity counting is off by default. If enabled, this tab stores a trial code, features used and up to ten listings, mission starts and arrivals per category. Place codes can reveal where you went. Summaries omit coordinates, routes, visit times, searches and photos.")}</p>
          <p>{tr("Puedes opinar sin compartir esos datos. Solo se incluyen si marcas la casilla y decides guardar o compartir el informe. I·GUIDE lo usa para comparar las pruebas y mejorar la app. En Inicio puedes detener y borrar el conteo de la pestaña. Esto no borra informes ya enviados.",
            "You can respond without sharing activity. It is only included if you tick the checkbox and decide to save or share the report. I·GUIDE uses these reports to compare trials and improve the app. Stop and clear the tab’s activity on Home. This does not erase reports you already sent.")}</p>
        </section>
        {import.meta.env.PILOT_EMAIL&&<section>
          <h2>{tr("Correo · I·GUIDE","Email · I·GUIDE")}</h2>
          <p>{tr("Al tocar «Enviar por correo», tu app de correo abre un mensaje para I·GUIDE con el texto del informe. Si lo envías, I·GUIDE recibirá tu dirección de correo y el nombre de tu cuenta. Puedes revisar o cancelar el envío. I·GUIDE usa estos correos solo para corregir y mejorar la app, y puede responderte para avisarte que lo resolvió.",
            "Tapping Send by email opens a message to I·GUIDE in your email app with the report text. If you send it, I·GUIDE will receive your email address and account name. You may review or cancel. I·GUIDE uses these emails only to fix and improve the app, and may reply to let you know it was resolved.")}</p>
        </section>}
        {import.meta.env.PILOT_WHATSAPP&&<section>
          <h2>WhatsApp · I·GUIDE</h2>
          <p>{tr("Al abrir WhatsApp, el enlace incluye el texto del informe. Si pulsas Enviar en el chat, I·GUIDE verá tu número y los datos de perfil visibles para el destinatario. Puedes revisar o cancelar el envío. Se aplican las condiciones de WhatsApp.",
            "Opening WhatsApp puts the report text in the link. When you tap Send in the chat, I·GUIDE will see your number and any profile details visible to the recipient. You may review or cancel. WhatsApp’s terms apply.")}</p>
        </section>}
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
          <h2>{tr("Responsable y contacto", "Controller and contact")}</h2>
          {privacyContact ? <dl>
            <dt>{tr("Responsable del tratamiento", "Data controller")}</dt><dd>{privacyContact.controller}</dd>
            <dt>{tr("Domicilio de atención", "Contact address")}</dt><dd>{privacyContact.address}</dd>
            <dt>{tr("Correo", "Email")}</dt><dd><a href={"mailto:"+privacyContact.email}>{privacyContact.email}</a></dd>
            <dt>{tr("Banco de datos inscrito", "Registered data bank")}</dt>
            <dd>{tr(
              `«${dataBankRegistration.name[0]}», Registro Nacional de Protección de Datos Personales, código ${dataBankRegistration.code} (${dataBankRegistration.date}).`,
              `“${dataBankRegistration.name[1]}”, Peru's National Personal Data Protection Register, code ${dataBankRegistration.code} (${dataBankRegistration.date}).`)}</dd>
          </dl> :
            <p>{tr("Este ensayo es de uso interno. Falta confirmar el responsable, su domicilio y el correo de atención antes de invitar a clientes.",
              "This is an internal trial. The controller, address and contact email still need confirmation before customers are invited.")}</p>}
        </section>
        {privacyContact&&<section>
          <h2>{tr("Dónde se guardan tus mensajes", "Where your messages are kept")}</h2>
          <p>{tr("Las sugerencias y quejas que envías llegan al correo de Gmail (Google LLC) o a WhatsApp (WhatsApp LLC), cuyos servidores están en Estados Unidos. Para leerlas y resumirlas, I·GUIDE puede usar el asistente de inteligencia artificial Claude (Anthropic PBC, Estados Unidos). No se venden ni se comparten con otros.",
            "The suggestions and complaints you send arrive at a Gmail account (Google LLC) or WhatsApp (WhatsApp LLC), whose servers are in the United States. To read and summarise them, I·GUIDE may use the Claude AI assistant (Anthropic PBC, United States). They are not sold or shared with anyone else.")}</p>
        </section>}
        {privacyContact&&<section>
          <h2>{tr("Tus derechos", "Your rights")}</h2>
          <p>{tr("Para pedir acceso, rectificación, cancelación u oposición, o revocar un consentimiento cuando corresponda, escribe al correo del responsable e indica qué derecho quieres ejercer.",
            "To request access, rectification, cancellation or objection, or to withdraw consent where applicable, email the data controller and say which right you want to exercise.")}</p>
          <p>{tr("También puedes acudir a la Autoridad Nacional de Protección de Datos Personales de Perú.",
            "You can also contact Peru's National Authority for Personal Data Protection.")} <a href="https://www.gob.pe/9270" target="_blank" rel="noopener noreferrer">{tr("Consultar los derechos ARCO","Read about your data rights")}</a></p>
        </section>}
      </article>
    </main>
  );
}
