import React, { useState } from 'react';
import type { SongRequest, RequestStatus } from '../types';
import { Check, X, User, Clock, RotateCcw, Disc } from 'lucide-react';
import { formatTimeAgo } from '../utils/helpers';

interface RequestCardProps {
  request: SongRequest;
  onUpdateStatus: (id: number, status: RequestStatus) => Promise<void>;
  isNew?: boolean;
  index?: number;
}

export const RequestCard: React.FC<RequestCardProps> = ({
  request,
  onUpdateStatus,
  isNew = false,
  index,
}) => {
  const [loadingAction, setLoadingAction] = useState<RequestStatus | null>(null);

  const handleAction = async (status: RequestStatus) => {
    if (loadingAction) return;
    setLoadingAction(status);
    try {
      await onUpdateStatus(request.id, status);
    } finally {
      setLoadingAction(null);
    }
  };

  const isPending = request.status === 'pending';
  const isPlayed = request.status === 'played';
  const isRejected = request.status === 'rejected';

  return (
    <article
      className={`request-enter relative group rounded-card p-4 sm:p-5 border transition-colors duration-150 ${
        isNew
          ? 'bg-paper-3 border-accent'
          : isPending
          ? 'bg-paper-2 border-rule hover:border-rule-2'
          : isPlayed
          ? 'bg-paper-2/60 border-success-rule/60 opacity-75 hover:opacity-95'
          : 'bg-paper-2/40 border-rule/60 opacity-60 hover:opacity-85'
      }`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        {/* Инфо-блок трека */}
        <div className="flex items-start gap-3.5 min-w-0">
          {/* Индикатор номера / статуса */}
          <div
            className={`w-10 h-10 rounded-[var(--radius-control)] shrink-0 flex items-center justify-center font-mono text-xs font-bold transition-colors ${
              isPending
                ? 'bg-paper-3 text-accent border border-rule'
                : isPlayed
                ? 'bg-success-bg text-success border border-success-rule'
                : 'bg-paper-3 text-muted border border-rule'
            }`}
          >
            {isPending ? (
              typeof index === 'number' ? (
                <span className="tabular-nums">#{String(index + 1).padStart(2, '0')}</span>
              ) : (
                <Disc className="w-5 h-5 text-accent group-hover:rotate-45 transition-transform duration-200" />
              )
            ) : isPlayed ? (
              <Check className="w-5 h-5 text-success stroke-[2.5]" />
            ) : (
              <X className="w-5 h-5 text-error stroke-[2.5]" />
            )}
          </div>

          <div className="flex-1 min-w-0">
            {/* Мета-информация (Гость, время, статус) */}
            <div className="flex items-center gap-2 mb-1.5 flex-wrap">
              {isNew && (
                <span className="inline-flex items-center text-xs font-semibold text-accent-ink bg-accent px-2 py-0.5 rounded-[var(--radius-control)]">
                  Новый
                </span>
              )}

              <span className="inline-flex items-center gap-1 text-xs text-muted bg-paper-3 border border-rule px-2 py-0.5 rounded-md tabular-nums">
                <Clock className="w-3 h-3 text-muted" />
                {formatTimeAgo(request.created_at)}
              </span>

              {request.guest_name ? (
                <span className="inline-flex items-center gap-1 text-xs text-ink-2 bg-paper-3 border border-rule px-2 py-0.5 rounded-md font-medium">
                  <User className="w-3 h-3 text-accent" />
                  {request.guest_name}
                </span>
              ) : (
                <span className="text-xs text-muted bg-paper-3 px-2 py-0.5 rounded-md">
                  Гость
                </span>
              )}

              {isPlayed && (
                <span className="inline-flex items-center text-xs text-success bg-success-bg border border-success-rule px-2 py-0.5 rounded-md font-medium">
                  Сыграно
                </span>
              )}
              {isRejected && (
                <span className="inline-flex items-center text-xs text-error bg-error-bg border border-error-rule px-2 py-0.5 rounded-md font-medium">
                  Отклонено
                </span>
              )}
            </div>

            {/* Название трека */}
            <h4 className="text-lg sm:text-xl font-bold tracking-tight text-ink break-words select-text leading-snug">
              {request.song_text}
            </h4>
          </div>
        </div>

        {/* Кнопки управления диджея */}
        <div className="flex items-center gap-2.5 self-end sm:self-center shrink-0">
          {isPending ? (
            <>
              <button
                type="button"
                disabled={Boolean(loadingAction)}
                onClick={() => handleAction('played')}
                title="Отметить как сыгранный"
                className="flex items-center gap-2 px-4 py-2.5 rounded-[var(--radius-control)] bg-success-bg hover:bg-success text-success hover:text-accent-ink font-semibold text-sm border border-success-rule hover:border-success active:scale-[0.98] transition-colors transition-transform duration-150 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <Check className="w-4 h-4 stroke-[2.5]" />
                <span>Сыграть</span>
              </button>

              <button
                type="button"
                disabled={Boolean(loadingAction)}
                onClick={() => handleAction('rejected')}
                title="Отклонить трек"
                className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-[var(--radius-control)] bg-paper-3 hover:bg-error-bg text-ink-2 hover:text-error font-medium text-sm border border-rule hover:border-error-rule active:scale-[0.98] transition-colors transition-transform duration-150 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <X className="w-4 h-4 stroke-[2.5]" />
                <span className="hidden sm:inline">Снять</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              disabled={Boolean(loadingAction)}
              onClick={() => handleAction('pending')}
              title="Вернуть обратно в очередь"
              className="flex items-center gap-1.5 px-3 py-2 rounded-[var(--radius-control)] bg-paper-3 hover:bg-paper text-ink-2 text-sm font-medium border border-rule hover:border-rule-2 active:scale-[0.98] transition-colors transition-transform duration-150 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <RotateCcw className="w-3.5 h-3.5 text-muted" />
              <span>Вернуть в очередь</span>
            </button>
          )}
        </div>
      </div>
    </article>
  );
};
