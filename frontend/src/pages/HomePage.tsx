import React, { useState, useRef, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { createRoom, getRoom } from '../api/client';
import { playFaderClick, navigateWithTransition } from '../utils/helpers';
import {
  Smartphone,
  Loader2,
  Music,
  ArrowRight,
  Radio,
  Zap,
  Volume2,
  Disc3,
  Pause,
  Play,
} from 'lucide-react';

const SPECTRUM_BARS = [
  'animate-eq-1',
  'animate-eq-3',
  'animate-eq-2',
  'animate-eq-1',
  'animate-eq-3',
  'animate-eq-2',
  'animate-eq-1',
  'animate-eq-3',
];

const MARQUEE_ITEMS = [
  'QR-код без регистрации',
  'Мгновенная очередь треков',
  'Звуковой сигнал DJ',
  'Работает со смартфона',
  'Живой статус заявки',
];

type DeckSide = 'dj' | 'guest';

export const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const [deckSide, setDeckSide] = useState<DeckSide>('dj');
  const [faderPos, setFaderPos] = useState(0); // 0 = DJ, 100 = Guest
  const [isDraggingFader, setIsDraggingFader] = useState(false);

  const [isCreating, setIsCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Быстрый вход гостя прямо из кроссфейдера
  const [guestCode, setGuestCode] = useState('');
  const [isJoining, setIsJoining] = useState(false);

  // Интерактивный скретч винила
  const platterRef = useRef<HTMLDivElement | null>(null);
  const [vinylAngle, setVinylAngle] = useState(0);
  const [isScratching, setIsScratching] = useState(false);
  const [isPlatterPaused, setIsPlatterPaused] = useState(false);
  const dragMovedRef = useRef(false);
  const lastPointerAngleRef = useRef(0);
  const velocityRef = useRef(0);

  const faderTrackRef = useRef<HTMLDivElement | null>(null);
  const marqueeTrackRef = useRef<HTMLDivElement | null>(null);
  const marqueeOffsetRef = useRef(0);
  const marqueeSpeedRef = useRef(46);
  const isMarqueePausedRef = useRef(false);

  // Плавное торможение и разгон бегущей строки при наведении/фокусе
  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      const targetSpeed = isMarqueePausedRef.current ? 0 : 46;
      marqueeSpeedRef.current += (targetSpeed - marqueeSpeedRef.current) * (1 - Math.exp(-5.5 * dt));

      const track = marqueeTrackRef.current;
      if (track) {
        const halfWidth = track.scrollWidth / 2;
        if (halfWidth > 0) {
          marqueeOffsetRef.current = (marqueeOffsetRef.current + marqueeSpeedRef.current * dt) % halfWidth;
          track.style.transform = `translate3d(-${marqueeOffsetRef.current}px, 0, 0)`;
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  // Плавное вращение винила + инерция после скретча
  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced || isPlatterPaused || isScratching) return;

    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      // Базовая скорость 45 deg/s + затухающая инерция от скретча
      const baseSpeed = 48;
      velocityRef.current *= 0.94;
      if (Math.abs(velocityRef.current) < 0.5) {
        velocityRef.current = 0;
      }

      setVinylAngle((prev) => (prev + (baseSpeed + velocityRef.current) * dt) % 3600);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlatterPaused, isScratching]);

  const handleCreateRoom = async () => {
    if (isCreating) return;
    setIsCreating(true);
    setError(null);
    playFaderClick();
    try {
      const room = await createRoom();
      navigateWithTransition(navigate, `/dj/${room.code}`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Не удалось создать комнату';
      setError(msg);
      setIsCreating(false);
    }
  };

  const handleGuestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = guestCode.trim();
    if (!cleanCode) {
      setError('Введите 4-значный код комнаты');
      return;
    }
    setIsJoining(true);
    setError(null);
    playFaderClick();
    try {
      await getRoom(cleanCode);
      navigateWithTransition(navigate, `/room/${cleanCode}`);
    } catch {
      setError('Комната с таким кодом не найдена. Уточните код у диджея.');
      setIsJoining(false);
    }
  };

  const switchSide = (side: DeckSide) => {
    if (side !== deckSide) {
      playFaderClick();
      setError(null);
    }
    setDeckSide(side);
    setFaderPos(side === 'dj' ? 0 : 100);
  };

  const updateFaderFromClientX = (clientX: number) => {
    const track = faderTrackRef.current;
    if (!track) return;
    const rect = track.getBoundingClientRect();
    const raw = ((clientX - rect.left) / rect.width) * 100;
    const clamped = Math.max(0, Math.min(100, raw));
    setFaderPos(clamped);
    const nextSide: DeckSide = clamped < 50 ? 'dj' : 'guest';
    if (nextSide !== deckSide) {
      playFaderClick();
      setDeckSide(nextSide);
      setError(null);
    }
  };

  const handleFaderPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDraggingFader(true);
    updateFaderFromClientX(e.clientX);
  };

  const handleFaderPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingFader) return;
    updateFaderFromClientX(e.clientX);
  };

  const handleFaderPointerUp = () => {
    if (!isDraggingFader) return;
    setIsDraggingFader(false);
    setFaderPos(deckSide === 'dj' ? 0 : 100);
  };

  const getPointerAngle = (clientX: number, clientY: number) => {
    const el = platterRef.current;
    if (!el) return 0;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    return (Math.atan2(clientY - cy, clientX - cx) * 180) / Math.PI;
  };

  const handlePlatterPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragMovedRef.current = false;
    setIsScratching(true);
    lastPointerAngleRef.current = getPointerAngle(e.clientX, e.clientY);
  };

  const handlePlatterPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isScratching) return;
    const angle = getPointerAngle(e.clientX, e.clientY);
    let delta = angle - lastPointerAngleRef.current;
    if (delta > 180) delta -= 360;
    if (delta < -180) delta += 360;
    if (Math.abs(delta) > 1.5) {
      dragMovedRef.current = true;
    }
    lastPointerAngleRef.current = angle;
    velocityRef.current = delta * 18;
    setVinylAngle((prev) => prev + delta);
  };

  const handlePlatterPointerUp = () => {
    if (!isScratching) return;
    setIsScratching(false);
    if (!dragMovedRef.current) {
      handleCreateRoom();
    }
  };

  return (
    <main className="min-h-dvh flex flex-col justify-between px-4 py-5 sm:px-8 sm:py-7 lg:px-12">
      {/* Верхняя панель */}
      <header className="w-full max-w-6xl mx-auto flex items-center justify-between border-b border-rule pb-4">
        <div className="flex items-center gap-2.5">
          <Radio className="w-4 h-4 text-accent" />
          <span className="font-display font-extrabold tracking-tight text-ink text-sm">
            DJ REQUEST
          </span>
        </div>
        <Link
          to="/join"
          onClick={() => playFaderClick()}
          className="text-sm font-semibold text-ink-2 hover:text-accent transition-colors"
        >
          Вход по коду
        </Link>
      </header>

      {/* Главная сцена */}
      <div className="w-full max-w-6xl mx-auto my-auto py-6 sm:py-10 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
        {/* Левая колонка: постерная типографика + DJ-кроссфейдер */}
        <div className="lg:col-span-7 flex flex-col items-start">
          <h1 className="font-display text-3xl sm:text-5xl lg:text-6xl font-black tracking-tight text-ink mb-4 leading-[1.03]">
            Стол заказов для вашего сета
          </h1>
          <p className="text-ink-2 text-base sm:text-lg mb-7 max-w-xl leading-relaxed">
            Живая очередь треков для вечеринки и клуба. Гости сканируют QR-код и отправляют трек со смартфона без приложений и регистрации.
          </p>

          {error && (
            <div className="w-full max-w-xl mb-5 p-3.5 rounded-[var(--radius-control)] bg-error-bg border border-error-rule text-error text-sm">
              {error}
            </div>
          )}

          {/* Signature Moment: Интерактивный DJ-кроссфейдер */}
          <div className="w-full max-w-xl bg-paper-2 border border-rule-2 rounded-card p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2 mb-3">
              <button
                type="button"
                onClick={() => switchSide('dj')}
                className={`inline-flex items-center gap-2 text-sm font-bold transition-colors cursor-pointer ${
                  deckSide === 'dj' ? 'text-accent' : 'text-muted hover:text-ink'
                }`}
              >
                <Music className="w-4 h-4" />
                <span>Пульт диджея</span>
              </button>

              <span className="text-xs text-muted hidden sm:inline">
                Переключите кроссфейдер
              </span>

              <button
                type="button"
                onClick={() => switchSide('guest')}
                className={`inline-flex items-center gap-2 text-sm font-bold transition-colors cursor-pointer ${
                  deckSide === 'guest' ? 'text-signal' : 'text-muted hover:text-ink'
                }`}
              >
                <Smartphone className="w-4 h-4" />
                <span>Стол для гостей</span>
              </button>
            </div>

            {/* Дорожка кроссфейдера */}
            <div
              ref={faderTrackRef}
              role="slider"
              tabIndex={0}
              aria-label="Выбор режима: Пульт диджея или Стол для гостей"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(faderPos)}
              aria-valuetext={deckSide === 'dj' ? 'Пульт диджея' : 'Стол для гостей'}
              onKeyDown={(e) => {
                if (e.key === 'ArrowRight') switchSide('guest');
                if (e.key === 'ArrowLeft') switchSide('dj');
              }}
              onPointerDown={handleFaderPointerDown}
              onPointerMove={handleFaderPointerMove}
              onPointerUp={handleFaderPointerUp}
              onPointerCancel={handleFaderPointerUp}
              className="relative h-12 rounded-[var(--radius-control)] bg-paper border border-rule p-1.5 mb-4 cursor-ew-resize select-none touch-none overflow-hidden"
            >
              <div className="relative w-full h-full flex items-center">
                {/* Центральная метка микшера */}
                <div className="absolute left-1/2 top-1 bottom-1 w-px bg-rule-2 pointer-events-none" />
                <div className="w-full flex justify-between px-3 text-xs font-mono text-muted pointer-events-none">
                  <span>CH A</span>
                  <span>CH B</span>
                </div>
                {/* Ползунок кроссфейдера (ровно 50% ширины внутренней области) */}
                <div
                  style={{ transform: `translateX(${faderPos}%)` }}
                  className={`absolute left-0 top-0 bottom-0 w-1/2 rounded-lg flex items-center justify-center font-bold text-xs pointer-events-none ${
                    isDraggingFader ? 'transition-colors' : 'transition-colors transition-transform duration-200 ease-out'
                  } ${
                    deckSide === 'dj'
                      ? 'bg-accent text-accent-ink'
                      : 'bg-signal text-accent-ink'
                  }`}
                >
                  {deckSide === 'dj' ? 'DJ BOOTH' : 'GUEST FLOOR'}
                </div>
              </div>
            </div>

            {/* Активное действие выбранного канала */}
            {deckSide === 'dj' ? (
              <button
                type="button"
                disabled={isCreating}
                onClick={handleCreateRoom}
                className="w-full py-3.5 px-5 rounded-[var(--radius-control)] bg-accent hover:bg-accent-hover text-accent-ink font-bold text-sm whitespace-nowrap active:scale-[0.99] transition-colors transition-transform flex items-center justify-between gap-3 cursor-pointer disabled:opacity-50"
              >
                <span className="inline-flex items-center gap-2">
                  {isCreating && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{isCreating ? 'Создаем сессию…' : 'Создать комнату и открыть пульт'}</span>
                </span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>
            ) : (
              <form onSubmit={handleGuestSubmit} className="flex flex-col sm:flex-row gap-2.5">
                <label htmlFor="quick-room-code" className="sr-only">
                  Код комнаты
                </label>
                <input
                  id="quick-room-code"
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={8}
                  placeholder="Код зала (4829)"
                  value={guestCode}
                  onChange={(e) => {
                    setGuestCode(e.target.value.replace(/\s+/g, ''));
                    if (error) setError(null);
                  }}
                  className="flex-1 bg-paper border border-rule focus:border-signal rounded-[var(--radius-control)] px-4 py-3 text-ink font-mono text-base font-bold placeholder:text-muted/60 placeholder:font-sans placeholder:font-normal placeholder:text-sm tabular-nums transition-colors"
                />
                <button
                  type="submit"
                  disabled={isJoining || !guestCode.trim()}
                  className="py-3 px-5 rounded-[var(--radius-control)] bg-signal hover:opacity-90 text-accent-ink font-bold text-sm whitespace-nowrap active:scale-[0.98] transition-opacity transition-transform flex items-center justify-center gap-2 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {isJoining ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Вход…</span>
                    </>
                  ) : (
                    <>
                      <span>Войти в зал</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </form>
            )}
          </div>
        </div>

        {/* Правая колонка: Интерактивный винил с тонармом и инерцией скретча */}
        <div className="lg:col-span-5">
          <div className="bg-paper-2 border border-rule-2 rounded-card p-6 sm:p-7 flex flex-col gap-5 relative overflow-hidden">
            {/* Верхняя панель деки */}
            <div className="flex items-center justify-between border-b border-rule pb-3.5">
              <div className="flex items-center gap-2 text-sm font-bold text-ink">
                <Disc3 className="w-4 h-4 text-accent" />
                <span>Deck A</span>
              </div>
              <div className="flex items-center gap-3">
                <span className="font-mono text-xs text-signal font-semibold tabular-nums">
                  45 RPM
                </span>
                <button
                  type="button"
                  onClick={() => {
                    playFaderClick();
                    setIsPlatterPaused((p) => !p);
                  }}
                  aria-label={isPlatterPaused ? 'Запустить вращение пластинки' : 'Остановить пластинку'}
                  className="p-1.5 rounded-md bg-paper-3 hover:bg-paper border border-rule text-muted hover:text-ink transition-colors cursor-pointer"
                >
                  {isPlatterPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>

            {/* Пластинка + тонарм */}
            <div className="relative mx-auto py-1">
              {/* Тонарм (чистая геометрия, поворачивается к пластинке при наведении/скретче) */}
              <div
                aria-hidden="true"
                className={`hidden sm:block absolute -top-2 -right-3 w-2.5 h-28 rounded-pill bg-rule-2 origin-top transition-transform duration-300 pointer-events-none z-10 ${
                  isScratching ? 'rotate-[24deg]' : 'rotate-[16deg]'
                }`}
              >
                <div className="w-4 h-6 rounded-sm bg-accent absolute bottom-0 -left-[3px]" />
              </div>

              <div
                ref={platterRef}
                role="button"
                tabIndex={0}
                aria-label="Крутите пластинку или нажмите, чтобы открыть пульт диджея"
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleCreateRoom();
                  }
                }}
                onPointerDown={handlePlatterPointerDown}
                onPointerMove={handlePlatterPointerMove}
                onPointerUp={handlePlatterPointerUp}
                onPointerCancel={() => setIsScratching(false)}
                style={{ transform: `rotate(${vinylAngle}deg)` }}
                className="relative w-52 h-52 sm:w-60 sm:h-60 rounded-full vinyl-platter flex items-center justify-center cursor-grab active:cursor-grabbing select-none touch-none"
              >
                <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full bg-accent text-accent-ink flex flex-col items-center justify-center p-3 text-center pointer-events-none">
                  <span className="font-display font-extrabold text-xs leading-tight">
                    DJ SET
                  </span>
                  <span className="font-mono text-xs font-bold opacity-80">
                    START
                  </span>
                </div>
                <div className="absolute w-3.5 h-3.5 rounded-full bg-paper border border-rule-2 pointer-events-none" />
              </div>
            </div>

            {/* Спектр-анализатор и подсказка */}
            <div className="border-t border-rule pt-4 flex items-end justify-between gap-4">
              <div className="flex items-end gap-1.5 h-8" aria-hidden="true">
                {SPECTRUM_BARS.map((animClass, idx) => (
                  <div
                    key={idx}
                    className={`w-2 h-full rounded-sm ${
                      idx % 3 === 0
                        ? 'bg-accent'
                        : idx % 2 === 0
                          ? 'bg-signal'
                          : 'bg-success'
                    } ${isPlatterPaused ? '' : animClass}`}
                  />
                ))}
              </div>
              <span className="text-xs text-muted text-right leading-snug">
                Потяните диск для скретча или нажмите для запуска
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Кинетическая клубная строка (пауза по наведению и фокусу) */}
      <div className="w-full max-w-6xl mx-auto">
        <div
          className="overflow-hidden border-t border-b border-rule py-2.5 mb-4"
          tabIndex={0}
          aria-label="Возможности сервиса"
          onMouseEnter={() => { isMarqueePausedRef.current = true; }}
          onMouseLeave={() => { isMarqueePausedRef.current = false; }}
          onFocus={() => { isMarqueePausedRef.current = true; }}
          onBlur={() => { isMarqueePausedRef.current = false; }}
        >
          <div ref={marqueeTrackRef} className="flex w-max text-xs font-display font-bold text-muted will-change-transform">
            {[0, 1].map((dup) => (
              <div key={dup} className="flex items-center gap-6 pr-6 shrink-0">
                {MARQUEE_ITEMS.map((item) => (
                  <span key={`${dup}-${item}`} className="inline-flex items-center gap-6 whitespace-nowrap">
                    <span>{item}</span>
                    <span className="text-accent" aria-hidden="true">/</span>
                  </span>
                ))}
              </div>
            ))}
          </div>
        </div>

        {/* Нижняя строка */}
        <footer className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-0 sm:divide-x sm:divide-rule text-sm pb-1">
          <div className="flex items-center gap-2.5 sm:pr-6 text-ink-2">
            <Zap className="w-4 h-4 text-accent shrink-0" />
            <span>Мгновенное обновление очереди</span>
          </div>
          <div className="flex items-center gap-2.5 sm:px-6 text-ink-2">
            <Smartphone className="w-4 h-4 text-success shrink-0" />
            <span>Без логинов и паролей</span>
          </div>
          <div className="flex items-center gap-2.5 sm:pl-6 text-ink-2">
            <Volume2 className="w-4 h-4 text-signal shrink-0" />
            <span>Звуковой сигнал нового заказа</span>
          </div>
        </footer>
      </div>
    </main>
  );
};
