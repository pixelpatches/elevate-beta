import type { Meta, StoryObj } from '@storybook/react-vite'
import { fn } from 'storybook/test'
import { HistoryRow } from '../../components/HistoryRow/HistoryRow'
import { IconTile } from '../../components/IconTile/IconTile'
import { NoteCard } from '../../components/NoteCard/NoteCard'
import { PageHeading } from '../../components/PageHeading/PageHeading'
import { PasswordField } from '../../components/PasswordField/PasswordField'
import { TextField } from '../../components/TextField/TextField'
import { Button } from '../../primitives/Button/Button'
import { IconButton } from '../../primitives/IconButton/IconButton'
import { Logo } from '../../primitives/Logo/Logo'
import { CtaFooter } from '../CtaFooter/CtaFooter'
import { Screen } from './Screen'

const meta = {
  title: 'Patterns/Screen',
  component: Screen,
  tags: ['beta'],
  parameters: { layout: 'fullscreen' },
  globals: { viewport: { value: 'phone' } },
  args: { children: null },
} satisfies Meta<typeof Screen>

export default meta
type Story = StoryObj<typeof meta>

/** Board P3SignIn, built from DS pieces (fake data). */
export const SignIn: Story = {
  render: () => (
    <Screen
      footer={
        <CtaFooter hint="You stay signed in on this phone until you sign out.">
          <div className="flex w-full flex-col items-center gap-1">
            <Button fullWidth onClick={fn()}>
              Sign in
            </Button>
            <Button variant="text">Forgot password?</Button>
          </div>
        </CtaFooter>
      }
    >
      <Logo />
      <PageHeading className="mt-10" title="Hey, you made it." description="Sign in with your household login." />
      <TextField className="mt-7" label="Email" type="email" defaultValue="household@example.com" />
      <PasswordField className="mt-4" label="Password" defaultValue="correct horse" />
    </Screen>
  ),
}

/** Target details: the page scrolls, its buttons stay. Scroll it. */
export const StickyFooter: Story = {
  render: () => (
    <Screen
      stickyFooter
      topLeft={<IconButton icon="back" label="Back" />}
      footer={
        <CtaFooter className="pt-2" secondary={<Button variant="secondary" fullWidth>Deduct</Button>}>
          <Button icon="plus" fullWidth>
            Add funds
          </Button>
        </CtaFooter>
      }
    >
      <PageHeading className="mt-5" title="Car insurance" description="Repeats monthly" />
      <div className="mt-6 flex flex-col gap-1">
        {Array.from({ length: 14 }, (_, i) => (
          <HistoryRow key={i} icon="plus" title="Paycheck" meta={`Dec ${20 - i}`} amount="+$10.00" />
        ))}
      </div>
    </Screen>
  ),
}

/** Board P3ResetSent. */
export const CheckYourInbox: Story = {
  render: () => (
    <Screen
      topLeft={<IconButton icon="back" label="Back to sign in" />}
      footer={
        <CtaFooter>
          <div className="flex w-full flex-col gap-3">
            <Button variant="secondary" fullWidth>
              Send it again
            </Button>
            <Button fullWidth>Back to sign in</Button>
          </div>
        </CtaFooter>
      }
    >
      <IconTile icon="mail" className="mt-12" />
      <PageHeading
        className="mt-6"
        eyebrow="Reset password"
        title="Check your inbox"
        description="We sent a reset link to household@example.com. Open it on this phone and you will land back here to pick a new password."
      />
      <NoteCard className="mt-6" title="Nothing yet?">
        It can take a minute. Peek in spam, or send it again. Each link works once, for 1 hour.
      </NoteCard>
    </Screen>
  ),
}
