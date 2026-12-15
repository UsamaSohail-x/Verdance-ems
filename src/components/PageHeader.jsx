import { DemoTag } from './StatusBadge';

// Page title row. Category pages pass a photo, which renders as a short,
// consistently cropped banner (4:1 on desktop) rather than a hero section.
export default function PageHeader({ title, description, actions, image, imageAlt, eyebrow }) {
  if (image) {
    return (
      <div className="relative mb-5 rounded-card border border-line bg-forest-deep">
        <div className="absolute inset-0 overflow-hidden rounded-[inherit]">
          <img src={image} alt={imageAlt} className="absolute inset-0 h-full w-full object-cover opacity-60" loading="eager" decoding="async" />
          <div className="absolute inset-0 bg-gradient-to-r from-forest-deep/95 via-forest-deep/70 to-forest-deep/10" />
        </div>
        <div className="relative flex min-h-[132px] flex-col justify-between gap-4 p-5 sm:flex-row sm:items-end sm:p-6">
          <div className="max-w-xl">
            {eyebrow && <p className="mb-1.5 text-[11.5px] font-semibold uppercase tracking-[0.08em] text-sage">{eyebrow}</p>}
            <h1 className="text-[22px] font-semibold text-white sm:text-[24px]">{title}</h1>
            {description && <p className="mt-1.5 text-[13.5px] leading-relaxed text-white/80">{description}</p>}
            <DemoTag className="mt-3 !bg-white/15 !text-white" />
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
      </div>
    );
  }
  return (
    <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-[22px] font-semibold">{title}</h1>
        {description && <p className="mt-1 max-w-2xl text-[13.5px] text-ink-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

// Dark banner variant needs light controls; these wrap the standard chips.
export function BannerControls({ children }) {
  return <div className="flex flex-wrap items-center gap-2 [&_.chip]:border-white/25 [&_.chip]:bg-white [&_.chip]:text-ink">{children}</div>;
}
