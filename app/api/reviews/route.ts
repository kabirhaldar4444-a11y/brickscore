import { env } from 'cloudflare:workers';
import { getChatGPTUser } from '../../chatgpt-auth';
import { ensureSeedReviews, SEED_REVIEWS, type SeedReviewRow } from '../../../lib/review-seed';

export const dynamic = 'force-dynamic';
const companyProjectCounts: Record<string, number> = {
  skanska: 8,
  strabag: 8,
  'balfour-beatty': 8,
  multiplex: 8,
  'cpb-contractors': 8,
  'john-holland': 8,
  haif: 8,
  trojan: 8,
  hbk: 8,
  gamuda: 8,
  'woh-hup': 8,
  gammon: 8,
  'clark-construction': 5,
};
const companyIds = Object.keys(companyProjectCounts);
const projectIds = companyIds.flatMap(id =>
  Array.from({ length: companyProjectCounts[id] }, (_, idx) => `${id}-${idx + 1}`)
);
const subjects: Record<string, Set<string>> = {
  customer: new Set(projectIds),
  employee: new Set(companyIds),
};
const columns = 'id, kind, subject, rating, display_name AS displayName, body, updated_at AS updatedAt';
function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: {'Cache-Control':'private, no-store','Vary':'Cookie'} });
}
function validSubject(kind: string, subject: string) {
  return Object.hasOwn(subjects, kind) && subjects[kind].has(subject);
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const kind = params.get('kind') || 'all';
  const subject = params.get('subject') || '';
  if (kind !== 'all' && (!Object.hasOwn(subjects, kind) || (subject && !validSubject(kind, subject)))) return json({error:'Unknown review category.'},400);
  const rawRating = params.get('rating') || '';
  const ratingFilter = rawRating ? Number(rawRating) : 0;
  if (rawRating && (!Number.isInteger(ratingFilter) || ratingFilter < 1 || ratingFilter > 5)) return json({error:'Invalid rating filter.'},400);
  const page = Number(params.get('page') || 1);
  if (!Number.isSafeInteger(page) || page < 1 || page > 100000) return json({error:'Invalid page.'},400);
  const db = (env as { DB?: D1Database } | undefined)?.DB;
  const user = await getChatGPTUser();
  const size = 10;
  if (!db) {
    // Fallback for Node/Vercel deployments without Cloudflare D1 binding
    const scoped = SEED_REVIEWS.filter(r => (kind === 'all' || (r.kind === kind && (!subject || r.subject === subject))));
    const breakdown: Record<number, number> = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    let sum = 0;
    for (const r of scoped) {
      breakdown[r.rating] = (breakdown[r.rating] || 0) + 1;
      sum += r.rating;
    }
    const filtered = (ratingFilter ? scoped.filter(r => r.rating === ratingFilter) : scoped)
      .slice()
      .sort((a: SeedReviewRow, b: SeedReviewRow) => b.updatedAt - a.updatedAt);
    const items = filtered.slice((page - 1) * size, page * size).map((r, idx) => ({
      id: (page - 1) * size + idx + 1,
      kind: r.kind,
      subject: r.subject,
      rating: r.rating,
      displayName: r.displayName,
      body: r.body,
      updatedAt: r.updatedAt,
      mine: 0,
    }));
    return json({
      total: scoped.length,
      average: scoped.length ? Number((sum / scoped.length).toFixed(1)) : null,
      filteredTotal: filtered.length,
      breakdown,
      items,
      myReview: null,
      signedIn: Boolean(user),
      page,
      size,
    });
  }
  await ensureSeedReviews(db);
  const baseWhere = kind === 'all' ? '1 = 1' : (subject ? 'kind = ? AND subject = ?' : 'kind = ?');
  const baseArgs: Array<string | number> = kind === 'all' ? [] : (subject ? [kind, subject] : [kind]);
  const listWhere = ratingFilter ? `${baseWhere} AND rating = ?` : baseWhere;
  const listArgs = ratingFilter ? [...baseArgs, ratingFilter] : baseArgs;
  const statements = [
    db.prepare('SELECT COUNT(*) AS total, ROUND(AVG(rating),1) AS average FROM reviews WHERE '+baseWhere).bind(...baseArgs),
    db.prepare('SELECT rating, COUNT(*) AS count FROM reviews WHERE '+baseWhere+' GROUP BY rating').bind(...baseArgs),
    db.prepare('SELECT COUNT(*) AS filteredTotal FROM reviews WHERE '+listWhere).bind(...listArgs),
    db.prepare('SELECT '+columns+', author_id = ? AS mine FROM reviews WHERE '+listWhere+' ORDER BY updated_at DESC, id DESC LIMIT ? OFFSET ?').bind(user?.userId || '', ...listArgs, size, (page-1)*size)
  ];
  if(kind !== 'all' && subject && user) statements.push(db.prepare('SELECT '+columns+' FROM reviews WHERE author_id=? AND kind=? AND subject=?').bind(user.userId,kind,subject));
  const results = await db.batch<Record<string, unknown>>(statements);
  const summary = results[0].results[0] || { total: 0, average: null };
  const breakdown: Record<number, number> = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  for (const row of results[1].results as Array<{ rating: number; count: number }>) {
    if (row.rating >= 1 && row.rating <= 5) breakdown[row.rating] = Number(row.count || 0);
  }
  const filteredTotal = Number((results[2].results[0] as { filteredTotal?: number } | undefined)?.filteredTotal ?? 0);
  return json({
    ...summary,
    filteredTotal,
    breakdown,
    items: results[3].results,
    myReview: results[4]?.results[0] || null,
    signedIn: Boolean(user),
    page,
    size
  });
}
async function write(request: Request, remove: boolean) {
  const user = await getChatGPTUser();
  if (!user) return json({error:'Sign in to submit a review.'},401);
  const origin = request.headers.get('origin');
  if (origin && origin !== new URL(request.url).origin) return json({error:'Origin mismatch.'},403);
  if (!request.headers.get('content-type')?.startsWith('application/json')) return json({error:'Expected JSON.'},415);
  let value;
  try { const raw=await request.text(); if(raw.length>16000)return json({error:'Review is too long.'},413); value=JSON.parse(raw); } catch {return json({error:'Invalid submission.'},400);}
  if (!value || !validSubject(value.kind,value.subject)) return json({error:'Choose a listed project or company.'},400);
  const db=env.DB;
  if (!db) return json({error:'The review database is unavailable.'},503);
  if (remove) {
    await db.prepare('DELETE FROM reviews WHERE author_id=? AND kind=? AND subject=?').bind(user.userId,value.kind,value.subject).run();
    return json({removed:true});
  }
  const body=typeof value.body==='string'?value.body.trim():'';
  const displayName=typeof value.displayName==='string'?value.displayName.trim():'';
  if (!Number.isInteger(value.rating) || value.rating<1 || value.rating>5 || body.length<10 || body.length>2000 || displayName.length>60)
    return json({error:'Choose a rating from 1 to 5, enter 10–2,000 characters, and use a display name of up to 60 characters.'},400);
  await db.prepare(`INSERT INTO reviews(author_id,kind,subject,rating,display_name,body,updated_at) VALUES(?,?,?,?,?,?,?)
    ON CONFLICT(author_id,kind,subject) DO UPDATE SET rating=excluded.rating,display_name=excluded.display_name,body=excluded.body,updated_at=excluded.updated_at`)
    .bind(user.userId,value.kind,value.subject,value.rating,displayName,body,Date.now()).run();
  return json({saved:true});
}
export function POST(request: Request) {return write(request,false);}
export function DELETE(request: Request) {return write(request,true);}
