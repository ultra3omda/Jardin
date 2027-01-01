import { NextRequest, NextResponse } from 'next/server';
import { API_URL, upstreamFetch } from '@/lib/api/upstream';

/**
 * T2c — RH/Paie : passthrough proxy /api/hr* (contrats, congés, paie) → NestJS API.
 * Uses [[...action]] so the base path GET /api/hr also resolves.
 */

interface Context {
  params: { action?: string[] };
}

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(request: NextRequest, ctx: Context): Promise<NextResponse> {
  return passthrough(request, ctx, 'GET');
}

export async function POST(request: NextRequest, ctx: Context): Promise<NextResponse> {
  return passthrough(request, ctx, 'POST');
}

export async function PATCH(request: NextRequest, ctx: Context): Promise<NextResponse> {
  return passthrough(request, ctx, 'PATCH');
}

export async function DELETE(request: NextRequest, ctx: Context): Promise<NextResponse> {
  return passthrough(request, ctx, 'DELETE');
}

async function passthrough(
  request: NextRequest,
  ctx: Context,
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
): Promise<NextResponse> {
  const action = ctx.params.action?.join('/') ?? '';
  const auth = request.headers.get('authorization');
  if (!auth) {
    return NextResponse.json({ message: 'Missing Authorization header' }, { status: 401 });
  }

  const incomingType = request.headers.get('content-type') ?? '';
  const isMultipart = incomingType.toLowerCase().startsWith('multipart/');
  const url = new URL(request.url);
  const suffix = action ? `/${action}` : '';
  const targetUrl = `${API_URL}/api/hr${suffix}${url.search}`;

  const headers: Record<string, string> = { Authorization: auth };
  if (method !== 'GET' && method !== 'DELETE') {
    headers['Content-Type'] = incomingType || 'application/json';
  }

  let body: BodyInit | undefined;
  if (method !== 'GET' && method !== 'DELETE') {
    body = isMultipart ? await request.arrayBuffer() : await request.text();
  }

  const upstream = await upstreamFetch(targetUrl, { method, headers, body });
  // The PDF of a payslip comes this way too: read as text, it would open on a blank page.
  const content = await upstream.arrayBuffer();
  const disposition = upstream.headers.get('content-disposition');
  return new NextResponse(content.byteLength > 0 ? content : null, {
    status: upstream.status,
    headers: {
      'Content-Type': upstream.headers.get('content-type') ?? 'application/json',
      ...(disposition ? { 'Content-Disposition': disposition } : {}),
      // Pay, contracts, leave: neither the browser nor a proxy keeps a copy.
      'Cache-Control': upstream.headers.get('cache-control') ?? 'private, no-store',
    },
  });
}
