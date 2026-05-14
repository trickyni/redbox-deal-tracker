import pool from './client.js';

export type RowStatus = 'unverified' | 'confirmed' | 'denied' | 'error';

export interface DealRow {
  id: string;
  category: string;
  name: string;
  url: string;
  saleActive: boolean;
  event: string | null;
  startTime: string | null;
  endTime: string | null;
  status: RowStatus;
  errorMessage: string | null;
  denialNotes: string | null;
  confidence: 'high' | 'medium' | 'low' | null;
  upcoming: boolean;
  lastScanned: string | null;
}

function rowToDeal(r: Record<string, unknown>): DealRow {
  return {
    id: r.id as string,
    category: r.category as string,
    name: r.name as string,
    url: r.url as string,
    saleActive: (r.sale_active as boolean) ?? false,
    event: (r.event as string) ?? null,
    startTime: r.start_time ? new Date(r.start_time as string).toISOString() : null,
    endTime: r.end_time ? new Date(r.end_time as string).toISOString() : null,
    status: ((r.status as string) ?? 'unverified') as RowStatus,
    errorMessage: (r.error_message as string) ?? null,
    denialNotes: (r.denial_notes as string) ?? null,
    confidence: (r.confidence as 'high' | 'medium' | 'low') ?? null,
    upcoming: (r.upcoming as boolean) ?? false,
    lastScanned: r.scanned_at ? new Date(r.scanned_at as string).toISOString() : null,
  };
}

export async function getAllDeals(): Promise<DealRow[]> {
  const { rows } = await pool.query(`
    SELECT
      s.id,
      s.name,
      s.url,
      s.category,
      COALESCE(d.sale_active, false)   AS sale_active,
      d.event,
      d.start_time,
      d.end_time,
      COALESCE(d.status, 'unverified') AS status,
      d.error_message,
      d.denial_notes,
      d.confidence,
      COALESCE(d.upcoming, false) AS upcoming,
      d.scanned_at
    FROM sites s
    LEFT JOIN deals d ON d.site_id = s.id
    ORDER BY s.name
  `);
  return rows.map(rowToDeal);
}

export async function getDealById(siteId: string): Promise<DealRow | null> {
  const { rows } = await pool.query(
    `
    SELECT
      s.id,
      s.name,
      s.url,
      s.category,
      COALESCE(d.sale_active, false)   AS sale_active,
      d.event,
      d.start_time,
      d.end_time,
      COALESCE(d.status, 'unverified') AS status,
      d.error_message,
      d.denial_notes,
      d.confidence,
      COALESCE(d.upcoming, false) AS upcoming,
      d.scanned_at
    FROM sites s
    LEFT JOIN deals d ON d.site_id = s.id
    WHERE s.id = $1
    `,
    [siteId],
  );
  return rows.length ? rowToDeal(rows[0]) : null;
}

export async function addSite(
  name: string,
  url: string,
  category: string,
): Promise<DealRow> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows: siteRows } = await client.query(
      `INSERT INTO sites (name, url, category) VALUES ($1, $2, $3) RETURNING id`,
      [name, url, category],
    );
    const siteId: string = siteRows[0].id;
    await client.query(`INSERT INTO deals (site_id) VALUES ($1)`, [siteId]);
    await client.query('COMMIT');
    return (await getDealById(siteId))!;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export async function addSites(
  entries: Array<{ name: string; url: string; category: string }>,
): Promise<number> {
  let inserted = 0;
  for (const { name, url, category } of entries) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const { rows } = await client.query(
        `INSERT INTO sites (name, url, category) VALUES ($1, $2, $3)
         ON CONFLICT (url) DO NOTHING RETURNING id`,
        [name, url, category],
      );
      if (rows.length) {
        await client.query(
          `INSERT INTO deals (site_id) VALUES ($1) ON CONFLICT (site_id) DO NOTHING`,
          [rows[0].id],
        );
        inserted++;
      }
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }
  return inserted;
}

export async function updateDealManual(
  siteId: string,
  patch: {
    saleActive?: boolean;
    event?: string | null;
    startTime?: string | null;
    endTime?: string | null;
    category?: string;
    name?: string;
  },
): Promise<DealRow | null> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    if (patch.name !== undefined || patch.category !== undefined) {
      const fields: string[] = [];
      const values: unknown[] = [];
      if (patch.name !== undefined) { fields.push(`name = $${fields.length + 1}`); values.push(patch.name); }
      if (patch.category !== undefined) { fields.push(`category = $${fields.length + 1}`); values.push(patch.category); }
      values.push(siteId);
      await client.query(
        `UPDATE sites SET ${fields.join(', ')} WHERE id = $${values.length}`,
        values,
      );
    }
    const dealFields: string[] = ['updated_at = now()'];
    const dealValues: unknown[] = [];
    if (patch.saleActive !== undefined) {
      dealFields.push(`sale_active = $${dealValues.length + 1}`);
      dealValues.push(patch.saleActive);
    }
    if ('event' in patch) {
      dealFields.push(`event = $${dealValues.length + 1}`);
      dealValues.push(patch.event);
    }
    if ('startTime' in patch) {
      dealFields.push(`start_time = $${dealValues.length + 1}`);
      dealValues.push(patch.startTime);
    }
    if ('endTime' in patch) {
      dealFields.push(`end_time = $${dealValues.length + 1}`);
      dealValues.push(patch.endTime);
    }
    if (dealFields.length > 1) {
      dealValues.push(siteId);
      await client.query(
        `UPDATE deals SET ${dealFields.join(', ')} WHERE site_id = $${dealValues.length}`,
        dealValues,
      );
    }
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
  return getDealById(siteId);
}

export async function setDealStatus(
  siteId: string,
  status: RowStatus,
): Promise<DealRow | null> {
  await pool.query(
    `UPDATE deals SET status = $1, updated_at = now() WHERE site_id = $2`,
    [status, siteId],
  );
  return getDealById(siteId);
}

// Used by scanner: get every site that isn't confirmed+active (those are protected)
export async function getSitesToScan(): Promise<
  Array<{ id: string; url: string; denialNotes: string | null }>
> {
  const { rows } = await pool.query(`
    SELECT s.id, s.url, d.denial_notes
    FROM sites s
    LEFT JOIN deals d ON d.site_id = s.id
    WHERE d.id IS NULL
       OR d.status != 'confirmed'
       OR d.sale_active = false
  `);
  return rows.map((r) => ({
    id: r.id as string,
    url: r.url as string,
    denialNotes: (r.denial_notes as string) ?? null,
  }));
}

// Reset denied → unverified at scan start; preserves denial_notes for scanner context
export async function resetDeniedSites(): Promise<void> {
  await pool.query(`UPDATE deals SET status = 'unverified' WHERE status = 'denied'`);
}

export async function upsertDealFromScan(
  siteId: string,
  data: {
    saleActive: boolean;
    event: string | null;
    startTime: string | null;
    endTime: string | null;
    status: RowStatus;
    errorMessage?: string | null;
    confidence?: 'high' | 'medium' | 'low' | null;
    upcoming?: boolean;
  },
): Promise<void> {
  await pool.query(
    `
    INSERT INTO deals (site_id, sale_active, event, start_time, end_time, status, error_message, confidence, upcoming, scanned_at, denial_notes)
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, now(), NULL)
    ON CONFLICT (site_id) DO UPDATE SET
      sale_active    = EXCLUDED.sale_active,
      event          = EXCLUDED.event,
      start_time     = EXCLUDED.start_time,
      end_time       = EXCLUDED.end_time,
      status         = EXCLUDED.status,
      error_message  = EXCLUDED.error_message,
      confidence     = EXCLUDED.confidence,
      upcoming       = EXCLUDED.upcoming,
      scanned_at     = now(),
      denial_notes   = NULL,
      updated_at     = now()
    `,
    [
      siteId,
      data.saleActive,
      data.event,
      data.startTime,
      data.endTime,
      data.status,
      data.errorMessage ?? null,
      data.confidence ?? null,
      data.upcoming ?? false,
    ],
  );
}

export async function addLog(
  sessionId: string,
  siteId: string | null,
  level: 'info' | 'warn' | 'error',
  message: string,
): Promise<void> {
  await pool.query(
    `INSERT INTO scan_logs (session_id, site_id, level, message) VALUES ($1, $2, $3, $4)`,
    [sessionId, siteId, level, message],
  );
}

export async function getLogsForSession(sessionId: string) {
  const { rows } = await pool.query(
    `SELECT l.id, l.site_id AS "siteId", s.name AS "siteName",
            l.level, l.message, l.created_at AS "createdAt"
     FROM scan_logs l
     LEFT JOIN sites s ON s.id = l.site_id
     WHERE l.session_id = $1
     ORDER BY l.created_at ASC`,
    [sessionId],
  );
  return rows.map((r) => ({
    ...r,
    createdAt: new Date(r.createdAt as string).toISOString(),
  }));
}

export async function getRecentLogs(
  limit = 1000,
): Promise<
  Array<{
    id: number;
    sessionId: string;
    siteId: string | null;
    siteName: string | null;
    level: string;
    message: string;
    createdAt: string;
  }>
> {
  const { rows } = await pool.query(
    `
    SELECT
      l.id,
      l.session_id AS "sessionId",
      l.site_id    AS "siteId",
      s.name       AS "siteName",
      l.level,
      l.message,
      l.created_at AS "createdAt"
    FROM scan_logs l
    LEFT JOIN sites s ON s.id = l.site_id
    ORDER BY l.created_at DESC
    LIMIT $1
    `,
    [limit],
  );
  return rows.map((r) => ({
    ...r,
    createdAt: new Date(r.createdAt as string).toISOString(),
  }));
}
