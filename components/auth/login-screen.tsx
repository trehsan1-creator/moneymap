"use client";
import {useState} from "react";
import {ArrowLeft,KeyRound,LockKeyhole,Mail,Network,UserRoundPlus} from "lucide-react";
import {createClient} from "@/lib/supabase/client";
export function LoginScreen(){
  const supabase=createClient();const [mode,setMode]=useState<"login"|"signup">("login");const [email,setEmail]=useState("");const [password,setPassword]=useState("");
  const [busy,setBusy]=useState(false);const [message,setMessage]=useState("");const [error,setError]=useState("");
  async function submit(event:React.FormEvent){event.preventDefault();setBusy(true);setMessage("");setError("");
    try{
      if(mode==="signup"){
        const {data,error:authError}=await supabase.auth.signUp({email:email.trim(),password,options:{emailRedirectTo:window.location.origin}});
        if(authError)throw authError;
        if(data.session)setMessage("حساب ساخته شد. مرحله بعد، راه‌اندازی فضای کاری است.");
        else{setMessage("حساب ساخته شد. اگر تأیید ایمیل فعال باشد، لینک ارسال‌شده را باز کن و سپس وارد شو.");setMode("login");}
      }else{
        const {error:authError}=await supabase.auth.signInWithPassword({email:email.trim(),password});
        if(authError)throw authError;
      }
    }catch(e:any){setError(e?.message||"ورود انجام نشد. دوباره تلاش کن.");}
    finally{setBusy(false);}
  }
  return <main className="auth-page"><section className="auth-card">
    <div className="auth-brand"><div className="brand-mark"><Network size={22}/></div><div><div className="brand-name">MoneyMap</div><div className="brand-subtitle">شبکه تجاری ایران و افغانستان</div></div></div>
    <h1 className="auth-title">{mode==="login"?"ورود به فضای کاری":"ساخت حساب کاربری"}</h1>
    <p className="auth-description">شبکه ارتباطات، پروفایل‌های تجاری و فرصت‌های بازار را در یک محیط یکپارچه مدیریت کن.</p>
    <div className="auth-tabs"><button type="button" className={"auth-tab "+(mode==="login"?"active":"")} onClick={()=>{setMode("login");setError("");setMessage("");}}>ورود</button><button type="button" className={"auth-tab "+(mode==="signup"?"active":"")} onClick={()=>{setMode("signup");setError("");setMessage("");}}>ثبت‌نام</button></div>
    <form onSubmit={submit}>
      <div className="field"><label className="field-label">ایمیل</label><div style={{position:"relative"}}><Mail size={16} style={{position:"absolute",right:13,top:14,color:"#93a0ae"}}/><input className="field-input" style={{paddingRight:39}} type="email" autoComplete="email" required value={email} onChange={(e)=>setEmail(e.target.value)} placeholder="name@company.com" dir="ltr"/></div></div>
      <div className="field" style={{marginTop:13}}><label className="field-label">رمز عبور</label><div style={{position:"relative"}}><LockKeyhole size={16} style={{position:"absolute",right:13,top:14,color:"#93a0ae"}}/><input className="field-input" style={{paddingRight:39}} type="password" autoComplete={mode==="login"?"current-password":"new-password"} required minLength={8} value={password} onChange={(e)=>setPassword(e.target.value)} placeholder="حداقل ۸ کاراکتر" dir="ltr"/></div></div>
      {error?<div className="notice notice-error">{error}</div>:null}{message?<div className="notice notice-success">{message}</div>:null}
      <button className="btn btn-primary" type="submit" disabled={busy} style={{width:"100%",marginTop:19}}>{busy?<span className="spinner"/>:mode==="login"?<KeyRound size={16}/>:<UserRoundPlus size={16}/>} {busy?"در حال انجام...":mode==="login"?"ورود به مانی‌مپ":"ساخت حساب"} {!busy?<ArrowLeft size={15}/>:null}</button>
    </form>
    <div className="auth-footnote">دسترسی به اطلاعات فضای کاری فقط برای اعضای مجاز امکان‌پذیر است.</div>
  </section></main>;
}