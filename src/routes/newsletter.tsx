import { createFileRoute } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";

import { AuthorBio, NewsletterForm } from "@/components/estudios/author-box";
import { SiteHeader } from "@/components/reader/site-header";
import { PUBLIC_PAGE_HEADERS, seoHead } from "@/lib/seo";


export const Route = createFileRoute("/newsletter")({
 staticData: { sitemap: true },
 headers: () => PUBLIC_PAGE_HEADERS,
 head: () =>
  seoHead({
   title: "Newsletter — Notas de Estudio",
   description:
    "Suscríbete al newsletter de Notas de Estudio: una exploración de la profecía bíblica y el cristianismo actual por Leonardo Moreno.",
   canonical: "/newsletter",
  }),
 component: NewsletterPage,
});

const reviews = [
 {
  text: "Excelente nivel de análisis histórico y teológico.",
  author: "Gustavo F. Monastra",
 },
 {
  text: "Un excelente blog acerca de los acontecimientos finales desde una perspectiva bíblica.",
  author: "Lucero Palga",
 },
 {
  text: "Sumamente valioso por el contenido que publica, un punto de referencia para profundizar en temas de gran importancia en estos tiempos peligrosos.",
  author: "Leon Santana",
 },
 {
  text: "Una visión e interpretación cristiana basada en la Biblia de los acontecimientos que ocurren hoy día. Es un punto de vista que puede dar claridad.",
  author: "Javier Bazán",
 },
 {
  text: "Es un excelente y maravilloso blog, que ayuda a entender desde la luz de la Biblia los acontecimientos actuales y futuros. ¡Muchas gracias por los análisis cuidadosos y profundos! Como cristianos no podemos seguir desapercibidos de los tiempos y ser engañados fácilmente.",
  author: "Viviana Enciso",
 },
 {
  text: "Son temas muy importantes que me han ayudado a conocer a profundidad los temas que se han dado.",
  author: "Leonardo Quispe",
 },
 {
  text: "Es muy gratificante la lectura de esta iniciativa divulgativa, poder compartir el verdadero conocimiento de la Palabra y sus conexiones sutiles con el día a día del hombre contemporáneo (contemporáneo en apariencia, claro está) y con la batalla permanente contra los enemigos de Dios. El Día de la Santa Victoria está cada vez más cerca y el Triunfo de Jesucristo es inminente.",
  author: "Jose Luis Gomez Vaiz",
 },
 {
  text: "Realmente interesante el contenido de esta página, la manera en que se exponen los temas y sobre todo siempre a la luz de la evidencia bíblica, no pierdo ningún tema y siempre lo comparto con mis amigos.",
  author: "Laura García",
 },
 {
  text: "Me gusta mucho esta página y el contenido es actual y te ayuda a ver más allá de lo que está ante nuestros ojos, te muestra aspectos que solemos pasar desapercibidos, y a la vez te insta a seguir investigando y te brinda información documentada que mucha falta hace hoy en día con tanta noticia falsa y sensacionalista.",
  author: "Jennifer Gómez",
 },
 {
  text: "Buena información en general. Datos que no son fáciles de encontrar.",
  author: "Cristina Davies",
 },
];

/** Regular five-point star with straight edges and mitered tips (Lucide's Star has rounded corners). */
function SharpStar({ className }: { className?: string }) {
 return (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
   <path
    d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"
    stroke="currentColor"
    strokeWidth="1"
    strokeLinejoin="miter"
   />
  </svg>
 );
}

function NewsletterPage() {
 return (
  <div className="min-h-screen bg-background">
   <SiteHeader rightLink={{ to: "/", label: <><ArrowLeft className="inline-block h-3.5 w-3.5 align-[-2px]" aria-hidden="true" /> Volver a la Biblia</> }} />


   <main className="mx-auto max-w-3xl px-4 py-12">
    <section className="space-y-16">
     <div className="flex flex-col items-start gap-6 md:flex-row md:gap-8">
      <img
       src="https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEgqEX3Ykv5bd2B31M5dsKH5XWIUaYIPcsbeeKKcsx-RgA1R4aSjK6y5SOxXeWW_XVmh0EmvyfSdNPW2I0eNf_C6s3vzVwMoFD2wV_M9EMtHPzM0MRRByfkblJaV_jCyRp2E9HFRwGBwEJZhUSpTdvsHbgeQkN7KOKexKuoUz_KKD678KOH5ZavnrWvSGUk/s1600/me-rp.png"
       alt="Leonardo Moreno"
       className="h-24 w-24 shrink-0 rounded-full object-cover md:h-28 md:w-28"
      />
      <div className="flex flex-1 flex-col items-start text-left">
       <h1 className="text-3xl font-bold tracking-tight text-foreground dark:text-white sm:text-4xl">
        Leonardo Moreno
       </h1>
       <p className="mt-4 max-w-xl text-base font-normal text-zinc-700 dark:text-zinc-300 sm:text-lg">
        Una exploración de la profecía bíblica y el cristianismo actual, un informe
        sobre propaganda anticristiana y otros engaños relevantes.
       </p>

       <NewsletterForm className="mt-6 justify-start text-left" />

       <div className="mt-8 border-t border-border pt-6">
        <AuthorBio />
       </div>
      </div>
     </div>

     <div>
      <h3 className="mb-8 text-center text-xs font-bold uppercase tracking-widest text-muted-foreground">
       Reseñas ({reviews.length})
      </h3>
      <div className="columns-1 gap-4 space-y-4 md:columns-2">
       {reviews.map((review, idx) => (
         <div
          key={idx}
          className="break-inside-avoid space-y-3 rounded-lg border-none bg-muted p-5 shadow-none dark:bg-[#232232]"
         >
         <div className="flex gap-0.5">
          {Array.from({ length: 5 }).map((_, i) => (
           <SharpStar key={i} className="h-4 w-4 fill-amber-400 text-amber-400" />
          ))}
         </div>
         <p className="text-sm font-normal leading-relaxed text-foreground/80 dark:text-white">
          “{review.text}”
         </p>
         <p className="text-xs font-normal text-muted-foreground dark:text-[#BBBECE]">
          — {review.author}
         </p>
        </div>
       ))}
      </div>
     </div>
    </section>
   </main>


   <footer className="mt-20 border-t border-border py-8 text-center text-xs text-muted-foreground">
    <div className="mx-auto max-w-7xl px-6">
     © 2026 Notas de Estudio. Todos los derechos reservados.
    </div>
   </footer>
  </div>
 );
}
