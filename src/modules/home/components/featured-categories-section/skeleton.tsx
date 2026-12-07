/**
 * Placeholder for the featured categories carousel while categories load.
 * Same cards (500px tall: name and "Buy" button) and the same count per
 * breakpoint as the carousel (1 + the next peeking on phones, 2 on tablets,
 * 3 on desktop), so nothing shifts when it is replaced.
 */
const FeaturedCategoriesSkeleton = () => (
  <section
    aria-busy
    className="content-container py-[30px] font-[system-ui] animate-pulse"
  >
    {/* Heading placeholder (24px / 36px line + 16px gap, like the real one) */}
    <div className="mb-4 flex h-[36px] items-center justify-center">
      <div className="h-[20px] w-[220px] rounded bg-[#e8e8e8]" />
    </div>
    <ul className="flex gap-[10px] overflow-hidden">
      {Array.from({ length: 3 }, (_, i) => (
        <li
          key={i}
          className={`shrink-0 w-[85%] md:w-[calc((100%-10px)/2)] lg:w-[calc((100%-20px)/3)] ${
            i === 2 ? "max-lg:hidden" : ""
          }`}
        >
          <div className="flex flex-col items-center justify-center gap-y-6 h-[500px] px-12 py-10 bg-[#e8e8e8]">
            {/* Name */}
            <div className="flex h-[30px] items-center">
              <div className="w-[180px] h-[20px] rounded bg-[#d9d9d9]" />
            </div>
            {/* "Buy" button */}
            <div className="w-[104px] h-[49px] rounded-full bg-[#d9d9d9]" />
          </div>
        </li>
      ))}
    </ul>
  </section>
)

export default FeaturedCategoriesSkeleton
