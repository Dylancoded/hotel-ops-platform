export const HOTEL_MODULES = [
  "overview",
  "front_desk",
  "rooms",
  "housekeeping",
  "pos",
  "procurement",
  "stores",
  "finance",
  "reports",
  "administration",
] as const;

export type HotelModule = (typeof HOTEL_MODULES)[number];

export const HOTEL_ROLES = [
  "group_admin",
  "property_manager",
  "front_desk",
  "housekeeping",
  "pos_operator",
  "procurement",
  "finance",
] as const;

export type HotelRole = (typeof HOTEL_ROLES)[number];

const roleModules: Record<HotelRole, readonly HotelModule[]> = {
  group_admin: HOTEL_MODULES,
  property_manager: ["overview", "front_desk", "rooms", "housekeeping", "pos", "procurement", "stores", "finance", "reports"],
  front_desk: ["overview", "front_desk", "rooms"],
  housekeeping: ["overview", "rooms", "housekeeping"],
  pos_operator: ["overview", "pos"],
  procurement: ["overview", "procurement", "stores"],
  finance: ["overview", "finance", "reports"],
};

export function canAccessModule(role: HotelRole, module: HotelModule) {
  return roleModules[role].includes(module);
}

export function modulesForRole(role: HotelRole) {
  return roleModules[role];
}

export type HotelAccountContext = {
  accountId: string;
  accountName: string;
  propertyIds: string[];
  selectedPropertyId: string | "all";
  role: HotelRole;
};

export type ModuleSettingLike = { moduleKey: string; propertyId: number | null; enabled: number };

export function isHotelModuleEnabled(settings: readonly ModuleSettingLike[] | undefined, module: HotelModule, propertyId?: number) {
  const propertySetting = propertyId ? settings?.find((setting) => setting.moduleKey === module && setting.propertyId === propertyId) : undefined;
  const tenantSetting = settings?.find((setting) => setting.moduleKey === module && setting.propertyId === null);
  return (propertySetting ?? tenantSetting)?.enabled !== 0;
}
