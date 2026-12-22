import type { Experience } from "../types/experience/experience";

export type Spot = { latitude: number; longitude: number };
export type Hours={opensAt:string;closesAt:string};
const clock=/^(?:[01]\d|2[0-3]):[0-5]\d$/;
const cleanTime=(v:string)=>v==="24:00"?"00:00":v;
export function editableHours(place:Experience) {
  if(!["restaurant","cafe","bar","nightclub","craft","hotel","museum"].includes(place.type))return [];
  const weekly="weeklySchedule" in place && place.weeklySchedule;
  if(weekly){
    const names=["Dom","Lun","Mar","Mié","Jue","Vie","Sáb"];
    return [weekly,...(weekly.additionalPeriods??[])].map(p=>({
      label:p.days.map(d=>names[d]).join(" · "),opensAt:p.opensAt,closesAt:cleanTime(p.closesAt)
    }));
  }
  if("openingHours" in place && typeof place.openingHours==="string"){
    const [opensAt,close]=place.openingHours.split("-");
    const closesAt=cleanTime(close);
    if(clock.test(opensAt)&&clock.test(closesAt))return [{label:"Horario habitual",opensAt,closesAt}];
  }
  return [];
}
export type PlaceDraft = {
  title?:string;
  description?:string;
  hours?:Hours[];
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
  if(source.hours!==undefined){
    if(!Array.isArray(source.hours)||source.hours.length<1||source.hours.length>7)throw Error("Revisa los turnos.");
    draft.hours=source.hours.map(h=>{
      if(!h||typeof h.opensAt!=="string"||typeof h.closesAt!=="string"||
        !clock.test(h.opensAt)||!clock.test(h.closesAt)||h.opensAt===h.closesAt)
        throw Error("Revisa la apertura y el cierre de cada turno.");
      return {opensAt:h.opensAt,closesAt:h.closesAt};
    });
  }
  if(source.title!==undefined){
    if(typeof source.title!=="string"||!source.title.trim()||source.title.length>100)throw Error("Escribe un nombre de hasta 100 caracteres.");
    draft.title=source.title.trim();
  }
  if(source.description!==undefined){
    if(typeof source.description!=="string"||!source.description.trim()||source.description.length>600)throw Error("Escribe una descripción de hasta 600 caracteres.");
    draft.description=source.description.trim();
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
  const hours=draft.hours;
  const schedule=hours&&hours.length===editableHours(place).length&&hours.length?
    "weeklySchedule" in place && place.weeklySchedule?
      {weeklySchedule:{...place.weeklySchedule,...hours[0],additionalPeriods:place.weeklySchedule.additionalPeriods?.map((p,i)=>({...p,...hours[i+1]}))}}:
      {openingHours:hours[0].opensAt+"-"+hours[0].closesAt}:{};
  return {...place,...schedule,
    ...(draft.title?{title:draft.title}:{}),
    ...(draft.description?{description:draft.description}:{}),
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
