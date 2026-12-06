"use client";
import {useState} from "react";
import {KeyRound,ShieldCheck} from "lucide-react";
import {useAuth} from "@/components/auth/auth-provider";
import {LoginScreen} from "@/components/auth/login-screen";
import {AppShell} from "@/components/app-shell";
function BootstrapScreen(){
  const {refreshMembership}=useAuth();const [key,setKey]=useState("");const [busy,setBusy]=useState(false);const [error,setError]=useState("");
  async function submit(event:React.FormEvent){event.preventDefault();setBusy(true);setError("");try{
    const response=await fetch("/api/bootstrap",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({key})});
    const payload=await response.json();if(!response.ok)throw new Error(payload.error||"راه‌اندازی انجام نشد.");await refreshMembership();
  }catch(e:any){setError(e?.message||"کد راه‌اندازی معتبر نیست.");}finally{setBusy(false);}}
  return <main className="auth-page"><section className="bootstrap-card"><div className="empty-icon"><ShieldCheck size={23}/></div>
    <h1 className="auth-title" style={{marginTop:16}}>راه‌اندازی فضای کاری</h1>
    <p className="auth-description">این فضای کاری هنوز مالک ندارد. کد یک‌بارمصرف راه‌اندازی را وارد کن تا حساب فعلی به‌عنوان مالک اصلی ثبت شود.</p>
    <form onSubmit={submit}><div className="field"><label className="field-label">کد راه‌اندازی</label><div style={{position:"relative"}}><KeyRound size={16} style={{position:"absolute",right:13,top:14,color:"#93a0ae"}}/><input className="field-input" style={{paddingRight:39}} type="password" autoComplete="one-time-code" value={key} onChange={(e)=>setKey(e.target.value)} required placeholder="کد یک‌بارمصرف را وارد کن" dir="ltr"/></div></div>
    {error?<div className="notice notice-error">{error}</div>:null}<button className="btn btn-primary" type="submit" disabled={busy||key.length<20} style={{width:"100%",marginTop:18}}>{busy?<span className="spinner"/>:<ShieldCheck size={16}/>} {busy?"در حال ثبت مالک...":"ثبت مالک فضای کاری"}</button></form>
    <p className="auth-footnote">این کد فقط یک‌بار مصرف می‌شود و در مرورگر یا کد منبع ذخیره نمی‌شود.</p>
  </section></main>;
}
export function AuthGate({children}:{children:React.ReactNode}){
  const {user,membership,loading,membershipLoading}=useAuth();
  if(loading||(user&&membershipLoading))return <main className="auth-page"><div className="loading-state"><span className="spinner"/>در حال بررسی دسترسی...</div></main>;
  if(!user)return <LoginScreen/>;if(!membership||membership.status!=="active")return <BootstrapScreen/>;return <AppShell>{children}</AppShell>;
}