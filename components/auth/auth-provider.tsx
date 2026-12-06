"use client";
import {createContext,useCallback,useContext,useEffect,useMemo,useState} from "react";
import type {User} from "@supabase/supabase-js";
import {createClient} from "@/lib/supabase/client";
import {WORKSPACE_ID} from "@/lib/constants";
type Membership={role:string;status:string}|null;
type AuthContextValue={user:User|null;membership:Membership;loading:boolean;membershipLoading:boolean;refreshMembership:()=>Promise<Membership>;signOut:()=>Promise<void>};
const AuthContext=createContext<AuthContextValue|null>(null);
export function AuthProvider({children}:{children:React.ReactNode}) {
  const supabase=useMemo(()=>createClient(),[]); const [user,setUser]=useState<User|null>(null); const [membership,setMembership]=useState<Membership>(null);
  const [loading,setLoading]=useState(true); const [membershipLoading,setMembershipLoading]=useState(false);
  useEffect(()=>{
    let alive=true;
    supabase.auth.getUser().then((result:any)=>{if(alive){setUser(result.data.user??null);setLoading(false);}}).catch(()=>{if(alive)setLoading(false);});
    const {data:{subscription}}=supabase.auth.onAuthStateChange((_event:any,session:any)=>{setUser(session?.user??null);setLoading(false);});
    return ()=>{alive=false;subscription.unsubscribe();};
  },[supabase]);
  const refreshMembership=useCallback(async()=>{
    if(!user||!WORKSPACE_ID){setMembership(null);return null;}
    const {data,error}=await (supabase as any).from("workspace_members").select("role,status").eq("workspace_id",WORKSPACE_ID).eq("user_id",user.id).maybeSingle();
    if(error){setMembership(null);return null;}
    const next=data?{role:data.role,status:data.status}:null;setMembership(next);return next;
  },[supabase,user]);
  useEffect(()=>{
    let alive=true;
    if(!user){setMembership(null);setMembershipLoading(false);return;}
    setMembershipLoading(true);
    (supabase as any).from("workspace_members").select("role,status").eq("workspace_id",WORKSPACE_ID).eq("user_id",user.id).maybeSingle()
      .then(({data}:any)=>{if(alive){setMembership(data?{role:data.role,status:data.status}:null);setMembershipLoading(false);}})
      .catch(()=>{if(alive){setMembership(null);setMembershipLoading(false);}});
    return ()=>{alive=false;};
  },[supabase,user]);
  const signOut=useCallback(async()=>{await supabase.auth.signOut();setUser(null);setMembership(null);},[supabase]);
  const value=useMemo(()=>({user,membership,loading,membershipLoading,refreshMembership,signOut}),[user,membership,loading,membershipLoading,refreshMembership,signOut]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
export function useAuth(){const value=useContext(AuthContext);if(!value)throw new Error("useAuth must be used inside AuthProvider");return value;}