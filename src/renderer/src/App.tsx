import { SettingsProvider } from '@/lib/settings'
import { ToastProvider } from '@/lib/toast'
import { Shell } from '@/shell/Shell'

export default function App() {
  return (
    <ToastProvider>
      <SettingsProvider>
        <Shell />
      </SettingsProvider>
    </ToastProvider>
  )
}
