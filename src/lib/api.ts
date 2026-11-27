import { supabase } from './supabase';
import type {
  AppNotification, CollectionPoint, Coupon, Delivery, DeliveryLookup, Device, Partner, PointsTx,
  Profile, PublicStats, Redemption, Role
} from './types';

/** Lanza el error de Supabase si existe y devuelve los datos tipados. */
function unwrap<T>(res: { data: unknown; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
}

function requireOnline() {
  if (!navigator.onLine) throw new Error('Sin conexión a internet. La operación no se realizó.');
}

const DELIVERY_SELECT = '*, collection_points(name), electronic_devices(name, slug)';

// ---------------- Catálogos públicos
export const api = {
  async publicStats(): Promise<PublicStats> {
    return unwrap<PublicStats>(await supabase.rpc('public_stats'));
  },
  async devices(includeInactive = false): Promise<Device[]> {
    let q = supabase.from('electronic_devices').select('*').order('name');
    if (!includeInactive) q = q.eq('is_active', true);
    return unwrap<Device[]>(await q);
  },
  async points(): Promise<CollectionPoint[]> {
    return unwrap<CollectionPoint[]>(
      await supabase.from('collection_points').select('*, accepted_devices(device_id)').order('name')
    );
  },
  async partners(): Promise<Partner[]> {
    return unwrap<Partner[]>(await supabase.from('partners').select('*').order('name'));
  },
  async coupons(): Promise<Coupon[]> {
    return unwrap<Coupon[]>(
      await supabase.from('coupons').select('*, partners(name, logo_url, is_active)').order('cost_points')
    );
  },

  // ---------------- Usuario
  async myProfile(uid: string): Promise<Profile | null> {
    const res = await supabase.from('profiles').select('*').eq('id', uid).maybeSingle();
    return unwrap<Profile | null>(res);
  },
  async updateMyName(uid: string, first_name: string, last_name: string) {
    requireOnline();
    unwrap(await supabase.from('profiles').update({ first_name, last_name }).eq('id', uid));
  },
  async myDeliveries(uid: string): Promise<Delivery[]> {
    return unwrap<Delivery[]>(
      await supabase.from('deliveries').select(DELIVERY_SELECT).eq('user_id', uid).order('created_at', { ascending: false })
    );
  },
  async delivery(id: string): Promise<Delivery | null> {
    return unwrap<Delivery | null>(await supabase.from('deliveries').select(DELIVERY_SELECT).eq('id', id).maybeSingle());
  },
  async createDelivery(input: { point: string; device: number; quantity: number; condition: string; dataErased: boolean; notes: string }): Promise<Delivery> {
    requireOnline();
    return unwrap<Delivery>(
      await supabase.rpc('create_delivery', {
        p_point: input.point, p_device: input.device, p_quantity: input.quantity,
        p_condition: input.condition, p_data_erased: input.dataErased, p_notes: input.notes
      })
    );
  },
  async cancelDelivery(id: string) {
    requireOnline();
    return unwrap<Delivery>(await supabase.rpc('cancel_delivery', { p_delivery: id }));
  },
  async myPointsTx(uid: string): Promise<PointsTx[]> {
    return unwrap<PointsTx[]>(
      await supabase.from('eco_points_transactions').select('*').eq('user_id', uid).order('created_at', { ascending: false }).limit(100)
    );
  },
  async myRedemptions(uid: string): Promise<Redemption[]> {
    return unwrap<Redemption[]>(
      await supabase.from('coupon_redemptions')
        .select('*, coupons(title, benefit, expires_at, conditions, partners(name, logo_url))')
        .eq('user_id', uid).order('created_at', { ascending: false })
    );
  },
  async redeem(couponId: string): Promise<Redemption> {
    requireOnline();
    return unwrap<Redemption>(await supabase.rpc('redeem_coupon', { p_coupon: couponId }));
  },
  async notifications(uid: string): Promise<AppNotification[]> {
    return unwrap<AppNotification[]>(
      await supabase.from('notifications').select('*').eq('user_id', uid).order('created_at', { ascending: false }).limit(20)
    );
  },
  async markNotificationsRead(uid: string) {
    unwrap(await supabase.from('notifications').update({ is_read: true }).eq('user_id', uid).eq('is_read', false));
  },

  // ---------------- Encargado
  async myStaffPoints(uid: string): Promise<{ point_id: string; collection_points: { name: string } | null }[]> {
    return unwrap(await supabase.from('collection_point_staff').select('point_id, collection_points(name)').eq('user_id', uid));
  },
  async staffDeliveries(pointIds: string[]): Promise<Delivery[]> {
    if (!pointIds.length) return [];
    return unwrap<Delivery[]>(
      await supabase.from('deliveries').select(DELIVERY_SELECT).in('point_id', pointIds).order('created_at', { ascending: false }).limit(500)
    );
  },
  async lookupDelivery(code: string): Promise<DeliveryLookup | null> {
    requireOnline();
    const rows = unwrap<DeliveryLookup[]>(await supabase.rpc('lookup_delivery', { p_code: code.trim() }));
    return rows[0] ?? null;
  },
  async validateDelivery(code: string, approve: boolean, reason?: string): Promise<Delivery> {
    requireOnline();
    return unwrap<Delivery>(await supabase.rpc('validate_delivery', { p_code: code.trim(), p_approve: approve, p_reason: reason ?? null }));
  },

  // ---------------- Administración
  async allProfiles(): Promise<Profile[]> {
    return unwrap<Profile[]>(await supabase.from('profiles').select('*').order('created_at', { ascending: false }));
  },
  async setRole(uid: string, role: Role) {
    requireOnline();
    unwrap(await supabase.rpc('admin_set_role', { p_user: uid, p_role: role }));
  },
  async setActive(uid: string, active: boolean) {
    requireOnline();
    unwrap(await supabase.rpc('admin_set_active', { p_user: uid, p_active: active }));
  },
  async allDeliveries(): Promise<Delivery[]> {
    return unwrap<Delivery[]>(
      await supabase.from('deliveries').select(DELIVERY_SELECT + ', profiles!deliveries_user_id_fkey(first_name, last_name, email)')
        .order('created_at', { ascending: false }).limit(2000)
    );
  },
  async pointsWithStaff(): Promise<CollectionPoint[]> {
    return unwrap<CollectionPoint[]>(
      await supabase.from('collection_points')
        .select('*, accepted_devices(device_id), collection_point_staff(user_id, profiles(first_name, last_name))').order('name')
    );
  },
  async savePoint(p: Partial<CollectionPoint> & { name: string }, deviceIds: number[], staffIds: string[]) {
    requireOnline();
    const { accepted_devices: _a, collection_point_staff: _s, ...row } = p;
    void _a; void _s;
    const saved = unwrap<CollectionPoint>(
      row.id
        ? await supabase.from('collection_points').update(row).eq('id', row.id).select().single()
        : await supabase.from('collection_points').insert(row).select().single()
    );
    unwrap(await supabase.from('accepted_devices').delete().eq('point_id', saved.id));
    if (deviceIds.length) unwrap(await supabase.from('accepted_devices').insert(deviceIds.map((d) => ({ point_id: saved.id, device_id: d }))));
    unwrap(await supabase.from('collection_point_staff').delete().eq('point_id', saved.id));
    if (staffIds.length) unwrap(await supabase.from('collection_point_staff').insert(staffIds.map((u) => ({ point_id: saved.id, user_id: u }))));
    return saved;
  },
  async deletePoint(id: string) {
    requireOnline();
    const res = await supabase.from('collection_points').delete().eq('id', id);
    if (res.error) {
      // si tiene entregas asociadas, se desactiva en lugar de borrarse
      unwrap(await supabase.from('collection_points').update({ status: 'inactivo' }).eq('id', id));
      return 'desactivado' as const;
    }
    return 'eliminado' as const;
  },
  async allStaffAssignments(): Promise<{ point_id: string; user_id: string }[]> {
    return unwrap(await supabase.from('collection_point_staff').select('point_id, user_id'));
  },
  async setStaffPoints(uid: string, pointIds: string[]) {
    requireOnline();
    unwrap(await supabase.from('collection_point_staff').delete().eq('user_id', uid));
    if (pointIds.length) unwrap(await supabase.from('collection_point_staff').insert(pointIds.map((p) => ({ point_id: p, user_id: uid }))));
  },
  async savePartner(p: Partial<Partner> & { name: string }) {
    requireOnline();
    return unwrap<Partner>(
      p.id ? await supabase.from('partners').update(p).eq('id', p.id).select().single()
           : await supabase.from('partners').insert(p).select().single()
    );
  },
  async uploadLogo(file: File): Promise<string> {
    requireOnline();
    if (file.size > 1024 * 1024) throw new Error('El logotipo debe pesar menos de 1 MB');
    const ext = file.name.split('.').pop()?.toLowerCase() ?? 'png';
    const path = `${crypto.randomUUID()}.${ext}`;
    const up = await supabase.storage.from('logos').upload(path, file, { upsert: false, contentType: file.type });
    if (up.error) throw new Error(up.error.message);
    return supabase.storage.from('logos').getPublicUrl(path).data.publicUrl;
  },
  async saveCoupon(c: Partial<Coupon> & { title: string }) {
    requireOnline();
    const { partners: _p, ...row } = c;
    void _p;
    return unwrap<Coupon>(
      row.id ? await supabase.from('coupons').update(row).eq('id', row.id).select().single()
             : await supabase.from('coupons').insert(row).select().single()
    );
  },
  async allRedemptions(): Promise<Redemption[]> {
    return unwrap<Redemption[]>(
      await supabase.from('coupon_redemptions')
        .select('*, coupons(title, benefit, expires_at, conditions, partners(name, logo_url)), profiles(first_name, last_name, email)')
        .order('created_at', { ascending: false }).limit(1000)
    );
  },
  async markRedemptionUsed(id: string) {
    requireOnline();
    unwrap(await supabase.rpc('admin_mark_redemption_used', { p_redemption: id }));
  },
  async saveDevice(d: Partial<Device> & { id: number }) {
    requireOnline();
    unwrap(await supabase.from('electronic_devices').update(d).eq('id', d.id));
  },
  async allPointsTx(): Promise<PointsTx[]> {
    return unwrap<PointsTx[]>(await supabase.from('eco_points_transactions').select('*').order('created_at', { ascending: false }).limit(5000));
  }
};
