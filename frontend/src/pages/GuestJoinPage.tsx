import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { getRoom } from '../api/client';
import { ArrowLeft, Loader2 } from 'lucide-react';

export const GuestJoinPage: React.FC = () => {
  const navigate = useNavigate();
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = code.trim();
    if (!cleanCode) {
      setError('Введите код комнаты');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      await getRoom(cleanCode);
      navigate(`/room/${cleanCode}`);
    } catch {
      setError('Комната с таким кодом не найдена. Уточните 4-значный код у диджея.');
      setLoading(false);
    }
  };

  return (
    <main className="min-h-dvh flex flex-col items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-sm">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-sm font-medium text-muted hover:text-ink transition-colors mb-5 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>На главную</span>
        </Link>

        <div className="bg-paper-2 border border-rule rounded-card p-6 sm:p-7">
          <h2 className="text-2xl font-extrabold text-ink mb-1.5">Вход в комнату</h2>
          <p className="text-sm text-muted mb-6 leading-relaxed">
            Введите 4-значный номер комнаты, который показал диджей
          </p>

          {error && (
            <div className="mb-5 p-3.5 rounded-[var(--radius-control)] bg-error-bg border border-error-rule text-error text-sm">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <div>
              <label htmlFor="room-code" className="block text-sm font-medium text-ink-2 mb-2">
                Код комнаты
              </label>
              <input
                id="room-code"
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={8}
                autoFocus
                placeholder="4829"
                value={code}
                onChange={(e) => {
                  setCode(e.target.value.replace(/\s+/g, ''));
                  if (error) setError(null);
                }}
                className="w-full text-center text-3xl font-extrabold font-mono tracking-widest bg-paper border border-rule focus:border-accent rounded-[var(--radius-control)] p-4 text-ink placeholder:text-muted/40 transition-colors tabular-nums"
              />
            </div>

            <button
              type="submit"
              disabled={loading || !code.trim()}
              className="w-full py-3.5 px-4 rounded-[var(--radius-control)] bg-accent hover:bg-accent-hover active:scale-[0.98] font-bold text-accent-ink text-sm whitespace-nowrap transition-colors transition-transform flex items-center justify-center gap-2 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin stroke-[2.5]" />
                  <span>Проверяем код…</span>
                </>
              ) : (
                <span>Подключиться к DJ</span>
              )}
            </button>
          </form>
        </div>
      </div>
    </main>
  );
};
