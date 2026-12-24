import { create } from 'storybook/theming'
import tokens from '../ds-site/tokens.json'

// The Storybook UI and its docs pages wear the Elevate theme. Colors come
// from the same tokens as the app (generated from src/index.css), never typed in here.
const c = (name: keyof typeof tokens.color) => tokens.color[name].$value

export const elevateTheme = create({
    base: 'dark',
    brandTitle: 'Elevate design system',
    brandTarget: '_self',
    fontBase: '"Instrument Sans Variable", system-ui, sans-serif',
    fontCode: 'ui-monospace, SFMono-Regular, Menlo, monospace',
    colorPrimary: c('primary'),
    colorSecondary: c('funded-soft'),
    appBg: c('background'),
    appContentBg: c('background'),
    appPreviewBg: c('background'),
    appBorderColor: c('border'),
    appBorderRadius: 12,
    textColor: c('foreground'),
    textMutedColor: c('muted-foreground'),
    textInverseColor: c('background'),
    barBg: c('card'),
    barTextColor: c('soft-foreground'),
    barSelectedColor: c('foreground'),
    barHoverColor: c('foreground'),
    inputBg: c('card'),
    inputBorder: c('input'),
    inputTextColor: c('foreground'),
    inputBorderRadius: 12,
  })
