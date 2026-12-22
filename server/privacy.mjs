// Regla común al formulario, el servidor local y el envío opcional de Hospes.
// La comprobación nunca modifica ni devuelve el contenido del usuario.
export function hasPrivateDetails(text) {
  const normalized = text.normalize("NFKC").replace(/\p{Cf}/gu, "");
  return /@|https?:|www\.|\/grupo\/?#|[a-f0-9]{64}/i.test(normalized)
    || /\p{Nd}(?:[\s().+\p{Pd}]*\p{Nd}){6}/u.test(normalized)
    || /[-+]?\d{1,3}[.,]\d{4,}/.test(normalized);
}
