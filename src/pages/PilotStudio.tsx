import {useEffect,useState} from "react";
import {Link} from "react-router-dom";
import {Circle,CircleMarker,MapContainer,TileLayer,useMap,useMapEvents} from "react-leaflet";
import {ArrowLeft, CheckCircle, Download, Gift, ImagePlus, MapPin, RotateCcw, Store} from "lucide-react";
import "leaflet/dist/leaflet.css";
import {catalog,originalPlace} from "../data/catalog";
import {arrivalRadius,getMissionArrivalPoint} from "../engine/missionArrival";
import {figureForMission} from "../engine/arCollection";
import {assertPhotoInput,incorporatedPlaceCover} from "../engine/placeCoverContract";
import {compressPhotoFile} from "../engine/photoProcessing";
import {parseSpot,readDraft,saveDraft,validateDraft,type PlaceDraft,type Spot} from "../engine/pilotDraft";
import type {Experience} from "../types/experience/experience";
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

export default function PilotStudio(){
  const selected=new URLSearchParams(location.search).get("lugar")??"RES-0003";
  const [id,select]=useState(selected);
  const active=venues.find(p=>p.experienceId===id)??venues[0];
  return <main className="pilot-studio">
    <header><Link to="/"><ArrowLeft size={18}/> Inicio</Link><b>I.GUIDE · SOLO EN ESTA PC</b></header>
    <h1>Administrar prueba</h1>
    <p>Los cambios quedan en este navegador. Usa «Probar en esta PC» para verlos o «Exportar borrador» para guardarlos en un archivo antes de cambiar de lugar.</p>
    <label>Local o destino<select value={active.experienceId} onChange={e=>select(e.target.value)}>
      {venues.map(p=><option key={p.experienceId} value={p.experienceId}>{display(p.title)}{figureForMission(p.experienceId)?" · "+figureForMission(p.experienceId)?.name:""}{readDraft(p.experienceId)?" · editado":""}</option>)}
    </select></label>
    <Editor key={active.experienceId} place={active}/>
  </main>;
}
