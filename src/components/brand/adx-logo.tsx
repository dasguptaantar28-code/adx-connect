import Image from 'next/image';
import Link from 'next/link';
import { cn } from '@/lib/utils';

interface AdxLogoProps {
  href?: string;
  size?: 'sm' | 'md' | 'lg';
  showText?: boolean;
  showTagline?: boolean;
  className?: string;
}

const SIZE_CLASSES = {
  sm: 'h-9 w-9',
  md: 'h-11 w-11',
  lg: 'h-16 w-16',
};

export function AdxLogo({
  href = '/',
  size = 'md',
  showText = true,
  showTagline = false,
  className,
}: AdxLogoProps) {
  const content = (
    <div className={cn('inline-flex items-center gap-3', className)}>
      <div
        className={cn(
          'relative shrink-0 overflow-hidden rounded-xl border border-brand-cyan/30 bg-brand-black shadow-adx-glow',
          SIZE_CLASSES[size]
        )}
      >
        <Image
          src="/brand/adx-logo.jpg"
          alt="ADX Connect Official Logo"
          fill
          sizes="64px"
          className="object-cover"
          priority
        />
      </div>
      {showText && (
        <div className="flex flex-col leading-none">
          <span className="text-lg font-extrabold tracking-tight text-foreground">
            <span className="adx-gradient-text">ADX</span>{' '}
            <span className="font-semibold tracking-wider">CONNECT</span>
          </span>
          {showTagline && (
            <span className="mt-1 text-[10px] font-medium uppercase tracking-[0.2em] text-brand-secondary">
              Connect • Share • Grow
            </span>
          )}
        </div>
      )}
    </div>
  );

  if (!href) return content;
  return (
    <Link href={href} className="inline-flex items-center focus:outline-none">
      {content}
    </Link>
  );
}
