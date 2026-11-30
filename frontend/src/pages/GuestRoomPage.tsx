import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { getRoom, sendSongRequest, getWebSocketUrl } from '../api/client';
import type { Room, SongRequest, WSMessage } from '../types';
import {
  Send,
  Music,
  User,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Disc3,
  Flame,
  Heart,
  Sparkles,
  Zap,
} from 'lucide-react';

const LOCAL_STORAGE_GUEST_NAME_KEY = 'dj_guest_name';
const LOCAL_STORAGE_MY_REQUESTS_KEY = 'dj_my_requests';

// Быстрые теги / настроения для заказа
const VIBE_SUGGESTIONS = [
  { id: 'hit', label: 'Танцевальный хит', icon: Flame, tag: '[Хит]' },
  { id: 'slow', label: 'Медляк', icon: Heart, tag: '[Медляк]' },
  { id: 'greet', label: 'Поздравление', icon: Sparkles, tag: '[Поздравление]' },
  { id: 'drive', label: 'Драйв', icon: Zap, tag: '[Драйв]' },
];

export const GuestRoomPage: React.FC = () => {
  const { code } = useParams<{ code: string }>();

  const [room, setRoom] = useState<Room | null>(null);
  const [loadingRoom, setLoadingRoom] = useState(Boolean(code));
  const [roomError, setRoomError] = useState<string | null>(!code ? 'Код комнаты не указан' : null);

  const [songText, setSongText] = useState('');
  const [selectedVibeTag, setSelectedVibeTag] = useState<string | null>(null);
  const [guestName, setGuestName] = useState(() => {
    return localStorage.getItem(LOCAL_STORAGE_GUEST_NAME_KEY) || '';
  });

  const [submitting, setSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Список отправленных треков этого гостя
  const [mySentRequests, setMySentRequests] = useState<SongRequest[]>(() => {
    try {
      const saved = localStorage.getItem(`${LOCAL_STORAGE_MY_REQUESTS_KEY}_${code}`);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Загрузка комнаты и синхронизация актуальных статусов
  useEffect(() => {
    if (!code) return;

    let isMounted = true;
    getRoom(code)
      .then((data) => {
        if (isMounted) {
          setRoom(data.room);
          setLoadingRoom(false);

          // Обновляем статусы уже отправленных треков из базы данных
          if (data.requests && data.requests.length > 0) {
            setMySentRequests((prev) => {
              const updated = prev.map((localReq) => {
                const found = data.requests.find((r) => r.id === localReq.id);
                return found ? found : localReq;
              });
              try {
                localStorage.setItem(
                  `${LOCAL_STORAGE_MY_REQUESTS_KEY}_${code}`,
                  JSON.stringify(updated.slice(0, 20)),
                );
              } catch {
                // Ignore storage quota
              }
              return updated;
            });
          }
        }
      })
      .catch(() => {
        if (isMounted) {
          setRoomError(`Комната #${code} не найдена`);
          setLoadingRoom(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [code]);

  // WebSocket соединение для получения обновления статусов треков в реальном времени
  useEffect(() => {
    if (!code) return;
    let isUnmounted = false;
    let reconnectTimeout: ReturnType<typeof setTimeout> | null = null;
    let ws: WebSocket | null = null;

    const connect = () => {
      if (isUnmounted) return;
      const wsUrl = getWebSocketUrl(code);
      ws = new WebSocket(wsUrl);

      ws.onmessage = (event) => {
        if (isUnmounted) return;
        try {
          const data: WSMessage = JSON.parse(event.data);
          if (data.type === 'status_updated' && data.payload) {
            const updated = data.payload;
            setMySentRequests((prev) => {
              const hasMatch = prev.some((r) => r.id === updated.id);
              if (!hasMatch) return prev;
              const newList = prev.map((r) => (r.id === updated.id ? updated : r));
              try {
                localStorage.setItem(
                  `${LOCAL_STORAGE_MY_REQUESTS_KEY}_${code}`,
                  JSON.stringify(newList.slice(0, 20)),
                );
              } catch {
                // Ignore storage quota
              }
              return newList;
            });
          }
        } catch {
          // Игнорируем поврежденные сообщения
        }
      };

      ws.onclose = () => {
        if (isUnmounted) return;
        reconnectTimeout = setTimeout(connect, 3000);
      };

      ws.onerror = () => {
        // Ошибки сокетов переподключаются через onclose
      };
    };

    connect();

    return () => {
      isUnmounted = true;
      if (reconnectTimeout) clearTimeout(reconnectTimeout);
      if (ws) ws.close();
    };
  }, [code]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code || !songText.trim()) return;

    setSubmitting(true);
    setSubmitError(null);
    setSuccessMessage(false);

    try {
      if (guestName.trim()) {
        localStorage.setItem(LOCAL_STORAGE_GUEST_NAME_KEY, guestName.trim());
      }

      // Если выбран акцент/вайб, аккуратно добавляем его перед названием трека
      const fullSongText = selectedVibeTag
        ? `${selectedVibeTag} ${songText.trim()}`
        : songText.trim();

      const newRequest = await sendSongRequest(code, fullSongText, guestName);

      const updatedList = [newRequest, ...mySentRequests];
      setMySentRequests(updatedList);
      try {
        localStorage.setItem(
          `${LOCAL_STORAGE_MY_REQUESTS_KEY}_${code}`,
          JSON.stringify(updatedList.slice(0, 20)),
        );
      } catch {
        // quota handled
      }

      setSongText('');
      setSelectedVibeTag(null);
      setSuccessMessage(true);

      setTimeout(() => {
        setSuccessMessage(false);
      }, 4500);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Не удалось отправить заказ';
      setSubmitError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  // Одиночный выбор категории (повторный клик снимает выбор)
  const handleVibeTagClick = (tag: string) => {
    setSelectedVibeTag((prev) => (prev === tag ? null : tag));
  };

  if (loadingRoom) {
    return (
      <main className="min-h-dvh flex flex-col items-center justify-center p-4">
        <Disc3 className="w-12 h-12 text-accent animate-vinyl-spin mb-4" />
        <p className="text-muted text-sm font-medium">
          Подключение к комнате
        </p>
      </main>
    );
  }

  if (roomError || !room) {
    return (
      <main className="min-h-dvh flex flex-col items-center justify-center p-4 text-center">
        <div className="w-12 h-12 rounded-card bg-error-bg border border-error-rule text-error flex items-center justify-center mb-4">
          <AlertCircle className="w-6 h-6" />
        </div>
        <h2 className="text-2xl font-extrabold text-ink mb-2">{roomError || 'Комната не найдена'}</h2>
        <p className="text-sm text-muted mb-6 max-w-xs leading-relaxed">
          Проверьте правильность кода у диджея или вернитесь на главную страницу
        </p>
        <Link
          to="/"
          className="px-5 py-2.5 rounded-[var(--radius-control)] bg-paper-2 hover:bg-paper-3 text-ink font-semibold text-sm border border-rule transition-colors cursor-pointer"
        >
          На главную
        </Link>
      </main>
    );
  }

  return (
    <main className="min-h-dvh pb-14 pt-4 px-4 sm:px-6 max-w-lg mx-auto flex flex-col justify-between">
      <div>
        {/* Шапка гостевой страницы */}
        <header className="flex items-center justify-between pb-4 mb-5 border-b border-rule">
          <div className="flex items-center gap-3">
            <Disc3 className="w-6 h-6 text-accent animate-vinyl-spin shrink-0" />
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-extrabold text-ink">DJ Room</h1>
                <span className="font-mono font-bold text-accent bg-paper-2 border border-rule px-2 py-0.5 rounded-md text-xs tabular-nums">
                  #{room.code}
                </span>
              </div>
              <div className="text-xs text-success font-medium">
                DJ принимает заказы
              </div>
            </div>
          </div>

          <Link
            to="/"
            className="text-xs text-muted hover:text-ink transition-colors py-1.5 px-3 rounded-[var(--radius-control)] bg-paper-2 border border-rule"
          >
            Выход
          </Link>
        </header>

        {/* Уведомление об успешной отправке */}
        {successMessage && (
          <div className="mb-5 p-4 rounded-card bg-success-bg border border-success-rule text-ink flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-success shrink-0 mt-0.5" />
            <div>
              <div className="font-bold text-sm text-success">
                Трек отправлен диджею
              </div>
              <div className="text-xs text-ink-2 mt-0.5 leading-relaxed">
                Диджей увидит вашу заявку у себя в очереди треков.
              </div>
            </div>
          </div>
        )}

        {/* Ошибка отправки */}
        {submitError && (
          <div className="mb-5 p-4 rounded-card bg-error-bg border border-error-rule text-error flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-error shrink-0 mt-0.5" />
            <div className="text-sm">{submitError}</div>
          </div>
        )}

        {/* Форма заказа песни */}
        <section className="bg-paper-2 border border-rule rounded-card p-5 sm:p-6 mb-6">
          <div className="mb-4">
            <h2 className="text-xl font-extrabold text-ink">Заказать песню</h2>
            <p className="text-sm text-muted mt-0.5">
              Напишите название трека или исполнителя
            </p>
          </div>

          {/* Быстрые теги настроения */}
          <div className="mb-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-muted">
                Быстрый акцент (необязательно)
              </span>
              {selectedVibeTag && (
                <button
                  type="button"
                  onClick={() => setSelectedVibeTag(null)}
                  className="text-xs text-muted hover:text-ink underline cursor-pointer"
                >
                  Сбросить
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {VIBE_SUGGESTIONS.map((v) => {
                const IconComponent = v.icon;
                const isSelected = selectedVibeTag === v.tag;
                return (
                  <button
                    key={v.label}
                    type="button"
                    onClick={() => handleVibeTagClick(v.tag)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[var(--radius-control)] text-xs transition-colors transition-transform cursor-pointer ${
                      isSelected
                        ? 'bg-accent text-accent-ink font-bold border border-accent'
                        : 'bg-paper-3 hover:bg-paper active:scale-[0.97] border border-rule text-ink-2 hover:text-ink'
                    }`}
                  >
                    <IconComponent
                      className={`w-3.5 h-3.5 ${isSelected ? 'text-accent-ink' : 'text-muted'}`}
                    />
                    <span>{v.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            {/* Поле названия трека */}
            <div>
              <label
                htmlFor="song-text"
                className="block text-sm font-semibold text-ink-2 mb-1.5"
              >
                Песня или артист <span className="text-accent">*</span>
              </label>
              <div className="relative">
                <input
                  id="song-text"
                  type="text"
                  required
                  autoFocus
                  placeholder="Например: Daft Punk - One More Time"
                  value={songText}
                  onChange={(e) => setSongText(e.target.value)}
                  className="w-full bg-paper border border-rule focus:border-accent rounded-[var(--radius-control)] px-4 py-3 pl-10 text-ink placeholder:text-muted/60 transition-colors text-sm"
                />
                <Music className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            {/* Имя гостя */}
            <div>
              <label
                htmlFor="guest-name"
                className="block text-sm font-semibold text-ink-2 mb-1.5"
              >
                Ваше имя <span className="text-muted font-normal">(по желанию)</span>
              </label>
              <div className="relative">
                <input
                  id="guest-name"
                  type="text"
                  maxLength={50}
                  placeholder="Как к вам обращаться?"
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  className="w-full bg-paper border border-rule focus:border-accent rounded-[var(--radius-control)] px-4 py-3 pl-10 text-ink placeholder:text-muted/60 transition-colors text-sm"
                />
                <User className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            {/* Кнопка отправки */}
            <button
              type="submit"
              disabled={submitting || !songText.trim()}
              className="w-full mt-2 py-3.5 px-4 rounded-[var(--radius-control)] bg-accent hover:bg-accent-hover active:scale-[0.98] font-bold text-accent-ink text-sm whitespace-nowrap transition-colors transition-transform flex items-center justify-center gap-2 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin stroke-[2.5]" />
                  <span>Отправляем трек</span>
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  <span>Отправить диджею</span>
                </>
              )}
            </button>
          </form>
        </section>

        {/* История заказов текущего гостя */}
        {mySentRequests.length > 0 && (
          <section className="flex flex-col gap-2.5">
            <h3 className="text-sm font-semibold text-ink-2 px-1">
              Ваши отправленные заявки ({mySentRequests.length})
            </h3>
            <div className="flex flex-col gap-2">
              {mySentRequests.map((req) => {
                const isPlayed = req.status === 'played';
                const isRejected = req.status === 'rejected';

                return (
                  <div
                    key={req.id}
                    className={`p-3.5 rounded-[var(--radius-control)] border flex items-center justify-between gap-3 text-xs transition-colors ${
                      isPlayed
                        ? 'bg-success-bg/50 border-success-rule'
                        : isRejected
                          ? 'bg-error-bg/40 border-error-rule opacity-75'
                          : 'bg-paper-2 border-rule'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 truncate">
                      <Music
                        className={`w-3.5 h-3.5 shrink-0 ${
                          isPlayed
                            ? 'text-success'
                            : isRejected
                              ? 'text-error'
                              : 'text-accent'
                        }`}
                      />
                      <span
                        className={`font-medium truncate ${
                          isPlayed
                            ? 'text-ink'
                            : isRejected
                              ? 'text-muted line-through'
                              : 'text-ink-2'
                        }`}
                      >
                        {req.song_text}
                      </span>
                    </div>

                    {isPlayed ? (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-success bg-success-bg border border-success-rule px-2.5 py-0.5 rounded-pill shrink-0">
                        <CheckCircle2 className="w-3 h-3" />
                        Сыграно
                      </span>
                    ) : isRejected ? (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-error bg-error-bg border border-error-rule px-2.5 py-0.5 rounded-pill shrink-0">
                        <AlertCircle className="w-3 h-3" />
                        Отклонено
                      </span>
                    ) : (
                      <span className="inline-flex items-center text-xs font-medium text-accent bg-paper-3 border border-rule px-2.5 py-0.5 rounded-pill shrink-0">
                        В очереди
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>

      <footer className="text-center text-xs text-muted py-3">
        DJ Request
      </footer>
    </main>
  );
};
