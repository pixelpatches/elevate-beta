import type { Meta, StoryObj } from '@storybook/react-vite'
import { StepDots } from './StepDots'

const meta = {
  title: 'Components/StepDots',
  component: StepDots,
  tags: ['beta'],
  args: { step: 1, total: 4 },
  argTypes: { step: { control: { type: 'range', min: 1, max: 6 } } },
} satisfies Meta<typeof StepDots>

export default meta
type Story = StoryObj<typeof meta>

export const FirstStep: Story = {}
export const LastStep: Story = { args: { step: 4 } }
