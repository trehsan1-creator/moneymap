"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
import {BookOpen,ExternalLink,FileText,ShieldAlert} from "lucide-react";
import {createClient} from "@/lib/supabase/client";
import {WORKSPACE_ID} from "@/lib/constants";
import {formatDate} from "@/lib/format";
import {LoadingState,PageHeader,Pill} from "@/components/ui";
export function SourcesPage(){
 const supabase=createClient();const [rows,setRows]=useState<any[]>([]);const [loading,setLoading]=useState(true);const [error,setError]=useState("");
 useEffect(()=>{let active=true;(supabase as any).from("sources").select("id,source_type,title,publisher,url,access_level,notes,created_at").eq("workspace_id",WORKSPACE_ID).order("created_at",{ascending:false}).then(({data,error}:any)=>{if(!active)return;if(error)setError("منابع بارگذاری نشدند.");setRows(data||[]);setLoading(false);});return()=>{active=false;};},[supabase]);
 return <><PageHeader eyebrow="دانش و مستندات پروژه" title="یادداشت‌ها و منابع" description="منشأ اطلاعات، پیوندهای مرجع، فرضیه‌های بازار و سرنخ‌های خام را از داده‌های تأییدشده جدا نگه دار."/>
 {error?<div className="notice notice-error">{error}</div>:null}
 <div className="notice notice-warning" style={{marginBottom:16}}><ShieldAlert size={16} style={{verticalAlign:"middle",marginLeft:6}}/>یادداشت‌های خام و فرضیه‌های بازار، تقاضای واقعی یا فرصت تأییدشده محسوب نمی‌شوند.</div>
 {loading?<LoadingState/>:rows.length?<div className="source-list">{rows.map((r)=><article className="section-card source-card" key={r.id}>
  <div className="source-top"><span className="entity-avatar"><BookOpen size={19}/></span><div className="source-tags"><Pill>{r.source_type==="user_provided"?"ارائه‌شده توسط کاربر":r.source_type}</Pill><Pill tone={r.access_level==="confidential"?"red":"blue"}>{r.access_level==="confidential"?"محرمانه":"داخلی"}</Pill></div></div>
  <h2 className="section-title">{r.title}</h2><p className="source-publisher">{r.publisher||"ناشر مشخص نشده"} · {formatDate(r.created_at)}</p>
  {r.notes?<p className="source-notes">{r.notes}</p>:null}
  {r.url?<a href={r.url} target="_blank" rel="noreferrer" className="text-link" dir="ltr">{r.url} <ExternalLink size={13}/></a>:null}
 </article>)}</div>:<div className="section-card"><FileText size={20}/><p>هنوز منبعی ثبت نشده است.</p></div>}
 <div className="form-actions"><Link href="/entities" className="btn btn-secondary">بازگشت به دایرکتوری</Link></div>
 </>;
}
