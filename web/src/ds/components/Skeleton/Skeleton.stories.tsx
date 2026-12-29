import type { Meta, StoryObj } from '@storybook/react-vite'
import { Skeleton, SkeletonGroup } from './Skeleton'

const meta = {
  title: 'Components/Skeleton',
  component: Skeleton,
  tags: ['beta'],
  args: { shape: 'line', className: 'h-4 w-48' },
} satisfies Meta<typeof Skeleton>

export default meta
type Story = StoryObj<typeof meta>

export const Line: Story = {}
export const Pill: Story = { args: { shape: 'pill', className: 'w-56' } }
export const Circle: Story = { args: { shape: 'circle' } }

/** A target card while loading: the real card frame, bones inside. */
export const TargetCard: Story = {
  render: () => (
    <SkeletonGroup label="Loading your targets" className="w-82">
      <div className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4">
        <div className="flex justify-between">
          <Skeleton className="w-30" />
          <Skeleton className="w-20" />
        </div>
        <Skeleton shape="block" className="h-3 w-full" />
        <Skeleton className="h-3 w-36" />
      </div>
    </SkeletonGroup>
  ),
}

/** The shelf: thin rows with ragged widths so it reads as text. */
export const ShelfRows: Story = {
  render: () => (
    <SkeletonGroup label="Loading the shelf" className="flex w-88 flex-col gap-4">
      {['w-24', 'w-28', 'w-32', 'w-26'].map((w) => (
        <div key={w} className="flex flex-col gap-2">
          <div className="flex justify-between">
            <Skeleton className={w} />
            <Skeleton className="w-18" />
          </div>
          <Skeleton shape="block" className="h-1 w-full rounded-full" />
        </div>
      ))}
    </SkeletonGroup>
  ),
}
