const labels: Record<string,[string,string]> = {
  inicio:["Inicio","Home"],perfil:["Perfil","Profile"],explorer:["Explorar","Explore"],mapa:["Mapa","Map"],
  favoritos:["Favoritos","Favorites"],guardianes:["Colección","Collection"],itinerario:["Itinerario","Itinerary"],
  hospes:["Hospes","Hospes"],expedition:["Ficha del lugar","Listing"],journey:["Misión","Mission"],
  grupo:["Grupos","Groups"],"memory-cards":["Recuerdos","Memories"],ar:["Cámara AR","AR camera"],
  privacidad:["Privacidad","Privacy"],otra:["Otra pantalla","Other screen"],
};
export function screenKey(route:string) {
  return Object.hasOwn(labels,route)?route:"otra";
}
export function reportScreen(route:string,en:boolean) {
  return labels[screenKey(route)][en?1:0];
}
