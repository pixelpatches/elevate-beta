import { addons } from 'storybook/manager-api'
import { elevateTheme } from './theme'

addons.setConfig({ theme: elevateTheme })
