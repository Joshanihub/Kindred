'use client'

import React, { createContext, useContext, useEffect, useSyncExternalStore } from 'react'

interface ConnectivityContextType {
  lowBandwidth: boolean
  setLowBandwidth: (value: boolean) => void
}

const ConnectivityContext = createContext<ConnectivityContextType | undefined>(undefined)
const LOW_BANDWIDTH_EVENT = 'accord:low-bandwidth-change'
let inMemoryPreference: boolean | undefined

function subscribeToLowBandwidth(onStoreChange: () => void) {
  window.addEventListener('storage', onStoreChange)
  window.addEventListener(LOW_BANDWIDTH_EVENT, onStoreChange)
  return () => {
    window.removeEventListener('storage', onStoreChange)
    window.removeEventListener(LOW_BANDWIDTH_EVENT, onStoreChange)
  }
}

function getLowBandwidthSnapshot() {
  const saved = localStorage.getItem('lowBandwidth')
  return saved === null ? inMemoryPreference ?? false : saved === 'true'
}

function getServerLowBandwidthSnapshot() {
  return false
}

export function ConnectivityProvider({ children }: { children: React.ReactNode }) {
  const lowBandwidth = useSyncExternalStore(
    subscribeToLowBandwidth,
    getLowBandwidthSnapshot,
    getServerLowBandwidthSnapshot,
  )

  useEffect(() => {
    document.documentElement.classList.toggle('low-bandwidth', lowBandwidth)
  }, [lowBandwidth])

  const handleSetLowBandwidth = (value: boolean) => {
    inMemoryPreference = value
    localStorage.setItem('lowBandwidth', String(value))
    window.dispatchEvent(new Event(LOW_BANDWIDTH_EVENT))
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
