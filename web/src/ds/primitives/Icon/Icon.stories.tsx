import type { Meta, StoryObj } from '@storybook/react-vite'
import { Icon, iconNames } from './Icon'

const meta = {
  title: 'Primitives/Icon',
  component: Icon,
  tags: ['beta'],
  args: { name: 'check' },
  argTypes: { name: { control: 'select', options: iconNames } },
} satisfies Meta<typeof Icon>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const AllIcons: Story = {
  render: () => (
    <div className="grid grid-cols-4 gap-4 text-foreground">
      {iconNames.map((n) => (
        <div key={n} className="flex flex-col items-center gap-2 rounded-md border border-border bg-card p-3">
          <Icon name={n} />
          <code className="text-caption text-muted-foreground">{n}</code>
        </div>
      ))}
    </div>
  ),
}
