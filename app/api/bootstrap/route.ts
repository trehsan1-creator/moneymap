import {NextResponse} from "next/server";
import {timingSafeEqual} from "node:crypto";
import {createServerSupabaseClient} from "@/lib/supabase/server";
export async function POST(request:Request){
  try{
    const supabase=await createServerSupabaseClient();const {data:{user},error:userError}=await supabase.auth.getUser();
    if(userError||!user)return NextResponse.json({error:"ابتدا وارد حساب کاربری شو."},{status:401});
    const body=await request.json().catch(()=>({}));const submitted=typeof body?.key==="string"?body.key:"";
    const expected=process.env.MONEYMAP_BOOTSTRAP_KEY||"";const workspaceId=process.env.NEXT_PUBLIC_WORKSPACE_ID||"";
    if(!expected||!workspaceId||submitted.length!==expected.length)return NextResponse.json({error:"کد راه‌اندازی معتبر نیست."},{status:403});
    if(!timingSafeEqual(Buffer.from(submitted),Buffer.from(expected)))return NextResponse.json({error:"کد راه‌اندازی معتبر نیست."},{status:403});
    const {error}=await (supabase as any).rpc("claim_first_workspace_owner",{p_workspace_id:workspaceId,p_bootstrap_key:expected});
    if(error)return NextResponse.json({error:"این فضای کاری قبلاً راه‌اندازی شده یا کد مصرف شده است."},{status:409});
    return NextResponse.json({ok:true});
  }catch{return NextResponse.json({error:"خطای داخلی در راه‌اندازی فضای کاری."},{status:500});}
}