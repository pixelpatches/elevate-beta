export { api, unwrap, ApiError, type Schemas } from './client'
export { householdQuery, markSetupDone, type Household } from './household'
export { markFirstWinSeen, monthQuery, type Home, type HomeCard, type Month, type MonthItem } from './home'
export {
  accountsQuery,
  createAccount,
  createBill,
  createHousehold,
  previewBill,
  renameAccount,
  undoBill,
  type Account,
  type BillPreview,
  type NewBill,
} from './setup'
export {
  createIncomeSource,
  entryPreviewQuery,
  entryQuery,
  homeQuery,
  incomeSourcesQuery,
  moneyKeys,
  pickListQuery,
  restoreEntry,
  saveEntry,
  suggestSplit,
  undoEntry,
  type Allocation,
  type Entry,
  type EntryDetails,
  type EntryKind,
  type EntryPreview,
  type IncomeSource,
  type NewEntry,
  type PickTarget,
  type PreviewTarget,
  type Suggestion,
} from './entries'
export {
  accountQuery,
  adjustAccount,
  adjustAccounts,
  adjustmentPreviewQuery,
  balancesPreviewQuery,
  markNotYetPaid,
  markPaid,
  restoreAdjustment,
  restorePayment,
  undoAdjustment,
  undoAdjustments,
  undoPayment,
  type AccountDetails,
  type AccountGap,
  type StatedBalance,
  type AccountRow,
  type AccountTarget,
  type PaidQuestion,
  type Payment,
} from './accounts'
export { coverMonth, coverPreviewQuery, coverQuery, type CoverAccount, type CoverOffer, type CoverPreview, type CoverTarget } from './cover'
export { insightsQuery, setPaceThrough, type DepositPeriod, type Insights, type InsightsFilters } from './insights'
export { demoLook, demoPreview, demoPropose, type DemoLooked, type DemoMove, type DemoProposal } from './demo'
export { targetQuery, type HistoryEntry, type Slice, type TargetDetails, type TargetProgress, type TargetView } from './targets'
