"use client";
import dynamic from "next/dynamic";
import Link from "next/link";
import {useEffect,useState} from "react";
import {Building2,MapPinned,Plus,Users} from "lucide-react";
import {createClient} from "@/lib/supabase/client";
import {WORKSPACE_ID} from "@/lib/constants";
import {countryName} from "@/lib/format";
import {EmptyState,LoadingState,PageHeader,StatCard} from "@/components/ui";
import type {MapPoint} from "@/components/leaflet-map";
const LeafletMap=dynamic(()=>import("@/components/leaflet-map"),{ssr:false,loading:()=> <div className="loading-state">در حال آماده‌سازی نقشه...</div>});
export function MapPage(){
 const supabase=createClient();const [points,setPoints]=useState<MapPoint[]>([]);const [locationCount,setLocationCount]=useState(0);const [loading,setLoading]=useState(true);
 useEffect(()=>{let active=true;async function load(){const db=supabase as any;const [locations,entities]=await Promise.all([
  db.from("entity_locations").select("id,entity_id,city,country_code,latitude,longitude").eq("workspace_id",WORKSPACE_ID),
  db.from("entities").select("id,display_name,entity_type").eq("workspace_id",WORKSPACE_ID),
 ]);if(!active)return;const em=new Map((entities.data||[]).map((e:any)=>[e.id,e]));const all=locations.data||[];setLocationCount(all.length);
 setPoints(all.filter((l:any)=>l.latitude!==null&&l.longitude!==null).map((l:any)=>{const e:any=em.get(l.entity_id);return{id:l.id,name:e?.display_name||"عضو شبکه",type:e?.entity_type||"organization",city:l.city||"",country:countryName(l.country_code),lat:Number(l.latitude),lng:Number(l.longitude)};}));setLoading(false);}
 load().catch(()=>{if(active)setLoading(false);});return()=>{active=false;};},[supabase]);
 return <><PageHeader eyebrow="پراکندگی جغرافیایی" title="نقشه شبکه" description="موقعیت ثبت‌شده اشخاص و سازمان‌ها را روی نقشه ببین و تمرکز جغرافیایی شبکه را بررسی کن." actions={<Link href="/entities/new" className="btn btn-primary"><Plus size={16}/>ثبت موقعیت جدید</Link>}/>
 <div className="stat-grid" style={{marginBottom:16}}><StatCard icon={MapPinned} label="موقعیت‌های ثبت‌شده" value={locationCount.toLocaleString("fa-IR")} caption="تمام رکوردهای موقعیت"/><StatCard icon={Building2} label="نقاط قابل نمایش" value={points.length.toLocaleString("fa-IR")} caption="دارای مختصات جغرافیایی" tone="blue"/><StatCard icon={Users} label="اشخاص و سازمان‌ها" value={new Set(points.map((p)=>p.name)).size.toLocaleString("fa-IR")} caption="دارای مختصات معتبر" tone="amber"/></div>
 {loading?<LoadingState/>:points.length===0?<EmptyState title="هنوز نقطه‌ای برای نمایش وجود ندارد" description="برای نمایش روی نقشه، هنگام ثبت پروفایل شهر و مختصات جغرافیایی را تکمیل کن." icon={MapPinned} action={<Link href="/entities/new" className="btn btn-primary">ثبت اولین پروفایل</Link>}/>:<section className="section-card"><div className="section-head"><div><h2 className="section-title">نقشه تعاملی</h2><p className="section-subtitle">{points.length.toLocaleString("fa-IR")} نقطه دارای مختصات</p></div></div><div className="map-panel"><LeafletMap points={points}/></div></section>}
 </>;
}