type Page<T> = PromiseLike<{ data: T[] | null; error: { message: string } | null }>;

/** Récupère toutes les lignes en contournant la limite de 1000 lignes par requête. */
export async function fetchAll<T>(page: (from: number, to: number) => Page<T>, size = 1000): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += size) {
    const { data, error } = await page(from, from + size - 1);
    if (error) throw error;
    out.push(...(data ?? []));
    if (!data || data.length < size) break;
  }
  return out;
}
