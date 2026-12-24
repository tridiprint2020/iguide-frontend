import { region } from "../data/region";
import type {
  MemoryCardData,
} from "../types/memoryCard";
import {
  renderMemoryCardBlob,
} from "./memoryCardRenderEngine";
import { tx } from "../i18n";
import { catalog } from "../data/catalog";

/**
 * Enlace corto a la misión: /m/<slug>. Con dominio propio quedará como iguide.pe/m/la-serranita.
 */
export function buildMissionShareUrl(experienceId: string | undefined, origin: string): string | null {
  if (!experienceId) return null;
  const slug = catalog.find(item => item.experienceId === experienceId)?.slug;
  return slug ? `${origin.replace(/\/$/, "")}/m/${encodeURIComponent(slug)}` : null;
}

export interface SharePayload {
  title: string;
  text: string;
}

function sanitizeFileName(
  value: string
): string {
  return value
    .normalize("NFD")
    .replace(
      /[\u0300-\u036f]/g,
      ""
    )
    .replace(
      /[^a-zA-Z0-9-_]+/g,
      "-"
    )
    .replace(
      /-+/g,
      "-"
    )
    .replace(
      /(^-|-$)/g,
      ""
    )
    .toLowerCase();
}

export function buildShareText(
  cardData: MemoryCardData,
  origin = typeof window === "undefined" ? "" : window.location.origin
): string {
  const note =
    cardData.note?.trim();
  const memoryCount = cardData.stats.totalMemories;
  const memorySummary =
    memoryCount === 1
      ? tx("1 recuerdo")
      : tx("{{count}} recuerdos", { count: memoryCount });

  const sections = [
    // «I·GUIDE» con punto medio, como el logo: con punto normal lo convierte WhatsApp en un enlace (.guide es un dominio).
    tx("Descubrí {{title}} en {{city}} con I·GUIDE.", {
      title: cardData.title,
      city: cardData.city,
    }),
    note
      ? `“${note}”`
      : null,
    tx("Recorrido: {{km}} km · {{memories}}", { km: cardData.stats.totalDistanceKm.toFixed(2), memories: memorySummary }),
    (() => {
      const url = origin ? buildMissionShareUrl(cardData.experienceId, origin) : null;
      return url ? tx("¿Te animas? Vive esta misión: {{url}}", { url }) : null;
    })(),
    tx("No visites. Pertenece. Vive el {{region}} como un local.", { region: tx(region.name) }),
    "#IGuide #LiveLikeLocal #FeelTheCity",
  ];

  return sections
    .filter(
      (
        section
      ): section is string =>
        Boolean(section)
    )
    .join("\n\n");
}

async function nativeShare(
  payload: SharePayload,
  file?: File
): Promise<boolean> {
  if (!navigator.share) {
    await navigator.clipboard.writeText(
      payload.text
    );

    alert(
      tx("Descripción copiada. Ya puedes pegarla en tu red favorita.")
    );

    return false;
  }

  try {
    const shareData:
      ShareData = {
      title:
        payload.title,
      text:
        payload.text,
    };

    if (
      file &&
      navigator.canShare?.({
        files: [file],
      })
    ) {
      shareData.files =
        [file];
    }

    await navigator.share(
      shareData
    );

    return true;
  } catch (error) {
    if (
      error instanceof DOMException &&
      error.name ===
        "AbortError"
    ) {
      return false;
    }

    throw error;
  }
}

export const shareEngine = {
  async downloadImage(
    cardData: MemoryCardData,
    _nodeRef: HTMLElement | null
  ): Promise<boolean> {
    void _nodeRef;

    try {
      const blob =
        await renderMemoryCardBlob(cardData);

      const objectUrl =
        URL.createObjectURL(
          blob
        );

      const anchor =
        document.createElement(
          "a"
        );

      anchor.href =
        objectUrl;

      anchor.download =
        `iguide-${sanitizeFileName(
          cardData.title ||
            cardData.placeLabel ||
            "memory-card"
        )}-${Date.now()}.jpg`;

      document.body.appendChild(
        anchor
      );

      anchor.click();
      anchor.remove();

      window.setTimeout(
        () =>
          URL.revokeObjectURL(
            objectUrl
          ),
        1500
      );

      alert(
        tx("MemoryCard guardada. Búscala en la carpeta Descargas de tu celular.")
      );

      return true;
    } catch (error) {
      console.error(
        "No se pudo descargar la MemoryCard:",
        error
      );

      alert(
        tx("No se pudo preparar la imagen. Inténtalo nuevamente.")
      );

      return false;
    }
  },

  async shareMemory(
    cardData: MemoryCardData,
    _nodeRef?: HTMLElement | null
  ): Promise<boolean> {
    void _nodeRef;

    const payload:
      SharePayload = {
      title:
        tx("Mi momento en {{title}}", { title: cardData.title }),
      text:
        buildShareText(
          cardData
        ),
    };

    try {
      const blob = await renderMemoryCardBlob(cardData);

      const file =
        new File(
          [blob],
          `iguide-${sanitizeFileName(
            cardData.title
          )}.jpg`,
          {
            type:
              "image/jpeg",
          }
        );

      return await nativeShare(
        payload,
        file
      );
    } catch (error) {
      console.error(
        "No se pudo compartir la MemoryCard:",
        error
      );

      await navigator.clipboard.writeText(
        payload.text
      );

      alert(
        tx("No se pudo adjuntar la imagen, pero la descripción quedó copiada.")
      );

      return false;
    }
  },

  async copyShareText(
    cardData: MemoryCardData
  ): Promise<string> {
    const text =
      buildShareText(
        cardData
      );

    await navigator.clipboard.writeText(
      text
    );

    alert(
      tx("Descripción copiada.")
    );

    return text;
  },

  async copyShareLink(
    cardData: MemoryCardData
  ): Promise<string> {
    return this.copyShareText(
      cardData
    );
  },

  async shareAchievement(
    title: string,
    description: string
  ): Promise<boolean> {
    return nativeShare({
      title:
        tx("Explorador de {{title}}", { title }),
      text:
        `${description}\n\n${tx("No visites. Pertenece. Vive el {{region}} como un local.", { region: tx(region.name) })}\n\n#IGuide #LiveLikeLocal`,
    });
  },
};
