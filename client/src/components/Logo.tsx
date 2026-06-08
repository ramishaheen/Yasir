const cx = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(' ');

export function Logo({ height = 26, className }: { height?: number; className?: string }) {
  return (
    <img
      src="/yassir-logo.png"
      alt="Yaser — Buy Now, Pay Later"
      style={{ height }}
      className={cx('w-auto select-none', className)}
      draggable={false}
    />
  );
}

/** Logo on a white chip — for use over dark/brand backgrounds. */
export function LogoBadge({ height = 30, className }: { height?: number; className?: string }) {
  return (
    <div className={cx('inline-flex items-center rounded-2xl bg-white px-4 py-3 shadow-card', className)}>
      <Logo height={height} />
    </div>
  );
}
