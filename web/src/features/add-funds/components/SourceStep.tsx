import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import {
  BottomSheet,
  Button,
  Chip,
  CtaFooter,
  InlineMessage,
  PagedForm,
  Skeleton,
  SkeletonGroup,
  TextField,
  useDelayedFlag,
} from '@/ds'
import { createIncomeSource, incomeSourcesQuery } from '@/lib/api'
import { formatCents } from '@/lib/money'
import { useOnline } from '@/lib/online'
import { copy } from '../copy'
import { useSources } from '../hooks/useAddFunds'
import { OfflineNote } from './OfflineNote'

type Props = {
  amountCents: number
  sourceId: string | null
  note: string
  onSourceChange: (id: string | null, name: string) => void
  onNoteChange: (note: string) => void
  onBack: () => void
  onNext: () => void
  onClose: () => void
}

/** Step 2: "Where did it come from?" Saved sources as chips, none pre-selected (signed off), optional note. */
export function SourceStep({ amountCents, sourceId, note, onSourceChange, onNoteChange, onBack, onNext, onClose }: Props) {
  const sources = useSources()
  const online = useOnline()
  const showSkeleton = useDelayedFlag(online && sources.isPending, 300)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [name, setName] = useState('')
  const qc = useQueryClient()
  const create = useMutation({
    mutationFn: (n: string) => createIncomeSource(n),
    onSuccess: async (s) => {
      await qc.invalidateQueries({ queryKey: incomeSourcesQuery.queryKey })
      if (s.id && s.name) onSourceChange(s.id, s.name)
      setSheetOpen(false)
      setName('')
    },
  })

  return (
    <PagedForm
      step={2}
      total={copy.steps}
      eyebrow={copy.flow}
      amount={formatCents(amountCents)}
      title={copy.source.title}
      onBack={onBack}
      onClose={onClose}
      footer={
        <CtaFooter>
          <Button fullWidth blockedReason={sourceId ? undefined : copy.source.blocked} onClick={onNext}>
            Next
          </Button>
        </CtaFooter>
      }
    >
      <OfflineNote />
      {sources.isError ? (
        <InlineMessage
          title={copy.source.loadFailed}
          action={{ label: copy.retry, onClick: () => void sources.refetch(), icon: 'refresh', pending: sources.isFetching }}
        >
          {sources.error.message}
        </InlineMessage>
      ) : sources.isPending ? (
        showSkeleton ? (
          <SkeletonGroup label="Loading your sources" className="flex flex-wrap gap-2">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} shape="pill" className="w-24" />
            ))}
          </SkeletonGroup>
        ) : null
      ) : (
        <div className="flex flex-wrap gap-2">
          {sources.data.flatMap((s) =>
            !s.id || !s.name
              ? []
              : [
                  <Chip key={s.id} selected={sourceId === s.id} onClick={() => onSourceChange(sourceId === s.id ? null : (s.id ?? null), s.name ?? '')}>
                    {s.name}
                  </Chip>,
                ],
          )}
          <Chip add onClick={() => setSheetOpen(true)}>{copy.source.newSource}</Chip>
        </div>
      )}

      <TextField
        className="mt-8"
        label={copy.source.noteLabel}
        optional
        value={note}
        maxLength={280}
        onChange={(e) => onNoteChange(e.target.value)}
      />

      <BottomSheet open={sheetOpen} onClose={() => setSheetOpen(false)} title={copy.source.sheetTitle}>
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault()
            if (online && name.trim()) create.mutate(name.trim())
          }}
        >
          <TextField label={copy.source.sheetLabel} value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
          {create.isError ? <InlineMessage title={create.error.message} /> : null}
          <Button
            type="submit"
            fullWidth
            pending={create.isPending}
            pendingLabel={copy.source.sheetSaving}
            blockedReason={!online ? copy.offline.source : name.trim() ? undefined : copy.source.sheetBlocked}
          >
            {copy.source.sheetSave}
          </Button>
        </form>
      </BottomSheet>
    </PagedForm>
  )
}
