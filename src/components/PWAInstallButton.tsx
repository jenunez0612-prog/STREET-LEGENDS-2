import React, { useState } from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ compact = false }) => {
  const { canPrompt, isInstalled, isIOS, promptInstall } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  const handleClick = async () => {
    if (canPrompt) {
      await promptInstall();
    } else {
      setShowGuide(true);
    }
  };

  return (
    <>
      {compact ? (
        <button
          onClick={handleClick}
          className="min-h-[40px] px-2.5 sm:px-3 rounded-lg bg-white/5 border border-white/10 text-white/85 hover:bg-white/10 transition flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap shrink-0"
          aria-label="Instalar en celular"
          title="Instalar en celular"
        >
          <Download className="w-3.5 h-3.5 text-amber-400" />
          <span className="hidden md:inline">Instalar</span>
        </button>
      ) : (
        <button
          onClick={handleClick}
          className="w-full min-h-[44px] px-3.5 rounded-lg bg-amber-500/15 border border-amber-400/50 text-amber-300 hover:bg-amber-500/25 transition flex items-center justify-center gap-2 text-xs font-semibold"
        >
          <Smartphone className="w-4 h-4" />
          {isIOS ? 'Instalar app en iPhone / iPad' : 'Instalar app en celular (sin conexión)'}
        </button>
      )}

      {showGuide && (
        <div
          className="pointer-events-auto fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-sm bg-[#12151d] border border-white/15 rounded-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
              <h3 className="font-display text-base font-bold flex items-center gap-2">
                <Smartphone className="w-4 h-4 text-amber-400" />
                Instalar en tu celular
              </h3>
              <button
                onClick={() => setShowGuide(false)}
                className="min-h-[36px] min-w-[36px] rounded-lg bg-white/5 hover:bg-white/10 flex items-center justify-center text-white/75"
                aria-label="Cerrar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 space-y-3 text-xs text-white/80 leading-relaxed">
              {isIOS ? (
                <>
                  <p>Para instalar <strong>Street Legends</strong> en pantalla completa en Safari:</p>
                  <ol className="list-decimal list-inside space-y-1.5 text-white/75">
                    <li>
                      Toca el botón <Share className="inline w-3.5 h-3.5 text-amber-400 mx-0.5" /> <strong>Compartir</strong> en la barra del navegador.
                    </li>
                    <li>Desliza y elige <strong>Añadir a pantalla de inicio</strong>.</li>
                    <li>Pulsa <strong>Añadir</strong> y abre el icono desde tu inicio.</li>
                  </ol>
                </>
              ) : (
                <>
                  <p>Para instalar <strong>Street Legends</strong> como app nativa en Android (Chrome):</p>
                  <ol className="list-decimal list-inside space-y-1.5 text-white/75">
                    <li>Abre el menú <strong>⋮</strong> en la esquina superior derecha de Chrome.</li>
                    <li>Selecciona <strong>Instalar aplicación</strong> o <strong>Añadir a pantalla de inicio</strong>.</li>
                    <li>Confirma y el juego se abrirá a pantalla completa, incluso sin conexión.</li>
                  </ol>
                </>
              )}
              <button
                onClick={() => setShowGuide(false)}
                className="w-full min-h-[40px] rounded-lg bg-amber-500 text-[#0a0b0e] font-semibold text-xs hover:bg-amber-400 transition mt-1"
              >
                Entendido
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
