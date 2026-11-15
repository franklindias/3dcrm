"use client"

import { useEffect } from "react"
import { useNavigate } from "react-router"
import { bindSpaNavigate } from "@/lib/nav"

export function SpaNavBind() {
  const navigate = useNavigate()
  useEffect(() => {
    bindSpaNavigate((to, options) => {
      navigate(to, { replace: options?.replace ?? false })
    })
    return () => bindSpaNavigate(null)
  }, [navigate])
  return null
}