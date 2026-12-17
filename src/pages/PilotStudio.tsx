import {useEffect,useState} from "react";
import {Link} from "react-router-dom";
import {Circle,CircleMarker,MapContainer,TileLayer,useMap,useMapEvents} from "react-leaflet";
import {ArrowLeft, Lock, KeyRound, MessageSquareText, Pencil, CheckCircle, Download, Gift, ImagePlus, MapPin, RotateCcw, Store} from "lucide-react";
import "leaflet/dist/leaflet.css";
import {catalog,originalPlace} from "../data/catalog";
import {arrivalRadius,getMissionArrivalPoint} from "../engine/missionArrival";
import {figureForMission} from "../engine/arCollection";
import {assertPhotoInput,incorporatedPlaceCover} from "../engine/placeCoverContract";
import {compressPhotoFile} from "../engine/photoProcessing";
import {parseSpot,readDraft,saveDraft,validateDraft,type PlaceDraft,type Spot} from "../engine/pilotDraft";
import type {Experience} from "../types/experience/experience";
import Inbox from "../components/pilot/Inbox";
import {downloadJson, Locked, normalize, owner, remember, sessionToken, shortCode} from "../components/pilot/owner";
import type {Ticket} from "../components/pilot/reportScreen";
import "./PilotStudio.css";

const venues=[...catalog].sort((a,b)=>a.title.localeCompare(b.title,"es"));
const display=(s:string)=>s.replaceAll("`","’");
const format=(n:number)=>Number(n.toFixed(8)).toString();
function PinMap({pin,onSelect,radius}:{pin:Spot;onSelect:(p:Spot)=>void;radius:number}) {
  const map=useMap();
  useMapEvents({click(e){onSelect({latitude:e.latlng.lat,longitude:e.latlng.lng})}});
  useEffect(()=>{
    if(!map.getBounds().contains([pin.latitude,pin.longitude]))map.panTo([pin.latitude,pin.longitude]);
  },[map,pin.latitude,pin.longitude]);
  return <>
    <Circle center={[pin.latitude,pin.longitude]} radius={radius} pathOptions={{color:"#bd0068",weight:2,fillOpacity:.09}} interactive={false}/>
    <CircleMarker center={[pin.latitude,pin.longitude]} radius={9} pathOptions={{color:"white",weight:3,fillColor:"#d1007b",fillOpacity:1}} interactive={false}/>
  </>;
}

function Rehearsal({name,gift,condition}:{name:string;gift:string;condition:string}){
  const [step,setStep]=useState(0);
  return <section className="studio-example">
    <small>PUBLICIDAD DE EJEMPLO · SIN VALOR</small>
    <h3>{name}</h3>
    <strong>{gift}</strong>
    <p>{condition}</p>
    {step===0 && <button type="button" onClick={()=>setStep(1)}>Simular llegada del visitante</button>}
    {step===1 && <>
      <p>El visitante muestra <b>DEMO-01</b>. Caja comprueba la compra antes de entregar el premio.</p>
      <button type="button" onClick={()=>setStep(2)}>Simular compra y canje en caja</button>
    </>}
    {step===2 && <p role="status"><CheckCircle size={18}/> Premio entregado. Código de muestra usado.</p>}
    <div className="studio-counts">
      <span>Llegadas <b>{step>0?1:0}</b></span><span>Canjes <b>{step===2?1:0}</b></span>
    </div>
    {step>0 && <button type="button" className="subtle" onClick={()=>setStep(0)}>Reiniciar ejemplo</button>}
    <p>Ensayo sin GPS, premios reales ni cobros. Los contadores se reinician al salir.</p>
  </section>;
}

function Editor({place}:{place:Experience}) {
  const id=place.experienceId;
  const source=originalPlace(id)!;
  const base=getMissionArrivalPoint(source);
  const [previous]=useState(()=>readDraft(id));
  const [lat,setLat]=useState(()=>format(previous?.pin?.latitude??base.latitude));
  const [lng,setLng]=useState(()=>format(previous?.pin?.longitude??base.longitude));
  const [address,setAddress]=useState(previous?.address??source.address??"");
  const [photo,setPhoto]=useState(previous?.photo);
  const [rights,setRights]=useState(Boolean(previous?.photo));
  const [gift,setGift]=useState(previous?.promotion?.gift??(id==="RES-0003"?"Una bebida de la casa":""));
  const [condition,setCondition]=useState(previous?.promotion?.condition??(id==="RES-0003"?"Con la compra de una pizza familiar":""));
  const [showAd,setShowAd]=useState(Boolean(previous?.promotion));
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const [busy,setBusy]=useState(false);
  const [confirmReset,confirm]=useState(false);
  const pin=parseSpot(lat,lng);
  const figure=figureForMission(id);
  const radius=arrivalRadius(place);
  const image=photo||incorporatedPlaceCover(source);
  const commercial=["restaurant","cafe","hotel","craft","bar","nightclub"].includes(place.type);

  function setPin(p:Spot){
    setLat(format(p.latitude));setLng(format(p.longitude));setError("");
  }
  function asDraft():PlaceDraft{
    if (!pin || Math.abs(pin.latitude)>85) throw Error("Revisa la latitud y la longitud para el mapa.");
    if (photo&&!rights)throw Error("Confirma el permiso para usar la foto.");
    const moved=lat!==format(base.latitude)||lng!==format(base.longitude);
    const draft=validateDraft({
      pin:moved?pin:undefined,
      address:address.trim()!==source.address && address.trim()?address.trim():undefined,
      photo,
      promotion:commercial&&showAd?{gift,condition}:undefined,
    });
    if (!Object.keys(draft).length) throw Error("Elige un cambio para probarlo, o restaura la ficha original.");
    return draft;
  }
  function fail(e:unknown){
    setError(e instanceof DOMException ? "No se pudo guardar. Revisa el espacio de este navegador." :
      e instanceof Error ? e.message : "No se pudo preparar la ficha.");
  }
  async function choosePhoto(file?:File){
    if(!file)return;
    setBusy(true);setError("");
    try{
      assertPhotoInput(file);
      const jpeg=await compressPhotoFile(file,1050,.75);
      if(jpeg.size>500000)throw Error("Prueba con una foto más pequeña.");
      const reader=new FileReader();
      const result=await new Promise<string>((resolve,reject)=>{
        reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(Error("No se pudo leer la foto."));
        reader.readAsDataURL(jpeg);
      });
      setPhoto(result);setRights(false);
    }catch(e){fail(e)}finally{setBusy(false)}
  }
  function apply(reset=false){
    try{
      saveDraft(id,reset?null:asDraft());
      location.assign(reset?"/admin/piloto?lugar="+encodeURIComponent(id):"/expedition/"+encodeURI(place.slug));
    }catch(e){fail(e)}
  }
  function download(){
    try{
      const data={id,title:place.title,version:import.meta.env.VITE_PILOT_REVISION,status:"borrador",changes:asDraft()};
      const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:"application/json"}));
      const link=document.createElement("a");link.download="IGUIDE_"+id+"_borrador.json";link.href=url;link.click();
      setTimeout(()=>URL.revokeObjectURL(url),60000);
      setNotice("Archivo preparado. Consérvalo para revisar los cambios antes de publicarlos.");
      setError("");
    }catch(e){fail(e)}
  }

  return <form onSubmit={e=>{e.preventDefault();apply()}} onChange={()=>{setNotice("");setError("");confirm(false)}}>
    <div className="studio-grid">
      <section>
        <h2><MapPin/> {figure?"Punto de "+figure.name:"Punto de llegada"}</h2>
        <p>Toca el mapa o pega las coordenadas. El punto ubica la ficha, el faro y la llegada en esta prueba. El círculo marca {radius} m.</p>
        <MapContainer key={id} className="studio-map" center={[place.latitude,place.longitude]} zoom={17} scrollWheelZoom={false}>
          <TileLayer url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' maxZoom={19} />
          <PinMap pin={pin&&Math.abs(pin.latitude)<=85?pin:base} radius={radius} onSelect={setPin}/>
        </MapContainer>
        <p>Si no se ven las calles, revisa tu conexión antes de mover el punto.</p>
        <div className="studio-coords">
          <label>Latitud<input value={lat} maxLength={22} onChange={e=>setLat(e.target.value)}/></label>
          <label>Longitud<input value={lng} maxLength={22} onChange={e=>setLng(e.target.value)}/></label>
        </div>
        <button type="button" className="subtle" onClick={()=>setPin(base)}><RotateCcw size={15}/> Recuperar punto original</button>
        <label>Dirección de referencia<input value={address} maxLength={130} placeholder="Calle, número y distrito" onChange={e=>setAddress(e.target.value)}/></label>
        {figure&&<p>Comprueba el lugar en persona. El GPS no puede fijar la figura en una pared o un objeto exacto.</p>}
      </section>
      <section>
        <h2><ImagePlus/> Portada</h2>
        {image?<img src={image} alt={"Portada de "+place.title}/>:<div className="studio-blank"><Store size={34}/>Añade una foto del local</div>}
        <label>Foto JPG, PNG o WebP<input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={e=>{void choosePhoto(e.target.files?.[0]);e.target.value=""}}/></label>
        {photo && <>
          <label className="toggle"><input type="checkbox" checked={rights} onChange={e=>setRights(e.target.checked)}/>Tengo permiso para usar esta foto.</label>
          <button type="button" className="subtle" onClick={()=>setPhoto(undefined)}>Quitar foto de prueba</button>
        </>}
        {commercial && <>
          <h2><Gift/> Beneficio para visitantes</h2>
          <label>Premio<input maxLength={130} placeholder="Ejemplo, una bebida" value={gift} onChange={e=>setGift(e.target.value)}/></label>
          <label>Condición<input maxLength={130} placeholder="Ejemplo, con un almuerzo" value={condition} onChange={e=>setCondition(e.target.value)}/></label>
          <label className="toggle"><input type="checkbox" checked={showAd} onChange={e=>setShowAd(e.target.checked)}/>Mostrar publicidad de ejemplo en la ficha local</label>
        </>}
      </section>
    </div>
    <div className="studio-controls">
      <button type="submit" disabled={busy}>Probar en esta PC</button>
      <button type="button" className="subtle" disabled={busy} onClick={download}><Download size={18}/> Exportar borrador</button>
      {previous && <button type="button" className="subtle" onClick={()=>confirmReset?apply(true):confirm(true)}>
        {confirmReset?"Confirmar restauración":"Restaurar ficha original"}</button>}
    </div>
    {error && <p role="alert">{error}</p>}
    {notice && <p role="status">{notice}</p>}
    {commercial&&gift.trim()&&condition.trim()&&<Rehearsal key={JSON.stringify([gift,condition])}
      name={display(place.title)} gift={gift} condition={condition}/>}
  </form>;
}

const revision=import.meta.env.VITE_PILOT_REVISION;
const records=()=>venues.map(p=>({place:p,changes:readDraft(p.experienceId),figure:figureForMission(p.experienceId)?.name}));

function Places({select}:{select:(id:string)=>void}){
  const [query,search]=useState("");
  const [onlyDrafts,filter]=useState(false);
  const [rows]=useState(records);
  const drafts=rows.filter(r=>r.changes);
  const visible=rows.filter(({place,figure,changes})=>
    (!onlyDrafts||changes)&&normalize([place.title,place.address,place.experienceId,place.city,figure].join(" ")).includes(normalize(query)));
  function exportAll(){
    downloadJson("cambios_"+revision,{revision,status:"borradores locales",lugares:drafts.map(({place,changes})=>({
      id:place.experienceId,original:originalPlace(place.experienceId)?.title,changes
    }))});
  }
  return <div className="studio-places">
    <p>Elige la ficha, prueba el cambio y exporta tus borradores para revisión. Permanecen en este navegador y la web sigue igual.</p>
    <div className="studio-tools">
      <input type="search" placeholder="Nombre, guardián o dirección" aria-label="Buscar local" value={query} onChange={e=>search(e.target.value)}/>
      <label className="toggle"><input type="checkbox" checked={onlyDrafts} onChange={e=>filter(e.target.checked)}/>Solo editadas ({drafts.length})</label>
      <button type="button" className="subtle" disabled={!drafts.length} onClick={exportAll}><Download size={16}/>Exportar cambios</button>
    </div>
    <p>{visible.length} fichas · {drafts.filter(r=>r.changes?.photo).length} de 2 fotos de prueba en uso</p>
    <div className="studio-list">
      {visible.map(({place:p,changes,figure})=><button className="subtle" type="button" key={p.experienceId} onClick={()=>select(p.experienceId)}>
        <div><strong>{display(p.title)}</strong>{changes&&<small> · Editada</small>}<span>{[p.city,figure,p.experienceId].filter(Boolean).join(" · ")}</span></div>
        <Pencil size={17}/>
      </button>)}
    </div>
    {visible.length===0&&<p>Cambia la búsqueda o desmarca «Solo editadas».</p>}
  </div>;
}

type Queue={items:Ticket[];skipped:number};
type Desk={token:string;queue:Queue};

export default function PilotStudio(){
  const [entry]=useState(()=>new URLSearchParams(location.search).get("lugar"));
  const [activeId,select]=useState(entry);
  const active=venues.find(p=>p.experienceId===activeId);
  const [source,setSource]=useState<Ticket>();
  const [places,tab]=useState(!!active);
  const [error,showError]=useState("");
  const [desk,setDesk]=useState<Desk>();
  const [pin,setPin]=useState("");
  const [busy,setBusy]=useState(()=>!!sessionToken());
  function clear(){
    remember("");setDesk(undefined);setPin("");showError("");setSource(undefined);select(null);tab(false);
  }
  function problem(e:unknown){
    if(e instanceof Locked)clear();
    showError(e instanceof Error?e.message:e?"Inténtalo otra vez.":"");
  }
  useEffect(()=>{
    const token=sessionToken();
    if(!token)return;
    let live=true;
    owner.list(token).then(queue=>{if(live)setDesk({token,queue})})
      .catch(e=>{if(live){remember("");showError(e instanceof Error?e.message:"Vuelve a iniciar sesión.")}}).finally(()=>{if(live)setBusy(false)});
    return ()=>{live=false};
  },[]);
  async function enter(){
    if(busy||pin.length!==6)return;
    setBusy(true);showError("");
    try{
      const token=await owner.login(pin);
      const queue=await owner.list(token);
      remember(token);setDesk({token,queue});
    }catch(e){showError(e instanceof Error?e.message:"Revisa el código.")}finally{setBusy(false);setPin("")}
  }
  const token=desk?.token;
  function lock(){
    clear();
    if(token)void owner.logout(token).catch(()=>{});
  }
  function screen(local:boolean){
    tab(local);select(null);setSource(undefined);showError("");
    window.scrollTo(0,0);
  }
  function edit(id:string,ticket?:Ticket){
    select(id);setSource(ticket);showError("");window.scrollTo(0,0);
  }
  const pending=desk?.queue.items.filter(t=>t.phase!=="done").length;
  return <main className="pilot-studio">
    <header><Link to="/"><ArrowLeft size={18}/> Inicio</Link><b>I.GUIDE · SOLO EN ESTA PC · {revision}</b>
      {desk&&<button className="subtle" type="button" onClick={lock}><Lock size={16}/>Bloquear</button>}
    </header>
    {!desk?<section className="studio-login">
      <KeyRound size={28}/>
      <h1>Administrar prueba</h1>
      <p>Revisa sugerencias y corrige fichas en esta computadora. Busca el código de seis cifras en la ventana de INICIAR.cmd.</p>
      <form onSubmit={e=>{e.preventDefault();void enter()}} autoComplete="off">
        <label>Código privado<input type="password" autoComplete="off" inputMode="numeric" required maxLength={6} value={pin}
          onChange={e=>setPin(e.target.value.replace(/\D/g,""))} placeholder="••••••"/></label>
        {error&&<p role="alert">{error}</p>}
        <button type="submit" disabled={busy||pin.length!==6}>{busy?"Comprobando…":"Entrar"}</button>
      </form>
      <p>El código cambia al reiniciar. Bloquea el panel antes de prestar tu PC.</p>
    </section>:<>
      <h1>{active?display(active.title):"Administrar prueba"}</h1>
      {active?<div>
        <div className="studio-tools">
          <button type="button" className="subtle" onClick={()=>screen(places)}><ArrowLeft size={16}/>{places?"Locales y destinos":"Sugerencias"}</button>
          <span>{active.experienceId} · Borrador local</span>
        </div>
        {source&&<section className="studio-origin"><strong>#IG-{shortCode(source.id)}</strong> · {source.message}</section>}
        <Editor key={active.experienceId} place={active}/>
      </div>:<>
        <nav className="studio-tabs" aria-label="Administrar">
          <button type="button" aria-pressed={!places} onClick={()=>screen(false)}><MessageSquareText size={19}/>Sugerencias {pending?("("+pending+")"):""}</button>
          <button type="button" aria-pressed={places} onClick={()=>screen(true)}><Store size={19}/>Locales y destinos</button>
        </nav>
        {places?<Places select={edit}/>:<>
          <p>Corrige la ficha y comprueba el resultado antes de marcar el caso como resuelto.</p>
          {desk.queue.skipped>0&&<p role="alert">Archivos sin leer en datos-privados · {desk.queue.skipped}. Conserva una copia para revisarlos.</p>}
          <Inbox token={desk.token} items={desk.queue.items} error={error} onError={problem}
            reload={async()=>{const queue=await owner.list(desk.token);setDesk(old=>old?.token===desk.token?{...old,queue}:old)}}
            update={changed=>setDesk(old=>old?.token===desk.token?{...old,queue:{...old.queue,
              items:old.queue.items.map(t=>t.id===changed.id?changed:t)}}:old)}
            edit={t=>{if(t.place)edit(t.place,t)}}/>
        </>}
      </>}
    </>}
  </main>;
}
