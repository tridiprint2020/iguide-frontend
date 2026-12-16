import type { Experience } from "../types/experience/experience";

export type Spot = { latitude: number; longitude: number };
export type PlaceDraft = {
  pin?: Spot;
  photo?: string;
  address?: string;
  promotion?: { gift: string; condition: string };
};

export function parseSpot(latitude: string,longitude: string): Spot | null {
  const parse=(value:string)=>/^[+-]?\d{1,3}([.,]\d+)?$/.test(value.trim())
    ? Number(value.trim().replace(",",".")) : NaN;
  const lat=parse(latitude),lng=parse(longitude);
  if (!Number.isFinite(lat)||!Number.isFinite(lng)||Math.abs(lat)>90||Math.abs(lng)>180) return null;
  return {latitude:lat,longitude:lng};
}

export function validateDraft(value: unknown): PlaceDraft {
  if (!value || typeof value!=="object") throw Error("Borrador inválido.");
  const source=value as PlaceDraft;
  const draft:PlaceDraft={};
  if (source.pin!==undefined) {
    const pin=source.pin && parseSpot(String(source.pin.latitude),String(source.pin.longitude));
    if (!pin) throw Error("Revisa la latitud y la longitud.");
    draft.pin=pin;
  }
  if (source.photo!==undefined) {
    if(typeof source.photo!=="string" || source.photo.length>680000 ||
       !/^data:image\/jpeg;base64,[a-z0-9+/]+=*$/i.test(source.photo)) throw Error("La foto no es válida o pesa demasiado.");
    draft.photo=source.photo;
  }
  const field=(s:string)=>{
    if(typeof s!=="string"||!s.trim()||s.length>130)throw Error("Completa el texto con un máximo de 130 caracteres.");
    return s.trim();
  };
  if(source.address!==undefined)draft.address=field(source.address);
  if(source.promotion)draft.promotion={gift:field(source.promotion.gift),condition:field(source.promotion.condition)};
  return draft;
}

export function applyDraft(place: Experience, draft: PlaceDraft): Experience {
  const pin=draft.pin;
  return {...place,
    ...(pin ? {...pin, arrivalLatitude:pin.latitude, arrivalLongitude:pin.longitude} : {}),
    ...(draft.address ? {address:draft.address} : {}),
    ...(draft.photo ? {image:draft.photo, coverImage:draft.photo} : {}),
  };
}

const PREFIX="iguide.draft.";
function key(id:string) { return PREFIX+id }

// Las fotos de prueba comparten espacio con las misiones y los recuerdos.
// Con este tope, los borradores nunca ocupan más de ~1,4 MB del navegador.
export const MAX_DRAFT_PHOTOS=2;
type DraftStorage=Pick<Storage,"length"|"key"|"getItem">;

export function otherPhotoDrafts(id:string,storage:DraftStorage): string[] {
  const ids:string[]=[];
  for (let i=0;i<storage.length;i++) {
    const name=storage.key(i);
    if (!name?.startsWith(PREFIX) || name===key(id)) continue;
    if (storage.getItem(name)?.includes('"photo":"data:image/')) ids.push(name.slice(PREFIX.length));
  }
  return ids;
}

export function assertPhotoRoom(id:string,draft:PlaceDraft|null,storage:DraftStorage) {
  if (draft?.photo && otherPhotoDrafts(id,storage).length>=MAX_DRAFT_PHOTOS)
    throw Error("Solo puedes probar fotos en "+MAX_DRAFT_PHOTOS+" lugares a la vez. Exporta y restaura otro lugar, o quita esta foto.");
}

export function readDraft(id:string): PlaceDraft | undefined {
  if (import.meta.env?.MODE!=="piloto" || import.meta.env?.VITE_PILOT_WEB==="1")return;
  try {
    const raw=localStorage.getItem(key(id));
    if(raw)return validateDraft(JSON.parse(raw));
  } catch { /* Un borrador incompleto no bloquea el catálogo. */ }
}

export function saveDraft(id:string,draft:PlaceDraft|null) {
  if(import.meta.env?.MODE!=="piloto"||import.meta.env?.VITE_PILOT_WEB==="1")throw Error("Edición local desactivada.");
  if(localStorage.getItem("iguide_active_journey"))throw Error("Termina la misión activa antes de aplicar cambios.");
  assertPhotoRoom(id,draft,localStorage);
  if (draft) localStorage.setItem(key(id),JSON.stringify(validateDraft(draft)));
  else localStorage.removeItem(key(id));
}
