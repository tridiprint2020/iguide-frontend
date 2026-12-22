// La bienvenida permite posar. Solo las misiones actualizan la colección y los puntos.
export function canPose(id: string, collected: boolean): boolean {
  return id === "atoq" || collected;
}
