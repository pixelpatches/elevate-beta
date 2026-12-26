import { useState } from 'react'
import { AccountRowSheet, AlreadyOutSheet } from '@/features/accounts'
import { EntrySheet } from '@/features/targets'
import { closeMoneySheet, useMoneySheet } from '@/lib/sheets'

/**
 * Shows the sheets several screens open (lib/sheets): an entry, a payment or
 * an adjustment, and "Was it already out when you adjusted?". The last one
 * stays mounted once closed, so the dialog can hand focus back.
 */
export function MoneySheets() {
  const sheet = useMoneySheet()
  const [last, setLast] = useState(sheet)
  if (sheet && sheet !== last) setLast(sheet)
  const shown = sheet ?? last
  if (!shown) return null
  const props = { open: sheet !== null, onClose: closeMoneySheet }
  switch (shown.kind) {
    case 'entry':
      return <EntrySheet key={shown.entry.entryId} entry={shown.entry} {...props} />
    case 'account-row':
      return <AccountRowSheet key={shown.rowId} accountId={shown.accountId} rowId={shown.rowId} {...props} />
    case 'already-out':
      return <AlreadyOutSheet key={shown.targetId} targetId={shown.targetId} name={shown.name} accountName={shown.accountName} adjustedOn={shown.adjustedOn} {...props} />
  }
}
