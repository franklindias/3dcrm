import { Navigate } from "react-router"

export default function Page() {
  return <Navigate replace to="/pedidos?novo=1" />
}