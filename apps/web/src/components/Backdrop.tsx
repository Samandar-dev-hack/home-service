import type { CSSProperties } from 'react';

type Floating = {
  size: number;
  top: string;
  left: string;
  dx: string;
  dy: string;
  delay: string;
};

const blobs: (Floating & { color: string })[] = [
  {
    color: 'var(--haze-blue)',
    size: 340,
    top: '-120px',
    left: '-140px',
    dx: '40px',
    dy: '30px',
    delay: '0s',
  },
  {
    color: 'var(--haze-sun)',
    size: 280,
    top: '38%',
    left: '55%',
    dx: '-36px',
    dy: '-24px',
    delay: '-4s',
  },
  {
    color: 'var(--haze-sky)',
    size: 300,
    top: '72%',
    left: '-30%',
    dx: '30px',
    dy: '-30px',
    delay: '-8s',
  },
];

const spheres: (Floating & { tone: 'blue' | 'sun' })[] = [
  {
    tone: 'blue',
    size: 74,
    top: '12%',
    left: '-18px',
    dx: '10px',
    dy: '-16px',
    delay: '0s',
  },
  {
    tone: 'sun',
    size: 30,
    top: '9%',
    left: '78%',
    dx: '-8px',
    dy: '12px',
    delay: '-2s',
  },
  {
    tone: 'sun',
    size: 96,
    top: '76%',
    left: '72%',
    dx: '-12px',
    dy: '-20px',
    delay: '-1s',
  },
  {
    tone: 'blue',
    size: 22,
    top: '86%',
    left: '12%',
    dx: '8px',
    dy: '-10px',
    delay: '-3s',
  },
];

function place(item: Floating): CSSProperties {
  return {
    width: item.size,
    height: item.size,
    top: item.top,
    left: item.left,
    animationDelay: item.delay,
    '--dx': item.dx,
    '--dy': item.dy,
  } as CSSProperties;
}

export function Backdrop({
  withSpheres = false,
  withDots = false,
}: {
  withSpheres?: boolean;
  withDots?: boolean;
}) {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-ground">
      {withDots && <span className="dots" />}
      {blobs.map((blob) => (
        <span
          key={blob.top + blob.left}
          className="haze"
          style={{ ...place(blob), background: blob.color }}
        />
      ))}
      {withSpheres &&
        spheres.map((sphere) => (
          <span
            key={sphere.top + sphere.left}
            className={`sphere sphere-${sphere.tone} lg:hidden`}
            style={place(sphere)}
          />
        ))}
    </div>
  );
}
