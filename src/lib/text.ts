/** Normaliza para busca: sem acento, minúsculo. "Feijão" → "feijao". */
export function normalize(s: string) {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()
}
