import AsyncStorage from '@react-native-async-storage/async-storage'
import { createContext, PropsWithChildren, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { DEFAULT_FIAT, isMarketFiat, type MarketFiat } from '@/features/market/currencies'
import { localeFromTag, translate, type StringKey } from '@/features/i18n/strings'
import type { AppLocale } from '@/utils/format'
import { ACTIVE_CLUSTER } from '@/features/witness/cluster-config'

const STORAGE_KEY = 'testigo.preferences.v1'

interface StoredPreferences {
  fiat?: MarketFiat
  /** null or missing means "follow the device language". */
  locale?: AppLocale | null
  /** Judge mode (devnet only). Missing means on. */
  judgeMode?: boolean
}

export interface Preferences {
  fiat: MarketFiat
  setFiat: (fiat: MarketFiat) => void
  locale: AppLocale
  /** True when the user picked a language instead of following the device. */
  localeIsManual: boolean
  setLocale: (locale: AppLocale | null) => void
  /** Devnet demo helpers: auto-fund, simulated payers and a demo counterparty. Never on mainnet. */
  judgeMode: boolean
  setJudgeMode: (on: boolean) => void
  t: (key: StringKey, params?: Record<string, string | number>) => string
}

function deviceLocale(): AppLocale {
  try {
    return localeFromTag(Intl.DateTimeFormat().resolvedOptions().locale)
  } catch {
    return 'en'
  }
}

const PreferencesContext = createContext<Preferences | null>(null)

export function PreferencesProvider({ children }: PropsWithChildren) {
  const [stored, setStored] = useState<StoredPreferences>({})
  const [device] = useState(deviceLocale)

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (!raw) return
        const parsed: unknown = JSON.parse(raw)
        if (typeof parsed !== 'object' || parsed === null) return
        const value = parsed as Record<string, unknown>
        setStored({
          fiat: isMarketFiat(value.fiat) ? value.fiat : undefined,
          judgeMode: typeof value.judgeMode === 'boolean' ? value.judgeMode : undefined,
          locale: value.locale === 'es' || value.locale === 'en' ? value.locale : null,
        })
      })
      .catch(() => undefined)
  }, [])

  const update = useCallback((patch: StoredPreferences) => {
    setStored((current) => {
      const next = { ...current, ...patch }
      AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch(() => undefined)
      return next
    })
  }, [])

  const value = useMemo<Preferences>(() => {
    const locale = stored.locale ?? device
    return {
      fiat: stored.fiat ?? DEFAULT_FIAT,
      judgeMode: ACTIVE_CLUSTER.isTest && stored.judgeMode !== false,
      locale,
      localeIsManual: Boolean(stored.locale),
      setFiat: (fiat) => update({ fiat }),
      setJudgeMode: (on) => update({ judgeMode: on }),
      setLocale: (next) => update({ locale: next }),
      t: (key, params) => translate(locale, key, params),
    }
  }, [stored, device, update])

  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>
}

export function usePreferences() {
  const value = useContext(PreferencesContext)
  if (!value) throw new Error('usePreferences must be used inside PreferencesProvider')
  return value
}
