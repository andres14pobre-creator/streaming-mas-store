import { BadgeCheck, ChevronRight, Clapperboard, Heart, MessageCircle, MonitorPlay, Popcorn, Sparkles } from "@/components/iconos";
import { Button } from "@/components/ui/button";
import { cinemaSrcSet } from "@/lib/cinema-backgrounds";
import { useCinemaExperience } from "@/components/cinema-experience";

type DailyPromotionProps = {
  whatsappUrl: string;
  onWhatsApp: () => void;
};

export function DailyPromotion({ whatsappUrl, onWhatsApp }: DailyPromotionProps) {
  const { scenes, activeIndex, current, paused, move, select } = useCinemaExperience();

  return (
    <section id="inicio" aria-label="Portada cinematográfica de Streaming y Más Store" className={`relative isolate min-h-[600px] overflow-hidden border-b border-panel-border bg-background sm:min-h-[570px] lg:min-h-[650px] ${paused ? "cinema-paused" : ""}`}>
      <div className="absolute inset-0" aria-hidden="true">
        {scenes.map((scene, sceneIndex) => {
          const near = sceneIndex === activeIndex || sceneIndex === (activeIndex + 1) % scenes.length || sceneIndex === (activeIndex - 1 + scenes.length) % scenes.length;
          if (!near) return null;
          return (
            <img
              key={scene.id}
              src={scene.url}
              srcSet={cinemaSrcSet(scene)}
              sizes="100vw"
              alt=""
              width={3840}
              height={2160}
              loading={sceneIndex === activeIndex ? "eager" : "lazy"}
              decoding="async"
              fetchPriority={sceneIndex === activeIndex ? "high" : "low"}
              data-active={sceneIndex === activeIndex}
              className="promotion-scene"
            />
          );
        })}
        <div className="absolute inset-0 bg-gradient-to-r from-background via-background/80 to-background/15" />
        <div className="absolute inset-0 bg-gradient-to-t from-background via-background/15 to-background/45" />
      </div>

      <div className="relative z-10 mx-auto flex min-h-[600px] w-full max-w-[1440px] items-center px-5 pb-20 pt-12 sm:min-h-[570px] sm:px-8 lg:min-h-[650px] xl:px-14">
        <div className="promotion-copy w-full max-w-2xl text-center sm:text-left">
          <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-primary/45 bg-background/65 px-4 py-2 text-[10px] font-extrabold uppercase tracking-[0.16em] text-primary shadow-neon backdrop-blur-md sm:text-xs">
            <Clapperboard className="h-4 w-4" /> Cine, series y estrenos · cada día una escena nueva
          </p>
          <h1 className="font-display text-[2.55rem] font-extrabold uppercase leading-[0.98] tracking-[-0.055em] text-cinema-title sm:text-6xl lg:text-7xl">
            Streaming <span className="mt-1 block text-primary">&amp; Más Store</span>
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-sm font-medium leading-relaxed text-foreground/90 sm:mx-0 sm:text-lg">
            Tus plataformas favoritas, en un solo lugar. Elige tu plan, paga por Nequi y confirma por WhatsApp.
          </p>

          <div className="mx-auto mt-6 grid max-w-lg grid-cols-2 gap-x-3 gap-y-3 text-left text-[11px] font-semibold sm:mx-0 sm:text-xs">
            <span className="flex items-center gap-2"><Heart className="h-4 w-4 shrink-0 text-primary" /> Precios económicos</span>
            <span className="flex items-center gap-2"><MonitorPlay className="h-4 w-4 shrink-0 text-primary" /> Fácil acceso</span>
            <span className="flex items-center gap-2"><Popcorn className="h-4 w-4 shrink-0 text-primary" /> Gran variedad</span>
            <span className="flex items-center gap-2"><BadgeCheck className="h-4 w-4 shrink-0 text-primary" /> Atención personalizada</span>
          </div>

          <div className="mx-auto mt-7 grid max-w-md grid-cols-2 gap-3 sm:mx-0 sm:max-w-lg">
            <Button asChild variant="premium" size="lg" className="h-12 rounded-xl px-3 text-xs font-extrabold uppercase tracking-wide sm:px-6 sm:text-sm">
              <a href="#catalogo">Ver catálogo <ChevronRight className="h-4 w-4" /></a>
            </Button>
            <Button asChild size="lg" className="h-12 rounded-xl border border-confirm bg-confirm px-3 text-xs font-extrabold uppercase tracking-wide text-confirm-foreground shadow-confirm transition hover:-translate-y-0.5 hover:bg-confirm/85 sm:px-6 sm:text-sm">
              <a href={whatsappUrl} target="_blank" rel="noreferrer" onClick={onWhatsApp}><MessageCircle className="h-4 w-4" /> WhatsApp</a>
            </Button>
          </div>
          <p className="mt-4 flex items-center justify-center gap-2 text-[11px] font-semibold text-muted-foreground sm:justify-start sm:text-xs"><Sparkles className="h-3.5 w-3.5 text-primary" /> {current?.label ?? "Entretenimiento premium"}</p>
        </div>
      </div>

      {scenes.length > 1 && <div className="absolute inset-x-0 bottom-6 z-20 flex items-center justify-center gap-3" aria-label="Cambiar escena de cine">
        <button type="button" onClick={() => move(-1)} className="grid h-9 w-9 place-items-center rounded-full border border-primary/40 bg-background/70 text-foreground backdrop-blur-md transition hover:border-primary" aria-label="Ver escena anterior"><ChevronRight className="h-4 w-4 rotate-180" /></button>
        <div className="flex items-center gap-2">
          {scenes.map((scene, sceneIndex) => (
            <button
              key={scene.id}
              type="button"
              onClick={() => select(sceneIndex)}
              aria-label={`Ver escena ${sceneIndex + 1}: ${scene.label}`}
              aria-current={sceneIndex === activeIndex ? "true" : undefined}
              className={`h-2.5 rounded-full transition-all duration-300 ${sceneIndex === activeIndex ? "w-8 bg-primary shadow-neon" : "w-2.5 bg-muted-foreground/55 hover:bg-foreground"}`}
            />
          ))}
        </div>
        <button type="button" onClick={() => move(1)} className="grid h-9 w-9 place-items-center rounded-full border border-primary/40 bg-background/70 text-foreground backdrop-blur-md transition hover:border-primary" aria-label="Ver escena siguiente"><ChevronRight className="h-4 w-4" /></button>
      </div>}
    </section>
  );
}
