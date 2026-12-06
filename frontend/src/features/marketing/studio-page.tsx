import Image from 'next/image';
import Link from 'next/link';
import SiteFooter from '../../components/site-footer';
import SiteHeader from '../../components/site-header';
import { projectScreens } from './project-previews';
import StudioProductCollection from './studio-product-collection';

const floatingProducts = [
  { product: projectScreens[1], left: '12%', direction: 'left' },
  { product: projectScreens[2], left: '43%', direction: 'up' },
  { product: projectScreens[5], left: '74%', direction: 'right' },
] as const;

export default function StudioPage() {
  const feature = projectScreens[0];
  const supporting = projectScreens[3];

  return <div className="public-site min-h-screen bg-white text-slate-950">
    <SiteHeader />
    <main>
      <section className="studio-products-hero overflow-hidden bg-[#faf9fc]">
        <div className="mx-auto grid max-w-7xl items-center gap-8 px-5 py-14 sm:px-8 sm:py-20 lg:grid-cols-[.9fr_1.1fr] lg:gap-14 lg:py-24">
          <div className="relative z-10">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-violet-700">WEBLOX / Studio</p>
            <h1 className="mt-5 max-w-2xl text-4xl font-semibold leading-[1.08] tracking-[-0.05em] text-slate-950 sm:text-6xl">Ideas shaped into useful products.</h1>
            <p className="mt-5 max-w-xl text-base leading-7 text-slate-600 sm:text-lg sm:leading-8">We work from the first product question through design and engineering, making digital experiences clearer, more useful, and ready to grow.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <a href="#collection" className="inline-flex min-h-12 items-center justify-center gap-3 rounded-full bg-slate-950 px-6 py-3 text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:bg-violet-800">Explore the collection <span aria-hidden="true">↓</span></a>
              <Link href="/start-a-project" className="inline-flex min-h-12 items-center justify-center rounded-full border border-slate-200 bg-white px-6 py-3 text-sm font-semibold text-slate-800 transition hover:border-violet-200 hover:text-violet-800">Start a project</Link>
            </div>
            <div className="mt-9 flex flex-wrap gap-x-6 gap-y-2 text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">
              <span>Product strategy</span><span>Design</span><span>Engineering</span>
            </div>
          </div>

          <div role="group" aria-label="A preview of the product collection" className="studio-preview-group relative mx-auto h-[300px] w-full max-w-[620px] sm:h-[410px]">
            <div aria-hidden="true" className="studio-preview-float-layer pointer-events-none absolute inset-0 z-20">
              {floatingProducts.map(({ product, left, direction }, index) => <span key={product.image} data-spread={direction} className="studio-floating-product" style={{ left, top: '2%' }}>
                <span className="studio-product-float" style={{ animationDelay: `${index * -0.7}s` }}>
                  <Image src={`/images/project-previews/${product.image}`} alt="" fill sizes="96px" className="object-cover object-top" />
                </span>
              </span>)}
            </div>
            <div className="studio-feature-product studio-feature-product--main absolute left-[3%] top-[16%] w-[78%] overflow-hidden rounded-2xl border border-white bg-white p-2 shadow-[0_24px_70px_-34px_rgba(15,23,42,.32)] sm:rounded-3xl sm:p-3">
              <div className="relative aspect-[1.48] overflow-hidden rounded-xl bg-slate-100 sm:rounded-2xl">
                <Image src={`/images/project-previews/${feature.image}`} alt={feature.alt} fill sizes="(max-width: 640px) 75vw, 460px" className="object-cover object-top" priority />
              </div>
              <p className="px-2 pb-1 pt-3 text-xs font-semibold text-slate-700 sm:px-3 sm:pb-2 sm:text-sm">{feature.product}<span className="px-2 text-slate-300">/</span>{feature.kind}</p>
            </div>
            <div className="studio-feature-product studio-feature-product--support absolute bottom-[4%] right-[9%] w-[48%] overflow-hidden rounded-2xl border border-white bg-white p-1.5 shadow-[0_24px_70px_-34px_rgba(15,23,42,.3)] sm:rounded-3xl sm:p-2.5">
              <div className="relative aspect-[1.48] overflow-hidden rounded-xl bg-slate-100 sm:rounded-2xl">
                <Image src={`/images/project-previews/${supporting.image}`} alt={supporting.alt} fill sizes="(max-width: 640px) 45vw, 300px" className="object-cover object-top" />
              </div>
              <p className="px-2 pb-1 pt-2 text-[10px] font-semibold text-slate-700 sm:px-3 sm:pb-1.5 sm:text-xs">{supporting.product}<span className="px-1.5 text-slate-300">/</span>{supporting.kind}</p>
            </div>
          </div>
        </div>
      </section>

      <StudioProductCollection />

      <section className="mx-auto max-w-7xl px-5 pb-16 sm:px-8 sm:pb-24">
        <div className="flex flex-col gap-6 rounded-[1.75rem] bg-[#f5f2fa] p-7 sm:p-10 md:flex-row md:items-center md:justify-between md:p-12">
          <div><p className="text-xs font-semibold uppercase tracking-[0.2em] text-violet-700">Have something in mind?</p><h2 className="mt-3 text-2xl font-semibold tracking-[-0.04em] text-slate-950 sm:text-3xl">Let’s make the next one yours.</h2><p className="mt-2 max-w-xl text-sm leading-6 text-slate-600">Tell us what you want to build. We’ll help you find a good place to begin.</p></div>
          <Link href="/start-a-project" className="inline-flex min-h-12 shrink-0 items-center justify-center gap-3 rounded-full bg-violet-700 px-6 py-3 text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:bg-violet-800">Start a project <span aria-hidden="true">↗</span></Link>
        </div>
      </section>
    </main>
    <SiteFooter />
  </div>;
}
