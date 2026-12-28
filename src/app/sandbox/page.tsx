import type { Metadata } from "next"
import Nav from "@/components/nav/nav"
import SandboxSetup from "@/components/sandbox/sandboxSetup"
import ConfigContextProvider from "@/context/config"

export const metadata: Metadata = {
    title: "Sandbox Setup - MESO Chess",
    description: "Set up any chess position one piece at a time, then open it in the sandbox to analyze moves without a PGN.",
}

export default function SandboxPage() {
    return (
        <ConfigContextProvider>
            <header>
                <Nav />
            </header>
            <main className="flex-1 min-w-0 w-full h-full overflow-y-auto p-3 vertical:p-6">
                <SandboxSetup />
            </main>
        </ConfigContextProvider>
    )
}
