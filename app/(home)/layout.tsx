import React from 'react'
import { SessionProvider } from "@/frontend/components/auth/SessionProvider"

// Do NOT call getServerSession() in the public (home) layout:
// reading cookies/headers here disables ISR caching and forces Cache-Control: private, no-store on /.
// NextAuth SessionProvider fetches /api/auth/session client-side automatically.
export default function HomeGroupLayout({ children }: { children: React.ReactNode }) {
    return (
        <SessionProvider>
            {children}
        </SessionProvider>
    )
}
