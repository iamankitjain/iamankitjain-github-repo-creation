import { ReactNode } from 'react'
import NavBar from './NavBar'

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen bg-gray-950 text-gray-100">
      <NavBar />
      <main className="ml-56 flex-1 p-10 max-w-4xl">{children}</main>
    </div>
  )
}
