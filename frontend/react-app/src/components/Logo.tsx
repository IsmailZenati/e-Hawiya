import { useState } from 'react';

type LogoProps = {
  /** Display size of the mark */
  size?: 'sm' | 'md' | 'lg';
  /** Show wordmark beside the mark */
  showWordmark?: boolean;
  /** Light text for dark backgrounds (e.g. footer) */
  inverted?: boolean;
  className?: string;
};

const SIZES = {
  sm: { box: 'h-9 w-9', text: 'text-sm', sub: 'text-[10px]' },
  md: { box: 'h-12 w-12', text: 'text-sm', sub: 'text-xs' },
  lg: { box: 'h-14 w-14', text: 'text-base', sub: 'text-xs' },
} as const;

/** Tries /assets/logo.png then /assets/logo.svg; falls back to initials badge */
export function Logo({
  size = 'md',
  showWordmark = true,
  inverted = false,
  className = '',
}: LogoProps) {
  const [srcIndex, setSrcIndex] = useState(0);
  const sources = ['/assets/logo.png', '/assets/logo.svg', '/assets/logo.webp'];
  const dims = SIZES[size];
  const showImage = srcIndex < sources.length;

  const mark = showImage ? (
    <img
      src={sources[srcIndex]}
      alt=""
      className={`${dims.box} shrink-0 rounded-xl object-contain`}
      onError={() => setSrcIndex((i) => i + 1)}
    />
  ) : (
    <div
      className={`${dims.box} flex shrink-0 items-center justify-center rounded-xl bg-brand text-xs font-bold text-white shadow-sm`}
      aria-hidden
    >
      eH
    </div>
  );

  if (!showWordmark) {
    return (
      <div className={['flex items-center', className].join(' ')}>
        <span className="sr-only">e-Hawiya</span>
        {mark}
      </div>
    );
  }

  return (
    <div className={['flex items-center gap-3', className].join(' ')}>
      {mark}
      <div className="flex min-w-0 flex-col leading-tight">
        <span
          className={[
            'font-semibold tracking-wide',
            dims.text,
            inverted ? 'text-white' : 'text-navy',
          ].join(' ')}
        >
          e-Hawiya
        </span>
        <span className={[dims.sub, inverted ? 'text-slate-400' : 'text-slate-500'].join(' ')}>
          Official Digital Identity
        </span>
      </div>
    </div>
  );
}
