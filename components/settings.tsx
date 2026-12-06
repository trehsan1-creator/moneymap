"use client";
import {LogOut,ShieldCheck,UserRound} from "lucide-react";
import {useAuth} from "@/components/auth/auth-provider";
import {PageHeader,Pill} from "@/components/ui";
export function SettingsPage(){
 const {user,membership,signOut}=useAuth();
 return <><PageHeader eyebrow="مدیریت فضای کاری" title="تنظیمات" description="اطلاعات حساب و وضعیت دسترسی فعلی را مشاهده کن."/>
 <div className="content-grid">
  <section className="section-card"><div className="section-head"><div><h2 className="section-title">حساب کاربری</h2><p className="section-subtitle">اطلاعات ورود فعلی</p></div><UserRound size={19} color="#167c72"/></div>
   <div className="insight-list"><div className="insight-row"><span className="insight-dot"/><div><strong>ایمیل</strong><p dir="ltr" style={{textAlign:"right"}}>{user?.email||"—"}</p></div></div><div className="insight-row"><span className="insight-dot"/><div><strong>نقش در فضای کاری</strong><p><Pill>{membership?.role==="owner"?"مالک":membership?.role||"عضو"}</Pill></p></div></div><div className="insight-row"><span className="insight-dot"/><div><strong>وضعیت دسترسی</strong><p><Pill>فعال</Pill></p></div></div></div>
   <button className="btn btn-danger" style={{marginTop:22}} onClick={()=>signOut()}><LogOut size={16}/>خروج از حساب</button>
  </section>
  <section className="section-card"><div className="section-head"><div><h2 className="section-title">پیکربندی مانی‌مپ</h2><p className="section-subtitle">اطلاعات محیط عملیاتی</p></div><ShieldCheck size={19} color="#167c72"/></div>
   <div className="insight-list"><div className="insight-row"><span className="insight-dot"/><div><strong>زبان پیش‌فرض</strong><p>فارسی · راست‌چین</p></div></div><div className="insight-row"><span className="insight-dot"/><div><strong>منطقه زمانی</strong><p>Asia/Tehran</p></div></div><div className="insight-row"><span className="insight-dot"/><div><strong>پایگاه داده</strong><p>Supabase · PostgreSQL 17</p></div></div><div className="insight-row"><span className="insight-dot"/><div><strong>نقشه پایه</strong><p>OpenStreetMap</p></div></div></div>
  </section>
 </div></>;
}