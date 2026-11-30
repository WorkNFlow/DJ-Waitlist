import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { createRoom } from '../api/client';
import {
  Smartphone,
  Loader2,
  Music,
  ArrowRight,
  Radio,
  Zap,
  Volume2,
  Disc3,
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

export const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const [isCreating, setIsCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleCreateRoom = async () => {
    setIsCreating(true);
    setError(null);
    try {
      const room = await createRoom();
      navigate(`/dj/${room.code}`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Не удалось создать комнату';
      setError(msg);
      setIsCreating(false);
    }
  };

  return (
    <main className="min-h-dvh flex flex-col justify-between px-4 py-6 sm:px-8 sm:py-8 lg:px-12">
      {/* Верхняя строка */}
      <header className="w-full max-w-6xl mx-auto flex items-center justify-between py-2 border-b border-rule pb-4">
        <div className="flex items-center gap-2.5">
          <Radio className="w-4 h-4 text-accent" />
          <span className="font-extrabold tracking-tight text-ink text-sm">
            DJ REQUEST
          </span>
        </div>
        <Link
          to="/join"
          className="text-sm font-semibold text-ink-2 hover:text-accent transition-colors"
        >
          Вход по коду
        </Link>
      </header>

      {/* Главная сцена: асимметричный клубный постер + интерактивная дека */}
      <div className="w-full max-w-6xl mx-auto my-auto py-8 sm:py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
        {/* Левая колонка: крупная постерная типографика и переключатели ролей */}
        <div className="lg:col-span-7 flex flex-col items-start">
          <h1 className="text-5xl sm:text-6xl lg:text-7xl font-extrabold tracking-tight text-ink mb-5 leading-[0.96]">
            Стол заказов для вашего сета
          </h1>
          <p className="text-ink-2 text-base sm:text-lg mb-8 max-w-xl leading-relaxed">
            Живая очередь треков для вечеринки и клуба. Гости сканируют QR-код со смартфона и заказывают музыку без приложений и регистрации.
          </p>

          {error && (
            <div className="w-full mb-6 p-3.5 rounded-[var(--radius-control)] bg-error-bg border border-error-rule text-error text-sm">
              {error}
            </div>
          )}

          {/* Кнопки входа */}
          <div className="w-full grid grid-cols-1 sm:grid-cols-2 gap-3.5 max-w-xl">
            <button
              type="button"
              disabled={isCreating}
              onClick={handleCreateRoom}
              className="group p-5 rounded-card bg-accent hover:bg-accent-hover text-accent-ink text-left transition-colors transition-transform duration-150 active:scale-[0.98] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed flex flex-col justify-between gap-4"
            >
              <div className="flex items-center justify-between w-full">
                <span className="inline-flex items-center gap-2 text-base font-extrabold">
                  {isCreating ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Music className="w-4 h-4" />
                  )}
                  <span>{isCreating ? 'Создаем сессию…' : 'Пульт диджея'}</span>
                </span>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform duration-150" />
              </div>
              <span className="text-sm font-medium opacity-85 leading-snug">
                Открыть очередь треков и показать QR-код гостям
              </span>
            </button>

            <button
              type="button"
              onClick={() => navigate('/join')}
              className="group p-5 rounded-card bg-paper-2 hover:bg-paper-3 border border-rule-2 hover:border-signal text-ink text-left transition-colors transition-transform duration-150 active:scale-[0.98] cursor-pointer flex flex-col justify-between gap-4"
            >
              <div className="flex items-center justify-between w-full">
                <span className="inline-flex items-center gap-2 text-base font-extrabold">
                  <Smartphone className="w-4 h-4 text-signal" />
                  <span>Стол для гостей</span>
                </span>
                <ArrowRight className="w-4 h-4 text-muted group-hover:text-signal group-hover:translate-x-1 transition-transform transition-colors duration-150" />
              </div>
              <span className="text-sm text-muted leading-snug">
                Войти по 4-значному коду зала и отправить трек
              </span>
            </button>
          </div>
        </div>

        {/* Правая колонка: тактильная DJ-дека с крутящимся винилом и анализатором */}
        <div className="lg:col-span-5">
          <div className="bg-paper-2 border border-rule-2 rounded-card p-6 sm:p-7 flex flex-col gap-6">
            {/* Верхняя панель деки */}
            <div className="flex items-center justify-between border-b border-rule pb-4">
              <div className="flex items-center gap-2 text-sm font-bold text-ink">
                <Disc3 className="w-4 h-4 text-accent" />
                <span>Deck A</span>
              </div>
              <span className="font-mono text-xs text-signal font-semibold tabular-nums">
                128 BPM
              </span>
            </div>

            {/* Виниловая пластинка: клик сразу запускает пульт диджея */}
            <button
              type="button"
              disabled={isCreating}
              onClick={handleCreateRoom}
              aria-label="Запустить пульт диджея"
              className="group relative mx-auto w-52 h-52 sm:w-60 sm:h-60 rounded-full vinyl-platter flex items-center justify-center cursor-pointer transition-transform duration-200 hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50"
            >
              <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full bg-accent text-accent-ink flex flex-col items-center justify-center p-3 text-center animate-vinyl-spin">
                <span className="font-extrabold text-xs leading-tight">
                  DJ SET
                </span>
                <span className="font-mono text-xs font-bold opacity-80">
                  45 RPM
                </span>
              </div>
              {/* Центральный шпиндель */}
              <div className="absolute w-3.5 h-3.5 rounded-full bg-paper border border-rule-2" />
            </button>

            {/* Нижний спектр-анализатор и подпись */}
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
                    } ${animClass}`}
                  />
                ))}
              </div>
              <span className="text-xs text-muted text-right leading-snug">
                Нажмите на пластинку, чтобы открыть комнату
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Нижняя строка возможностей с разделителями */}
      <footer className="w-full max-w-6xl mx-auto pt-5 border-t border-rule">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-0 sm:divide-x sm:divide-rule text-sm">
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
        </div>
      </footer>
    </main>
  );
};
