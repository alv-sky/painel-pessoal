import type { MainContext } from '../context'
import type { ApiHandlers } from '../types'
import { appHandlers } from './app'
import { categoryHandlers } from './categories'
import { dataHandlers } from './data'
import { financeHandlers } from './finance'
import { savingsHandlers } from './savings'
import { settingsHandlers } from './settings'
import { siteHandlers } from './sites'
import { webHandlers } from './web'

export function createHandlers(ctx: MainContext): ApiHandlers {
  return {
    finance: financeHandlers(ctx),
    categories: categoryHandlers(ctx),
    savings: savingsHandlers(ctx),
    sites: siteHandlers(ctx),
    settings: settingsHandlers(ctx),
    data: dataHandlers(ctx),
    app: appHandlers(ctx),
    web: webHandlers(ctx),
  }
}
