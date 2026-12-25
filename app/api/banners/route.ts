import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { ensureSchema } from '@/lib/schema';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await ensureSchema();
    const db = sql();
    const banners = await db`SELECT id, title, description, image_data AS image FROM firetop_banners WHERE active = true ORDER BY created_at DESC LIMIT 8`;
    return NextResponse.json({ success: true, banners }, {
      headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300' },
    });
  } catch {
    return NextResponse.json({ success: true, banners: [] });
  }
}
