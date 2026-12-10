'use client';
import { useEffect, useRef } from 'react';
import Link from 'next/link';
import {
  ScanLine,
  LayoutDashboard,
  Cpu,
  CloudSun,
  IndianRupee,
  CalendarDays,
  Wallet,
  LifeBuoy,
  ArrowUpRight,
  ShieldCheck,
  Languages,
  WifiOff,
  Sparkles,
  Camera,
  Mic,
} from 'lucide-react';
import { useApp, Action } from '../Provider';
import { Tag } from '../ui/NeoUI';
import { SafeImg } from '../ui/SafeImg';
import { BrandLogo } from '../ui/BrandLogo';
import { LazyHeroLeaf3D } from '../3d/Lazy3D';

const MODULE_CARDS = [
  { key: 'detect', color: 'limebg', Icon: ScanLine },
  { key: 'dashboard', color: 'pinkbg', Icon: LayoutDashboard },
  { key: 'decision', color: 'bluebg', Icon: Cpu },
  { key: 'weather', color: 'yellowbg', Icon: CloudSun },
  { key: 'mandi', color: 'limebg', Icon: IndianRupee },
  { key: 'crop-calendar', color: 'pinkbg', Icon: CalendarDays },
  { key: 'farm-economics', color: 'bluebg', Icon: Wallet },
  { key: 'farmer-support', color: 'yellowbg', Icon: LifeBuoy },
];

const CROP_GALLERY = [
  { key: 'Tomato', img: '/images/crops/tomato.jpg' },
  { key: 'Potato', img: '/images/crops/potato.jpg' },
  { key: 'Rice', img: '/images/crops/rice.jpg' },
  { key: 'Wheat', img: '/images/crops/wheat.jpg' },
  { key: 'Maize', img: '/images/crops/maize.jpg' },
  { key: 'Mango', img: '/images/crops/mango.jpg' },
];

export function HomePage() {
  const { t } = useApp();
  const root = useRef(null);

  useEffect(() => {
    const els = root.current?.querySelectorAll('.reveal');
    if (
      !els ||
      !('IntersectionObserver' in window) ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    const observer = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add('show');
            observer.unobserve(e.target);
          }
        }),
      { threshold: 0.1 }
    );
    els.forEach((el) => {
      el.classList.add('pending');
      observer.observe(el);
    });

    const heroPhoto = root.current?.querySelector('.photo');
    const onScroll = () => {
      if (!heroPhoto || window.innerWidth < 768) return;
      const y = Math.min(28, window.scrollY * 0.06);
      heroPhoto.style.transform = `translate3d(0, ${y.toFixed(1)}px, 0)`;
    };
    window.addEventListener('scroll', onScroll, { passive: true });

    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', onScroll);
      els.forEach((el) => el.classList.remove('pending', 'show'));
    };
  }, []);

  const strip = `✳ KRISHIMITRA AI · TEAM AGRONEXUS  /  ${t('philosophy')}  /  ${t('detect')}  /  ${t('weather')}  /  ${t('farmer-support')}  /  `;

  return (
    <div ref={root}>
      {/* Mobile-First Hero Section Prioritizing Crop Scanning Above The Fold */}
      <section className="hero">
        <div className="shell hero-grid">
          <div>
            <Tag className="tilt">
              <Sparkles size={13} />
              TEAM AGRONEXUS · {t('teamTagline')}
            </Tag>
            <h1 className="hero-headline">
              <span>APNI FASAL</span>
              <span>KI RAKSHA</span>
              <span className="hero-karo-row">
                <span>KARO</span>
                <span className="hero-leaf-slot">
                  <LazyHeroLeaf3D />
                </span>
              </span>
            </h1>
            <p>
              <strong>KrishiMitra AI</strong> — {t('projectTagline')}{' '}
              <strong>{t('philosophy')}</strong>
            </p>
            <p className="muted" style={{ fontSize: 15 }}>
              {t('intro')}
            </p>
            <div className="hero-primary-actions">
              <Link href="/detect" className="btn dark lg">
                <Camera size={20} />
                {t('scanYourCrop')}
              </Link>
              <Link href="/chatbot" className="btn lime lg">
                <Mic size={20} />
                {t('askAiVoice')}
              </Link>
            </div>
            <div className="ctas">
              <Action to="decision" kind="sm creambg">
                {t('decision')}
              </Action>
              <Action to="farmer-support" kind="sm creambg">
                {t('farmer-support')}
              </Action>
            </div>
          </div>

          <div className="photo clip-reveal">
            <Tag className="sticker-top">MobileNetV2 + Grad-CAM</Tag>
            <SafeImg
              src="/images/schemes/pm-kisan.jpg"
              fallbackSrc="/leaf.webp"
              alt="Indian farmer inspecting green crop fields"
            />
            <div className="photo-bottom">
              <span>{t('philosophy')}</span>
              <BrandLogo variant="icon" size="sm" />
            </div>
          </div>
        </div>
      </section>

      {/* Animated Marquee */}
      <div className="ticker" aria-hidden="true">
        <div>{strip.repeat(6)}</div>
      </div>

      {/* Responsive Bento-Grid Modules */}
      <section className="section">
        <div className="shell">
          <div className="eyebrow reveal">01 / {t('toolkit')}</div>
          <h2 className="reveal">{t('why')}</h2>
          <div className="bento-grid bento-compact-2col">
            {MODULE_CARDS.map(({ key, color, Icon }, idx) => (
              <Link
                href={`/${key}`}
                className={`tile reveal ${color}`}
                key={key}
                style={{ transitionDelay: `${(idx % 4) * 60}ms` }}
              >
                <span className="number">
                  <span>{String(idx + 1).padStart(2, '0')}</span>
                  <Icon size={20} />
                </span>
                <h3>{t(key)}</h3>
                <span className="arrow">
                  <ArrowUpRight size={20} />
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Real Crop Showcase (Lazy Loaded) */}
      <section className="section darksection">
        <div className="shell">
          <div className="eyebrow" style={{ color: '#D9F99D' }}>
            02 / {t('philosophy')}
          </div>
          <h2 className="reveal">{t('supportedCrops')}</h2>
          <div className="samples">
            {CROP_GALLERY.map((c) => (
              <Link className="sample" href="/detect" key={c.key}>
                <span className="leaficon">
                  <SafeImg
                    src={c.img}
                    fallbackSrc="/leaf.webp"
                    alt={t(c.key)}
                    loading="lazy"
                    style={{ height: '100%', width: '100%', objectFit: 'cover' }}
                  />
                </span>
                <strong style={{ fontSize: 14 }}>{t(c.key)}</strong>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="section creambg">
        <div className="shell">
          <div className="eyebrow reveal">03 / WORKFLOW</div>
          <h2 className="reveal">{t('howItWorks')}</h2>
          <div className="grid-4">
            {[
              [t('step1Title'), t('step1Desc'), 'yellowbg'],
              [t('step2Title'), t('step2Desc'), 'limebg'],
              [t('step3Title'), t('step3Desc'), 'bluebg'],
              [t('step4Title'), t('step4Desc'), 'pinkbg'],
            ].map(([title, desc, bg], idx) => (
              <div
                key={idx}
                className={`panel reveal ${bg}`}
                style={{ transitionDelay: `${idx * 80}ms` }}
              >
                <h3>{title}</h3>
                <p className="spaced">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Benefits */}
      <section className="section">
        <div className="shell">
          <div className="eyebrow reveal">04 / {t('teamName')}</div>
          <h2 className="reveal">{t('benefitsTitle')}</h2>
          <div className="grid">
            <div className="panel limebg reveal">
              <Languages size={28} />
              <h3>{t('benefit1')}</h3>
              <p>{t('benefit1Desc')}</p>
            </div>
            <div className="panel yellowbg reveal">
              <ShieldCheck size={28} />
              <h3>{t('benefit2')}</h3>
              <p>{t('benefit2Desc')}</p>
            </div>
            <div className="panel bluebg reveal">
              <WifiOff size={28} />
              <h3>{t('benefit3')}</h3>
              <p>{t('benefit3Desc')}</p>
            </div>
          </div>
        </div>
      </section>

      {/* Call To Action */}
      <section className="section">
        <div className="shell">
          <div className="cta reveal">
            <div>
              <div className="eyebrow">
                KrishiMitra AI · {t('teamName')}
              </div>
              <h2>APNI FASAL KI RAKSHA KARO 🌾</h2>
              <p>{t('ctaReadyDesc')}</p>
            </div>
            <div className="ctas">
              <Action to="detect" kind="pink magnetic-btn">
                {t('detect')}
              </Action>
              <Action to="dashboard" kind="dark magnetic-btn">
                {t('dashboard')}
              </Action>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
