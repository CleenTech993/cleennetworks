// Reads every row of a query, page by page. Pure (no env / DB access) so it is unit-testable.
//
// Supabase / PostgREST returns at most 1000 rows per request and does not say that it stopped early.
// The router sync used to read each list (vouchers, payments, PPPoE customers, TVs) with ONE request, so a
// tenant with more than 1000 rows got an arbitrary 1000 of them. The sync then treated everything
// missing from that list as "no longer valid" and disconnected those customers. Reading all pages, and
// refusing to continue when the total is not trustworthy, closes that.

export const PAGE_SIZE = 1000;
/** Above this the list is treated as unreadable, so the router keeps what it has instead of guessing. */
export const MAX_PAGED_ROWS = 100_000;

type PageResult<T> = { data: T[] | null; error: { message: string } | null };

export async function fetchAllPages<T>(
  page: (from: number, to: number) => PromiseLike<PageResult<T>>,
  options: { pageSize?: number; maxRows?: number } = {},
): Promise<PageResult<T>> {
  const pageSize = Math.max(1, options.pageSize ?? PAGE_SIZE);
  const maxRows = options.maxRows ?? MAX_PAGED_ROWS;
  const rows: T[] = [];
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await page(from, from + pageSize - 1);
    if (error) return { data: null, error };
    if (!data) return { data: null, error: { message: "empty response" } };
    rows.push(...data);
    if (rows.length > maxRows) {
      return { data: null, error: { message: `more than ${maxRows} rows, list not trusted` } };
    }
    if (data.length < pageSize) return { data: rows, error: null };
  }
}
