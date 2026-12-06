import type {LucideIcon} from "lucide-react";
import {Inbox} from "lucide-react";
export function PageHeader({eyebrow,title,description,actions}:{eyebrow?:string;title:string;description?:string;actions?:React.ReactNode}){
 return <div className="page-header"><div>{eyebrow?<div className="page-eyebrow">{eyebrow}</div>:null}<h1 className="page-title">{title}</h1>{description?<p className="page-description">{description}</p>:null}</div>{actions?<div className="header-actions">{actions}</div>:null}</div>;
}
export function StatCard({icon:Icon,label,value,caption,tone="green"}:{icon:LucideIcon;label:string;value:string|number;caption?:string;tone?:"green"|"blue"|"amber"|"red"}){
 return <div className="stat-card"><div className="stat-top"><span className="stat-label">{label}</span><span className={"stat-icon "+(tone==="green"?"":tone)}><Icon size={18}/></span></div><div className="stat-value">{value}</div>{caption?<div className="stat-caption">{caption}</div>:null}</div>;
}
export function EmptyState({title,description,action,icon:Icon=Inbox}:{title:string;description:string;action?:React.ReactNode;icon?:LucideIcon}){
 return <div className="empty-state"><div className="empty-icon"><Icon size={22}/></div><h3>{title}</h3><p>{description}</p>{action?<div style={{marginTop:8}}>{action}</div>:null}</div>;
}
export function LoadingState({label="در حال دریافت اطلاعات..."}:{label?:string}){return <div className="loading-state"><span className="spinner"/>{label}</div>;}
export function Pill({children,tone="green"}:{children:React.ReactNode;tone?:"green"|"blue"|"amber"|"red"}){return <span className={"pill "+(tone==="green"?"pill-green":"pill-"+tone)}>{children}</span>;}