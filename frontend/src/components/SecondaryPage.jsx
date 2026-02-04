import MainLayout from './MainLayout'

const SecondaryPage = ({
  title,
  subtitle,
  description,
  stats = [],
  highlights = [],
  badge = 'Workspace',
  ctaLabel = null,
  onCtaClick = null,
}) => {
  return (
    <MainLayout>
      <div className="space-y-8 text-white">
        <section className="rounded-3xl border border-white/10 bg-gradient-to-br from-white/10 via-white/5 to-transparent p-6 shadow-[0_25px_80px_rgba(9,7,30,0.55)]">
          <div className="flex flex-wrap items-start justify-between gap-6">
            <div className="space-y-2">
              <p className="text-xs uppercase tracking-[0.4em] text-white/50">{badge}</p>
              <h1 className="text-3xl font-semibold">{title}</h1>
              <p className="text-sm text-white/70 max-w-2xl">{subtitle}</p>
            </div>
            {ctaLabel && (
              <button
                type="button"
                onClick={onCtaClick || undefined}
                className="rounded-2xl border border-white/20 bg-white/10 px-4 py-2 text-sm font-semibold text-white/80 hover:bg-white/20 hover:text-white transition-all"
              >
                {ctaLabel}
              </button>
            )}
          </div>

          {stats.length > 0 && (
            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {stats.map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-2xl border border-white/10 bg-white/5 px-4 py-4 shadow-[0_12px_30px_rgba(0,0,0,0.25)]"
                >
                  <div className="flex items-center justify-between">
                    <p className="text-xs uppercase tracking-[0.3em] text-white/50">{stat.label}</p>
                    {stat.icon && <stat.icon className="h-5 w-5 text-white/60" />}
                  </div>
                  <p className="mt-2 text-2xl font-semibold">{stat.value}</p>
                  {stat.trend && <p className="text-xs text-emerald-300">{stat.trend}</p>}
                  {stat.caption && <p className="text-xs text-white/60">{stat.caption}</p>}
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-3xl border border-white/10 bg-white/5 p-6 shadow-[0_20px_60px_rgba(5,3,12,0.55)]">
          <p className="text-base text-white/80 leading-relaxed">{description}</p>
          {highlights.length > 0 && (
            <ul className="mt-6 grid gap-4 md:grid-cols-2">
              {highlights.map((item) => (
                <li
                  key={item.title}
                  className="rounded-2xl border border-white/10 bg-[#090415]/80 p-4"
                >
                  <p className="text-sm font-semibold text-white">{item.title}</p>
                  <p className="text-xs text-white/60 mt-1">{item.body}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </MainLayout>
  )
}

export default SecondaryPage


