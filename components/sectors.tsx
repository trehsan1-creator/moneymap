"use client";
import {useEffect,useState} from "react";
import {BriefcaseBusiness,Layers3} from "lucide-react";
import {createClient} from "@/lib/supabase/client";
import {WORKSPACE_ID} from "@/lib/constants";
import {EmptyState,LoadingState,PageHeader} from "@/components/ui";
export function SectorsPage(){
 const supabase=createClient();const [sectors,setSectors]=useState<any[]>([]);const [counts,setCounts]=useState<Record<string,number>>({});const [loading,setLoading]=useState(true);
 useEffect(()=>{let active=true;async function load(){const db=supabase as any;const [a,b]=await Promise.all([
  db.from("sectors").select("id,code,name_fa,name_en,description,status").eq("workspace_id",WORKSPACE_ID).eq("status","active").order("name_fa"),
  db.from("entity_sector_links").select("sector_id").eq("workspace_id",WORKSPACE_ID),
 ]);if(!active)return;const next:Record<string,number>={};(b.data||[]).forEach((r:any)=>{next[r.sector_id]=(next[r.sector_id]||0)+1;});setSectors(a.data||[]);setCounts(next);setLoading(false);}
 load().catch(()=>{if(active)setLoading(false);});return()=>{active=false;};},[supabase]);const max=Math.max(1,...Object.values(counts));
 return <><PageHeader eyebrow="طبقه‌بندی بازار" title="حوزه‌های تجاری" description="حوزه‌های پایه برای دسته‌بندی اشخاص و شرکت‌ها؛ میزان اتصال هر حوزه به شبکه را ببین."/>
 {loading?<LoadingState/>:sectors.length===0?<EmptyState title="حوزه‌ای تعریف نشده" description="حوزه‌های تجاری هنوز به فضای کاری اضافه نشده‌اند." icon={Layers3}/>:<div className="sector-grid">{sectors.map((s)=><article className="sector-card" key={s.id}><div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:8}}><span className="entity-avatar" style={{width:35,height:35,borderRadius:11}}><BriefcaseBusiness size={17}/></span><span className="pill">{(counts[s.id]||0).toLocaleString("fa-IR")} عضو</span></div><h3 style={{marginTop:12}}>{s.name_fa}</h3><p>{s.description||"توضیحی برای این حوزه ثبت نشده است."}</p><div className="progress-track"><div className="progress-fill" style={{width:((counts[s.id]||0)/max*100)+"%"}}/></div></article>)}</div>}
 </>;
}