import { NextRequest, NextResponse } from 'next/server';
import { API_URL, upstreamFetch } from '@/lib/api/upstream';

/** GTM — Passthrough proxy /api/subscriptions* → NestJS API. */

interface Context {
  params: { action?: string[] };
}

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(req: NextRequest, ctx: Context): Promise<NextResponse> {
  const action = ctx.params.action?.join('/') ?? '';
  const auth = req.headers.get('authorization');
  if (!auth) {
    return NextResponse.json({ message: 'Missing Authorization header' }, { status: 401 });
  }
  const url = new URL(req.url);
  const suffix = action ? `/${action}` : '';
  const target = `${API_URL}/api/subscriptions${suffix}${url.search}`;
  const upstream = await upstreamFetch(target, { method: 'GET', headers: { Authorization: auth } });
  const text = await upstream.text();
  return new NextResponse(text || null, {
    status: upstream.status,
    headers: { 'Content-Type': upstream.headers.get('content-type') ?? 'application/json' },
  });
}
