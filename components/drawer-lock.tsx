"use client"

import { createContext, useCallback, useContext, useEffect, useState } from "react"

const HoldContext = createContext<(() => () => void) | null>(null)
const LockedContext = createContext(false)

export function DrawerLockProvider({ children }: { children: React.ReactNode }) {
  const [holds, setHolds] = useState(0)
  const hold = useCallback(() => {
    setHolds((count) => count + 1)
    return () => setHolds((count) => count - 1)
  }, [])

  return (
    <HoldContext.Provider value={hold}>
      <LockedContext.Provider value={holds > 0}>{children}</LockedContext.Provider>
    </HoldContext.Provider>
  )
}

export function useDrawerLocked(): boolean {
  return useContext(LockedContext)
}

export function useHoldDrawerLock() {
  const hold = useContext(HoldContext)
  useEffect(() => {
    if (!hold) return
    return hold()
  }, [hold])
}

export function InertWhenDrawer({
  children,
  className,
}: {
  children: React.ReactNode
  className?: string
}) {
  const locked = useDrawerLocked()
  return (
    <div className={className} inert={locked ? true : undefined}>
      {children}
    </div>
  )
}
