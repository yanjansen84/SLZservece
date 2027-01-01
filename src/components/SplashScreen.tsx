import { useEffect, useRef, useState } from 'react';
import { ShieldCheck } from 'lucide-react';

interface SplashScreenProps {
  onComplete: () => void;
}

export function SplashScreen({ onComplete }: SplashScreenProps) {
  const [progress, setProgress] = useState(12);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    const step1 = setTimeout(() => setProgress(54), 320);
    const step2 = setTimeout(() => setProgress(88), 850);
    const step3 = setTimeout(() => setProgress(100), 1300);
    const done = setTimeout(() => onCompleteRef.current(), 1650);
    return () => {
      clearTimeout(step1);
      clearTimeout(step2);
      clearTimeout(step3);
      clearTimeout(done);
    };
  }, []);

  return (
    <div
      onClick={onComplete}
      className="flex h-full w-full cursor-pointer flex-col items-center justify-between overflow-hidden bg-[#0F2942] px-8 safe-top-xl safe-bottom-lg text-white select-none"
    >
      <div className="flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[11px] font-semibold text-slate-300">
        <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
        São Luís · Maranhão
      </div>

      <div className="flex flex-col items-center text-center">
        <div className="relative flex h-24 w-24 items-center justify-center rounded-[28px] bg-[#163A5C] border border-white/15 shadow-2xl">
          <ShieldCheck className="h-12 w-12 text-[#EA580C] stroke-[2.2]" />
          <span className="absolute -right-1.5 -bottom-1.5 flex h-7 w-7 items-center justify-center rounded-full border-[3px] border-[#0F2942] bg-[#059669]">
            <span className="h-2.5 w-2.5 rounded-full bg-white" />
          </span>
        </div>

        <h1 className="mt-6 font-display text-3xl font-extrabold tracking-tight text-white">
          SLZ Service
        </h1>
        <p className="mt-2 max-w-[260px] text-xs leading-relaxed text-slate-300">
          Rede de contratação, negociação e parceria em segurança eletrônica
        </p>

        {/* Technical loading bar */}
        <div className="mt-10 w-52">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/15">
            <div
              className="h-full rounded-full bg-[#EA580C] transition-all duration-500 ease-out"
              style={{ width: `${progress}%` }}
            />
          </div>
          <p className="mt-2.5 text-[11px] font-medium text-slate-400 tabular-nums">
            {progress < 50
              ? 'Carregando profissionais disponíveis...'
              : progress < 90
              ? 'Sincronizando carteira e custódia...'
              : 'Tudo pronto'}
          </p>
        </div>
      </div>

      <div className="text-center">
        <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-400">
          CFTV · Acesso · Redes · Perímetro
        </p>
        <p className="mt-1 text-[10px] text-slate-500">Toque para avançar</p>
      </div>
    </div>
  );
}
