import type { ReactNode } from 'react';

interface GridSectionProps {
  id?: string;
  children: ReactNode;
  className?: string;
  showTopCrosshairs?: boolean;
  showBottomCrosshairs?: boolean;
  noTopBorder?: boolean;
}

/**
 * Vercel Geist Architectural Grid Frame.
 * Provides consistent 1px vertical rails, hairline section dividers,
 * and subtle `+` registration crosshairs at grid intersections.
 */
export function GridSection({
  id,
  children,
  className = '',
  showTopCrosshairs = true,
  showBottomCrosshairs = false,
  noTopBorder = false,
}: GridSectionProps) {
  return (
    <section
      id={id}
      className={`relative border-x border-[var(--ds-grid-line)] ${
        noTopBorder ? '' : 'border-t'
      } ${className}`}
    >
      {showTopCrosshairs && !noTopBorder && (
        <>
          <span className="grid-crosshair -top-[6px] -left-[6px]" aria-hidden="true" />
          <span className="grid-crosshair -top-[6px] -right-[6px]" aria-hidden="true" />
        </>
      )}
      {showBottomCrosshairs && (
        <>
          <span className="grid-crosshair -bottom-[6px] -left-[6px]" aria-hidden="true" />
          <span className="grid-crosshair -bottom-[6px] -right-[6px]" aria-hidden="true" />
        </>
      )}
      {children}
    </section>
  );
}
