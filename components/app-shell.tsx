"use client";
import Link from "next/link";
import {usePathname,useRouter} from "next/navigation";
import {BookOpen,BriefcaseBusiness,Bot,Home,Layers3,LogOut,MapPinned,Network,Search,Settings,Users,Bell} from "lucide-react";
import {useAuth} from "@/components/auth/auth-provider";
const items=[
 {href:"/",label:"نمای کلی",icon:Home},{href:"/entities",label:"اشخاص و شرکت‌ها",icon:Users},{href:"/network",label:"شبکه ارتباطات",icon:Network},
 {href:"/map",label:"نقشه جغرافیایی",icon:MapPinned},{href:"/opportunities",label:"بازار و فرصت‌ها",icon:BriefcaseBusiness},{href:"/agents",label:"مرکز Agentها",icon:Bot},{href:"/sectors",label:"حوزه‌های تجاری",icon:Layers3},{href:"/sources",label:"یادداشت‌ها و منابع",icon:BookOpen},{href:"/settings",label:"تنظیمات",icon:Settings},
];
export function AppShell({children}:{children:React.ReactNode}){
 const pathname=usePathname();const router=useRouter();const {user,signOut}=useAuth();const active=items.find((x)=>x.href===pathname||(x.href!=="/"&&pathname.startsWith(x.href+"/")))?.label||"MoneyMap";
 const mobileItems=items.filter((x)=>["/","/entities","/network","/map","/opportunities","/agents"].includes(x.href));
 return <div className="app-shell">
  <aside className="sidebar"><Link href="/" className="brand-lockup"><div className="brand-mark"><Network size={22}/></div><div><div className="brand-name">MoneyMap</div><div className="brand-subtitle">Business Network Intelligence</div></div></Link>
   <div><div className="nav-section-title">فضای کاری</div><nav className="nav-stack">{items.slice(0,5).map((item)=>{const Icon=item.icon;const selected=pathname===item.href||(item.href!=="/"&&pathname.startsWith(item.href+"/"));return <Link key={item.href} href={item.href} className={"nav-link "+(selected?"active":"")}><span className="nav-icon"><Icon size={18}/></span>{item.label}</Link>;})}</nav></div>
   <div><div className="nav-section-title">مدیریت داده</div><nav className="nav-stack">{items.slice(5).map((item)=>{const Icon=item.icon;return <Link key={item.href} href={item.href} className={"nav-link "+(pathname===item.href?"active":"")}><span className="nav-icon"><Icon size={18}/></span>{item.label}</Link>;})}</nav></div>
   <div className="sidebar-bottom"><div className="workspace-chip"><strong>ایران ↔ افغانستان</strong><span>شبکه فرصت‌ها و ارتباطات تجاری</span></div></div>
  </aside>
  <main className="app-main"><header className="topbar"><div className="mobile-brand"><div className="brand-mark"><Network size={18}/></div><span>MoneyMap</span></div><div className="topbar-title">{active}</div>
   <div className="topbar-actions"><button type="button" className="search-shortcut" onClick={()=>router.push("/entities")}><Search size={16}/><span>جست‌وجوی اشخاص و شرکت‌ها</span></button><button type="button" className="icon-button" title="تنظیمات" onClick={()=>router.push("/settings")}><Bell size={17}/></button><div className="avatar" title={user?.email||"کاربر"}>{(user?.email||"م").slice(0,1).toUpperCase()}</div><button type="button" className="icon-button" title="خروج" onClick={()=>signOut()}><LogOut size={16}/></button></div>
  </header><div className="page-content">{children}</div></main>
  <nav className="mobile-nav">{mobileItems.map((item)=>{const Icon=item.icon;const selected=pathname===item.href||(item.href!=="/"&&pathname.startsWith(item.href+"/"));return <Link key={item.href} href={item.href} className={"nav-link "+(selected?"active":"")}><span className="nav-icon"><Icon size={19}/></span><span>{item.label.replace(" و ","/").replace(" جغرافیایی","")}</span></Link>;})}</nav>
 </div>;
}