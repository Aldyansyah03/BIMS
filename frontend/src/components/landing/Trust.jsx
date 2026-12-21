export default function Trust({ t }) {
  return (
    <section aria-labelledby="trust-h" className="max-w-[1200px] mx-auto px-4 sm:px-6 py-12 sm:py-[72px] grid grid-cols-1 lg:grid-cols-[1fr_2fr] gap-8 lg:gap-10">
      <h2 id="trust-h" className="m-0 text-[24px] sm:text-[30px] leading-snug font-extrabold tracking-[-0.02em] min-w-0 text-[#1F2937]">
        {t.trustTitle}
      </h2>

      <div className="min-w-0 grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-4">
        {t.trust.map((x, i) => (
          <div key={i} className="flex gap-3">
            <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true" className="flex-none mt-0.5">
              <path d="M11 2l7 3v5.5c0 4.4-3 7.8-7 9.5-4-1.7-7-5.1-7-9.5V5z" fill="none" stroke="#0D47A1" strokeWidth="1.8" strokeLinejoin="round" />
              <path d="M7.8 11l2.2 2.2 4.2-4.4" fill="none" stroke="#0D47A1" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <div className="flex flex-col gap-1">
              <span className="font-bold text-base text-[#1F2937]">{x.title}</span>
              <span className="text-sm leading-snug text-[#4A4A55]">{x.body}</span>
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}
