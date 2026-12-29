import type { StorybookConfig } from '@storybook/react-vite'
import remarkGfm from 'remark-gfm'

// Storybook is the Elevate design system site (ADR 0009). It reuses the app's
// vite.config.ts, so Tailwind, the theme and the "@/" alias work the same here.
const config: StorybookConfig = {
  framework: '@storybook/react-vite',
  stories: ['../src/ds/**/*.mdx', '../src/ds/**/*.stories.@(ts|tsx)'],
  addons: [
    {
      // Docs pages (MDX) + props tables from TypeScript. remark-gfm adds tables.
      name: '@storybook/addon-docs',
      options: { mdxPluginOptions: { mdxCompileOptions: { remarkPlugins: [remarkGfm] } } },
    },
    '@storybook/addon-a11y', // axe checks on every story, WCAG 2.2 AA
    '@storybook/addon-mcp', // lets AI agents read components and docs (/mcp)
  ],
  // tokens.json and llms.txt are served at the site root for agents.
  staticDirs: [{ from: '../ds-site', to: '/' }],
  // Sidebar order: guidance first, then the pieces, then how the DS is run.
  storySorts: [
    {
      order: [
        'Getting started',
        'Working with Storybook',
        'Foundations',
        ['Principles', 'Colors', 'Type', 'Tappable or not', 'Layout and touch', 'Motion', 'Accessibility'],
        'Primitives',
        'Components',
        'Patterns',
        'About',
        ['Governance', 'Changelog'],
      ],
    },
  ],
  core: { disableTelemetry: true },
}

export default config
