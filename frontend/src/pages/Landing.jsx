import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  Bike,
  CarFront,
  Globe,
  MapPin,
  PhoneCall,
  ShieldCheck,
  Store,
} from 'lucide-react';

const location = 'https://www.google.com/maps/place/Sri+Lakshmi+Narayana+Auto+Finance/@12.5194018,78.2225011,19z/data=!3m1!4b1!4m6!3m5!1s0x3bac35fdccd709b7:0xfce98d7304bebd99!8m2!3d12.5194018!4d78.2231448!16s%2Fg%2F11nqxnt___?entry=ttu&g_ep=EgoyMDI2MTEyMy4wIKXMDSoASAFQAw%3D%3D';

const Landing = () => {
  const { t, i18n } = useTranslation();
  const isTamil = i18n.resolvedLanguage?.startsWith('ta');

  const toggleLanguage = () => {
    const newLanguage = i18n.language === 'en' ? 'ta' : 'en';
    i18n.changeLanguage(newLanguage);
    localStorage.setItem('language', newLanguage);
  };

  return (
    <div
      lang={isTamil ? 'ta' : 'en'}
      className={`landing-page min-h-screen overflow-hidden bg-[#faf9f6] text-slate-900${isTamil ? ' landing-page-tamil' : ''}`}
    >
      <header className="relative z-10 border-b border-slate-200/70 bg-[#faf9f6]/95">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 sm:px-8">
          <a href="#home" className="flex items-center gap-3" aria-label={t('appName')}>
            <img
              src="/sri-lakshmi-narayana.jpeg"
              alt=""
              aria-hidden="true"
              className="h-11 w-11 rounded-full object-cover"
            />
            <span className="max-w-48 text-sm font-bold leading-tight tracking-tight sm:max-w-none sm:text-base">
              {t('appName')}
            </span>
          </a>

          <nav className="hidden items-center gap-8 text-sm font-medium text-slate-600 md:flex" aria-label={t('landingMainNavigation')}>
            <a className="transition hover:text-emerald-800" href="#about">{t('landingAboutLink')}</a>
            <a className="transition hover:text-emerald-800" href="#dealerships">{t('landingDealershipsLink')}</a>
            <a className="transition hover:text-emerald-800" href="#locations">{t('landingLocationsLink')}</a>
          </nav>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={toggleLanguage}
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-sm font-semibold text-slate-600 transition hover:bg-white hover:text-emerald-800"
              aria-label={t('landingSwitchLanguage')}
            >
              <Globe size={16} />
              {i18n.language === 'en' ? t('tamil') : t('english')}
            </button>
            <Link
              to="/login"
              className="inline-flex items-center gap-2 rounded-full bg-[#153f35] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#205747] sm:px-5"
            >
              {t('login')}
              <ArrowRight size={16} />
            </Link>
          </div>
        </div>
      </header>

      <main>
        <section id="home" className="mx-auto grid max-w-7xl items-center gap-12 px-5 pb-16 pt-12 sm:px-8 sm:pb-24 sm:pt-16 lg:grid-cols-[0.92fr_1.08fr] lg:gap-16 lg:pt-20">
          <div className="max-w-xl">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-emerald-900/10 bg-white/80 px-3.5 py-2 text-xs font-semibold uppercase tracking-[0.16em] text-[#23634e] shadow-sm">
              <span className="h-2 w-2 rounded-full bg-[#d49a46]" />
              {t('landingEyebrow')}
            </div>
            <h1 className="text-[2.8rem] font-semibold leading-[1.08] tracking-[-0.055em] text-[#182b25] sm:text-6xl lg:text-[4.25rem]">
              {t('landingHeadline')}
              <span className="mt-1 block font-serif italic font-medium text-[#47765c]">{t('landingHeadlineAccent')}</span>
            </h1>
            <p className="mt-6 max-w-lg text-base leading-7 text-slate-600 sm:text-lg sm:leading-8">
              {t('landingDescription')}
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <a
                href="#about"
                className="inline-flex items-center justify-center gap-2 rounded-full bg-[#153f35] px-6 py-3.5 text-sm font-semibold text-white shadow-lg shadow-emerald-950/10 transition hover:-translate-y-0.5 hover:bg-[#205747]"
              >
                {t('landingExplore')}
                <ArrowDown size={17} />
              </a>
              <Link
                to="/login"
                className="inline-flex items-center justify-center gap-2 rounded-full border border-slate-300 bg-white/70 px-6 py-3.5 text-sm font-semibold text-slate-700 transition hover:border-[#47765c] hover:text-[#153f35]"
              >
                {t('landingCustomerLogin')}
                <ArrowUpRight size={16} />
              </Link>
            </div>
            <div className="mt-9 flex flex-wrap items-center gap-x-6 gap-y-3 text-sm text-slate-600">
              <span className="inline-flex items-center gap-2"><ShieldCheck size={17} className="text-[#47765c]" />{t('landingLocalService')}</span>
              <span className="inline-flex items-center gap-2"><MapPin size={17} className="text-[#47765c]" />{t('landingHereForYou')}</span>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-2xl lg:ml-auto">
            <div className="absolute -right-7 -top-8 h-40 w-40 rounded-full bg-[#e6d5b9]/60 blur-3xl" />
            <div className="relative h-[390px] overflow-hidden rounded-[2rem] bg-[#28453c] shadow-2xl shadow-slate-900/15 sm:h-[500px]">
              <img
                src="https://images.unsplash.com/photo-1558981806-ec527fa84c39?auto=format&fit=crop&w=1500&q=85"
                alt={t('landingHeroImageAlt')}
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#11251f]/80 via-[#11251f]/5 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-6 text-white sm:p-9">
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-white/75">{t('landingImageEyebrow')}</p>
                <p className="mt-2 max-w-sm font-serif text-3xl leading-tight sm:text-4xl">{t('landingImageCaption')}</p>
              </div>
              <div className="absolute left-5 top-5 flex items-center gap-2 rounded-full border border-white/30 bg-white/90 px-3.5 py-2 text-sm font-semibold text-[#214b3b] shadow-lg backdrop-blur sm:left-7 sm:top-7">
                <Bike size={17} />
                {t('landingVehicleFinance')}
              </div>
            </div>
            <div className="absolute -bottom-5 right-4 hidden items-center gap-3 rounded-2xl border border-white bg-white px-4 py-3 shadow-xl sm:flex sm:right-8">
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#f2eee5] text-[#47765c]">
                <CarFront size={22} />
              </span>
              <span>
                <span className="block text-sm font-semibold text-slate-800">{t('landingMadeForYourJourney')}</span>
                <span className="mt-0.5 block text-xs text-slate-500">{t('landingAtYourOwnPace')}</span>
              </span>
            </div>
          </div>
        </section>

        <section id="about" className="border-y border-[#e9e5dc] bg-[#f2f0e9]">
          <div className="mx-auto grid max-w-7xl gap-10 px-5 py-16 sm:px-8 sm:py-20 lg:grid-cols-[0.78fr_1.22fr] lg:items-center lg:gap-16">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#47765c]">{t('landingAboutEyebrow')}</p>
              <h2 className="mt-4 max-w-md font-serif text-4xl leading-tight tracking-tight text-[#182b25] sm:text-5xl">
                {t('landingAboutTitle')}
              </h2>
              <p className="mt-5 max-w-lg leading-7 text-slate-600">{t('landingAboutDescription')}</p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <article className="rounded-3xl border border-white/80 bg-white/75 p-6 shadow-sm sm:p-7">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#e8efe8] text-[#47765c]"><Bike size={23} /></span>
                <h3 className="mt-5 text-lg font-semibold text-[#1e342b]">{t('landingVehicleTitle')}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">{t('landingVehicleDescription')}</p>
              </article>
              <article className="rounded-3xl border border-white/80 bg-white/75 p-6 shadow-sm sm:p-7">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#f2eee5] text-[#a37537]"><Bike size={23} /></span>
                <h3 className="mt-5 text-lg font-semibold text-[#1e342b]">{t('landingUsedBikesTitle')}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">{t('landingUsedBikesDescription')}</p>
              </article>
              <article className="rounded-3xl border border-white/80 bg-white/75 p-6 shadow-sm sm:p-7">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#e8efe8] text-[#47765c]"><MapPin size={22} /></span>
                <h3 className="mt-5 text-lg font-semibold text-[#1e342b]">{t('landingPersonalTitle')}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">{t('landingPersonalDescription')}</p>
              </article>
            </div>
          </div>
        </section>

        <section id="dealerships" className="border-y border-[#e9e5dc] bg-[#f2f0e9]">
          <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8 sm:py-20">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#47765c]">{t('landingDealershipsEyebrow')}</p>
              <h2 className="mt-3 font-serif text-4xl tracking-tight text-[#182b25] sm:text-5xl">{t('landingDealershipsTitle')}</h2>
              <p className="mt-4 leading-7 text-slate-600">{t('landingDealershipsDescription')}</p>
            </div>
            <div className="mt-8 grid gap-4 sm:grid-cols-2">
              {['MSS', 'Vediyappan Consulting'].map((dealership) => (
                <article key={dealership} className="flex items-center gap-4 rounded-2xl border border-white/80 bg-white/75 p-6 shadow-sm sm:p-7">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#e8efe8] text-[#47765c]">
                    <Store size={22} />
                  </span>
                  <h3 className="text-lg font-semibold text-[#1e342b]">{dealership}</h3>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="locations" className="mx-auto max-w-7xl px-5 py-16 sm:px-8 sm:py-20">
          <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#47765c]">{t('landingLocationsEyebrow')}</p>
              <h2 className="mt-3 font-serif text-4xl tracking-tight text-[#182b25] sm:text-5xl">{t('landingLocationsTitle')}</h2>
              <p className="mt-4 max-w-xl leading-7 text-slate-600">{t('landingLocationsDescription')}</p>
            </div>
            <Link
              to="/login"
              className="inline-flex w-fit items-center gap-2 rounded-full border border-slate-300 px-5 py-3 text-sm font-semibold text-slate-700 transition hover:border-[#47765c] hover:text-[#153f35]"
            >
              {t('landingGetStarted')}
              <ArrowRight size={16} />
            </Link>
          </div>
          <div className="mt-8 grid gap-4 lg:grid-cols-[1.15fr_0.85fr]">
            <a
              href={location}
              target="_blank"
              rel="noreferrer"
              className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-[#b8cbbd] hover:shadow-md sm:p-6"
            >
              <span className="flex items-center justify-between gap-4">
                <span className="flex items-center gap-4">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#e8efe8] text-[#47765c]"><MapPin size={21} /></span>
                  <span>
                    <span className="block font-semibold text-[#1e342b]">{t('appName')}</span>
                    <span className="mt-1 block text-sm text-slate-500">{t('landingOpenInMaps')}</span>
                  </span>
                </span>
                <ArrowUpRight size={19} className="shrink-0 text-slate-400 transition group-hover:text-[#47765c]" />
              </span>
              <span className="mt-5 block text-sm leading-6 text-slate-600">{t('landingAddress')}</span>
            </a>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <div className="flex items-center gap-3">
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#e8efe8] text-[#47765c]"><PhoneCall size={20} /></span>
                <h3 className="font-semibold text-[#1e342b]">{t('landingContactTitle')}</h3>
              </div>
              <div className="mt-5 grid gap-3">
                <a href="tel:+919600379076" className="rounded-xl bg-[#f7f7f2] px-4 py-3 text-sm font-semibold text-[#1e342b] transition hover:bg-[#e8efe8]">
                  +91 96003 79076
                </a>
                <a href="tel:+919443552621" className="rounded-xl bg-[#f7f7f2] px-4 py-3 text-sm font-semibold text-[#1e342b] transition hover:bg-[#e8efe8]">
                  +91 94435 52621
                </a>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-5 py-6 text-sm text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <span className="font-medium text-slate-700">{t('appName')}</span>
          <span>{t('landingFooter')}</span>
        </div>
      </footer>
    </div>
  );
};

export default Landing;
