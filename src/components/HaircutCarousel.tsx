import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Scissors } from 'lucide-react';
import { CAROUSEL_IMAGES } from '../constants';

export const HaircutCarousel: React.FC = () => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [failedImages, setFailedImages] = useState<Record<number, boolean>>({});

  useEffect(() => {
    if (isPaused) return;
    const timer = window.setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % CAROUSEL_IMAGES.length);
    }, 3000);
    return () => window.clearInterval(timer);
  }, [isPaused]);

  const goPrev = () => {
    setCurrentIndex(
      (prev) => (prev - 1 + CAROUSEL_IMAGES.length) % CAROUSEL_IMAGES.length
    );
  };

  const goNext = () => {
    setCurrentIndex((prev) => (prev + 1) % CAROUSEL_IMAGES.length);
  };

  return (
    <section
      id="cortes"
      className="py-14 sm:py-20 px-4 sm:px-6 max-w-6xl mx-auto"
    >
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sky-400 mb-2">
            Galeria de Resultados
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white">
            Cortes Feitos na Régua
          </h2>
        </div>
        <p className="text-sm text-slate-400 max-w-md">
          Degradês limpos, alinhamento navalhado e acabamento de alto padrão em cada atendimento.
        </p>
      </div>

      <div
        className="relative rounded-2xl overflow-hidden bg-[#0A0E17] border border-blue-500/25 shadow-[0_20px_50px_rgba(0,0,0,0.65)]"
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
        onTouchStart={() => setIsPaused(true)}
        onTouchEnd={() => setIsPaused(false)}
      >
        {/* Subtle top accent stripe */}
        <div className="h-1 w-full american-stripe-line opacity-80" />

        {/* Stage preserving full portrait / haircut without cropping */}
        <div className="relative h-[380px] sm:h-[480px] md:h-[520px] w-full flex items-center justify-center bg-gradient-to-b from-[#080B12] via-[#0B111E] to-[#06070A] overflow-hidden">
          {CAROUSEL_IMAGES.map((item, idx) => {
            const isActive = idx === currentIndex;
            const hasFailed = failedImages[idx];
            return (
              <div
                key={item.url}
                className={`absolute inset-0 flex items-center justify-center p-3 sm:p-6 transition-all duration-500 ease-out ${
                  isActive
                    ? 'opacity-100 scale-100 pointer-events-auto'
                    : 'opacity-0 scale-[0.98] pointer-events-none'
                }`}
                aria-hidden={!isActive}
              >
                {!hasFailed ? (
                  <img
                    src={item.url}
                    alt={`American Pie Barber - ${item.caption}`}
                    referrerPolicy="no-referrer"
                    loading={idx === 0 ? 'eager' : 'lazy'}
                    onError={() =>
                      setFailedImages((prev) => ({ ...prev, [idx]: true }))
                    }
                    className="max-h-full max-w-full w-auto h-auto object-contain rounded-xl shadow-[0_12px_36px_rgba(0,0,0,0.8)] border border-white/10"
                  />
                ) : (
                  <div className="w-full max-w-md h-64 rounded-xl bg-gradient-to-br from-[#0F172A] to-[#06070A] border border-blue-500/30 flex flex-col items-center justify-center gap-3 p-6 text-center">
                    <Scissors className="w-10 h-10 text-sky-400" />
                    <span className="font-display text-lg text-white">
                      {item.caption}
                    </span>
                  </div>
                )}
              </div>
            );
          })}

          {/* Left / Right manual controls */}
          <button
            type="button"
            onClick={goPrev}
            aria-label="Corte anterior"
            className="absolute left-3 sm:left-5 top-1/2 -translate-y-1/2 z-10 min-w-[44px] min-h-[44px] rounded-xl bg-[#06070A]/80 hover:bg-blue-600/90 border border-blue-400/35 text-white flex items-center justify-center backdrop-blur-md transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={goNext}
            aria-label="Próximo corte"
            className="absolute right-3 sm:right-5 top-1/2 -translate-y-1/2 z-10 min-w-[44px] min-h-[44px] rounded-xl bg-[#06070A]/80 hover:bg-blue-600/90 border border-blue-400/35 text-white flex items-center justify-center backdrop-blur-md transition-colors cursor-pointer"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>

        {/* Bottom Caption & Position Indicators */}
        <div className="px-4 sm:px-6 py-4 bg-[#07090F] border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="text-sm font-medium text-slate-200 text-center sm:text-left">
            {CAROUSEL_IMAGES[currentIndex].caption}
          </div>

          <div
            className="flex items-center gap-2"
            role="tablist"
            aria-label="Indicadores do carrossel"
          >
            {CAROUSEL_IMAGES.map((item, idx) => {
              const isActive = idx === currentIndex;
              return (
                <button
                  key={item.url}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  aria-label={`Ver foto ${idx + 1}`}
                  onClick={() => setCurrentIndex(idx)}
                  className={`h-2.5 rounded-full transition-all duration-300 cursor-pointer ${
                    isActive
                      ? 'w-8 bg-sky-400 shadow-[0_0_12px_rgba(56,189,248,0.8)]'
                      : 'w-2.5 bg-slate-600 hover:bg-slate-400'
                  }`}
                />
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};
