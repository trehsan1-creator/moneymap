"use client";
import Link from "next/link";
import {useEffect,useMemo,useState} from "react";
import {Building2,CircleUserRound,MapPin,Plus,Search,Users} from "lucide-react";
import {createClient} from "@/lib/supabase/client";
import {WORKSPACE_ID} from "@/lib/constants";
import {countryName,formatDate} from "@/lib/format";
import {EmptyState,LoadingState,PageHeader,Pill} from "@/components/ui";
type Row={id:string;entity_type:string;display_name:string;status:string;created_at:string;detail?:string;city?:string;country_code?:string;sector?:string};
export function EntitiesPage(){
 const supabase=createClient();const [rows,setRows]=useState<Row[]>([]);const [loading,setLoading]=useState(true);const [search,setSearch]=useState("");const [filter,setFilter]=useState<"all"|"person"|"organization">("all");
 useEffect(()=>{let active=true;async function load(){const db=supabase as any;const [entities,people,organizations,locations,links,sectors]=await Promise.all([
  db.from("entities").select("id,entity_type,display_name,status,created_at").eq("workspace_id",WORKSPACE_ID).order("created_at",{ascending:false}),
  db.from("people").select("entity_id,professional_title").eq("workspace_id",WORKSPACE_ID),
  db.from("organizations").select("entity_id,organization_type").eq("workspace_id",WORKSPACE_ID),
  db.from("entity_locations").select("entity_id,city,country_code").eq("workspace_id",WORKSPACE_ID),
  db.from("entity_sector_links").select("entity_id,sector_id").eq("workspace_id",WORKSPACE_ID).eq("is_primary",true),
  db.from("sectors").select("id,name_fa").eq("workspace_id",WORKSPACE_ID),
 ]);if(!active)return;const pm=new Map((people.data||[]).map((x:any)=>[x.entity_id,x]));const om=new Map((organizations.data||[]).map((x:any)=>[x.entity_id,x]));const lm=new Map((locations.data||[]).map((x:any)=>[x.entity_id,x]));const sm=new Map((sectors.data||[]).map((x:any)=>[x.id,x.name_fa]));const linkm=new Map((links.data||[]).map((x:any)=>[x.entity_id,x.sector_id]));
 setRows((entities.data||[]).map((e:any)=>{const p:any=pm.get(e.id);const o:any=om.get(e.id);const l:any=lm.get(e.id);const sid:any=linkm.get(e.id);return {...e,detail:p?.professional_title||o?.organization_type||"",city:l?.city||"",country_code:l?.country_code||"",sector:sm.get(sid)||""};}));setLoading(false);}
 load().catch(()=>{if(active)setLoading(false);});return()=>{active=false;};},[supabase]);
 const filtered=useMemo(()=>rows.filter((row)=>{const typeOk=filter==="all"||row.entity_type===filter;const q=search.trim().toLocaleLowerCase("fa-IR");const searchOk=!q||[row.display_name,row.detail,row.city,row.sector].join(" ").toLocaleLowerCase("fa-IR").includes(q);return typeOk&&searchOk;}),[rows,search,filter]);
 return <><PageHeader eyebrow="مدیریت شبکه" title="اشخاص و شرکت‌ها" description="پروفایل‌های تجاری، حوزه فعالیت و موقعیت جغرافیایی اعضای شبکه را یکجا مدیریت کن." actions={<Link href="/entities/new" className="btn btn-primary"><Plus size={16}/>پروفایل جدید</Link>}/>
 <div className="toolbar"><div style={{position:"relative",flex:"1 1 260px"}}><Search size={16} style={{position:"absolute",right:13,top:13,color:"#93a0ae"}}/><input className="input-search" style={{width:"100%",paddingRight:38}} value={search} onChange={(e)=>setSearch(e.target.value)} placeholder="جست‌وجوی نام، حوزه یا شهر..."/></div>
 <div className="filter-tabs"><button className={"filter-tab "+(filter==="all"?"active":"")} onClick={()=>setFilter("all")}>همه</button><button className={"filter-tab "+(filter==="person"?"active":"")} onClick={()=>setFilter("person")}>اشخاص</button><button className={"filter-tab "+(filter==="organization"?"active":"")} onClick={()=>setFilter("organization")}>شرکت‌ها</button></div></div>
 {loading?<LoadingState/>:filtered.length===0?<EmptyState title={rows.length?"نتیجه‌ای پیدا نشد":"هنوز پروفایلی ثبت نشده"} description={rows.length?"عبارت جست‌وجو یا فیلتر را تغییر بده.":"اولین شخص یا شرکت را ثبت کن تا دایرکتوری شبکه شکل بگیرد."} icon={Users} action={!rows.length?<Link href="/entities/new" className="btn btn-primary"><Plus size={15}/>ثبت اولین پروفایل</Link>:undefined}/>:<div className="entity-grid">{filtered.map((row)=>{const person=row.entity_type==="person";return <Link href={`/entities/${row.id}`} className="entity-card" key={row.id} style={{textDecoration:"none",color:"inherit"}}><div className="entity-card-top"><div className="entity-avatar">{person?<CircleUserRound size={21}/>:<Building2 size={21}/>}</div><Pill tone={person?"blue":"green"}>{person?"شخص":"سازمان"}</Pill></div><h3 className="entity-name">{row.display_name}</h3><div className="entity-meta">{row.detail||"عنوان تجاری ثبت نشده"}</div><div className="entity-meta" style={{marginTop:8,display:"flex",gap:5,alignItems:"center"}}><MapPin size={12}/>{row.city?row.city+"، "+countryName(row.country_code):"موقعیت ثبت نشده"}</div><div className="entity-footer"><span className="entity-meta">{row.sector||"بدون حوزه"}</span><span className="entity-meta">{formatDate(row.created_at)}</span></div></Link>;})}</div>}
 </>;
}