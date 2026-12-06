import { createBrowserClient } from "@supabase/ssr";
let browserClient: ReturnType<typeof createBrowserClient> | undefined;
export function createClient() {
  if (!browserClient) {
    const url=process.env.NEXT_PUBLIC_SUPABASE_URL; const key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    if (!url || !key) throw new Error("تنظیمات اتصال به پایگاه داده کامل نیست.");
    browserClient=createBrowserClient(url,key);
  }
  return browserClient;
}