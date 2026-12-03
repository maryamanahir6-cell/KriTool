import { useLayoutEffect, useRef, type CSSProperties, type FormEvent } from 'react';
import { ArrowRight, ChevronDown, Grid2X2, MapPin, Search, ShieldCheck, Sparkles } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { asset, categories, cities, heroTools, localize, type Language } from './catalogue';

gsap.registerPlugin(ScrollTrigger);

const workshopSize = { width: 1672, height: 941 };

function locateTool(stage: HTMLDivElement, x: number, y: number) {
  const { clientWidth: width, clientHeight: height } = stage;
  const background = getComputedStyle(stage);
  const scale = Math.max(width / workshopSize.width, height / workshopSize.height);
  const imageWidth = workshopSize.width * scale;
  const imageHeight = workshopSize.height * scale;
  return {
    left: imageWidth * x / 100 + (width - imageWidth) * parseFloat(background.backgroundPositionX) / 100,
    top: imageHeight * y / 100 + (height - imageHeight) * parseFloat(background.backgroundPositionY) / 100,
  };
}

export default function Hero({ lang }: { lang: Language }) {
  const scene = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const t = (fr: string, en: string, ar: string) => localize([fr, en, ar], lang);

  useLayoutEffect(() => {
    const section = scene.current;
    const workshop = stage.current;
    if (!section || !workshop) return;
    const media = gsap.matchMedia(section);
    media.add('(prefers-reduced-motion: no-preference)', () => {
      const parts = workshop.querySelectorAll<HTMLElement>('.kt-floating-tool');
      const timeline = gsap.timeline({
        scrollTrigger: {
          trigger: section,
          start: 'top top+=72',
          end: 'bottom bottom',
          scrub: 0.55,
          invalidateOnRefresh: true,
        },
      });
      parts.forEach((part, index) => {
        const { end, start } = heroTools[index];
        const landing = () => locateTool(workshop, end[0], end[1]);
        const delay = 0.08 + index * 0.028;
        timeline.to(part, { rotation: start[2] - 7, duration: 0.14, ease: 'power1.out' }, delay);
        timeline.to(part, {
          left: () => landing().left, top: () => landing().top,
          rotation: end[2], scale: 0.62, duration: 0.55, ease: 'power2.in',
        }, delay + 0.14);
        timeline.to(part, { opacity: 0, duration: 0.13, ease: 'sine.inOut' }, delay + 0.65);
      });
      timeline.to('.kt-hero-copy', { y: -12, duration: 1, ease: 'none' }, 0);
      gsap.from('.kt-hero-intro', { autoAlpha: 0, y: 18, duration: 0.75, ease: 'power2.out' });
    });
    return () => media.revert();
  }, []);

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const query = new URLSearchParams();
    for (const name of ['q', 'city', 'category']) {
      const value = String(data.get(name) ?? '').trim();
      if (value) query.set(name, value);
    }
    navigate({ pathname: '/explorer', search: query.toString() });
  }

  return (
    <section className="kt-hero" ref={scene} aria-labelledby="kt-hero-title">
      <div className="kt-hero-stage" ref={stage} style={{ backgroundImage: `url(${asset('workshop')})` }}>
        <div className="kt-hero-shade" />
        <div className="kt-tool-layer" aria-hidden="true" dir="ltr">
          {heroTools.map(({ image, start, mobile, size }, index) => (
            <span className="kt-floating-tool" key={image} style={{
              '--tool-x': `${start[0]}%`, '--tool-y': `${start[1]}%`,
              '--tool-rotation': `${start[2]}deg`, '--tool-size': `${size}%`,
              '--tool-mobile-x': `${mobile[0]}%`, '--tool-mobile-y': `${mobile[1]}%`,
              '--tool-delay': `${-index * 0.49}s`,
            } as CSSProperties}><img src={asset(image)} alt="" draggable={false} /></span>
          ))}
        </div>
        <div className="kt-container kt-hero-inner">
          <div className="kt-hero-copy">
            <div className="kt-hero-intro">
              <p className="kt-eyebrow"><Sparkles size={15} />{t('Location locale, projets sans limites', 'Rent locally, build without limits', 'تأجير محلي، ومشاريع بلا حدود')}</p>
              <h1 id="kt-hero-title">{t('Louez ce dont vous avez besoin.', 'Rent what you need.', 'استأجر ما تحتاجه.')}<em>{t('Créez ce que vous imaginez.', 'Build what you imagine.', 'ابتكر ما تتخيله.')}</em></h1>
              <p className="kt-hero-description">{t('Trouvez le bon équipement près de chez vous pour vos projets de bricolage, de réparation et de jardinage.', 'Find the right equipment near you for DIY, repairs and gardening.', 'اعثر على المعدات المناسبة بالقرب منك للأشغال اليدوية والإصلاح والبستنة.')}</p>
            </div>
            <form className="kt-search-bar" onSubmit={search} role="search">
              <label><Search size={19} /><input name="q" type="search" aria-label={t('Rechercher un outil', 'Search for a tool', 'البحث عن أداة')} placeholder={t('Un outil, une marque…', 'A tool, a brand…', 'أداة أو علامة تجارية…')} /></label>
              <label><MapPin size={19} /><select name="city" aria-label={t('Ville', 'City', 'المدينة')}><option value="">{t('Toutes les villes', 'All cities', 'جميع المدن')}</option>{Object.entries(cities).map(([id, name]) => <option key={id} value={id}>{localize(name, lang)}</option>)}</select></label>
              <label><Grid2X2 size={18} /><select name="category" aria-label={t('Catégorie', 'Category', 'الفئة')}><option value="">{t('Toutes catégories', 'All categories', 'جميع الفئات')}</option>{categories.map(category => <option key={category.id} value={category.id}>{localize(category.title, lang)}</option>)}</select></label>
              <button className="kt-button kt-button-orange" type="submit">{t('Rechercher', 'Search', 'بحث')}<ArrowRight size={18} /></button>
            </form>
            <div className="kt-hero-notes">
              <span><ShieldCheck size={17} />{t('Location de proximité', 'Local rentals', 'تأجير محلي')}</span>
              <span><MapPin size={17} />{t('Partout au Maroc', 'Across Morocco', 'في أنحاء المغرب')}</span>
            </div>
          </div>
        </div>
        <a href="#categories" className="kt-hero-down" aria-label={t('Voir les catégories', 'View categories', 'عرض الفئات')}><ChevronDown size={22} /></a>
      </div>
    </section>
  );
}
