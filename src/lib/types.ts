export type Role = 'usuario' | 'encargado' | 'admin';
export type DeliveryStatus = 'pendiente' | 'validada' | 'rechazada' | 'cancelada';
export type PointStatus = 'activo' | 'inactivo' | 'mantenimiento';
export type DeviceCondition = 'funciona' | 'usado' | 'danado';

export interface Profile {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  role: Role;
  is_active: boolean;
  eco_points: number;
  created_at: string;
}

export interface Device {
  id: number;
  slug: string;
  name: string;
  category: string;
  waste_type: string;
  recyclable: boolean;
  points_per_unit: number;
  avg_weight_kg: number;
  has_battery: boolean;
  stores_data: boolean;
  preparation: string;
  safety: string;
  data_protection: string;
  damaged_advice: string;
  is_active: boolean;
}

export interface CollectionPoint {
  id: string;
  name: string;
  location: string;
  latitude: number;
  longitude: number;
  opening_time: string;
  closing_time: string;
  days: string[];
  description: string;
  status: PointStatus;
  is_demo: boolean;
  accepted_devices?: { device_id: number }[];
  collection_point_staff?: { user_id: string; profiles?: { first_name: string; last_name: string } | null }[];
}

export interface Delivery {
  id: string;
  code: string;
  user_id: string;
  point_id: string;
  device_id: number;
  quantity: number;
  estimated_weight_kg: number;
  condition: DeviceCondition;
  data_erased: boolean;
  notes: string;
  status: DeliveryStatus;
  points_awarded: number;
  validated_by: string | null;
  validated_at: string | null;
  rejection_reason: string | null;
  is_demo: boolean;
  created_at: string;
  collection_points?: { name: string } | null;
  electronic_devices?: { name: string; slug: string } | null;
  profiles?: { first_name: string; last_name: string; email: string } | null;
}

export interface DeliveryLookup {
  id: string;
  code: string;
  status: DeliveryStatus;
  quantity: number;
  estimated_weight_kg: number;
  condition: DeviceCondition;
  data_erased: boolean;
  notes: string;
  created_at: string;
  point_id: string;
  point_name: string;
  device_name: string;
  points_per_unit: number;
  user_name: string;
  can_manage: boolean;
}

export interface Partner {
  id: string;
  name: string;
  description: string;
  address: string;
  logo_url: string | null;
  is_active: boolean;
  is_demo: boolean;
}

export interface Coupon {
  id: string;
  partner_id: string;
  title: string;
  description: string;
  benefit: string;
  cost_points: number;
  expires_at: string;
  conditions: string;
  stock: number | null;
  is_active: boolean;
  partners?: Pick<Partner, 'name' | 'logo_url' | 'is_active'> | null;
}

export interface Redemption {
  id: string;
  coupon_id: string;
  user_id: string;
  code: string;
  points_spent: number;
  status: 'activo' | 'usado' | 'vencido';
  created_at: string;
  coupons?: (Pick<Coupon, 'title' | 'benefit' | 'expires_at' | 'conditions'> & { partners?: { name: string; logo_url: string | null } | null }) | null;
  profiles?: { first_name: string; last_name: string; email: string } | null;
}

export interface PointsTx {
  id: number;
  user_id: string;
  amount: number;
  type: 'acreditacion' | 'canje' | 'ajuste';
  balance_after: number;
  description: string;
  created_at: string;
}

export interface AppNotification {
  id: number;
  title: string;
  body: string;
  is_read: boolean;
  created_at: string;
}

export interface PublicStats {
  kg_collected: number;
  deliveries: number;
  users: number;
  points_awarded: number;
  active_points: number;
  partners: number;
  includes_demo: boolean;
}
