import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { ensureSchema } from '@/lib/schema';

export const runtime = 'nodejs';

function authed(req: NextRequest) {
  const secret = process.env.OPERATOR_SECRET || '';
  return !!secret && (req.headers.get('x-admin-secret') || '') === secret;
}

export async function GET(req: NextRequest) {
  if (!authed(req)) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  try {
    await ensureSchema();
    const db = sql();
    const rows = await db`SELECT id, title, description, active, created_at FROM firetop_banners ORDER BY created_at DESC`;
    return NextResponse.json({ success: true, banners: rows });
  } catch {
    return NextResponse.json({ error: 'No se pudieron cargar los eventos' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  if (!authed(req)) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  try {
    await ensureSchema();
    const body = await req.json();
    const title = String(body.title || '').trim().slice(0, 90);
    const description = String(body.description || '').trim().slice(0, 220);
    const image = String(body.image || '');
    const active = body.active !== false;
    if (!title) return NextResponse.json({ error: 'Escribe un título para el evento' }, { status: 400 });
    if (!/^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(image)) {
      return NextResponse.json({ error: 'Imagen no válida. Usa JPG, PNG o WEBP.' }, { status: 400 });
    }
    if (image.length > 2_300_000) return NextResponse.json({ error: 'La imagen optimizada supera 1.7 MB.' }, { status: 413 });
    const db = sql();
    const rows = await db`SELECT COUNT(*)::int AS total FROM firetop_banners`;
    if (Number(rows[0]?.total || 0) >= 8) return NextResponse.json({ error: 'Máximo 8 eventos. Elimina uno para agregar otro.' }, { status: 400 });
    await db`INSERT INTO firetop_banners (title, description, image_data, active) VALUES (${title}, ${description}, ${image}, ${active})`;
    return NextResponse.json({ success: true, message: 'Evento publicado' });
  } catch {
    return NextResponse.json({ error: 'No se pudo guardar el evento' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  if (!authed(req)) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  try {
    await ensureSchema();
    const body = await req.json();
    const id = String(body.id || '');
    if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: 'Evento no válido' }, { status: 400 });
    const db = sql();
    await db`DELETE FROM firetop_banners WHERE id = ${id}::uuid`;
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: 'No se pudo eliminar el evento' }, { status: 500 });
  }
}
