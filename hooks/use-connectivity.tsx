'use client'

import React, { createContext, useContext, useState, useEffect } from 'react'

interface ConnectivityContextType {
  lowBandwidth: boolean
  setLowBandwidth: (value: boolean) => void
}

const ConnectivityContext = createContext<ConnectivityContextType | undefined>(undefined)

export function ConnectivityProvider({ children }: { children: React.ReactNode }) {
  const [lowBandwidth, setLowBandwidth] = useState(false)

  // Persist preference
  useEffect(() => {
    const saved = localStorage.getItem('lowBandwidth') === 'true'
    setLowBandwidth(saved)
  }, [])

  const handleSetLowBandwidth = (value: boolean) => {
    setLowBandwidth(value)
    localStorage.setItem('lowBandwidth', String(value))
    if (value) {
      document.documentElement.classList.add('low-bandwidth')
    } else {
      document.documentElement.classList.remove('low-bandwidth')
    }
  }

  return (
    <ConnectivityContext.Provider value={{ lowBandwidth, setLowBandwidth: handleSetLowBandwidth }}>
      {children}
    </ConnectivityContext.Provider>
  )
}

export const useConnectivity = () => {
  const context = useContext(ConnectivityContext)
  if (!context) throw new Error('useConnectivity must be used within ConnectivityProvider')
  return context
}
