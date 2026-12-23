import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { haptic, Icon, Toast } from '@/ds'
import { moneyKeys, restoreEntry, undoEntry } from '@/lib/api'
import { clearEntryToast, useEntryToast, type EntryToast } from '@/lib/toast'

/**
 * Shows the undo toast after Add funds, Deduct or removing an entry, above the
 * bottom bar. Undo reverses the whole entry (or puts a removed one back); the toast then swaps to a check and
 * "Undone…" for ~2s (signed off, Phase 4). If Undo fails, it says why and
 * keeps nothing half-done (the API refuses an undo that would leave a target
 * below $0).
 */
export function EntryToastHost() {
  const toast = useEntryToast()
  const qc = useQueryClient()
  // Which toast the phase belongs to, so a new toast always starts fresh.
  const [state, setState] = useState<{ toast: EntryToast; phase: 'undone' | 'failed'; message?: string } | null>(null)

  const undo = useMutation({
    mutationFn: (t: EntryToast) => (t.removed ? restoreEntry(t.entryId) : undoEntry(t.entryId)),
    onSuccess: async (_, t) => {
      setState({ toast: t, phase: 'undone' })
      await Promise.all(moneyKeys.map((queryKey) => qc.invalidateQueries({ queryKey })))
    },
    onError: (err, t) => setState({ toast: t, phase: 'failed', message: err.message }),
  })

  if (!toast) return null
  const phase = state?.toast === toast ? state.phase : 'showing'

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-safe pb-safe">
      <div className="pointer-events-auto mx-auto mb-20 max-w-120">
        {phase === 'showing' ? (
          <Toast
            key={toast.entryId}
            message={toast.message}
            detail={toast.detail}
            action={{
              label: undo.isPending ? 'Undoing…' : 'Undo',
              onClick: () => {
                if (undo.isPending) return
                haptic('tick')
                undo.mutate(toast)
              },
            }}
            onTimeout={() => !undo.isPending && clearEntryToast()}
          />
        ) : phase === 'undone' ? (
          <Toast
            key={`${toast.entryId}-undone`}
            message={
              <span className="flex items-start gap-2">
                <Icon name="check" size={16} strokeWidth={3} className="mt-0.5 shrink-0 animate-pop-in motion-reduce:animate-fade-in" />
                <span>{toast.undone.message}</span>
              </span>
            }
            detail={toast.undone.detail}
            duration={2000}
            onTimeout={clearEntryToast}
          />
        ) : (
          <Toast key={`${toast.entryId}-failed`} message="Couldn't undo that." detail={state?.message} duration={6000} onTimeout={clearEntryToast} />
        )}
      </div>
    </div>
  )
}
