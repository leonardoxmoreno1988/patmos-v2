import { Download, ExternalLink } from "lucide-react";

const LINK_CLASS =
  "inline-flex h-10 items-center gap-2 rounded-full border border-border px-4 text-sm font-medium text-foreground transition-colors hover:bg-accent";

/** Inline reader and download bar for a comic PDF served from /resources/. */
export function ComicPdfViewer({ src, title }: { src: string; title: string }) {
  const actions = (
    <div className="flex flex-wrap gap-2">
      <a href={src} download className={LINK_CLASS}>
        <Download className="h-4 w-4" aria-hidden="true" /> Descargar cómic en PDF
      </a>
      <a href={src} target="_blank" rel="noopener noreferrer" className={LINK_CLASS}>
        <ExternalLink className="h-4 w-4" aria-hidden="true" /> Abrir a pantalla completa
      </a>
    </div>
  );

  return (
    <section aria-label={`Cómic: ${title}`} className="my-10 space-y-3">
      {actions}
      <iframe
        src={`${src}#view=FitH`}
        title={`Cómic: ${title}`}
        loading="lazy"
        className="h-[650px] w-full rounded-xl border border-border bg-muted md:h-[820px]"
      />
      {/* Many phone browsers don't render PDFs inline; these actions always work. */}
      <div className="space-y-2 md:hidden">
        <p className="text-sm text-muted-foreground">
          Si el cómic no se muestra en tu teléfono, ábrelo o descárgalo con los botones.
        </p>
        {actions}
      </div>
    </section>
  );
}
