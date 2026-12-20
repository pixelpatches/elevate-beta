import type { Meta, StoryObj } from '@storybook/react-vite'
import { BlockBar } from './BlockBar'

const meta = {
  title: 'Components/BlockBar',
  component: BlockBar,
  tags: ['beta'],
  args: { blocks: 11, goalCents: 26391, creditedCents: 15000, label: 'T-Mobile', valueText: '$150 of $264 saved' },
  decorators: [(Story) => <div className="w-72">{Story()}</div>],
} satisfies Meta<typeof BlockBar>

export default meta
type Story = StoryObj<typeof meta>

/** Board P3HomeNormal: one block per $25, the current block part-filled. */
export const PartFilled: Story = {}

/** Nothing saved yet. */
export const Empty: Story = { args: { creditedCents: 0, valueText: '$0 of $264 saved' } }

/** A big slice caps at 12 blocks. */
export const Capped: Story = { args: { blocks: 12, goalCents: 78575, creditedCents: 45000, label: 'Mortgage slice 1', valueText: '$450 of $786 saved' } }

/** A small goal is a single block. */
export const OneBlock: Story = { args: { blocks: 1, goalCents: 2000, creditedCents: 500, label: 'Spotify', valueText: '$5 of $20 saved' } }

/** Every block full. */
export const Full: Story = { args: { creditedCents: 26391, valueText: '$264 of $264 saved' } }

/** On a win card the blocks merge into one funded bar. */
export const Funded: Story = { args: { creditedCents: 26391, valueText: '$264 of $264 saved', funded: true } }
