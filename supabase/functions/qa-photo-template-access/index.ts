import { createClient } from 'npm:@supabase/supabase-js@2';
import { createTemplateHandler } from './policy.mjs';

const origins = new Set([
 'https://cizekanek-cyber.github.io',
 'https://qastudioaipro.com',
 'https://www.qastudioaipro.com',
]);
const site = Deno.env.get('SITE_URL');
if (site) {
 try { origins.add(new URL(site).origin); } catch { /* do not broaden CORS */ }
}
const url = Deno.env.get('SUPABASE_URL');
const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
const client = url && key ? createClient(url, key, {
 auth: {persistSession:false, autoRefreshToken:false, detectSessionInUrl:false},
}) : null;
function db() {
 if (!client) throw new Error('Backend unavailable');
 return client;
}

Deno.serve(createTemplateHandler({
 origins,
 async authenticate(token: string) {
  const {data, error} = await db().auth.getUser(token);
  if (error) {
   if ([400,401,403].includes(error.status ?? 0)) return null;
   throw new Error('Auth unavailable');
  }
  return data.user;
 },
 isOwner(id: string) {
  const ownerId = Deno.env.get('ADMIN_USER_ID');
  return Boolean(ownerId && ownerId === id);
 },
 enabled() {
  return Deno.env.get('QA_PHOTO_VIP_ENABLED') === 'true';
 },
 async findGrant(userId: string, plan: string, now: string) {
  const {data,error} = await db().from('qa_editor_grants')
   .select('user_id,plan,livemode,refunded,expires_at')
   .eq('user_id',userId).eq('plan',plan).eq('livemode',true)
   .eq('refunded',false).gt('expires_at',now)
   .order('expires_at',{ascending:false}).limit(1).maybeSingle();
  if (error) throw new Error('VIP status unavailable');
  return data;
 },
 async findSubscription(userId: string, now: string) {
  const {data,error} = await db().from('qa_subscriptions')
   .select('user_id,plan,status,period_end')
   .eq('user_id',userId).eq('plan','vip_month').eq('status','active')
   .gt('period_end',now).order('period_end',{ascending:false}).limit(1).maybeSingle();
  if (error) throw new Error('VIP status unavailable');
  return data;
 },
 async loadRecipe(id: string) {
  const {data,error} = await db().from('qa_photo_template_recipes').select('recipe').eq('id',id).maybeSingle();
  if (error || !data) throw new Error('Private recipe unavailable');
  return data.recipe;
 },
}));
