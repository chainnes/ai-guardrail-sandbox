import { useEffect, useState } from 'react'
import type { ThemePreference } from '../types'

const STORAGE_KEY = 'chainnes-guardrail-theme'

function readStoredTheme(): ThemePreference {
  const stored = localStorage.getItem(STORAGE_KEY)
  if (stored === 'light' || stored === 'night' || stored === 'auto') {
    return stored
  }
  return 'light'
}

function resolveTheme(preference: ThemePreference): 'light' | 'night' {
  if (preference === 'auto') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'night' : 'light'
  }
  return preference
}

export function useTheme() {
  const [preference, setPreference] = useState<ThemePreference>(() =>
    typeof window === 'undefined' ? 'light' : readStoredTheme(),
  )
  const [resolved, setResolved] = useState<'light' | 'night'>(() =>
    typeof window === 'undefined' ? 'light' : resolveTheme(readStoredTheme()),
  )

  useEffect(() => {
    const apply = () => {
      const next = resolveTheme(preference)
      setResolved(next)
      document.documentElement.dataset.theme = next
      document.documentElement.style.colorScheme = next === 'night' ? 'dark' : 'light'
    }

    apply()
    localStorage.setItem(STORAGE_KEY, preference)

    if (preference !== 'auto') return
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = () => apply()
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [preference])

  const cycle = () => {
    setPreference((current) =>
      current === 'light' ? 'auto' : current === 'auto' ? 'night' : 'light',
    )
  }

  return { preference, resolved, cycle }
}
