import { NextRequest, NextResponse } from 'next/server'

const API_BASE = process.env.API_URL || 'http://localhost:3001'
const SEARCH_TIMEOUT_MS = 180_000 // 3 minutes — Prowlarr queries multiple indexers

export async function POST(request: NextRequest): Promise<NextResponse> {
  const body = await request.json()
  const cookie = request.headers.get('cookie') || ''

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), SEARCH_TIMEOUT_MS)

  try {
    const response = await fetch(`${API_BASE}/api/discovery/search`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        cookie,
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    })

    clearTimeout(timeout)

    const data = await response.json()
    return NextResponse.json(data, { status: response.status })
  } catch (error) {
    clearTimeout(timeout)

    if ((error as Error).name === 'AbortError') {
      return NextResponse.json(
        { success: false, error: 'Search timed out — Prowlarr is taking too long to respond.' },
        { status: 504 },
      )
    }

    return NextResponse.json(
      { success: false, error: (error as Error).message || 'Search failed' },
      { status: 500 },
    )
  }
}
