import { NextRequest, NextResponse } from 'next/server';

import { API_URL, upstreamFetch } from '@/lib/api/upstream';

/** Passthrough proxy `/api/audit*` → NestJS `/api/audit*`: the journal of a school, read only. */

interface Context {
  params: { action?: string[] };
}

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(req: NextRequest, ctx: Context): Promise<NextResponse> {
  const auth = req.headers.get('authorization');
  if (!auth) {
    return NextResponse.json({ message: 'Missing Authorization header' }, { status: 401 });
  }
  const path = ['audit', ...(ctx.params.action ?? [])].join('/');
  const { search } = new URL(req.url);
  const upstream = await upstreamFetch(`${API_URL}/api/${path}${search}`, {
    method: 'GET',
    headers: { Authorization: auth },
  });
  return new NextResponse(await upstream.text(), {
    status: upstream.status,
    headers: { 'Content-Type': upstream.headers.get('content-type') ?? 'application/json' },
  });
}
