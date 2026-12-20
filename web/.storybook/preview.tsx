import type { Preview } from '@storybook/react-vite'
import '../src/index.css'
import { elevateTheme } from './theme'

const preview: Preview = {
  parameters: {
    layout: 'centered',
    // Accessibility: axe runs on every story. 'error' fails the a11y test run.
    a11y: { test: 'error' },
    // Phone-first: the default viewport is the size the mocks use.
    viewport: {
      options: {
        phone: { name: 'Phone (390 x 844)', styles: { width: '390px', height: '844px' }, type: 'mobile' },
        small: { name: 'Small phone (360 x 740)', styles: { width: '360px', height: '740px' }, type: 'mobile' },
      },
    },
    docs: { codePanel: true, theme: elevateTheme },
  },
  initialGlobals: { backgrounds: { disable: true } },
  tags: ['autodocs'],
}

export default preview
