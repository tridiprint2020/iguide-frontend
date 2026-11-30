import type {
  MemoryCardData,
} from "../types/memoryCard";
import {
  renderMemoryCardBlob,
} from "./memoryCardRenderEngine";
import { tx } from "../i18n";
import { memoryShareCaption, getMemoryShareUrl } from "./memoryPlaceLink";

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

async function nativeShare(
  payload: SharePayload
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

function downloadCardBlob(blob: Blob, cardData: MemoryCardData) {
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

      downloadCardBlob(blob, cardData);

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
        memoryShareCaption(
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

      if (navigator.canShare?.({ files: [file] }) && navigator.share) {
        try {
          await navigator.share({ ...payload, files: [file] });
          return true;
        } catch (error) {
          if (error instanceof DOMException && error.name === "AbortError") return false;
        }
      }
      downloadCardBlob(blob, cardData);
      alert(tx("Tu tarjeta se descargó como JPG. Puedes compartirla desde Descargas."));
      return false;
    } catch {
      alert(tx("No se pudo preparar la imagen. Inténtalo nuevamente."));
      return false;
    }
  },

  async copyShareText(
    cardData: MemoryCardData
  ): Promise<string> {
    const text =
      memoryShareCaption(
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
    const url = getMemoryShareUrl(cardData);
    if (!url) return this.copyShareText(cardData);
    await navigator.clipboard.writeText(url);
    return url;
  },

  async shareAchievement(
    title: string,
    description: string
  ): Promise<boolean> {
    return nativeShare({
      title:
        tx("Explorador de {{title}}", { title }),
      text:
        `${description}\n\n${tx("No visites. Pertenece. Vive la ciudad como un local.")}\n\n#IGuide #LiveLikeLocal`,
    });
  },
};
