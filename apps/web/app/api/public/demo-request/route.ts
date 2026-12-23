import { NextRequest, NextResponse } from 'next/server';
import { API_URL, upstreamFetch } from '@/lib/api/upstream';

/**
 * V0 Landing — passthrough proxy `/api/public/demo-request` → NestJS API.
 * No auth required (public endpoint).
 * The visitor address reaches the API through `upstreamFetch` (Cloudflare
 * Turnstile checks it as `remoteip`).
 */

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function POST(request: NextRequest): Promise<NextResponse> {
  const body = await request.text();
  const upstream = await upstreamFetch(`${API_URL}/api/public/demo-request`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body,
  });
  const text = await upstream.text();
  return new NextResponse(text || null, {
    status: upstream.status,
    headers: {
      'Content-Type': upstream.headers.get('content-type') ?? 'application/json',
    },
  });
}
