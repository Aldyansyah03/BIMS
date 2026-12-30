export default function Footer({ t }) {
  return (
    <footer className="max-w-[1200px] mx-auto px-6 pt-8 pb-12 flex flex-wrap justify-between gap-4 text-sm text-[#5F6368]">
      <span className="inline-flex flex-wrap items-center gap-3">
        <img src="/bims.svg" alt="BIMS" className="h-7 w-auto" />
        Bimbel Multi Tenant SaaS
      </span>
      <span>{t.footer}</span>
    </footer>
  )
}
