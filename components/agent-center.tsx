"use client";
import {useCallback,useEffect,useMemo,useState} from "react";
import {Bot,CheckCircle2,Clock3,Plus,RefreshCw,ShieldCheck,XCircle,Zap} from "lucide-react";
import {createClient} from "@/lib/supabase/client";
import {WORKSPACE_ID} from "@/lib/constants";
import {formatDate} from "@/lib/format";
import {useAuth} from "@/components/auth/auth-provider";
import {LoadingState,PageHeader,Pill} from "@/components/ui";

type AgentRow={id:string;agent_key:string;display_name:string;status:string;access_mode:string;allowed_scopes:string[]};
type RunRow={id:string;task_type:string;status:string;input_summary:string;output_summary:string|null;error_summary:string|null;created_at:string;requested_channel:string;requester_label:string|null};
type ActionRow={id:string;action_type:string;approval_status:string;proposed_payload:any;target_entity_id:string|null;agent_run_id:string|null;created_at:string;rejection_reason:string|null};
type LogRow={id:number;tool_name:string;status:string;latency_ms:number;created_at:string;error_message:string|null};

const taskOptions=[
 {value:"research_company",label:"تحقیق درباره شرکت"},
 {value:"research_person",label:"تحقیق درباره شخص"},
 {value:"research_sector",label:"تحلیل یک حوزه تجاری"},
 {value:"market_scan",label:"پویش بازار"},
 {value:"profile_enrichment",label:"تکمیل پرونده موجود"},
 {value:"other",label:"سایر تسک‌ها"}
];
const taskLabels:Record<string,string>={research_company:"تحقیق شرکت",research_person:"تحقیق شخص",research_sector:"تحلیل حوزه",market_scan:"پویش بازار",profile_enrichment:"تکمیل پرونده",other:"تسک عمومی"};
const runLabels:Record<string,string>={queued:"در صف اجرا",running:"در حال اجرا",succeeded:"تکمیل‌شده",failed:"ناموفق",cancelled:"لغوشده"};
function runTone(status:string):"green"|"blue"|"amber"|"red"{if(status==="succeeded")return "green";if(status==="running")return "blue";if(status==="failed")return "red";return "amber";}
const actionLabels:Record<string,string>={create_entity:"ایجاد پرونده جدید",add_key_person:"افزودن فرد کلیدی",add_ecosystem_role:"افزودن نقش اکوسیستم",link_source:"اتصال ارجاع به منبع",add_entity_fact:"افزودن گزاره"};

const payloadLabels:Record<string,string>={entity_type:"نوع پرونده",display_name:"نام",organization_type:"نوع سازمان",legal_name:"نام ثبتی",trading_name:"نام تجاری",website:"وب‌سایت",description:"توضیحات",first_name:"نام",last_name:"نام خانوادگی",professional_title:"عنوان حرفه‌ای",person_name:"فرد کلیدی",role_title:"سمت",role_category:"دسته نقش",role_description:"شرح نقش",fact_key:"کلید داده",value_json:"مقدار داده",citation_number:"شماره ارجاع",source_id:"شناسه منبع",notes:"یادداشت",context:"زمینه ارجاع"};
function payloadValue(value:any){if(value==null)return "—";if(typeof value==="object")return JSON.stringify(value);return String(value);}
export function AgentCenter(){
 const supabase=useMemo(()=>createClient(),[]);
 const {user,membership}=useAuth();
 const [agent,setAgent]=useState<AgentRow|null>(null);
 const [runs,setRuns]=useState<RunRow[]>([]);
 const [actions,setActions]=useState<ActionRow[]>([]);
 const [logs,setLogs]=useState<LogRow[]>([]);
 const [entityNames,setEntityNames]=useState<Record<string,string>>({});
 const [loading,setLoading]=useState(true);
 const [saving,setSaving]=useState(false);
 const [error,setError]=useState("");
 const [notice,setNotice]=useState("");
 const [taskType,setTaskType]=useState("research_company");
 const [summary,setSummary]=useState("");
 const [instructions,setInstructions]=useState("");

 const refresh=useCallback(async()=>{
  setLoading(true);setError("");
  try{
   const [agentRes,runsRes,actionsRes,logsRes]=await Promise.all([
    (supabase as any).from("agent_registry").select("id,agent_key,display_name,status,access_mode,allowed_scopes").eq("workspace_id",WORKSPACE_ID).eq("agent_key","muse.ai").maybeSingle(),
    (supabase as any).from("agent_runs").select("id,task_type,status,input_summary,output_summary,error_summary,created_at,requested_channel,requester_label").eq("workspace_id",WORKSPACE_ID).order("created_at",{ascending:false}).limit(20),
    (supabase as any).from("agent_actions").select("id,action_type,approval_status,proposed_payload,target_entity_id,agent_run_id,created_at,rejection_reason").eq("workspace_id",WORKSPACE_ID).eq("approval_status","pending").order("created_at",{ascending:false}).limit(20),
    (supabase as any).from("agent_execution_logs").select("id,tool_name,status,latency_ms,created_at,error_message").eq("workspace_id",WORKSPACE_ID).order("created_at",{ascending:false}).limit(12)
   ]);
   const failed=[agentRes,runsRes,actionsRes,logsRes].find((x:any)=>x.error);
   if(failed?.error)throw failed.error;
   const nextActions=(actionsRes.data||[]) as ActionRow[];
   const entityIds=[...new Set(nextActions.map((x)=>x.target_entity_id).filter((x):x is string=>Boolean(x)))];
   const entityRes=entityIds.length
    ? await (supabase as any).from("entities").select("id,display_name").eq("workspace_id",WORKSPACE_ID).in("id",entityIds)
    : {data:[],error:null};
   if(entityRes.error)throw entityRes.error;
   const nameMap:Record<string,string>={};
   (entityRes.data||[]).forEach((x:any)=>{nameMap[x.id]=x.display_name;});
   setAgent(agentRes.data||null);setRuns(runsRes.data||[]);setActions(nextActions);setLogs(logsRes.data||[]);setEntityNames(nameMap);
  }catch(e:any){setError(e?.message||"دریافت وضعیت Agentها ناموفق بود.");}
  finally{setLoading(false);}
 },[supabase]);

 useEffect(()=>{void refresh();},[refresh]);

 const canManage=["owner","admin"].includes(membership?.role||"");
 const canCreate=["owner","admin","editor"].includes(membership?.role||"");
 const pendingCount=actions.length;
 const queuedCount=runs.filter((x)=>x.status==="queued").length;
 const runningCount=runs.filter((x)=>x.status==="running").length;
 const completedCount=runs.filter((x)=>x.status==="succeeded").length;

 async function createTask(event:React.FormEvent){
  event.preventDefault();
  if(!agent||!summary.trim()||!user)return;
  setSaving(true);setError("");setNotice("");
  try{
   const {error:insertError}=await (supabase as any).from("agent_runs").insert({
    workspace_id:WORKSPACE_ID,agent_id:agent.id,task_type:taskType,status:"queued",
    input_summary:summary.trim(),task_payload:{prompt:instructions.trim(),origin:"panel"},
    requested_channel:"panel",requester_label:user.email||"کاربر پنل",initiated_by:user.id
   });
   if(insertError)throw insertError;
   setSummary("");setInstructions("");setNotice("تسک در صف Muse ثبت شد. پس از اتصال Worker، اجرا و نتیجه در همین بخش نمایش داده می‌شود.");
   await refresh();
  }catch(e:any){setError(e?.message||"ثبت تسک ناموفق بود.");}
  finally{setSaving(false);}
 }

 async function decideAction(action:ActionRow,decision:"approved"|"rejected"){
  if(!user)return;
  const reason=decision==="rejected"?"ردشده از پنل توسط مالک":null;
  setSaving(true);setError("");setNotice("");
  try{
   const patch:any=decision==="approved"
    ? {approval_status:"approved",approved_by:user.id,approved_at:new Date().toISOString(),rejection_reason:null}
    : {approval_status:"rejected",rejection_reason:reason};
   const {error:updateError}=await (supabase as any).from("agent_actions").update(patch).eq("workspace_id",WORKSPACE_ID).eq("id",action.id).eq("approval_status","pending");
   if(updateError)throw updateError;
   setNotice(decision==="approved"?"پیشنهاد تأیید شد؛ Muse می‌تواند اجرای همان اقدام تأییدشده را انجام دهد.":"پیشنهاد رد شد و قابل اجرا نیست.");
   await refresh();
  }catch(e:any){setError(e?.message||"ثبت تصمیم ناموفق بود.");}
  finally{setSaving(false);}
 }

 if(loading)return <LoadingState/>;
 return <>
  <PageHeader eyebrow="اتوماسیون و عامل‌ها" title="مرکز Agentها" description="مدیریت تسک‌های پژوهشی، پیگیری اجرای Muse و تأیید تغییرات پیشنهادی در شبکه تجاری." actions={<button className="btn btn-secondary" onClick={()=>void refresh()}><RefreshCw size={15}/>به‌روزرسانی</button>}/>
  {error?<div className="notice notice-error" style={{marginBottom:14}}>{error}</div>:null}
  {notice?<div className="notice notice-success" style={{marginBottom:14}}>{notice}</div>:null}
  <div className="stat-grid agent-stat-grid">
   <div className="stat-card"><div className="stat-top"><span className="stat-label">تسک‌های در صف</span><span className="stat-icon amber"><Clock3 size={18}/></span></div><div className="stat-value">{queuedCount.toLocaleString("fa-IR")}</div><div className="stat-caption">منتظر دریافت توسط Muse</div></div>
   <div className="stat-card"><div className="stat-top"><span className="stat-label">در حال اجرا</span><span className="stat-icon blue"><Zap size={18}/></span></div><div className="stat-value">{runningCount.toLocaleString("fa-IR")}</div><div className="stat-caption">تسک‌های فعال</div></div>
   <div className="stat-card"><div className="stat-top"><span className="stat-label">تکمیل‌شده</span><span className="stat-icon"><CheckCircle2 size={18}/></span></div><div className="stat-value">{completedCount.toLocaleString("fa-IR")}</div><div className="stat-caption">در ۲۰ اجرای اخیر</div></div>
   <div className="stat-card"><div className="stat-top"><span className="stat-label">پیشنهادهای منتظر تأیید</span><span className="stat-icon red"><ShieldCheck size={18}/></span></div><div className="stat-value">{pendingCount.toLocaleString("fa-IR")}</div><div className="stat-caption">نیازمند تصمیم مالک یا مدیر</div></div>
  </div>

  <div className="content-grid agent-main-grid">
   <section className="section-card">
    <div className="section-head"><div><h2 className="section-title">تعریف تسک برای Muse</h2><p className="section-subtitle">پژوهش شرکت، بررسی شخص، تحلیل حوزه یا تکمیل پرونده</p></div><Bot size={19} color="#167c72"/></div>
    {!agent?<div className="notice notice-warning">هویت Muse در فضای کاری فعال نیست؛ ابتدا اتصال Agent را پیکربندی کن.</div>:<>
     <div className="agent-identity"><div className="agent-identity-icon"><Bot size={20}/></div><div><strong>{agent.display_name}</strong><span>دسترسی محدود به فضای کاری · {agent.allowed_scopes.length.toLocaleString("fa-IR")} مجوز</span></div><Pill tone="green">ثبت‌شده</Pill></div>
     <div className="notice notice-warning" style={{marginTop:12}}>درگاه MCP و هویت Muse فعال‌اند؛ برای اجرای تسک‌ها باید Worker سمت Muse به درگاه متصل باشد.</div>
     {canCreate?<form className="agent-task-form" onSubmit={createTask}>
      <div className="field"><label className="field-label">نوع تسک</label><select className="field-select" value={taskType} onChange={(e)=>setTaskType(e.target.value)}>{taskOptions.map((x)=><option key={x.value} value={x.value}>{x.label}</option>)}</select></div>
      <div className="field"><label className="field-label">عنوان و هدف تسک</label><input className="field-input" value={summary} onChange={(e)=>setSummary(e.target.value)} placeholder="مثلاً بررسی شرکت‌های فعال در حوزه سنگ‌آهن افغانستان" required/></div>
      <div className="field"><label className="field-label">دستورالعمل تکمیلی (اختیاری)</label><textarea className="field-textarea" rows={4} value={instructions} onChange={(e)=>setInstructions(e.target.value)} placeholder="منابع معتبر را بررسی کن، اطلاعات را با ارجاع ثبت کن و موارد تأییدنشده را مشخص کن..."/></div>
      <button className="btn btn-primary" type="submit" disabled={saving||!summary.trim()}><Plus size={15}/>ثبت تسک در صف Muse</button>
     </form>:<div className="notice notice-warning" style={{marginTop:14}}>برای تعریف تسک، نقش ویرایشگر، مدیر یا مالک لازم است.</div>}
    </>}
   </section>
   <section className="section-card">
    <div className="section-head"><div><h2 className="section-title">درگاه و سطح دسترسی</h2><p className="section-subtitle">کنترل اتصال سرویس هوشمند</p></div><ShieldCheck size={19} color="#167c72"/></div>
    <div className="agent-connection"><span className="agent-connection-dot"/><div><strong>درگاه MoneyMap MCP فعال است</strong><p>اتصال از طریق HTTPS و کلید اختصاصی Agent</p></div></div>
    <div className="insight-list agent-scope-list">
     <div className="insight-row"><span className="insight-dot"/><div><strong>خواندن شبکه</strong><p>اشخاص، سازمان‌ها، حوزه‌ها، افراد کلیدی و روابط</p></div></div>
     <div className="insight-row"><span className="insight-dot"/><div><strong>پژوهش بازار</strong><p>سیگنال‌های عرضه و تقاضا، فرصت‌ها و منابع</p></div></div>
     <div className="insight-row"><span className="insight-dot"/><div><strong>ایجاد تسک</strong><p>ثبت و پیگیری تسک‌های تحقیقاتی در صف</p></div></div>
     <div className="insight-row"><span className="insight-dot"/><div><strong>ثبت پیشنهاد</strong><p>هر تغییر داده ابتدا در صف تأیید انسانی قرار می‌گیرد</p></div></div>
    </div>
    <p className="agent-footnote">عامل به SQL آزاد یا تغییر مستقیم اطلاعات اصلی دسترسی ندارد. اجرای پیشنهاد فقط پس از تأیید مالک یا مدیر ممکن است.</p>
   </section>
  </div>

  <div className="content-grid agent-lower-grid">
   <section className="section-card">
    <div className="section-head"><div><h2 className="section-title">صف اجرا و تاریخچه تسک‌ها</h2><p className="section-subtitle">{runs.length.toLocaleString("fa-IR")} اجرای اخیر</p></div><Clock3 size={18} color="#167c72"/></div>
    {runs.length?<div className="agent-run-list">{runs.map((run)=><div className="agent-run-row" key={run.id}>
     <div className="agent-run-main"><strong>{taskLabels[run.task_type]||run.task_type}</strong><span>{run.input_summary}</span><small>{formatDate(run.created_at)} · {run.requested_channel==="telegram"?"تلگرام":run.requested_channel==="panel"?"پنل":run.requested_channel} · {run.requester_label||"درخواست‌کننده نامشخص"}</small>{run.output_summary?<p>{run.output_summary}</p>:null}{run.error_summary?<p className="agent-error-text">{run.error_summary}</p>:null}</div>
     <Pill tone={runTone(run.status)}>{runLabels[run.status]||run.status}</Pill>
    </div>)}</div>:<div className="empty-state"><div className="empty-icon"><Bot size={22}/></div><h3>هنوز تسکی ثبت نشده</h3><p>اولین مأموریت پژوهشی را از فرم بالا تعریف کن.</p></div>}
   </section>
   <section className="section-card">
    <div className="section-head"><div><h2 className="section-title">پیشنهادهای نیازمند تأیید</h2><p className="section-subtitle">عامل هیچ تغییری را بدون اجازه اعمال نمی‌کند</p></div><ShieldCheck size={18} color="#167c72"/></div>
    {actions.length?<div className="agent-action-list">{actions.map((action)=><div className="agent-action-card" key={action.id}>
     <div className="agent-action-top"><strong>{actionLabels[action.action_type]||action.action_type}</strong><Pill tone="amber">در انتظار تأیید</Pill></div>
     <p className="agent-action-entity">{action.target_entity_id?(entityNames[action.target_entity_id]||"پرونده هدف"):"پرونده جدید"}</p>
     <div className="agent-action-payload">{Object.entries(action.proposed_payload||{}).map(([key,value])=><div key={key}><span>{payloadLabels[key]||key}</span><strong>{payloadValue(value)}</strong></div>)}</div>
     {canManage?<div className="agent-action-buttons"><button className="btn btn-primary" disabled={saving} onClick={()=>void decideAction(action,"approved")}><CheckCircle2 size={14}/>تأیید</button><button className="btn btn-danger" disabled={saving} onClick={()=>void decideAction(action,"rejected")}><XCircle size={14}/>رد پیشنهاد</button></div>:<p className="agent-footnote">برای تصمیم‌گیری به نقش مالک یا مدیر نیاز است.</p>}
    </div>)}</div>:<div className="empty-state"><div className="empty-icon"><ShieldCheck size={22}/></div><h3>پیشنهاد معلقی وجود ندارد</h3><p>هر زمان Muse پیشنهادی ثبت کند، قبل از اعمال اینجا نمایش داده می‌شود.</p></div>}
   </section>
  </div>

  <section className="section-card" style={{marginTop:16}}>
   <div className="section-head"><div><h2 className="section-title">گزارش اجرای ابزارها</h2><p className="section-subtitle">ثبت نام ابزار، زمان اجرا و خطاها؛ بدون ذخیره مقادیر حساس ورودی</p></div><Zap size={18} color="#167c72"/></div>
   {logs.length?<div className="agent-log-list">{logs.map((log)=><div className="agent-log-row" key={log.id}><div><strong>{log.tool_name}</strong><small>{formatDate(log.created_at)} · {log.latency_ms.toLocaleString("fa-IR")} ms</small>{log.error_message?<p className="agent-error-text">{log.error_message}</p>:null}</div><Pill tone={log.status==="OK"?"green":"red"}>{log.status==="OK"?"موفق":"خطا"}</Pill></div>)}</div>:<p className="entity-meta">هنوز فراخوانی ثبت‌شده‌ای برای درگاه وجود ندارد.</p>}
  </section>
 </>;
}
