"use client";
import {useCallback,useEffect,useMemo,useState} from "react";
import {BookOpen,Check,Edit3,Plus,Trash2,Users,Network,X} from "lucide-react";
import {createClient} from "@/lib/supabase/client";
import {WORKSPACE_ID} from "@/lib/constants";
import {Pill} from "@/components/ui";
import {useAuth} from "@/components/auth/auth-provider";

type SourceRow={id:string;title:string;publisher?:string|null;url?:string|null;access_level?:string};
type PersonRow={id:string;person_name:string;role_title:string|null;source_id:string|null;verification_status:string;confidence:number|null;sort_order:number};
type RoleRow={id:string;role_category:string|null;role_description:string;source_id:string|null;verification_status:string;confidence:number|null;sort_order:number};
type CitationRow={id:string;citation_number:number;source_id:string;context:string|null};

const statusOptions=[{value:"unverified",label:"نیازمند راستی‌آزمایی"},{value:"partially_verified",label:"نیمه‌تأییدشده"},{value:"verified",label:"تأییدشده"},{value:"disputed",label:"مورد اختلاف"},{value:"rejected",label:"ردشده"},{value:"archived",label:"بایگانی‌شده"}];
const statusLabel:Record<string,string>={
 verified:"تأییدشده",partially_verified:"نیمه‌تأییدشده",disputed:"مورد اختلاف",
 rejected:"ردشده",archived:"بایگانی‌شده",unverified:"نیازمند راستی‌آزمایی"
};
function statusTone(status:string):"green"|"amber"|"red"|"blue"{
 if(status==="verified")return "green";
 if(status==="disputed"||status==="rejected")return "red";
 if(status==="partially_verified")return "blue";
 return "amber";
}
function faDigits(value:number|string){return String(value).replace(/[0-9]/g,(d)=>"۰۱۲۳۴۵۶۷۸۹"[Number(d)]);}
function latinDigits(value:string){return value.replace(/[۰-۹]/g,(d)=>String("۰۱۲۳۴۵۶۷۸۹".indexOf(d))).replace(/[٠-٩]/g,(d)=>String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));}

export function EntityResearchFields({entityId}:{entityId:string}){
 const supabase=useMemo(()=>createClient(),[]);
 const {membership}=useAuth();
 const canDelete=["owner","admin"].includes(membership?.role||"");
 const [people,setPeople]=useState<PersonRow[]>([]);
 const [roles,setRoles]=useState<RoleRow[]>([]);
 const [citations,setCitations]=useState<CitationRow[]>([]);
 const [sources,setSources]=useState<SourceRow[]>([]);
 const [loading,setLoading]=useState(true);
 const [saving,setSaving]=useState(false);
 const [error,setError]=useState("");
 const [notice,setNotice]=useState("");
 const [personDraft,setPersonDraft]=useState({name:"",role:"",source_id:""});
 const [roleDraft,setRoleDraft]=useState({description:"",category:"",source_id:""});
 const [citationDraft,setCitationDraft]=useState({number:"",source_id:""});
 const [editingPerson,setEditingPerson]=useState<{id:string;name:string;role:string;source_id:string;status:string;confidence:string}|null>(null);
 const [editingRole,setEditingRole]=useState<{id:string;description:string;category:string;source_id:string;status:string;confidence:string}|null>(null);

 const refresh=useCallback(async()=>{
  setLoading(true);setError("");
  try{
   const [peopleRes,rolesRes,citationsRes,sourcesRes]=await Promise.all([
    (supabase as any).from("entity_key_people").select("id,person_name,role_title,source_id,verification_status,confidence,sort_order").eq("workspace_id",WORKSPACE_ID).eq("entity_id",entityId).order("sort_order"),
    (supabase as any).from("entity_ecosystem_roles").select("id,role_category,role_description,source_id,verification_status,confidence,sort_order").eq("workspace_id",WORKSPACE_ID).eq("entity_id",entityId).order("sort_order"),
    (supabase as any).from("entity_source_links").select("id,citation_number,source_id,context").eq("workspace_id",WORKSPACE_ID).eq("entity_id",entityId).order("citation_number"),
    (supabase as any).from("sources").select("id,title,publisher,url,access_level").eq("workspace_id",WORKSPACE_ID).in("access_level",["public","internal"]).order("created_at",{ascending:false})
   ]);
   const failed=[peopleRes,rolesRes,citationsRes,sourcesRes].find((x:any)=>x.error);
   if(failed?.error)throw failed.error;
   setPeople(peopleRes.data||[]);setRoles(rolesRes.data||[]);setCitations(citationsRes.data||[]);setSources(sourcesRes.data||[]);
  }catch(e:any){setError(e?.message||"بارگذاری اطلاعات تکمیلی ناموفق بود.");}
  finally{setLoading(false);}
 },[supabase,entityId]);

 useEffect(()=>{void refresh();},[refresh]);
 const sourceMap=useMemo(()=>new Map(sources.map((x)=>[x.id,x])),[sources]);
 const sourceTitle=(id:string|null)=>id?(sourceMap.get(id)?.title||"منبع ثبت‌شده"):"منبع متصل نشده";

 async function savePerson(event:React.FormEvent){
  event.preventDefault();if(!personDraft.name.trim())return;
  setSaving(true);setError("");setNotice("");
  try{
   const {error:insertError}=await (supabase as any).from("entity_key_people").insert({
    workspace_id:WORKSPACE_ID,entity_id:entityId,person_name:personDraft.name.trim(),
    role_title:personDraft.role.trim()||null,source_id:personDraft.source_id||null,
    verification_status:"unverified",visibility:"internal",sort_order:people.length
   });
   if(insertError)throw insertError;
   setPersonDraft({name:"",role:"",source_id:""});setNotice("فرد کلیدی ثبت شد.");await refresh();
  }catch(e:any){setError(e?.code==="23505"?"این فرد قبلاً در پرونده ثبت شده است.":e?.message||"ثبت فرد کلیدی ناموفق بود.");}
  finally{setSaving(false);}
 }

 async function updatePerson(event:React.FormEvent){
  event.preventDefault();if(!editingPerson?.name.trim())return;
  if(editingPerson.status==="verified"&&!editingPerson.source_id){setError("برای تأیید فرد، ابتدا منبع معتبر را متصل کن.");return;}
  setSaving(true);setError("");setNotice("");
  try{
   const {error:updateError}=await (supabase as any).from("entity_key_people").update({
    person_name:editingPerson.name.trim(),role_title:editingPerson.role.trim()||null,
    source_id:editingPerson.source_id||null,verification_status:editingPerson.status,
    confidence:editingPerson.confidence===""?null:Number(editingPerson.confidence),updated_at:new Date().toISOString()
   }).eq("workspace_id",WORKSPACE_ID).eq("entity_id",entityId).eq("id",editingPerson.id);
   if(updateError)throw updateError;
   setEditingPerson(null);setNotice("اطلاعات فرد کلیدی به‌روزرسانی شد.");await refresh();
  }catch(e:any){setError(e?.code==="23505"?"نام این فرد با رکورد دیگری تکراری است.":e?.message||"ویرایش فرد ناموفق بود.");}
  finally{setSaving(false);}
 }

 async function removePerson(id:string){
  if(!window.confirm("این فرد کلیدی از پرونده حذف شود؟"))return;
  setSaving(true);setError("");setNotice("");
  try{const {error:deleteError}=await (supabase as any).from("entity_key_people").delete().eq("workspace_id",WORKSPACE_ID).eq("entity_id",entityId).eq("id",id);if(deleteError)throw deleteError;setNotice("فرد کلیدی حذف شد.");await refresh();}
  catch(e:any){setError(e?.message||"حذف فرد ناموفق بود.");}finally{setSaving(false);}
 }

 async function saveRole(event:React.FormEvent){
  event.preventDefault();if(!roleDraft.description.trim())return;
  setSaving(true);setError("");setNotice("");
  try{
   const {error:insertError}=await (supabase as any).from("entity_ecosystem_roles").insert({
    workspace_id:WORKSPACE_ID,entity_id:entityId,role_category:roleDraft.category.trim()||null,
    role_description:roleDraft.description.trim(),source_id:roleDraft.source_id||null,
    verification_status:"unverified",visibility:"internal",sort_order:roles.length
   });
   if(insertError)throw insertError;
   setRoleDraft({description:"",category:"",source_id:""});setNotice("نقش اکوسیستم ثبت شد.");await refresh();
  }catch(e:any){setError(e?.message||"ثبت نقش اکوسیستم ناموفق بود.");}
  finally{setSaving(false);}
 }

 async function updateRole(event:React.FormEvent){
  event.preventDefault();if(!editingRole?.description.trim())return;
  if(editingRole.status==="verified"&&!editingRole.source_id){setError("برای تأیید نقش، ابتدا منبع معتبر را متصل کن.");return;}
  setSaving(true);setError("");setNotice("");
  try{
   const {error:updateError}=await (supabase as any).from("entity_ecosystem_roles").update({
    role_category:editingRole.category.trim()||null,role_description:editingRole.description.trim(),
    source_id:editingRole.source_id||null,verification_status:editingRole.status,
    confidence:editingRole.confidence===""?null:Number(editingRole.confidence),updated_at:new Date().toISOString()
   }).eq("workspace_id",WORKSPACE_ID).eq("entity_id",entityId).eq("id",editingRole.id);
   if(updateError)throw updateError;
   setEditingRole(null);setNotice("نقش اکوسیستم به‌روزرسانی شد.");await refresh();
  }catch(e:any){setError(e?.message||"ویرایش نقش ناموفق بود.");}
  finally{setSaving(false);}
 }

 async function removeRole(id:string){
  if(!window.confirm("این نقش از پرونده حذف شود؟"))return;
  setSaving(true);setError("");setNotice("");
  try{const {error:deleteError}=await (supabase as any).from("entity_ecosystem_roles").delete().eq("workspace_id",WORKSPACE_ID).eq("entity_id",entityId).eq("id",id);if(deleteError)throw deleteError;setNotice("نقش اکوسیستم حذف شد.");await refresh();}
  catch(e:any){setError(e?.message||"حذف نقش ناموفق بود.");}finally{setSaving(false);}
 }

 async function saveCitation(event:React.FormEvent){
  event.preventDefault();
  const number=Number(latinDigits(citationDraft.number));
  if(!Number.isInteger(number)||number<1||!citationDraft.source_id){setError("شماره ارجاع معتبر و منبع آن را انتخاب کن.");return;}
  setSaving(true);setError("");setNotice("");
  try{
   const {error:insertError}=await (supabase as any).from("entity_source_links").insert({
    workspace_id:WORKSPACE_ID,entity_id:entityId,source_id:citationDraft.source_id,
    citation_number:number,context:"research_profile"
   });
   if(insertError)throw insertError;
   setCitationDraft({number:"",source_id:""});setNotice("ارجاع به منبع متصل شد.");await refresh();
  }catch(e:any){setError(e?.code==="23505"?"این شماره ارجاع برای همین منبع قبلاً ثبت شده است.":e?.message||"ثبت ارجاع ناموفق بود.");}
  finally{setSaving(false);}
 }

 async function removeCitation(id:string){
  if(!window.confirm("این ارجاع از پرونده حذف شود؟"))return;
  setSaving(true);setError("");setNotice("");
  try{const {error:deleteError}=await (supabase as any).from("entity_source_links").delete().eq("workspace_id",WORKSPACE_ID).eq("entity_id",entityId).eq("id",id);if(deleteError)throw deleteError;setNotice("ارجاع حذف شد.");await refresh();}
  catch(e:any){setError(e?.message||"حذف ارجاع ناموفق بود.");}finally{setSaving(false);}
 }

 if(loading)return <section className="section-card" style={{marginTop:16}}><div className="loading-state"><span className="spinner"/>در حال بارگذاری اطلاعات ساختاریافته...</div></section>;

 return <section className="section-card structured-profile" style={{marginTop:16}}>
  <div className="section-head">
   <div><h2 className="section-title">اطلاعات ساختاریافته شبکه</h2><p className="section-subtitle">افراد کلیدی، نقش در اکوسیستم و ارجاعات پژوهشی؛ هر مورد مستقل و قابل ویرایش است.</p></div>
   <Pill tone="green">ساختاریافته</Pill>
  </div>
  {error?<div className="notice notice-error" style={{marginBottom:12}}>{error}</div>:null}
  {notice?<div className="notice notice-success" style={{marginBottom:12}}>{notice}</div>:null}
  <div className="structured-fields-grid">
   <div className="structured-field-panel">
    <div className="structured-field-heading"><Users size={17}/><div><strong>افراد کلیدی</strong><span>{faDigits(people.length)} نفر</span></div></div>
    {people.length?<div className="structured-row-list">{people.map((p)=>editingPerson?.id===p.id?
     <form key={p.id} className="structured-edit-form" onSubmit={updatePerson}>
      <input className="field-input" value={editingPerson.name} onChange={(e)=>setEditingPerson({...editingPerson,name:e.target.value})} placeholder="نام شخص" required/>
      <input className="field-input" value={editingPerson.role} onChange={(e)=>setEditingPerson({...editingPerson,role:e.target.value})} placeholder="سمت یا عنوان"/>
      <select className="field-select" value={editingPerson.source_id} onChange={(e)=>setEditingPerson({...editingPerson,source_id:e.target.value})}><option value="">بدون منبع</option>{sources.map((s)=><option key={s.id} value={s.id}>{s.title}</option>)}</select>
      <select className="field-select" value={editingPerson.status} onChange={(e)=>setEditingPerson({...editingPerson,status:e.target.value})}>{statusOptions.map((x)=><option key={x.value} value={x.value}>{x.label}</option>)}</select>
      <input className="field-input" type="number" min="0" max="1" step="0.05" value={editingPerson.confidence} onChange={(e)=>setEditingPerson({...editingPerson,confidence:e.target.value})} placeholder="میزان اطمینان (۰ تا ۱)"/>
      <div className="structured-actions"><button className="btn btn-primary" type="submit" disabled={saving}><Check size={14}/>ذخیره</button><button className="btn btn-secondary" type="button" onClick={()=>setEditingPerson(null)}><X size={14}/>انصراف</button></div>
     </form>:
     <div className="structured-data-row" key={p.id}>
      <div className="structured-row-main"><strong>{p.person_name}</strong>{p.role_title?<span>{p.role_title}</span>:null}<small>{sourceTitle(p.source_id)}</small><Pill tone={statusTone(p.verification_status)}>{statusLabel[p.verification_status]||p.verification_status}</Pill></div>
      <div className="structured-row-actions"><button className="icon-button" title="ویرایش" onClick={()=>setEditingPerson({id:p.id,name:p.person_name,role:p.role_title||"",source_id:p.source_id||"",status:p.verification_status,confidence:p.confidence==null?"":String(p.confidence)})}><Edit3 size={14}/></button>{canDelete?<button className="icon-button" title="حذف" disabled={saving} onClick={()=>void removePerson(p.id)}><Trash2 size={14}/></button>:null}</div>
     </div>
    )}</div>:<p className="entity-meta">فرد کلیدی ثبت نشده است.</p>}
    <form className="structured-add-form" onSubmit={savePerson}>
     <label className="field-label">افزودن فرد جدید</label>
     <input className="field-input" value={personDraft.name} onChange={(e)=>setPersonDraft({...personDraft,name:e.target.value})} placeholder="نام و نام خانوادگی" required/>
     <input className="field-input" value={personDraft.role} onChange={(e)=>setPersonDraft({...personDraft,role:e.target.value})} placeholder="سمت یا عنوان حرفه‌ای"/>
     <select className="field-select" value={personDraft.source_id} onChange={(e)=>setPersonDraft({...personDraft,source_id:e.target.value})}><option value="">اتصال منبع (اختیاری)</option>{sources.map((s)=><option key={s.id} value={s.id}>{s.title}</option>)}</select>
     <button className="btn btn-secondary" type="submit" disabled={saving||!personDraft.name.trim()}><Plus size={14}/>افزودن فرد</button>
    </form>
   </div>

   <div className="structured-field-panel">
    <div className="structured-field-heading"><Network size={17}/><div><strong>نقش در اکوسیستم</strong><span>{faDigits(roles.length)} نقش</span></div></div>
    {roles.length?<div className="structured-row-list">{roles.map((r)=>editingRole?.id===r.id?
     <form key={r.id} className="structured-edit-form" onSubmit={updateRole}>
      <input className="field-input" value={editingRole.category} onChange={(e)=>setEditingRole({...editingRole,category:e.target.value})} placeholder="دسته نقش (اختیاری)"/>
      <textarea className="field-textarea" rows={3} value={editingRole.description} onChange={(e)=>setEditingRole({...editingRole,description:e.target.value})} placeholder="شرح نقش در اکوسیستم" required/>
      <select className="field-select" value={editingRole.source_id} onChange={(e)=>setEditingRole({...editingRole,source_id:e.target.value})}><option value="">بدون منبع</option>{sources.map((s)=><option key={s.id} value={s.id}>{s.title}</option>)}</select>
      <select className="field-select" value={editingRole.status} onChange={(e)=>setEditingRole({...editingRole,status:e.target.value})}>{statusOptions.map((x)=><option key={x.value} value={x.value}>{x.label}</option>)}</select>
      <input className="field-input" type="number" min="0" max="1" step="0.05" value={editingRole.confidence} onChange={(e)=>setEditingRole({...editingRole,confidence:e.target.value})} placeholder="میزان اطمینان (۰ تا ۱)"/>
      <div className="structured-actions"><button className="btn btn-primary" type="submit" disabled={saving}><Check size={14}/>ذخیره</button><button className="btn btn-secondary" type="button" onClick={()=>setEditingRole(null)}><X size={14}/>انصراف</button></div>
     </form>:
     <div className="structured-data-row" key={r.id}>
      <div className="structured-row-main"><strong>{r.role_category||"نقش تجاری"}</strong><span>{r.role_description}</span><small>{sourceTitle(r.source_id)}</small><Pill tone={statusTone(r.verification_status)}>{statusLabel[r.verification_status]||r.verification_status}</Pill></div>
      <div className="structured-row-actions"><button className="icon-button" title="ویرایش" onClick={()=>setEditingRole({id:r.id,category:r.role_category||"",description:r.role_description,source_id:r.source_id||"",status:r.verification_status,confidence:r.confidence==null?"":String(r.confidence)})}><Edit3 size={14}/></button>{canDelete?<button className="icon-button" title="حذف" disabled={saving} onClick={()=>void removeRole(r.id)}><Trash2 size={14}/></button>:null}</div>
     </div>
    )}</div>:<p className="entity-meta">نقشی ثبت نشده است.</p>}
    <form className="structured-add-form" onSubmit={saveRole}>
     <label className="field-label">افزودن نقش جدید</label>
     <input className="field-input" value={roleDraft.category} onChange={(e)=>setRoleDraft({...roleDraft,category:e.target.value})} placeholder="عنوان کوتاه نقش (اختیاری)"/>
     <textarea className="field-textarea" rows={3} value={roleDraft.description} onChange={(e)=>setRoleDraft({...roleDraft,description:e.target.value})} placeholder="مثلاً نقش این مجموعه در زنجیره صادرات یا ارتباطات تجاری..." required/>
     <select className="field-select" value={roleDraft.source_id} onChange={(e)=>setRoleDraft({...roleDraft,source_id:e.target.value})}><option value="">اتصال منبع (اختیاری)</option>{sources.map((s)=><option key={s.id} value={s.id}>{s.title}</option>)}</select>
     <button className="btn btn-secondary" type="submit" disabled={saving||!roleDraft.description.trim()}><Plus size={14}/>افزودن نقش</button>
    </form>
   </div>

   <div className="structured-field-panel">
    <div className="structured-field-heading"><BookOpen size={17}/><div><strong>ارجاعات پژوهشی</strong><span>{faDigits(citations.length)} ارجاع</span></div></div>
    {citations.length?<div className="structured-row-list">{citations.map((c)=><div className="structured-data-row" key={c.id}>
     <div className="structured-row-main"><strong className="citation-number">[ {faDigits(c.citation_number)} ]</strong><span>{sourceTitle(c.source_id)}</span><small>{sourceMap.get(c.source_id)?.publisher||"مشخصات ناشر ثبت نشده"}</small></div>
     <div className="structured-row-actions">{sourceMap.get(c.source_id)?.url?<a className="icon-button" href={sourceMap.get(c.source_id)?.url||"#"} target="_blank" rel="noreferrer" title="مشاهده منبع"><BookOpen size={14}/></a>:null}{canDelete?<button className="icon-button" title="حذف ارجاع" disabled={saving} onClick={()=>void removeCitation(c.id)}><Trash2 size={14}/></button>:null}</div>
    </div>)}</div>:<p className="entity-meta">ارجاع مستقلی ثبت نشده است.</p>}
    <form className="structured-add-form" onSubmit={saveCitation}>
     <label className="field-label">افزودن شماره ارجاع</label>
     <input className="field-input" inputMode="numeric" dir="ltr" value={citationDraft.number} onChange={(e)=>setCitationDraft({...citationDraft,number:e.target.value})} placeholder="مثلاً ۳۳" required/>
     <select className="field-select" value={citationDraft.source_id} onChange={(e)=>setCitationDraft({...citationDraft,source_id:e.target.value})} required><option value="">انتخاب منبع اصلی</option>{sources.map((s)=><option key={s.id} value={s.id}>{s.title}</option>)}</select>
     <button className="btn btn-secondary" type="submit" disabled={saving||!citationDraft.number.trim()||!citationDraft.source_id}><Plus size={14}/>اتصال ارجاع</button>
    </form>
   </div>
  </div>
  <p className="structured-footnote">اطلاعات جدید با وضعیت «نیازمند راستی‌آزمایی» ذخیره می‌شوند. منبع و شماره ارجاع به‌صورت مستقل متصل می‌شوند؛ ثبت اطلاعات به‌معنای تأیید صحت آن نیست.</p>
 </section>;
}
