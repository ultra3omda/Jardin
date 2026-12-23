import { NextRequest, NextResponse } from 'next/server';
import { API_URL, upstreamFetch } from '@/lib/api/upstream';

/** V7-E — Passthrough proxy `/api/billing*` → NestJS `/api/billing*`. */

interface Context {
  params: { action?: string[] };
}

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(req: NextRequest, ctx: Context): Promise<NextResponse> {
  return passthrough(req, ctx, 'GET');
}
export async function POST(req: NextRequest, ctx: Context): Promise<NextResponse> {
  return passthrough(req, ctx, 'POST');
}
export async function PATCH(req: NextRequest, ctx: Context): Promise<NextResponse> {
  return passthrough(req, ctx, 'PATCH');
}
export async function PUT(req: NextRequest, ctx: Context): Promise<NextResponse> {
  return passthrough(req, ctx, 'PUT');
}
export async function DELETE(req: NextRequest, ctx: Context): Promise<NextResponse> {
  return passthrough(req, ctx, 'DELETE');
}

async function passthrough(
  req: NextRequest,
  ctx: Context,
  method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE',
): Promise<NextResponse> {
  const action = ctx.params.action?.join('/') ?? '';
  const auth = req.headers.get('authorization');
  if (!auth) {
    return NextResponse.json({ message: 'Missing Authorization header' }, { status: 401 });
  }
  const url = new URL(req.url);
  const suffix = action ? `/${action}` : '';
  const target = `${API_URL}/api/billing${suffix}${url.search}`;

  const headers: Record<string, string> = { Authorization: auth };
  const hasBody = method !== 'GET' && method !== 'DELETE';
  if (hasBody) {
    headers['Content-Type'] = req.headers.get('content-type') ?? 'application/json';
  }
  const body: BodyInit | undefined = hasBody ? await req.text() : undefined;

  const upstream = await upstreamFetch(target, { method, headers, body });
  const upstreamCt = upstream.headers.get('content-type') ?? 'application/json';

  // Binary PDF passthrough (invoice download) — never text-decode it.
  if (upstreamCt.startsWith('application/pdf')) {
    const buf = await upstream.arrayBuffer();
    const respHeaders: Record<string, string> = { 'Content-Type': upstreamCt };
    const disposition = upstream.headers.get('content-disposition');
    if (disposition) respHeaders['Content-Disposition'] = disposition;
    return new NextResponse(buf, { status: upstream.status, headers: respHeaders });
  }

  const text = await upstream.text();
  return new NextResponse(text || null, {
    status: upstream.status,
    headers: { 'Content-Type': upstreamCt },
  });
}
