import { ArrowRight } from "lucide-react";
import { useEffect, useRef, useState } from 'react';
import { createFileRoute, useNavigate } from '@tanstack/react-router';

// Importaciones necesarias para SEO y configuración de página
import { ORGANIZATION, PUBLIC_PAGE_HEADERS, SITE_NAME, SITE_URL, seoHead } from "@/lib/seo";
import { useI18n, type Lang } from "@/i18n";
import { AuthModal } from "@/components/auth/auth-modal";
import { clearDashboardIntent, setDashboardIntent, useAuth } from "@/components/auth/auth-provider";
import { PatmosWordmark } from "@/components/brand/patmos-wordmark";
import { ThemeToggle } from "@/components/theme-toggle";

// Declaración global para Lemon Squeezy
declare global {
  interface Window {
    LemonSqueezy: any;
  }
}

// Voluntary "pay what you want" checkout, separate from the Consulta Patmos subscription.
// The support card's button is disabled while the variable is unset.
const DONATION_URL: string = import.meta.env['NEXT_PUBLIC_LEMON_DONATION_URL'] || '';

// Amount chips only mark a choice: the checkout link can't prefill it, so it is entered there.
const GIFT_AMOUNTS = ["$2", "$5", "$10", "$25", "custom"] as const;
type GiftAmount = (typeof GIFT_AMOUNTS)[number];

function HomePage() {
  // Shared language state: follows the saved choice or, on a first visit, the browser language.
  const { t, lang, setLang } = useI18n();
  const { user: authUser, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [authOpen, setAuthOpen] = useState(false);
  const [giftAmount, setGiftAmount] = useState<GiftAmount | null>(null);
  const wantsDashboard = useRef(false);

  // Signed in from the header modal (email or already-confirmed account): continue to the dashboard.
  // Google sign-in leaves the page and returns to /dashboard on its own.
  useEffect(() => {
    if (authUser && wantsDashboard.current) {
      wantsDashboard.current = false;
      void navigate({ to: "/dashboard" });
    }
  }, [authUser, navigate]);

  const onHeaderCta = () => {
    if (authUser) {
      void navigate({ to: "/dashboard" });
      return;
    }
    wantsDashboard.current = true;
    setDashboardIntent();
    setAuthOpen(true);
  };

  useEffect(() => {
    const script = document.createElement('script');
    script.src = "https://app.lemonsqueezy.com/js/lemon.js";
    script.defer = true;
    
    script.onload = () => {
      if (window.LemonSqueezy) {
        window.LemonSqueezy.Setup();
      }
    };

    document.head.appendChild(script);

    return () => {
      const existing = document.querySelector('script[src="https://app.lemonsqueezy.com/js/lemon.js"]');
      if (existing) existing.remove();
    };
  }, []);

  return (
    <div className="min-h-screen bg-[#f9fafb] text-[#000f37] flex flex-col items-center justify-between antialiased px-6 md:px-0 dark:bg-background dark:text-foreground" style={{ fontFamily: '"Inter", sans-serif' }}>
      
     {/* HEADER */}
     <header className="w-full max-w-[700px] py-5 sm:py-6 flex justify-between items-center gap-3 mt-2 sm:mt-4">
        <a href="/" className="flex shrink-0 items-center transition-opacity duration-200 hover:opacity-80">
          <PatmosWordmark className="h-4" />
        </a>
        
        <div className="flex items-center gap-1.5 sm:gap-3">
          {/* Selector de idioma redondeado (el globo se oculta en móvil para ganar espacio) */}
          <div className="inline-flex items-center border border-[#000f37] px-2.5 sm:px-3 gap-1 bg-transparent h-8 sm:h-9 md:h-7 box-sizing-border rounded-lg transition-colors duration-300 hover:bg-[#000f37]/5 dark:border-foreground/40 dark:hover:bg-foreground/10">
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="hidden sm:block" aria-hidden="true" style={{ opacity: 0.8 }}>
              <circle cx="12" cy="12" r="10"/>
              <path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20M2 12h20"/>
            </svg>
            
            <select 
              value={lang}
              onChange={(e) => setLang(e.target.value as Lang)}
              className="bg-transparent border-none outline-none cursor-pointer text-[10px] font-bold uppercase tracking-wider h-full p-0 m-0 text-[#000f37] dark:[color-scheme:dark] dark:text-foreground"
              style={{ fontFamily: '"Inter", sans-serif', WebkitAppearance: 'none', MozAppearance: 'none' }}
            >
              <option value="en">EN</option>
              <option value="es">ES</option>
            </select>
          </div>

          <ThemeToggle className="border border-[#000f37] text-[#000f37] rounded-full h-8 w-8 sm:h-9 sm:w-9 md:h-7 md:w-7 transition-all duration-300 hover:bg-[#000f37] hover:text-[#f9fafb] dark:border-foreground/40 dark:text-foreground dark:hover:bg-foreground dark:hover:text-background" />

          {/* Ingresar: abre el modal de acceso; con sesión activa va directo al panel */}
          <button
            type="button"
            onClick={onHeaderCta}
            className="text-[10px] font-bold uppercase tracking-wider sm:tracking-widest border border-[#000f37] text-[#000f37] px-3 sm:px-4 py-1.5 sm:py-2.5 md:py-1 rounded-lg transition-all duration-300 hover:bg-[#000f37] hover:text-[#f9fafb] flex items-center justify-center whitespace-nowrap min-h-[32px] sm:min-h-[36px] md:min-h-[28px] cursor-pointer dark:border-foreground/40 dark:text-foreground dark:hover:bg-foreground dark:hover:text-background"
          >
            {!authLoading && authUser
              ? (lang === 'es' ? "Panel de control" : "Dashboard")
              : (lang === 'es' ? "Ingresar" : "Sign in")}
          </button>
        </div>
      </header>

     {/* HERO SECTION */}
     <main className="flex-1 w-full max-w-[700px] flex flex-col justify-center py-16">
        <div className="mb-6">
          <h1 className="text-5xl md:text-6xl font-bold tracking-tighter leading-tight text-[#000f37] dark:text-foreground">
            {t.landing.heroTitle}
          </h1>
        </div>

        <p className="text-lg md:text-xl leading-relaxed text-[#000f37] max-w-2xl font-normal dark:text-foreground">
          {lang === 'es' ? (
            <>
              Lee la <span className="font-bold">Reina Valera 1865</span> y la <span className="font-bold">KJV</span> acompañadas de comentario exegético versículo a versículo, tipología, referencias cruzadas y un enfoque dispensacional claro.
            </>
          ) : (
            <>
              Read the <span className="font-bold">King James Version</span> and <span className="font-bold">Reina Valera 1865</span> alongside verse-by-verse exegetical commentary, typology, cross-references, and clear dispensational study.
            </>
          )}
        </p>

        {/* Ajustado el margen superior de mt-10 a mt-6 */}
        <div className="mt-6 flex flex-col sm:flex-row gap-4">
          <a 
            href="/dashboard" 
            className="inline-flex items-center justify-center bg-[#000f37] text-[#f9fafb] text-base font-semibold px-8 py-3.5 rounded-lg hover:bg-black transition-all dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100"
          >
            {lang === 'es' ? "Comenzar a Leer Gratis" : "Start Reading Free"}<ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
          </a>
        </div>

        <p className="text-sm text-gray-500 mt-4 dark:text-muted-foreground">
          {lang === 'es' ? "Texto bíblico y notas de estudio 100 % gratuitos • Consultas ampliadas en Consulta Patmos por $9/mes" : "100% free Bible text and study notes • More Consulta Patmos queries for $9/mo"}
        </p>

        <div className="w-full mt-8 mb-0 rounded-xl overflow-hidden border border-[#e5e7eb] shadow-sm dark:border-border">
          <video
            src="https://www.leonardoxmoreno.com/images/patmos-v2.mp4"
            autoPlay
            loop
            muted
            playsInline
            className="w-full h-auto block"
            aria-label="Patmos Platform Preview Video"
          />
        </div>

       {/* BENEFITS SECTION */}
       <section className="mt-0 border-t border-[#e5e7eb] pt-12 dark:border-border">
          <h3 className="text-xs font-bold uppercase tracking-widest text-[#6b7280] mb-8 dark:text-muted-foreground">
            {lang === 'es' ? "El comentario y sus herramientas" : "The Commentary & Its Tools"}
          </h3>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-10">
            {/* Feature 1: Notas exegéticas */}
            <div className="flex items-start gap-4">
              <div className="mt-1 shrink-0 p-2.5 bg-[#f3f4f6] rounded-lg dark:bg-secondary">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" />
                </svg>
              </div>
              <div>
                <h4 className="font-semibold text-lg">{lang === 'es' ? "Notas Exegéticas por Capítulo" : "Chapter-by-Chapter Exegetical Notes"}</h4>
                <p className="text-[#4b5563] mt-2 leading-relaxed dark:text-muted-foreground">
                  {lang === 'es' ? "Profundiza en cada pasaje con comentarios versículo a versículo enfocados en sana doctrina, tipología bíblica, contexto histórico y distinción dispensacional." : "Go deeper into every passage with verse-by-verse commentary focused on sound doctrine, biblical typology, historical context, and dispensational distinctions."}
                </p>
              </div>
            </div>
            
            {/* Feature 2: Texto en paralelo */}
            <div className="flex items-start gap-4">
              <div className="mt-1 shrink-0 p-2.5 bg-[#f3f4f6] rounded-lg dark:bg-secondary">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="3" width="18" height="18" rx="2" />
                  <path d="M12 3v18" />
                </svg>
              </div>
              <div>
                <h4 className="font-semibold text-lg">{lang === 'es' ? "Texto Puro en Paralelo (RV1865 / KJV)" : "Pure Parallel Text (KJV / RV1865)"}</h4>
                <p className="text-[#4b5563] mt-2 leading-relaxed dark:text-muted-foreground">
                  {lang === 'es' ? "Lee los 1,189 capítulos sobre el texto preservado en español e inglés, con navegación rápida y sincronización bilingüe sin distracciones." : "Read all 1,189 chapters on the preserved text in English and Spanish, with fast navigation and distraction-free bilingual synchronization."}
                </p>
              </div>
            </div>
            
            {/* Feature 3: Referencias Cruzadas (Icono de Enlaces/Red) */}
            <div className="flex items-start gap-4">
              <div className="mt-1 shrink-0 p-2.5 bg-[#f3f4f6] rounded-lg dark:bg-secondary">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
                  <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
                </svg>
              </div>
              <div>
                <h4 className="font-semibold text-lg">{lang === 'es' ? "Red de Referencias Cruzadas" : "Cross-Reference Network"}</h4>
                <p className="text-[#4b5563] mt-2 leading-relaxed dark:text-muted-foreground">
                  {lang === 'es' ? "Compara Escritura con Escritura al instante: cada nota y versículo enlaza directamente con pasajes paralelos para confirmar cada enseñanza doctrinal." : "Compare Scripture with Scripture instantly: every note and verse links directly to parallel passages to confirm each doctrinal teaching."}
                </p>
              </div>
            </div>

            {/* Feature 4: Cuaderno personal y asistencia */}
            <div className="flex items-start gap-4">
              <div className="mt-1 shrink-0 p-2.5 bg-[#f3f4f6] rounded-lg dark:bg-secondary">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 19l7-7 3 3-7 7-3-3z" />
                  <path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z" />
                  <path d="M2 2l7.586 7.586" />
                  <circle cx="11" cy="11" r="2" />
                </svg>
              </div>
              <div>
                <h4 className="font-semibold text-lg">{lang === 'es' ? "Cuaderno Personal y Asistencia Doctrinal" : "Personal Notebook & Doctrinal Assistance"}</h4>
                <p className="text-[#4b5563] mt-2 leading-relaxed dark:text-muted-foreground">
                  {lang === 'es' ? "Subraya pasajes por colores temáticos, guarda tus propios apuntes en la nube y consulta dudas proféticas o doctrinales con el panel exegético asistido." : "Highlight passages in thematic colors, save your own notes in the cloud, and ask prophetic or doctrinal questions with the assisted exegetical panel."}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* TESTIMONIAL SECTION */}
        <section className="mt-20 border-t border-[#e5e7eb] pt-12 dark:border-border">
          <div className="flex flex-col gap-5">
            {/* 5 ESTRELLAS DORADAS ALINEADAS A LA IZQUIERDA */}
            <div className="flex items-center gap-1">
              {[...Array(5)].map((_, i) => (
                <svg 
                  key={i} 
                  width="18" 
                  height="18" 
                  viewBox="0 0 24 24" 
                  fill="#c49400" 
                  className="shrink-0"
                >
                  <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
                </svg>
              ))}
            </div>

            <p className="text-xl md:text-2xl font-medium text-[#000f37] leading-relaxed italic dark:text-foreground">
              {lang === 'es' ? (
                <>“Súper intuitivo y potente. Patmos transforma completamente cómo estudio la Biblia. Esta alternativa es exactamente lo que el estudiante de la Biblia necesita.”</>
              ) : (
                <>“Super intuitive and powerful. Patmos completely transforms how I study the Bible. This alternative is exactly what the Bible student needs.”</>
              )}
            </p>
            
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-[#000f37] text-[#f9fafb] flex items-center justify-center text-sm font-bold tracking-tight select-none shrink-0 dark:bg-white dark:text-slate-900">
                J
              </div>
              <div className="flex flex-col">
                <span className="font-bold text-sm text-[#000f37] dark:text-foreground">Jesus Navarro</span>
                <span className="text-xs text-[#6b7280] font-medium mt-0.5 dark:text-muted-foreground">
                  {lang === 'es' ? "Diseñador de Productos y Creyente de la Biblia" : "Product Designer and Bible Believer"}
                </span>
              </div>
            </div>
          </div>
        </section>

       {/* PRICING SECTION */}
<section className="mt-20 border-t border-[#e5e7eb] pt-12 dark:border-border">
  <h3 className="text-xs font-bold uppercase tracking-widest text-[#6b7280] mb-8 dark:text-muted-foreground">
    {lang === 'es' ? "Acceso y Apoyo" : "Access & Support"}
  </h3>

  <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
    {/* Free Plan */}
    <div className="bg-white border border-[#cbd5e1] p-8 rounded-xl flex flex-col dark:bg-card dark:border-border">
      <div className="mb-8">
        <h4 className="text-xl font-semibold">{lang === 'es' ? "Lector Gratuito" : "Free Reader"}</h4>
        <div className="mt-4 flex items-baseline">
          <span className="text-5xl font-bold">$0</span>
          <span className="ml-2 text-gray-500 dark:text-muted-foreground">{lang === 'es' ? "/ para siempre" : "/ forever"}</span>
        </div>
        <p className="mt-4 text-sm leading-relaxed text-[#4b5563] dark:text-muted-foreground">
          {lang === 'es' ? "Acceso completo a la Reina Valera 1865, KJV y todas las notas de estudio exegéticas publicadas, con límite en las consultas asistidas." : "Full access to the King James Version, Reina Valera 1865, and every published exegetical study note, with a limit on assisted questions."}
        </p>
      </div>
      {/* Reducido mt-10 a mt-8 y py-4 a py-2.5 con text-sm */}
      <a href="/dashboard" className="block w-full text-center mt-auto border border-[#000f37] py-2.5 text-sm font-semibold rounded-lg hover:bg-gray-50 transition-colors dark:border-foreground/40 dark:hover:bg-accent">
        {lang === 'es' ? "Comenzar a Leer" : "Start Reading"}
      </a>
    </div>

    {/* Voluntary support: a one-off payment that unlocks nothing */}
    <div className="bg-white border-2 border-[#000f37] p-8 rounded-xl relative flex flex-col dark:bg-card dark:border-foreground/70">
      <div className="absolute -top-3 right-6 bg-[#2d65f6] text-white text-xs px-3 py-1 rounded-sm font-medium">
        {lang === 'es' ? "DONACIÓN LIBRE" : "MINISTRY GIFT"}
      </div>

      <div className="mb-8">
        <h4 className="text-xl font-semibold">{lang === 'es' ? "Apoyo y Donación" : "Support & Donation"}</h4>
        <p className="mt-2 text-sm text-gray-500 dark:text-muted-foreground">
          {lang === 'es' ? "Desde $2 · aporte único" : "From $2 · one-time gift"}
        </p>
        <div role="group" aria-label={lang === 'es' ? "Monto del aporte" : "Gift amount"} className="mt-4 flex flex-wrap gap-2">
          {GIFT_AMOUNTS.map((amount) => (
            <button
              key={amount}
              type="button"
              aria-pressed={giftAmount === amount}
              onClick={() => setGiftAmount(amount)}
              className="cursor-pointer rounded-full border border-[#cbd5e1] px-3 py-1.5 text-sm font-semibold transition-colors hover:border-[#000f37] aria-pressed:border-[#000f37] aria-pressed:bg-[#000f37] aria-pressed:text-white dark:border-border dark:hover:border-foreground dark:aria-pressed:border-white dark:aria-pressed:bg-white dark:aria-pressed:text-slate-900"
            >
              {amount === "custom" ? (lang === 'es' ? "Libre" : "Custom") : amount}
            </button>
          ))}
        </div>
        <p className="mt-2 text-xs text-gray-500 dark:text-muted-foreground">
          {lang === 'es' ? "El monto se ingresa en la página de pago." : "You enter the amount on the checkout page."}
        </p>
        <p className="mt-4 text-sm leading-relaxed text-[#4b5563] dark:text-muted-foreground">
          {lang === 'es' ? "Una ofrenda voluntaria, de pago único, para sostener la investigación bíblica y el desarrollo del comentario independiente de Patmos. No es una suscripción y la lectura sigue siendo gratuita." : "A voluntary, one-time gift to sustain Bible research and the development of Patmos's independent commentary. It is not a subscription, and reading stays free."}
        </p>
      </div>

      {DONATION_URL ? (
        <a href={DONATION_URL} target="_blank" rel="noopener noreferrer" className="lemonsqueezy-button block w-full text-center mt-auto bg-[#000f37] text-white py-2.5 text-sm font-semibold rounded-lg transition-all shadow-md dark:bg-white dark:text-slate-900 hover:bg-black dark:hover:bg-slate-100">
          {lang === 'es' ? "Apoyar ahora" : "Support Patmos"}
        </a>
      ) : (
        <button type="button" disabled className="block w-full text-center mt-auto bg-[#000f37] text-white py-2.5 text-sm font-semibold rounded-lg transition-all shadow-md dark:bg-white dark:text-slate-900 border-none opacity-50 cursor-not-allowed">
          {lang === 'es' ? "Apoyar ahora" : "Support Patmos"}
        </button>
      )}
    </div>
  </div>
</section>

        {/* FAQS SECTION */}
        <section className="mt-20 border-t border-[#e5e7eb] pt-12 pb-8 dark:border-border">
          <h3 className="text-xs font-bold uppercase tracking-widest text-[#6b7280] mb-8 dark:text-muted-foreground">
            {lang === 'es' ? "Preguntas Frecuentes" : "FAQs"}
          </h3>

          <div className="flex flex-col border-b border-[#e5e7eb] dark:border-border">
            
            {/* FAQ TEOLÓGICA 1 */}
            <details className="group border-t border-[#e5e7eb] py-4 [&_summary::-webkit-details-marker]:hidden dark:border-border">
              <summary className="flex cursor-pointer items-center justify-between gap-1.5 text-[#000f37] dark:text-foreground">
                <h4 className="text-base font-semibold tracking-wide text-left">
                  {lang === 'es' ? "¿Qué enseña Patmos sobre la Biblia?" : "What does Patmos teach about the Bible?"}
                </h4>
                <svg className="size-4 text-[#4b5563] group-open:-rotate-180 transition-transform duration-300 ease-in-out shrink-0 dark:text-muted-foreground" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
                </svg>
              </summary>
              <p className="mt-4 text-base leading-relaxed text-[#4b5563] pr-6 transition-all duration-300 dark:text-muted-foreground">
                {lang === 'es' ? (
                  "Sostiene que la autoridad suprema, exclusiva y final para toda fe y ejecución del ministerio es la palabra de Dios infalible y estructuralmente preservada—encarnada strictly dentro de la Biblia Reina Valera 1865 y la Versión Autorizada King James para el mundo de habla inglesa. Opera bajo la convicción absoluta de que todas las traducciones modernas introducen distorsiones teológicas y corrupciones sistémicas (Salmos 12:6-7)."
                ) : (
                  "It holds that the supreme, exclusive, and final authority for all faith and ministry execution is the flawless, structurally preserved word of God—embodied strictly within the Authorized King James Holy Bible for the English-speaking world. It operates on the absolute conviction that all modern translations introduce theological distortions and systemic corruptions (Psalms 12:6-7)."
                )}
              </p>
            </details>

            {/* FAQ TEOLÓGICA 2 */}
            <details className="group border-t border-[#e5e7eb] py-4 [&_summary::-webkit-details-marker]:hidden dark:border-border">
              <summary className="flex cursor-pointer items-center justify-between gap-1.5 text-[#000f37] dark:text-foreground">
                <h4 className="text-base font-semibold tracking-wide text-left">
                  {lang === 'es' ? "¿Qué enseña Patmos sobre Dios?" : "What does Patmos teach about God?"}
                </h4>
                <svg className="size-4 text-[#4b5563] group-open:-rotate-180 transition-transform duration-300 ease-in-out shrink-0 dark:text-muted-foreground" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
                </svg>
              </summary>
              <p className="mt-4 text-base leading-relaxed text-[#4b5563] pr-6 transition-all duration-300 dark:text-muted-foreground">
                {lang === 'es' ? (
                  "Reconoce a una Deidad suprema y triuna, que existe eternamente en tres Personas distintas: el Padre, la Palabra y el Espíritu Santo. Sostiene que cada miembro de la Trinidad es coeterno en existencia, coidéntico en su naturaleza esencial, coigual en poder soberano y perfectamente integrado dentro de los mismos atributos absolutos y perfecciones divinas (Deuteronomio 6:4; 1 Timoteo 1:17; 1 Juan 5:7)."
                ) : (
                  "It recognizes one supreme, triune Godhead, eternally existing across three distinct Persons: the Father, the Word, and the Holy Ghost. It holds that each constituent of the Trinity is co-eternal in existence, co-identical in core nature, co-equal in sovereign power, and perfectly integrated within the absolute self-same attributes and divine perfections (Deuteronomy 6:4; 1 Timothy 1:17; 1 John 5:7)."
                )}
              </p>
            </details>

            {/* FAQ TEOLÓGICA 3 */}
            <details className="group border-t border-[#e5e7eb] py-4 [&_summary::-webkit-details-marker]:hidden dark:border-border">
              <summary className="flex cursor-pointer items-center justify-between gap-1.5 text-[#000f37] dark:text-foreground">
                <h4 className="text-base font-semibold tracking-wide text-left">
                  {lang === 'es' ? "¿Qué enseña Patmos sobre Jesucristo?" : "What does Patmos teach about Jesus Christ?"}
                </h4>
                <svg className="size-4 text-[#4b5563] group-open:-rotate-180 transition-transform duration-300 ease-in-out shrink-0 dark:text-muted-foreground" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
                </svg>
              </summary>
              <p className="mt-4 text-base leading-relaxed text-[#4b5563] pr-6 transition-all duration-300 dark:text-muted-foreground">
                {lang === 'es' ? (
                  "Afirma la deidad absoluta y la perfecta humanidad del Señor Jesucristo en una unión hipostática indivisible. Sostiene Su nacimiento virginal, Su vida sin pecado, Su sacrificio expiatorio y sustitutivo en la cruz mediante el derramamiento de Su sangre preciosa, Su resurrección corporal y Su ascensión gloriosa a la diestra del Padre (Filipenses 2:5-8; 1 Pedro 2:24; Hechos 1:9-11)."
                ) : (
                  "It affirms the absolute deity and perfect humanity of the Lord Jesus Christ in one indivisible hypostatic union. It holds to His virgin birth, His sinless life, His substitutionary atoning sacrifice on the cross through the shedding of His precious blood, His bodily resurrection, and His glorious ascension to the right hand of the Father (Philippians 2:5-8; 1 Peter 2:24; Acts 1:9-11)."
                )}
              </p>
            </details>

            {/* FAQ TEOLÓGICA 4 */}
            <details className="group border-t border-[#e5e7eb] py-4 [&_summary::-webkit-details-marker]:hidden dark:border-border">
              <summary className="flex cursor-pointer items-center justify-between gap-1.5 text-[#000f37] dark:text-foreground">
                <h4 className="text-base font-semibold tracking-wide text-left">
                  {lang === 'es' ? "¿Qué enseña Patmos sobre los Tiempos y Dispensaciones?" : "What does Patmos teach about Times and Dispensations?"}
                </h4>
                <svg className="size-4 text-[#4b5563] group-open:-rotate-180 transition-transform duration-300 ease-in-out shrink-0 dark:text-muted-foreground" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
                </svg>
              </summary>
              <p className="mt-4 text-base leading-relaxed text-[#4b5563] pr-6 transition-all duration-300 dark:text-muted-foreground">
                {lang === 'es' ? (
                  "Sostiene una hermenéutica literal y dispensacional estricta, administrando bien la palabra de verdad. Reconoce la separación absoluta entre los planes de Dios para la Iglesia de Cristo y la nación de Israel. Defiende la expectativa inminente del rapto pretribulacional y el posterior establecimiento del reino milenial literal sobre la tierra (2 Timoteo 2:15; Romanos 11:25-26; 1 Tesalonicenses 4:16-17)."
                ) : (
                  "It maintains a strict literal and dispensational hermeneutic, rightly dividing the word of truth. It recognizes the absolute separation between God's distinct programs for the Church of Christ and the nation of Israel. It upholds the imminent pre-tribulation rapture and the subsequent literal millennial reign upon the earth (2 Timothy 2:15; Romans 11:25-26; 1 Thessalonians 4:16-17)."
                )}
              </p>
            </details>

          </div>
        </section>

      </main>

      {/* FOOTER */}
      <footer className="w-full max-w-[700px] border-t border-[#e5e7eb] py-8 flex flex-col items-center dark:border-border">
        <p className="text-sm text-[#6b7280] text-center dark:text-muted-foreground">
          {/* Cached HTML can be from the previous year; the browser's value wins without a hydration error. */}
          © Patmos <span suppressHydrationWarning>{new Date().getFullYear()}</span> ·{' '}
          
                    
          {lang === 'es' ? "Todos los derechos reservados." : "All rights reserved."}
        </p>
      </footer>
      <AuthModal
        open={authOpen}
        onOpenChange={(open) => {
          setAuthOpen(open);
          // Dismissed without signing in: forget the "go to dashboard" intent.
          if (!open && !authUser) {
            wantsDashboard.current = false;
            clearDashboardIntent();
          }
        }}
      />
    </div>
  );
}

// Exportación obligatoria con todos los datos que exige TanStack Router
export const Route = createFileRoute('/')({
  staticData: { sitemap: true },
  headers: () => PUBLIC_PAGE_HEADERS,
  head: () =>
    seoHead({
      title: "Biblia de Estudio Patmos — Reina Valera 1865 con Comentario Bíblico",
      description: "Lee la Reina Valera 1865 y la KJV con comentario bíblico versículo a versículo, notas de estudio, tipología, referencias cruzadas y enfoque dispensacional.",
      canonical: "/",
      jsonLd: [
        {
          "@type": "WebSite",
          "@id": `${SITE_URL}/#website`,
          name: SITE_NAME,
          url: `${SITE_URL}/`,
          inLanguage: "es",
          publisher: { "@id": `${SITE_URL}/#organization` },
        },
        ORGANIZATION,
      ],
    }),
  component: HomePage,
});