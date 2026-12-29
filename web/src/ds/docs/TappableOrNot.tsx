import { useState } from 'react'
import { ActionRow } from '../components/ActionRow/ActionRow'
import { Chip } from '../components/Chip/Chip'
import { DashedButton } from '../components/DashedButton/DashedButton'
import { ListRow } from '../components/ListRow/ListRow'
import { NoteCard } from '../components/NoteCard/NoteCard'
import { RadioCardGroup } from '../components/RadioCardGroup/RadioCardGroup'
import { SummaryBox } from '../components/SummaryBox/SummaryBox'

/** The side-by-side on the "Tappable or not" page, built from the real pieces. */
export function TappableOrNot() {
  const [account, setAccount] = useState<string | null>(null)
  return (
    <div className="grid grid-cols-1 gap-6 rounded-lg bg-background p-5 font-sans text-foreground sm:grid-cols-2">
      <section className="flex flex-col gap-3">
        <h3 className="m-0 text-control font-semibold">Information</h3>
        <ListRow icon="wallet" title="Checking" meta="2 targets" />
        <SummaryBox rows={[{ label: 'From', value: 'Paycheck' }]} />
        <NoteCard title="Nothing yet?">It can take a minute.</NoteCard>
      </section>
      <section className="flex flex-col gap-3">
        <h3 className="m-0 text-control font-semibold">Tappable</h3>
        <ActionRow title="Already set some aside?" meta="Optional." value="$0" valueIsEmpty />
        <RadioCardGroup label="Account" value={account} onValueChange={setAccount} options={[{ value: 'a', label: 'Checking', meta: '2 targets' }]} />
        <div className="flex flex-wrap gap-2">
          <Chip>Paycheck</Chip>
          <Chip add>New source</Chip>
        </div>
        <DashedButton>Add another account</DashedButton>
      </section>
    </div>
  )
}
