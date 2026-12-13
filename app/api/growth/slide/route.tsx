import { ImageResponse } from 'next/og';
import { NextRequest } from 'next/server';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const title = (searchParams.get('title') || 'RelayPost Intelligence').slice(0, 100);
  const body = (searchParams.get('body') || 'Key insights from our latest editorial analysis.').slice(0, 220);
  const category = (searchParams.get('category') || 'INTELLIGENCE').slice(0, 40).toUpperCase();
  const slide = (searchParams.get('slide') || '1').slice(0, 4);

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          background: 'linear-gradient(145deg, #0b1024 0%, #171f42 55%, #2b1d52 100%)',
          color: '#ffffff',
          padding: '84px',
          fontFamily: 'sans-serif',
          position: 'relative',
        }}
      >
        {/* Top Meta Bar */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
          <div
            style={{
              display: 'flex',
              padding: '12px 24px',
              borderRadius: '999px',
              background: 'rgba(99, 102, 241, 0.25)',
              border: '2px solid rgba(129, 140, 248, 0.5)',
              color: '#c7d2fe',
              fontSize: 24,
              fontWeight: 800,
              letterSpacing: '0.14em',
            }}
          >
            {category}
          </div>
          <div
            style={{
              display: 'flex',
              fontSize: 28,
              fontWeight: 800,
              color: '#94a3b8',
            }}
          >
            {slide} / 5
          </div>
        </div>

        {/* Main Card Copy */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '36px', marginTop: '40px', marginBottom: '40px' }}>
          <div
            style={{
              fontSize: 64,
              fontWeight: 900,
              lineHeight: 1.15,
              letterSpacing: '-0.02em',
              color: '#ffffff',
            }}
          >
            {title}
          </div>
          <div
            style={{
              width: '96px',
              height: '8px',
              background: '#6366f1',
              borderRadius: '999px',
            }}
          />
          <div
            style={{
              fontSize: 36,
              lineHeight: 1.45,
              color: '#cbd5e1',
              fontWeight: 500,
            }}
          >
            {body}
          </div>
        </div>

        {/* Brand Footer */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            width: '100%',
            borderTop: '2px solid rgba(255,255,255,0.12)',
            paddingTop: '32px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <div
              style={{
                width: '48px',
                height: '48px',
                borderRadius: '12px',
                background: '#4f46e5',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 28,
                fontWeight: 900,
              }}
            >
              R
            </div>
            <span style={{ fontSize: 32, fontWeight: 800, color: '#f8fafc' }}>RelayPost</span>
          </div>
          <span style={{ fontSize: 24, fontWeight: 700, color: '#a5b4fc' }}>relaypost.me</span>
        </div>
      </div>
    ),
    {
      width: 1080,
      height: 1350,
    }
  );
}
