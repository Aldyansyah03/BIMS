import { createContext, useState, useEffect, useCallback } from 'react'

export const LanguageContext = createContext({
  lang: 'id',
  setLang: () => {},
})

const STORAGE_KEY = 'bims_lang'

export function LanguageProvider({ children }) {
  const [lang, setLangState] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY)
      return saved === 'en' || saved === 'id' ? saved : 'id'
    } catch {
      return 'id'
    }
  })

  const setLang = useCallback((nextLang) => {
    const normalized = nextLang === 'en' ? 'en' : 'id'
    setLangState(normalized)
    try {
      localStorage.setItem(STORAGE_KEY, normalized)
    } catch {
      // ignore storage quota errors
    }
  }, [])

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang
    }
  }, [lang])

  return (
    <LanguageContext.Provider value={{ lang, setLang }}>
      {children}
    </LanguageContext.Provider>
  )
}
