"use client";
import Link from "next/link";
import {useEffect,useState} from "react";
import {ArrowRight,Building2,ExternalLink,FileText,MapPin,Network,ShieldAlert,UserRound} from "lucide-react";
import {createClient} from "@/lib/supabase/client";
import {WORKSPACE_ID,RELATIONSHIP_LABELS} from "@/lib/constants";
import {countryName,formatDate} from "@/lib/format";
import {LoadingState,PageHeader,Pill} from "@/components/ui";
import {useAuth} from "@/components/auth/auth-provider";
import {PartnerProfilePanel} from "@/components/partner-profile";
const FACT_TITLES:Record<string,string>={
 amin_professional_legal_role:"حرفه حقوقی",amin_chamber_role:"سمت در اتاق بازرگانی",amin_legal_commercial_institute:"مؤسسه حقوقی و بازرگانی",
 amin_estimated_afghan_trader_network:"برآورد اندازه شبکه تجار افغانستانی",amin_reported_board_relationship:"ارتباط کاری با هیئت‌مدیره",
 amin_reported_governance_exception:"تغییر مقررات داخلی برای فعالیت مستقل",amin_network_commission_anecdote:"نمونه کمیسیون در شبکه",
 amin_capacity_constraint_report:"ظرفیت پیگیری فرصت‌ها",fadel_international_transport_business:"فعالیت شرکت‌های حمل‌ونقل بین‌المللی",
 fadel_office_support_to_amin:"پشتیبانی فضای اداری",fadel_chamber_board_membership:"ارتباط با هیئت‌مدیره اتاق"
};
const FIELD_LABELS:Record<string,string>={value:"مقدار",summary:"شرح",basis:"مبنای ثبت",official_name:"نام رسمی",business_type:"نوع فعالیت",name_status:"وضعیت نام",approximate_count:"تعداد تقریبی",approximate_count_text:"تعداد اعلام‌شده",exact_company_names:"نام شرکت‌ها",unit:"واحد",qualifier:"توضیح",ownership_reported:"مالکیت گزارش‌شده",resolution_number:"شماره مصوبه",resolution_date:"تاریخ مصوبه",amount:"مبلغ",currency:"ارز",type:"نوع",recipient_identity:"دریافت‌کننده",product:"محصول",transaction_date:"تاریخ معامله",qualification:"ملاحظه",exact_count:"تعداد دقیق"};
function displayValue(value:any):string{
 if(value===null||value===undefined)return "ثبت نشده";
 if(typeof value==="boolean")return value?"بله":"خیر";
 if(typeof value==="number")return value.toLocaleString("fa-IR");
 if(typeof value==="string")return value==="user_reported"?"اظهار مالک پروژه":value;
 if(Array.isArray(value))return value.map(displayValue).join("، ");
 if(typeof value==="object")return Object.entries(value).map(([k,v])=>(FIELD_LABELS[k]||k)+": "+displayValue(v)).join(" · ");
 return String(value);
}
export function EntityDetail({entityId}:{entityId:string}){
 const supabase=createClient();const {membership}=useAuth();const [data,setData]=useState<any>(null);const [loading,setLoading]=useState(true);const [error,setError]=useState("");
 useEffect(()=>{let active=true;async function load(){
  const db=supabase as any;
  const [entityRes,personRes,orgRes,factsRes,relationsRes,sectorLinksRes,classLinksRes,locationsRes]=await Promise.all([
   db.from("entities").select("id,entity_type,display_name,status,created_at").eq("workspace_id",WORKSPACE_ID).eq("id",entityId).maybeSingle(),
   db.from("people").select("first_name,last_name,professional_title,business_bio").eq("workspace_id",WORKSPACE_ID).eq("entity_id",entityId).maybeSingle(),
   db.from("organizations").select("legal_name,trading_name,organization_type,website,description").eq("workspace_id",WORKSPACE_ID).eq("entity_id",entityId).maybeSingle(),
   db.from("entity_facts").select("id,fact_key,value_json,source_id,verification_status,visibility,confidence,notes,observed_at").eq("workspace_id",WORKSPACE_ID).eq("entity_id",entityId).order("observed_at",{ascending:false}),
   db.from("entity_relationships").select("id,source_entity_id,target_entity_id,relationship_type,role_title,verification_status,notes,source_id").eq("workspace_id",WORKSPACE_ID).or("source_entity_id.eq."+entityId+",target_entity_id.eq."+entityId).eq("status","active"),
   db.from("entity_sector_links").select("sector_id,activity_role,is_primary,verification_status,source_id,notes").eq("workspace_id",WORKSPACE_ID).eq("entity_id",entityId),
   db.from("entity_classifications").select("classification_id,verification_status,source_id").eq("workspace_id",WORKSPACE_ID).eq("entity_id",entityId),
   db.from("entity_locations").select("country_code,province,city,address_text,latitude,longitude,precision,location_type").eq("workspace_id",WORKSPACE_ID).eq("entity_id",entityId)
  ]);
  if(!active)return;
  if(entityRes.error||!entityRes.data){setError("پروفایل پیدا نشد یا دسترسی به آن وجود ندارد.");setLoading(false);return;}
  const facts=factsRes.data||[],relations=relationsRes.data||[],sectorLinks=sectorLinksRes.data||[],classLinks=classLinksRes.data||[];
  const otherIds=[...new Set(relations.map((r:any)=>r.source_entity_id===entityId?r.target_entity_id:r.source_entity_id))];
  const sectorIds=[...new Set(sectorLinks.map((x:any)=>x.sector_id))],classIds=[...new Set(classLinks.map((x:any)=>x.classification_id))];
  const sourceIds=[...new Set([...facts,...relations,...sectorLinks,...classLinks].map((x:any)=>x.source_id).filter(Boolean))];
  const [otherRes,sectorRes,classRes,sourceRes]=await Promise.all([
   otherIds.length?db.from("entities").select("id,display_name,entity_type").eq("workspace_id",WORKSPACE_ID).in("id",otherIds):Promise.resolve({data:[]}),
   sectorIds.length?db.from("sectors").select("id,name_fa,code").eq("workspace_id",WORKSPACE_ID).in("id",sectorIds):Promise.resolve({data:[]}),
   classIds.length?db.from("classifications").select("id,name_fa,group_code").eq("workspace_id",WORKSPACE_ID).in("id",classIds):Promise.resolve({data:[]}),
   sourceIds.length?db.from("sources").select("id,title,url,publisher,access_level").eq("workspace_id",WORKSPACE_ID).in("id",sourceIds):Promise.resolve({data:[]})
  ]);
  if(!active)return;
  setData({entity:entityRes.data,person:personRes.data,organization:orgRes.data,facts,relations,sectorLinks,classLinks,locations:locationsRes.data||[],others:otherRes.data||[],sectors:sectorRes.data||[],classifications:classRes.data||[],sources:sourceRes.data||[]});
  setLoading(false);
 }
 load().catch(()=>{if(active){setError("بارگذاری جزئیات پروفایل ناموفق بود.");setLoading(false);}});
 return()=>{active=false;};
 },[supabase,entityId]);
 if(loading)return <LoadingState/>;
 if(error||!data)return <div className="notice notice-error">{error||"پروفایل در دسترس نیست."}</div>;
 const {entity,person,organization,facts,relations,sectorLinks,classLinks,locations,others,sectors,classifications,sources}=data;
 const otherMap=new Map(others.map((x:any)=>[x.id,x])),sectorMap=new Map(sectors.map((x:any)=>[x.id,x])),classMap=new Map(classifications.map((x:any)=>[x.id,x])),sourceMap=new Map(sources.map((x:any)=>[x.id,x]));
 const isPerson=entity.entity_type==="person";
 const partnerProfileFact=facts.find((f:any)=>f.fact_key==="partner_profile")||null;
 const otherFacts=facts.filter((f:any)=>f.fact_key!=="partner_profile");
 const partnerVisibility=partnerProfileFact?.visibility??"internal";
 const canEditPartnerProfile=membership?.status==="active"&&(["owner","admin"].includes(membership.role)||(membership.role==="editor"&&!["confidential","restricted"].includes(partnerVisibility))||(membership.role==="reviewer"&&partnerVisibility==="confidential"));
 return <>
  <PageHeader eyebrow="پرونده شبکه تجاری" title={entity.display_name} description={isPerson?(person?.professional_title||"پروفایل شخص"):(organization?.organization_type==="chamber"?"اتاق بازرگانی":"پروفایل سازمان")} actions={<Link href="/entities" className="btn btn-secondary"><ArrowRight size={15}/>بازگشت به دایرکتوری</Link>}/>
  <div className="notice notice-warning" style={{marginBottom:16}}><ShieldAlert size={16} style={{verticalAlign:"middle",marginLeft:6}}/>اطلاعات اولیه این پرونده از گفته‌های مالک پروژه ثبت شده و هنوز تأیید مستقل نشده است. وضعیت هر گزاره را جداگانه بررسی کن.</div>
  <div className="content-grid">
   <section className="section-card">
    <div className="section-head"><div><h2 className="section-title">مشخصات پایه</h2><p className="section-subtitle">اطلاعات ثبت‌شده در دایرکتوری</p></div><span className="entity-avatar">{isPerson?<UserRound size={20}/>:<Building2 size={20}/>}</span></div>
    <div className="insight-list">
     {isPerson?<><div className="insight-row"><span className="insight-dot"/><div><strong>عنوان حرفه‌ای</strong><p>{person?.professional_title||"ثبت نشده"}</p></div></div>{person?.business_bio?<div className="insight-row"><span className="insight-dot"/><div><strong>معرفی تجاری</strong><p>{person.business_bio}</p></div></div>:null}</>:<>
      <div className="insight-row"><span className="insight-dot"/><div><strong>نوع سازمان</strong><p>{organization?.organization_type==="chamber"?"اتاق بازرگانی":organization?.organization_type||"ثبت نشده"}</p></div></div>
      <div className="insight-row"><span className="insight-dot"/><div><strong>نام تجاری</strong><p>{organization?.trading_name||"ثبت نشده"}</p></div></div>
      {organization?.website?<div className="insight-row"><span className="insight-dot"/><div><strong>پیوند معرفی‌شده</strong><p><a href={organization.website} target="_blank" rel="noreferrer" className="text-link" dir="ltr">iaccim.com/team <ExternalLink size={12}/></a></p></div></div>:null}
      {organization?.description?<div className="insight-row"><span className="insight-dot"/><div><strong>توضیح</strong><p>{organization.description}</p></div></div>:null}
     </>}
     <div className="insight-row"><span className="insight-dot"/><div><strong>تاریخ ثبت</strong><p>{formatDate(entity.created_at)}</p></div></div>
    </div>
   </section>
   <section className="section-card">
    <div className="section-head"><div><h2 className="section-title">حوزه‌ها و طبقه‌بندی</h2><p className="section-subtitle">دسته‌بندی حرفه‌ای و تجاری</p></div></div>
    <div className="insight-list">
     {sectorLinks.map((x:any)=>{const s:any=sectorMap.get(x.sector_id);return <div className="insight-row" key={x.sector_id}><span className="insight-dot"/><div><strong>{s?.name_fa||"حوزه نامشخص"}</strong><p>{x.activity_role} · {x.verification_status==="verified"?"تأییدشده":"تأییدنشده"}</p></div></div>;})}
     {classLinks.map((x:any)=>{const c:any=classMap.get(x.classification_id);return <div className="insight-row" key={x.classification_id}><span className="insight-dot"/><div><strong>{c?.name_fa||"طبقه‌بندی"}</strong><p>{c?.group_code||""} · {x.verification_status==="verified"?"تأییدشده":"تأییدنشده"}</p></div></div>;})}
     {!sectorLinks.length&&!classLinks.length?<p className="entity-meta">طبقه‌بندی ثبت نشده است.</p>:null}
    </div>
   </section>
  </div>
  <PartnerProfilePanel fact={partnerProfileFact} entityId={entity.id} entityName={entity.display_name} source={partnerProfileFact?.source_id?sourceMap.get(partnerProfileFact.source_id):null} canEdit={canEditPartnerProfile} onSaved={()=>window.location.reload()}/>
  <div className="content-grid" style={{marginTop:16}}>
   <section className="section-card">
    <div className="section-head"><div><h2 className="section-title">روابط در شبکه</h2><p className="section-subtitle">{relations.length.toLocaleString("fa-IR")} ارتباط ثبت‌شده</p></div><Network size={18} color="#167c72"/></div>
    {relations.length?<div className="insight-list">{relations.map((r:any)=>{const other:any=otherMap.get(r.source_entity_id===entity.id?r.target_entity_id:r.source_entity_id);return <div className="insight-row" key={r.id}><span className="insight-dot"/><div><strong>{RELATIONSHIP_LABELS[r.relationship_type]||r.relationship_type} {other?.display_name||"عضو شبکه"}</strong>{r.role_title?<p>{r.role_title}</p>:null}{r.notes?<p>{r.notes}</p>:null}<Pill tone={r.verification_status==="verified"?"green":"amber"}>{r.verification_status==="verified"?"تأییدشده":"نیازمند راستی‌آزمایی"}</Pill></div></div>;})}</div>:<p className="entity-meta">رابطه‌ای ثبت نشده است.</p>}
   </section>
   <section className="section-card">
    <div className="section-head"><div><h2 className="section-title">موقعیت جغرافیایی</h2><p className="section-subtitle">آدرس و مختصات قابل نمایش</p></div><MapPin size={18} color="#167c72"/></div>
    {locations.length?<div className="insight-list">{locations.map((l:any,i:number)=><div className="insight-row" key={i}><span className="insight-dot"/><div><strong>{[l.city,l.province,countryName(l.country_code)].filter(Boolean).join("، ")||"موقعیت ثبت‌شده"}</strong><p>{l.address_text||"نشانی دقیق ثبت نشده"}{l.latitude&&l.longitude?" · "+l.latitude+", "+l.longitude:""}</p></div></div>)}</div>:<p className="entity-meta">موقعیت مکانی در داده‌های فعلی ثبت نشده است.</p>}
   </section>
  </div>
  <section className="section-card" style={{marginTop:16}}>
   <div className="section-head"><div><h2 className="section-title">اطلاعات و شواهد ثبت‌شده</h2><p className="section-subtitle">{otherFacts.length.toLocaleString("fa-IR")} گزاره با منشأ اطلاعات و وضعیت بررسی</p></div><FileText size={18} color="#167c72"/></div>
   {otherFacts.length?<div className="insight-list">{otherFacts.map((f:any)=>{const src:any=sourceMap.get(f.source_id);return <div className="fact-card" key={f.id}>
    <div className="fact-head"><strong>{FACT_TITLES[f.fact_key]||f.fact_key}</strong><div style={{display:"flex",gap:6,flexWrap:"wrap"}}><Pill tone="amber">تأییدنشده</Pill>{f.visibility==="confidential"?<Pill tone="red">محرمانه</Pill>:null}</div></div>
    <p className="fact-value">{displayValue(f.value_json)}</p>
    {f.notes?<p className="fact-note">{f.notes}</p>:null}
    {src?<div className="fact-source"><span>منبع: {src.title}</span>{src.url?<a href={src.url} target="_blank" rel="noreferrer">مشاهده منبع <ExternalLink size={12}/></a>:null}</div>:null}
   </div>;})}</div>:<p className="entity-meta">برای این پرونده هنوز گزاره مستقلی ثبت نشده است.</p>}
  </section>
 </>;
}
