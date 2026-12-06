import {AuthGate} from "@/components/auth/auth-gate";
export default function WorkspaceLayout({children}:{children:React.ReactNode}){return <AuthGate>{children}</AuthGate>;}