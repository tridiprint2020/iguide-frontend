// Enlaces viejos que ya circulan (QR, WhatsApp): siguen funcionando y llevan al slug nuevo.
export const legacySlugs: Record<string, string> = {
  "lalo`s": "lalos",
};

export function currentSlug(slug: string | undefined): string | undefined {
  return slug === undefined ? undefined : legacySlugs[slug] ?? slug;
}
