"use client";
import Link from "next/link";
import {useEffect,useState} from "react";
import {ArrowLeft,Building2,CircleUserRound,Compass,Handshake,Network,Plus,Radar, Sparkles,TrendingUp,Users} from "lucide-react";
import {createClient} from "@/lib/supabase/client";
import {WORKSPACE_ID} from "@/lib/constants";
import {formatNumber} from "@/lib/format";
import {EmptyState,LoadingState,PageHeader,StatCard} from "@/components/ui";
type Stats={people:number;organizations:number;relationships:number;locations:number;demand:number;supply:number;sectors:number;entities:number};
export function Dashboard(){
 const supabase=createClient();const [stats,setStats]=useState<Stats>({people:0,organizations:0,relationships:0,locations:0,demand:0,supply:0,sectors:0,entities:0});const [loading,setLoading]=useState(true);const [error,setError]=useState("");
 useEffect(()=>{let active=true;async function load(){const db=supabase as any;const [entities,relations,locations,signals,sectors]=await Promise.all([
  db.from("entities").select("id,entity_type").eq("workspace_id",WORKSPACE_ID).eq("status","active"),
  db.from("entity_relationships").select("id").eq("workspace_id",WORKSPACE_ID).eq("status","active"),
  db.from("entity_locations").select("id").eq("workspace_id",WORKSPACE_ID),
  db.from("market_signals").select("id,signal_type").eq("workspace_id",WORKSPACE_ID).eq("status","active"),
  db.from("sectors").select("id").eq("workspace_id",WORKSPACE_ID).eq("status","active"),
 ]);if(!active)return;const entityRows=entities.data||[];const signalRows=signals.data||[];
  setStats({people:entityRows.filter((x:any)=>x.entity_type==="person").length,organizations:entityRows.filter((x:any)=>x.entity_type==="organization").length,relationships:(relations.data||[]).length,locations:(locations.data||[]).length,demand:signalRows.filter((x:any)=>x.signal_type==="demand").length,supply:signalRows.filter((x:any)=>x.signal_type==="supply").length,sectors:(sectors.data||[]).length,entities:entityRows.length});
  const firstError=entities.error||relations.error||locations.error||signals.error||sectors.error;if(firstError)setError("بخشی از داده‌ها بارگذاری نشد. دسترسی فضای کاری را بررسی کن.");setLoading(false);}
  load().catch(()=>{if(active){setError("ارتباط با پایگاه داده برقرار نشد.");setLoading(false);}});return()=>{active=false;};},[supabase]);
 return <><PageHeader eyebrow="مرکز فرماندهی شبکه تجاری" title="نمای کلی مانی‌مپ" description="از شناخت ارتباطات تا کشف شکاف تقاضا و عرضه؛ همه‌چیز در یک نمای مدیریتی." actions={<><Link href="/entities/new" className="btn btn-primary"><Plus size={16}/>ثبت پروفایل جدید</Link><Link href="/opportunities" className="btn btn-secondary">بررسی فرصت‌ها<ArrowLeft size={15}/></Link></>}/>{error?<div className="notice notice-error">{error}</div>:null}
 {loading?<LoadingState/>:<><div className="stat-grid">
  <StatCard icon={Users} label="اشخاص و شرکت‌های فعال" value={formatNumber(stats.entities)} caption={formatNumber(stats.people)+" شخص · "+formatNumber(stats.organizations)+" سازمان"}/>
  <StatCard icon={Network} label="ارتباطات ثبت‌شده" value={formatNumber(stats.relationships)} caption="روابط ثبت‌شده در شبکه" tone="blue"/>
  <StatCard icon={Radar} label="سیگنال‌های تقاضا" value={formatNumber(stats.demand)} caption="نیازهای ثبت‌شده در بازار مقصد" tone="amber"/>
  <StatCard icon={TrendingUp} label="سیگنال‌های عرضه" value={formatNumber(stats.supply)} caption="ظرفیت‌های قابل عرضه" tone="blue"/>
 </div>
 <div className="content-grid">
  <section className="section-card"><div className="section-head"><div><h2 className="section-title">اقدام سریع</h2><p className="section-subtitle">کارهای پرتکرار در مدیریت شبکه</p></div><span className="pill pill-green">MVP</span></div>
   <div className="quick-grid">
    <Link href="/entities/new" className="quick-action"><span className="quick-action-icon"><CircleUserRound size={20}/></span><strong>ثبت شخص یا شرکت</strong><span>ساخت پروفایل تجاری</span></Link>
    <Link href="/network" className="quick-action"><span className="quick-action-icon"><Handshake size={20}/></span><strong>تعریف ارتباط</strong><span>ثبت رابطه بین اعضا</span></Link>
    <Link href="/opportunities" className="quick-action"><span className="quick-action-icon"><Compass size={20}/></span><strong>ثبت سیگنال بازار</strong><span>تقاضا یا ظرفیت عرضه</span></Link>
   </div>
  </section>
  <section className="section-card"><div className="section-head"><div><h2 className="section-title">آمادگی داده‌ها</h2><p className="section-subtitle">وضعیت فعلی فضای کاری</p></div></div><div className="insight-list">
   <div className="insight-row"><span className="insight-dot"/><div><strong>{formatNumber(stats.sectors)} حوزه تجاری آماده</strong><p>طبقه‌بندی حوزه‌ها برای اتصال شرکت‌ها به بازار</p></div></div>
   <div className="insight-row"><span className="insight-dot"/><div><strong>{formatNumber(stats.locations)} موقعیت جغرافیایی</strong><p>برای نمایش روی نقشه و تحلیل پراکندگی</p></div></div>
   <div className="insight-row"><span className="insight-dot"/><div><strong>{formatNumber(stats.demand+stats.supply)} سیگنال فعال بازار</strong><p>با ثبت تقاضا و عرضه، تطبیق فرصت‌ها فعال می‌شود</p></div></div>
  </div></section>
 </div>
 <div className="content-grid">
  <section className="section-card"><div className="section-head"><div><h2 className="section-title">شبکه ارتباطات</h2><p className="section-subtitle">نمایی از روابط اشخاص و سازمان‌ها</p></div><Link href="/network" className="text-link">مشاهده شبکه <ArrowLeft size={13} style={{verticalAlign:"middle"}}/></Link></div>
   {stats.entities===0?<EmptyState title="شبکه هنوز شکل نگرفته" description="اولین اشخاص و شرکت‌ها را ثبت کن؛ سپس ارتباطات تجاری را به گراف اضافه کن." icon={Network} action={<Link href="/entities/new" className="btn btn-secondary">افزودن اولین پروفایل</Link>}/>:<div className="empty-state" style={{minHeight:150}}><div className="empty-icon"><Network size={22}/></div><h3>{formatNumber(stats.entities)} گره در شبکه</h3><p>برای مشاهده ساختار روابط و مسیرهای ارتباطی وارد نمای شبکه شو.</p><Link href="/network" className="btn btn-secondary">باز کردن گراف</Link></div>}
  </section>
  <section className="section-card"><div className="section-head"><div><h2 className="section-title">کشف فرصت‌های تجاری</h2><p className="section-subtitle">رویکرد تقاضامحور ایران و افغانستان</p></div><Sparkles size={18} color="#c98b36"/></div>
   <div className="insight-list"><div className="insight-row"><span className="insight-dot"/><div><strong>اول تقاضا را پیدا کن</strong><p>نیاز واردکنندگان و بازار مقصد را ثبت کن.</p></div></div><div className="insight-row"><span className="insight-dot"/><div><strong>عرضه قابل اتکا را وصل کن</strong><p>تولیدکننده یا تأمین‌کننده متناسب را شناسایی کن.</p></div></div><div className="insight-row"><span className="insight-dot"/><div><strong>تطبیق‌ها را پیگیری کن</strong><p>محصول و کشور مبدأ/مقصد مبنای کشف تطبیق هستند.</p></div></div></div>
   <Link href="/opportunities" className="btn btn-secondary" style={{width:"100%",marginTop:17}}>ورود به مرکز فرصت‌ها <ArrowLeft size={15}/></Link>
  </section>
 </div></>}
 </>;
}