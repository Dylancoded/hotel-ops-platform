import { useMemo, useState } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/_core/hooks/useAuth";
import LocalAuthScreen from "@/components/LocalAuthScreen";
import {
  ArrowDownRight,
  ArrowUpRight,
  BedDouble,
  Bell,
  Building2,
  CalendarDays,
  ChevronDown,
  ClipboardList,
  CreditCard,
  FileText,
  LayoutDashboard,
  Menu,
  PackageCheck,
  Plus,
  Search,
  Settings2,
  ShieldAlert,
  ShoppingCart,
  Sparkles,
  Store,
  Users,
  WalletCards,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import { formatKsh } from "@/lib/currency";
import {
  canAccessModule,
  type HotelModule,
  type HotelRole,
} from "@shared/hotel";
import OperationalModuleView from "@/pages/OperationalModuleView";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

const properties = [
  { name: "All properties", code: "GROUP", rooms: "312 rooms" },
  { name: "The Meridian House", code: "TMH", rooms: "148 rooms" },
  { name: "Harbour View Suites", code: "HVS", rooms: "96 rooms" },
  { name: "Cedar & Stone Lodge", code: "CSL", rooms: "68 rooms" },
];

const navGroups = [
  {
    label: "Workspace",
    items: [
      { label: "Overview", path: "/", icon: LayoutDashboard },
      { label: "Front desk", path: "/front-desk", icon: Users },
      { label: "Rooms", path: "/rooms", icon: BedDouble },
      { label: "Housekeeping", path: "/housekeeping", icon: Sparkles },
    ],
  },
  {
    label: "Commercial",
    items: [
      { label: "POS sales", path: "/pos", icon: Store },
      { label: "Procurement", path: "/procurement", icon: ShoppingCart },
      { label: "Stores & inventory", path: "/stores", icon: PackageCheck },
    ],
  },
  {
    label: "Control",
    items: [
      { label: "Finance", path: "/finance", icon: WalletCards },
      { label: "Reports", path: "/reports", icon: FileText },
      { label: "Administration", path: "/administration", icon: Settings2 },
    ],
  },
];

const navModuleMap: Record<string, HotelModule> = {
  "Front desk": "front_desk",
  Rooms: "rooms",
  Housekeeping: "housekeeping",
  "POS sales": "pos",
  Procurement: "procurement",
  "Stores & inventory": "stores",
  Finance: "finance",
  Reports: "reports",
  Administration: "administration",
};

const pathToActive: Record<string, string> = {
  "/": "Overview",
  "/front-desk": "Front desk",
  "/rooms": "Rooms",
  "/housekeeping": "Housekeeping",
  "/pos": "POS sales",
  "/procurement": "Procurement",
  "/stores": "Stores & inventory",
  "/finance": "Finance",
  "/reports": "Reports",
  "/administration": "Administration",
};

const arrivals = [
  {
    initials: "AM",
    name: "Amelia Morgan",
    detail: "Deluxe King · 2 nights",
    status: "Arriving 14:00",
    color: "bg-[#d9e7f4] text-[#315875]",
  },
  {
    initials: "JR",
    name: "James Reed",
    detail: "Harbour Suite · 4 nights",
    status: "Arriving 15:30",
    color: "bg-[#efe2d1] text-[#795b3d]",
  },
  {
    initials: "SK",
    name: "Sofia Kim",
    detail: "Superior Twin · 1 night",
    status: "Arriving 16:00",
    color: "bg-[#e5e0f1] text-[#5e547c]",
  },
];

const roomRows = [
  {
    room: "204",
    type: "Deluxe King",
    guest: "Amelia Morgan",
    status: "Clean & ready",
    tone: "ready",
  },
  {
    room: "118",
    type: "Superior Twin",
    guest: "—",
    status: "Needs inspection",
    tone: "inspect",
  },
  {
    room: "307",
    type: "Harbour Suite",
    guest: "James Reed",
    status: "In service",
    tone: "service",
  },
  {
    room: "421",
    type: "Cedar King",
    guest: "—",
    status: "Dirty",
    tone: "dirty",
  },
];

function ForbiddenModuleState({
  moduleName,
  onBack,
}: {
  moduleName: string;
  onBack: () => void;
}) {
  return (
    <Card className="mx-auto mt-10 max-w-xl border-0 bg-[#fffafd]/90 text-center shadow-[0_18px_50px_rgba(80,20,75,0.08)]">
      <CardContent className="p-10">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#fff0f6] text-[#b31459]">
          <ShieldAlert className="h-5 w-5" />
        </div>
        <h2 className="mt-5 text-[22px] font-semibold">Access not available</h2>
        <p className="mx-auto mt-2 max-w-sm text-[12px] leading-5 text-[#82677a]">
          Your current BTD role does not include the {moduleName} module for
          this hotel account. Ask a group administrator to update your access.
        </p>
        <Button
          onClick={onBack}
          className="mt-6 h-10 rounded-xl bg-gradient-to-r from-[#ec1765] to-[#7027c8] px-5 text-[11px]"
        >
          Return to overview
        </Button>
      </CardContent>
    </Card>
  );
}

function MetricCard({
  label,
  value,
  note,
  icon: Icon,
  accent,
  trend,
}: {
  label: string;
  value: string;
  note: string;
  icon: any;
  accent: string;
  trend?: string;
}) {
  return (
    <Card className="border-0 shadow-[0_10px_35px_rgba(28,40,54,0.05)] bg-[#fffafd]/85 backdrop-blur-sm">
      <CardContent className="p-5">
        <div className="flex items-start justify-between">
          <div
            className={`flex h-10 w-10 items-center justify-center rounded-2xl ${accent}`}
          >
            <Icon className="h-5 w-5" />
          </div>
          {trend && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#fff3e1] px-2 py-1 text-[11px] font-semibold text-[#aa651c]">
              <ArrowUpRight className="h-3 w-3" />
              {trend}
            </span>
          )}
        </div>
        <div className="mt-5 text-[12px] font-medium uppercase tracking-[0.12em] text-[#90697f]">
          {label}
        </div>
        <div className="mt-1 text-[28px] font-semibold tracking-[-0.04em] text-[#24111f]">
          {value}
        </div>
        <div className="mt-1 text-[12px] text-[#82677a]">{note}</div>
      </CardContent>
    </Card>
  );
}

export default function Home() {
  const auth = useAuth();

  if (auth.loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#fff9fb] text-sm text-[#82677a]">
        Loading hotel operations…
      </main>
    );
  }
  if (!auth.user) {
    return <LocalAuthScreen onAuthenticated={() => void auth.refresh()} />;
  }
  return <HotelDashboard user={auth.user} logout={auth.logout} />;
}

function HotelDashboard({
  user,
  logout,
}: {
  user: NonNullable<ReturnType<typeof useAuth>["user"]>;
  logout: ReturnType<typeof useAuth>["logout"];
}) {
  const [location, setLocation] = useLocation();
  const isAuthenticated = true;
  const firstName = (user.name ?? "Hotel operator").split(/\s+/)[0];
  const profileName = user.name ?? "Hotel operator";
  const profileRole =
    user.role === "admin" ? "Hotel administrator" : "Hotel operator";
  const active = pathToActive[location] ?? "Overview";
  const [property, setProperty] = useState(properties[0]);
  const [selectedOrganizationId, setSelectedOrganizationId] = useState<
    number | undefined
  >();
  const groupScope = useMemo(() => ({}), []);
  const liveContext = trpc.hotel.context.useQuery(groupScope, {
    enabled: isAuthenticated,
  });
  const livePropertyRows = liveContext.data?.properties ?? [];
  const accountOptions = useMemo(
    () =>
      Array.from(
        new Map(
          (liveContext.data?.memberships ?? []).map(item => [
            item.organizationId,
            {
              id: item.organizationId,
              name: item.organizationName,
              role: item.role as HotelRole,
            },
          ])
        ).values()
      ),
    [liveContext.data?.memberships]
  );
  const activeOrganizationId = selectedOrganizationId ?? accountOptions[0]?.id;
  const activeRole = accountOptions.find(
    account => account.id === activeOrganizationId
  )?.role;
  const activeModule = navModuleMap[active];
  const scopedLivePropertyRows = useMemo(
    () =>
      livePropertyRows.filter(
        item =>
          !activeOrganizationId || item.organizationId === activeOrganizationId
      ),
    [activeOrganizationId, livePropertyRows]
  );
  const liveGroupRooms = scopedLivePropertyRows.reduce(
    (total, item) => total + item.rooms,
    0
  );
  const propertyOptions = useMemo(
    () => [
      {
        name: "All properties",
        code: "GROUP",
        rooms: `${isAuthenticated ? liveGroupRooms : liveGroupRooms || 312} rooms`,
        id: undefined,
      },
      ...scopedLivePropertyRows.map(item => ({
        name: item.name,
        code: item.code,
        rooms: `${item.rooms} rooms`,
        id: item.id,
      })),
    ],
    [isAuthenticated, liveGroupRooms, scopedLivePropertyRows]
  );
  const selectedPropertyId = propertyOptions.find(
    item => item.code === property.code
  )?.id;
  const selectedScope = useMemo(
    () =>
      selectedPropertyId
        ? { propertyId: selectedPropertyId }
        : activeOrganizationId
          ? { organizationId: activeOrganizationId }
          : {},
    [activeOrganizationId, selectedPropertyId]
  );
  const hasLiveScope = Boolean(activeOrganizationId);
  const moduleSettingsQuery = trpc.organization.moduleSettings.useQuery(
    {
      organizationId: activeOrganizationId ?? 0,
      propertyId: selectedPropertyId,
    },
    { enabled: isAuthenticated && hasLiveScope }
  );
  const moduleSettingEnabled = (moduleKey: string) => {
    const propertySetting = moduleSettingsQuery.data?.find(
      setting =>
        setting.moduleKey === moduleKey &&
        setting.propertyId === selectedPropertyId &&
        selectedPropertyId
    );
    const tenantSetting = moduleSettingsQuery.data?.find(
      setting => setting.moduleKey === moduleKey && setting.propertyId === null
    );
    return (propertySetting ?? tenantSetting)?.enabled !== 0;
  };
  const routeAllowed =
    !isAuthenticated ||
    !activeRole ||
    !activeModule ||
    (canAccessModule(activeRole, activeModule) &&
      (activeModule === "overview" || moduleSettingEnabled(activeModule)));
  const visibleNavGroups = useMemo(
    () =>
      navGroups
        .map(group => ({
          ...group,
          items: group.items.filter(
            item =>
              !isAuthenticated ||
              !activeRole ||
              (canAccessModule(activeRole, navModuleMap[item.label]) &&
                moduleSettingEnabled(navModuleMap[item.label]))
          ),
        }))
        .filter(group => group.items.length),
    [activeRole, isAuthenticated, moduleSettingsQuery.data, selectedPropertyId]
  );
  const dashboardQuery = trpc.hotel.dashboard.useQuery(selectedScope, {
    enabled: isAuthenticated && hasLiveScope,
  });
  const liveDashboard = dashboardQuery.data;
  const liveRevenue = !isAuthenticated
    ? "KSh 48,290"
    : !hasLiveScope
      ? "No scope"
      : liveDashboard
        ? formatKsh(liveDashboard.finance.revenue)
        : "Loading…";
  const [propertyOpen, setPropertyOpen] = useState(false);
  const [mobileNav, setMobileNav] = useState(false);
  const [toast, setToast] = useState("");
  const notify = (message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(""), 2200);
  };

  return (
    <div className="min-h-screen bg-[#fff9fb] text-[#24111f]">
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-[260px] flex-col border-r border-[#f2d9e4] bg-[#fffafd] px-4 py-5 transition-transform duration-200 lg:translate-x-0 ${mobileNav ? "translate-x-0" : "-translate-x-full"}`}
      >
        <div className="flex items-center justify-between px-2">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#fff0f6] font-bold text-[#b31459]">
              HO
            </div>
            <div className="text-sm font-semibold">Hotel Operations</div>
          </div>
          <button
            className="rounded-lg p-1 text-[#8b6a81] hover:bg-[#fff0f6] lg:hidden"
            onClick={() => setMobileNav(false)}
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="relative mt-7">
          <button
            onClick={() => setPropertyOpen(!propertyOpen)}
            className="flex w-full items-center gap-3 rounded-2xl border border-[#f2d9e4] bg-[#fffafd] px-3 py-3 text-left shadow-[0_4px_15px_rgba(28,40,54,0.03)]"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#fff0f6] text-[#6f287f]">
              <Building2 className="h-4 w-4" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-[12px] font-semibold">
                {property.name}
              </div>
              <div className="text-[10px] text-[#8b6a81]">
                {property.code} · {property.rooms}
              </div>
            </div>
            <ChevronDown
              className={`h-4 w-4 text-[#8b6a81] transition-transform ${propertyOpen ? "rotate-180" : ""}`}
            />
          </button>
          {propertyOpen && (
            <div className="absolute left-0 right-0 top-[68px] z-20 overflow-hidden rounded-2xl border border-[#f2d9e4] bg-[#fffafd] p-1.5 shadow-xl">
              {propertyOptions.map(item => (
                <button
                  key={item.code}
                  onClick={() => {
                    setProperty(item);
                    setPropertyOpen(false);
                    notify(`Switched to ${item.name}`);
                  }}
                  className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-[#fff0f6] ${property.code === item.code ? "bg-[#fff0f6]" : ""}`}
                >
                  <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#fff0f6] text-[9px] font-bold text-[#6f287f]">
                    {item.code.slice(0, 2)}
                  </div>
                  <div>
                    <div className="text-[11px] font-semibold">{item.name}</div>
                    <div className="text-[10px] text-[#8b6a81]">
                      {item.rooms}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="mt-8 flex-1 space-y-7 overflow-y-auto">
          {visibleNavGroups.map(group => (
            <div key={group.label}>
              <div className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#90697f]">
                {group.label}
              </div>
              <div className="space-y-1">
                {group.items.map(item => (
                  <button
                    key={item.label}
                    onClick={() => {
                      setLocation(item.path);
                      setMobileNav(false);
                    }}
                    className={`group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-[12px] font-medium transition-colors ${active === item.label ? "bg-[#fff0f6] text-[#b31459]" : "text-[#6f287f] hover:bg-[#fff0f6] hover:text-[#24111f]"}`}
                  >
                    <item.icon
                      className={`h-[17px] w-[17px] ${active === item.label ? "text-[#d11763]" : "text-[#8b6a81] group-hover:text-[#b31459]"}`}
                    />
                    {item.label}
                    {item.label === "Procurement" && (
                      <span className="ml-auto rounded-full bg-[#ffe8c2] px-1.5 py-0.5 text-[9px] font-bold text-[#aa651c]">
                        {isAuthenticated
                          ? (liveDashboard?.counts.openPurchaseOrders ?? "—")
                          : "4"}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
        <div className="border-t border-[#f5e3ec] pt-4">
          <div className="flex items-center gap-2">
            <button className="flex min-w-0 flex-1 items-center gap-3 rounded-xl px-3 py-2 text-left hover:bg-[#fff0f6]">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#f0e8fa] text-[11px] font-bold text-[#6f287f]">
                MC
              </div>
              <div className="flex-1">
                <div className="text-[11px] font-semibold">{profileName}</div>
                <div className="text-[10px] text-[#8b6a81]">{profileRole}</div>
              </div>
              <ChevronDown className="h-3.5 w-3.5 text-[#8b6a81]" />
            </button>
            {isAuthenticated && (
              <button
                aria-label="Sign out of BTD"
                onClick={() => void logout()}
                className="rounded-lg px-2 py-1 text-[10px] font-semibold text-[#b31459] hover:bg-[#fff0f6]"
              >
                Sign out
              </button>
            )}
          </div>
        </div>
      </aside>
      {mobileNav && (
        <button
          aria-label="Close menu"
          className="fixed inset-0 z-40 bg-[#260c2a]/18 lg:hidden"
          onClick={() => setMobileNav(false)}
        />
      )}
      <main className="lg:pl-[260px]">
        <header className="sticky top-0 z-30 flex h-[72px] items-center justify-between border-b border-[#f2d9e4]/80 bg-[#fff9fb]/90 px-5 backdrop-blur-xl sm:px-8">
          <div className="flex items-center gap-3">
            <button
              className="rounded-xl p-2 text-[#6f287f] hover:bg-[#fff0f6] lg:hidden"
              onClick={() => setMobileNav(true)}
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <div className="text-[11px] font-medium text-[#8b6a81]">
                Wednesday, 26 August 2026
              </div>
              <h1 className="mt-0.5 text-[20px] font-semibold tracking-[-0.035em] text-[#24111f]">
                Good morning, {firstName}
              </h1>
            </div>
          </div>
          <div className="flex items-center gap-2 sm:gap-4">
            <div className="hidden items-center gap-2 rounded-xl border border-[#f2d9e4] bg-[#fffafd] px-3 py-2 sm:flex">
              <Search className="h-4 w-4 text-[#8b6a81]" />
              <input
                className="w-32 bg-transparent text-[11px] outline-none placeholder:text-[#9a748d]"
                placeholder="Search anything"
              />
            </div>
            <select
              aria-label="Select hotel account"
              value={activeOrganizationId ?? ""}
              onChange={event => {
                const nextId = Number(event.target.value);
                setSelectedOrganizationId(
                  Number.isFinite(nextId) && nextId > 0 ? nextId : undefined
                );
                setProperty(properties[0]);
                notify("Hotel account scope updated");
              }}
              className="hidden h-9 max-w-[180px] rounded-xl border border-[#f2d9e4] bg-[#fffafd] px-2 text-[10px] font-medium text-[#6f287f] outline-none sm:block"
            >
              <option value="">BTD Group preview</option>
              {accountOptions.map(account => (
                <option key={account.id} value={account.id}>
                  {account.name}
                </option>
              ))}
            </select>
            <button
              className="relative rounded-xl border border-[#f2d9e4] bg-[#fffafd] p-2.5 text-[#6f287f] hover:bg-[#fff0f6]"
              onClick={() => notify("You are all caught up")}
            >
              <Bell className="h-4 w-4" />
              <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-[#f6b52b]" />
            </button>
            <Button
              onClick={() => notify("Quick action menu opened")}
              className="hidden h-9 rounded-xl bg-gradient-to-r from-[#ec1765] to-[#7027c8] px-4 text-[11px] shadow-sm hover:from-[#d9105b] hover:to-[#5d1ead] sm:flex"
            >
              <Plus className="mr-1.5 h-3.5 w-3.5" />
              Quick action
            </Button>
          </div>
        </header>
        <div className="mx-auto max-w-[1500px] px-5 py-7 sm:px-8 sm:py-9">
          {!routeAllowed ? (
            <ForbiddenModuleState
              moduleName={active}
              onBack={() => setLocation("/")}
            />
          ) : active !== "Overview" ? (
            <OperationalModuleView
              active={active}
              onAction={notify}
              organizationId={activeOrganizationId}
              propertyId={
                propertyOptions.find(item => item.code === property.code)?.id
              }
            />
          ) : (
            <>
              <div className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                <div>
                  <div className="mb-2 inline-flex items-center gap-2 rounded-full bg-[#fff0f6] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.13em] text-[#b31459]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#f6b52b]" />
                    {isAuthenticated
                      ? "Live operations"
                      : "BTD preview mode · sample data"}
                  </div>
                  <h2 className="text-[26px] font-semibold tracking-[-0.045em] sm:text-[30px]">
                    Today at a glance
                  </h2>
                  <p className="mt-1 text-[13px] text-[#796276]">
                    A calm view of what needs your attention across{" "}
                    {property.name.toLowerCase()}.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button className="flex items-center gap-2 rounded-xl border border-[#f2d9e4] bg-[#fffafd] px-3 py-2 text-[11px] font-medium text-[#6f287f] shadow-sm">
                    <CalendarDays className="h-3.5 w-3.5" />
                    Today
                    <ChevronDown className="h-3 w-3" />
                  </button>
                  <Button
                    onClick={() => notify("Report export started")}
                    variant="outline"
                    className="h-9 rounded-xl border-[#f2d9e4] bg-[#fffafd] text-[11px] text-[#6f287f]"
                  >
                    <ArrowDownRight className="mr-1.5 h-3.5 w-3.5" />
                    Export
                  </Button>
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <MetricCard
                  label="Occupancy"
                  value={
                    !isAuthenticated
                      ? "82.4%"
                      : !hasLiveScope
                        ? "No scope"
                        : "—"
                  }
                  note={
                    !isAuthenticated
                      ? "+4.8% from last week"
                      : !hasLiveScope
                        ? "Select a hotel account to load occupancy"
                        : "Open Reports for the live occupancy view"
                  }
                  icon={BedDouble}
                  accent="bg-[#f0e8fa] text-[#6f287f]"
                  trend={!isAuthenticated ? "4.8%" : undefined}
                />
                <MetricCard
                  label="Room readiness"
                  value={
                    !isAuthenticated
                      ? "94 / 118"
                      : !hasLiveScope
                        ? "No scope"
                        : liveDashboard
                          ? `${liveDashboard.counts.readyRooms} / ${liveDashboard.counts.rooms}`
                          : "Loading…"
                  }
                  note={
                    !isAuthenticated
                      ? "Rooms clean & ready today"
                      : !hasLiveScope
                        ? "Select a hotel account to load rooms"
                        : "Live rooms in selected scope"
                  }
                  icon={Sparkles}
                  accent="bg-[#fff3e1] text-[#aa651c]"
                  trend={!isAuthenticated ? "6 rooms" : undefined}
                />
                <MetricCard
                  label="POS sales"
                  value={
                    !isAuthenticated
                      ? "KSh 18,640"
                      : !hasLiveScope
                        ? "No scope"
                        : "—"
                  }
                  note={
                    !isAuthenticated
                      ? "Across 3 outlets today"
                      : !hasLiveScope
                        ? "Select a hotel account to load POS"
                        : "Open POS sales for the live outlet view"
                  }
                  icon={Store}
                  accent="bg-[#fff0f6] text-[#b31459]"
                  trend={!isAuthenticated ? "12.6%" : undefined}
                />
                <MetricCard
                  label="Net revenue"
                  value={liveRevenue}
                  note={
                    isAuthenticated
                      ? "Live finance summary for selected scope"
                      : "Month to date · 3 properties"
                  }
                  icon={WalletCards}
                  accent="bg-[#f0e8fa] text-[#5d2b87]"
                  trend={isAuthenticated ? undefined : "8.2%"}
                />
              </div>
              <div className="mt-6 grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
                <Card className="border-0 bg-[#fffafd]/85 shadow-[0_10px_35px_rgba(28,40,54,0.05)]">
                  <CardHeader className="flex flex-row items-start justify-between border-b border-[#f5e3ec] px-5 pb-4 pt-5">
                    <div>
                      <CardTitle className="text-[15px] tracking-[-0.02em]">
                        Arrivals & departures
                      </CardTitle>
                      <p className="mt-1 text-[11px] text-[#82677a]">
                        Front desk pulse for today
                      </p>
                    </div>
                    <button
                      onClick={() => setLocation("/front-desk")}
                      className="text-[11px] font-semibold text-[#b31459] hover:text-[#8e1049]"
                    >
                      View front desk →
                    </button>
                  </CardHeader>
                  <CardContent className="p-0">
                    <div className="grid grid-cols-2 border-b border-[#f5e3ec] text-center">
                      <div className="px-4 py-4">
                        <div className="text-[22px] font-semibold tracking-[-0.04em]">
                          {!isAuthenticated
                            ? 36
                            : !hasLiveScope
                              ? "No scope"
                              : liveDashboard
                                ? liveDashboard.counts.arrivals
                                : "—"}
                        </div>
                        <div className="mt-0.5 text-[10px] uppercase tracking-[0.12em] text-[#90697f]">
                          Arrivals
                        </div>
                      </div>
                      <div className="border-l border-[#f5e3ec] px-4 py-4">
                        <div className="text-[22px] font-semibold tracking-[-0.04em]">
                          {!isAuthenticated
                            ? 28
                            : !hasLiveScope
                              ? "No scope"
                              : liveDashboard
                                ? liveDashboard.counts.departures
                                : "—"}
                        </div>
                        <div className="mt-0.5 text-[10px] uppercase tracking-[0.12em] text-[#90697f]">
                          Departures
                        </div>
                      </div>
                    </div>
                    <div className="divide-y divide-[#f5e3ec]">
                      {isAuthenticated ? (
                        <div className="p-6 text-center text-[11px] text-[#82677a]">
                          Live guest names and arrival times are available in
                          the Front desk workspace for authorized users.
                        </div>
                      ) : (
                        arrivals.map(item => (
                          <div
                            key={item.name}
                            className="flex items-center gap-3 px-5 py-3.5"
                          >
                            <div
                              className={`flex h-8 w-8 items-center justify-center rounded-full text-[10px] font-bold ${item.color}`}
                            >
                              {item.initials}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="truncate text-[12px] font-semibold">
                                {item.name}
                              </div>
                              <div className="truncate text-[10px] text-[#836a79]">
                                {item.detail}
                              </div>
                            </div>
                            <div className="text-right text-[10px] font-medium text-[#6f287f]">
                              {item.status}
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </CardContent>
                </Card>
                <Card className="border-0 bg-gradient-to-br from-[#25102e] via-[#65134f] to-[#231128] text-white shadow-[0_10px_35px_rgba(28,40,54,0.14)]">
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#f2c9dc]">
                          Revenue performance
                        </div>
                        <div className="mt-2 text-[28px] font-semibold tracking-[-0.05em]">
                          {liveRevenue}
                        </div>
                      </div>
                      <div className="rounded-xl bg-[#fffafd]/10 p-2.5">
                        <ArrowUpRight className="h-5 w-5 text-[#ffd875]" />
                      </div>
                    </div>
                    <div className="mt-1 text-[11px] text-[#f2c9dc]">
                      {isAuthenticated
                        ? "Live finance summary for selected scope"
                        : "Month to date · 8.2% above target"}
                    </div>
                    {isAuthenticated ? (
                      <div className="mt-7 rounded-2xl border border-dashed border-[#f2c9dc]/20 p-4 text-[11px] text-[#f2c9dc]">
                        Historical revenue series are available in Reports once
                        dated finance records are connected.
                      </div>
                    ) : (
                      <>
                        <div className="mt-7 flex h-28 items-end gap-2">
                          {[
                            38, 52, 45, 70, 58, 76, 66, 84, 72, 91, 82, 100,
                          ].map((height, index) => (
                            <div
                              key={index}
                              className="group flex flex-1 flex-col justify-end gap-1"
                            >
                              <div
                                className="w-full rounded-t-md bg-[#f6b52b]/80 transition-all group-hover:bg-[#ffd875]"
                                style={{ height: `${height}%` }}
                              />
                            </div>
                          ))}
                        </div>
                        <div className="mt-3 flex justify-between text-[9px] text-[#f2c9dc]">
                          <span>15 Aug</span>
                          <span>26 Aug</span>
                        </div>
                      </>
                    )}
                    <div className="mt-6 grid grid-cols-3 gap-3 border-t border-[#f2c9dc]/20 pt-5">
                      <div>
                        <div className="text-[16px] font-semibold">
                          {!isAuthenticated
                            ? "KSh 31.4k"
                            : !hasLiveScope
                              ? "No scope"
                              : "—"}
                        </div>
                        <div className="mt-1 text-[9px] text-[#f2c9dc]">
                          Rooms
                        </div>
                      </div>
                      <div>
                        <div className="text-[16px] font-semibold">
                          {!isAuthenticated
                            ? "KSh 12.6k"
                            : !hasLiveScope
                              ? "No scope"
                              : "—"}
                        </div>
                        <div className="mt-1 text-[9px] text-[#f2c9dc]">
                          F&amp;B
                        </div>
                      </div>
                      <div>
                        <div className="text-[16px] font-semibold">
                          {!isAuthenticated
                            ? "KSh 4.3k"
                            : !hasLiveScope
                              ? "No scope"
                              : "—"}
                        </div>
                        <div className="mt-1 text-[9px] text-[#f2c9dc]">
                          Other
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
              <div className="mt-6 grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
                <Card className="border-0 bg-[#fffafd]/85 shadow-[0_10px_35px_rgba(28,40,54,0.05)]">
                  <CardHeader className="flex flex-row items-center justify-between px-5 pb-3 pt-5">
                    <div>
                      <CardTitle className="text-[15px] tracking-[-0.02em]">
                        Room readiness
                      </CardTitle>
                      <p className="mt-1 text-[11px] text-[#82677a]">
                        Live status from housekeeping
                      </p>
                    </div>
                    <button
                      onClick={() => setLocation("/rooms")}
                      className="text-[11px] font-semibold text-[#b31459]"
                    >
                      Open board →
                    </button>
                  </CardHeader>
                  <CardContent className="px-5 pb-5">
                    <div className="mb-4 flex flex-wrap gap-2">
                      {isAuthenticated ? (
                        <>
                          <Badge className="border-0 bg-[#fff3e1] text-[10px] text-[#aa651c]">
                            {!hasLiveScope
                              ? "No scope"
                              : liveDashboard
                                ? `${liveDashboard.counts.readyRooms} ready`
                                : "Loading…"}
                          </Badge>
                          <Badge className="border-0 bg-[#f0e8fa] text-[10px] text-[#6f287f]">
                            {!hasLiveScope
                              ? "Select a hotel account"
                              : liveDashboard
                                ? `${liveDashboard.counts.rooms} rooms in scope`
                                : "Awaiting live room scope"}
                          </Badge>
                        </>
                      ) : (
                        <>
                          <Badge className="border-0 bg-[#fff3e1] text-[10px] text-[#aa651c]">
                            94 ready
                          </Badge>
                          <Badge className="border-0 bg-[#fff0f6] text-[10px] text-[#b31459]">
                            12 in service
                          </Badge>
                          <Badge className="border-0 bg-[#f2e8fb] text-[10px] text-[#6f287f]">
                            8 dirty
                          </Badge>
                          <Badge className="border-0 bg-[#f1edf7] text-[10px] text-[#6f287f]">
                            4 inspected
                          </Badge>
                        </>
                      )}
                    </div>
                    <div className="overflow-x-auto">
                      <div className="min-w-[560px]">
                        <div className="grid grid-cols-[70px_1fr_1fr_130px] border-b border-[#f5e3ec] pb-2 text-[9px] font-semibold uppercase tracking-[0.13em] text-[#90697f]">
                          <span>Room</span>
                          <span>Type</span>
                          <span>Guest</span>
                          <span>Status</span>
                        </div>
                        {isAuthenticated ? (
                          <div className="p-6 text-center text-[11px] text-[#82677a]">
                            Live room records are available in the Rooms and
                            Housekeeping workspaces for authorized users.
                          </div>
                        ) : (
                          roomRows.map(row => (
                            <div
                              key={row.room}
                              className="grid grid-cols-[70px_1fr_1fr_130px] items-center border-b border-[#f5e3ec] py-3 text-[11px]"
                            >
                              <span className="font-semibold">{row.room}</span>
                              <span className="text-[#6f287f]">{row.type}</span>
                              <span className="text-[#6f287f]">
                                {row.guest}
                              </span>
                              <span>
                                <span
                                  className={`inline-flex rounded-full px-2 py-1 text-[9px] font-semibold ${row.tone === "ready" ? "bg-[#fff3e1] text-[#aa651c]" : row.tone === "inspect" ? "bg-[#fff0f6] text-[#b31459]" : row.tone === "dirty" ? "bg-[#f2e8fb] text-[#6f287f]" : "bg-[#f0e8fa] text-[#5d2b87]"}`}
                                >
                                  {row.status}
                                </span>
                              </span>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
                <Card className="border-0 bg-[#fffafd]/85 shadow-[0_10px_35px_rgba(28,40,54,0.05)]">
                  <CardHeader className="flex flex-row items-center justify-between px-5 pb-3 pt-5">
                    <div>
                      <CardTitle className="text-[15px] tracking-[-0.02em]">
                        Needs attention
                      </CardTitle>
                      <p className="mt-1 text-[11px] text-[#82677a]">
                        A short list for the operations team
                      </p>
                    </div>
                    <Bell className="h-4 w-4 text-[#8b6a81]" />
                  </CardHeader>
                  <CardContent className="space-y-2 px-5 pb-5">
                    {isAuthenticated ? (
                      <div className="rounded-xl border border-dashed border-[#f2d9e4] p-4 text-center text-[11px] text-[#82677a]">
                        Live alerts are scoped to your role and selected hotel
                        account. Open Procurement, Stores, or Finance for the
                        detailed queue.
                      </div>
                    ) : (
                      <>
                        <button
                          onClick={() => setLocation("/procurement")}
                          className="flex w-full items-center gap-3 rounded-xl bg-[#fff3e1] p-3 text-left hover:bg-[#ffe8c2]"
                        >
                          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#ffe8c2] text-[#aa651c]">
                            <ShoppingCart className="h-4 w-4" />
                          </div>
                          <div className="flex-1">
                            <div className="text-[11px] font-semibold">
                              4 purchase orders awaiting approval
                            </div>
                            <div className="mt-0.5 text-[10px] text-[#aa651c]">
                              KSh 6,840 total value
                            </div>
                          </div>
                          <ArrowUpRight className="h-3.5 w-3.5 text-[#aa651c]" />
                        </button>
                        <button
                          onClick={() => setLocation("/stores")}
                          className="flex w-full items-center gap-3 rounded-xl bg-[#f4effb] p-3 text-left hover:bg-[#ede3fb]"
                        >
                          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#ede3fb] text-[#5d2b87]">
                            <PackageCheck className="h-4 w-4" />
                          </div>
                          <div className="flex-1">
                            <div className="text-[11px] font-semibold">
                              7 items below par level
                            </div>
                            <div className="mt-0.5 text-[10px] text-[#6f287f]">
                              Kitchen &amp; housekeeping stores
                            </div>
                          </div>
                          <ArrowUpRight className="h-3.5 w-3.5 text-[#5d2b87]" />
                        </button>
                        <button
                          onClick={() => setLocation("/finance")}
                          className="flex w-full items-center gap-3 rounded-xl bg-[#f5ebfb] p-3 text-left hover:bg-[#f0e8fa]"
                        >
                          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#e8d9f7] text-[#6f287f]">
                            <CreditCard className="h-4 w-4" />
                          </div>
                          <div className="flex-1">
                            <div className="text-[11px] font-semibold">
                              Daily close is ready to review
                            </div>
                            <div className="mt-0.5 text-[10px] text-[#6f287f]">
                              3 properties · 26 Aug 2026
                            </div>
                          </div>
                          <ArrowUpRight className="h-3.5 w-3.5 text-[#6f287f]" />
                        </button>
                      </>
                    )}
                  </CardContent>
                </Card>
              </div>
            </>
          )}
        </div>
      </main>
      {toast && (
        <div className="fixed bottom-5 left-1/2 z-[60] -translate-x-1/2 rounded-xl bg-gradient-to-r from-[#ec1765] to-[#7027c8] px-4 py-3 text-[11px] font-medium text-white shadow-xl">
          {toast}
        </div>
      )}
    </div>
  );
}

function ModuleView({
  active,
  onAction,
}: {
  active: string;
  onAction: (message: string) => void;
}) {
  const moduleData: Record<
    string,
    {
      eyebrow: string;
      title: string;
      description: string;
      icon: any;
      stats: [string, string, string][];
    }
  > = {
    "Front desk": {
      eyebrow: "Guest services",
      title: "Front desk command",
      description:
        "Manage today’s arrivals, departures, guest profiles, and folios from one focused workspace.",
      icon: Users,
      stats: [
        ["36", "Arrivals today", "8 VIP guests"],
        ["28", "Departures", "3 late checkouts"],
        ["14", "In-house requests", "6 unassigned"],
      ],
    },
    "Rooms & housekeeping": {
      eyebrow: "Stay operations",
      title: "Rooms & housekeeping",
      description:
        "Give every team member a clear view of room readiness, assignments, and service priorities.",
      icon: BedDouble,
      stats: [
        ["94", "Clean & ready", "79.7% of inventory"],
        ["12", "In service", "4 priority rooms"],
        ["8", "Dirty rooms", "2 overdue"],
      ],
    },
    "POS sales": {
      eyebrow: "Point of sale",
      title: "POS sales",
      description:
        "A streamlined, touch-first sales flow for lobby bar, restaurant, room service, and outlets.",
      icon: Store,
      stats: [
        ["KSh 18,640", "Sales today", "+12.6% vs yesterday"],
        ["142", "Open checks", "Across 3 outlets"],
        ["KSh 42.80", "Avg. check", "+4.1% this week"],
      ],
    },
    Procurement: {
      eyebrow: "Purchasing control",
      title: "Procurement",
      description:
        "Move requests to approved orders with confidence, clear ownership, and property-level visibility.",
      icon: ShoppingCart,
      stats: [
        ["4", "Awaiting approval", "KSh 6,840 value"],
        ["18", "Open orders", "7 due this week"],
        ["96%", "On-time delivery", "30 day average"],
      ],
    },
    "Stores & inventory": {
      eyebrow: "Stock control",
      title: "Stores & inventory",
      description:
        "Know what every property has on hand, what is moving, and what needs replenishment.",
      icon: PackageCheck,
      stats: [
        ["1,248", "Tracked items", "Across 6 stores"],
        ["7", "Below par", "Needs attention"],
        ["KSh 82,420", "Stock on hand", "At cost value"],
      ],
    },
    Finance: {
      eyebrow: "Financial control",
      title: "Finance",
      description:
        "Bring guest folios, payments, expenses, and property revenue into a reliable daily close.",
      icon: WalletCards,
      stats: [
        ["KSh 48,290", "Net revenue MTD", "8.2% above target"],
        ["KSh 9,840", "Expenses MTD", "Within budget"],
        ["3", "Daily closes", "Ready to review"],
      ],
    },
    Reports: {
      eyebrow: "Performance intelligence",
      title: "Reports",
      description:
        "Turn operational activity into a clear view for property leaders and head office.",
      icon: FileText,
      stats: [
        ["82.4%", "Occupancy", "Group average"],
        ["KSh 163", "ADR", "+6.4% month over month"],
        ["KSh 134", "RevPAR", "Across selected properties"],
      ],
    },
    Administration: {
      eyebrow: "Workspace settings",
      title: "Administration",
      description:
        "Configure properties, users, roles, modules, devices, and account-level controls.",
      icon: Settings2,
      stats: [
        ["3", "Properties", "Active workspaces"],
        ["42", "Team members", "8 roles configured"],
        ["12", "POS devices", "Online now"],
      ],
    },
  };
  const data = moduleData[active] ?? moduleData["Front desk"];
  const Icon = data.icon;
  return (
    <div className="animate-in fade-in duration-300">
      <div className="mb-7 flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
        <div>
          <div className="mb-2 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.15em] text-[#b31459]">
            <Icon className="h-3.5 w-3.5" />
            {data.eyebrow}
          </div>
          <h2 className="text-[28px] font-semibold tracking-[-0.045em]">
            {data.title}
          </h2>
          <p className="mt-1 max-w-xl text-[13px] text-[#796276]">
            {data.description}
          </p>
        </div>
        <Button
          onClick={() => onAction(`${active} action started`)}
          className="h-9 rounded-xl bg-gradient-to-r from-[#ec1765] to-[#7027c8] text-[11px] hover:from-[#d9105b] hover:to-[#5d1ead]"
        >
          <Plus className="mr-1.5 h-3.5 w-3.5" />
          New action
        </Button>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        {data.stats.map(([value, label, note]) => (
          <Card
            key={label}
            className="border-0 bg-[#fffafd]/85 shadow-[0_10px_35px_rgba(28,40,54,0.05)]"
          >
            <CardContent className="p-5">
              <div className="text-[26px] font-semibold tracking-[-0.05em]">
                {value}
              </div>
              <div className="mt-1 text-[12px] font-semibold">{label}</div>
              <div className="mt-1 text-[10px] text-[#82677a]">{note}</div>
            </CardContent>
          </Card>
        ))}
      </div>
      {active === "Administration" ? (
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <Card className="border-0 bg-[#fffafd]/85 shadow-[0_10px_35px_rgba(28,40,54,0.05)]">
            <CardHeader className="px-5 pb-3 pt-5">
              <CardTitle className="text-[15px]">
                Password &amp; security
              </CardTitle>
              <p className="mt-1 text-[11px] text-[#82677a]">
                Protect every customer workspace with clear account controls.
              </p>
            </CardHeader>
            <CardContent className="space-y-2 px-5 pb-5">
              <button
                onClick={() => onAction("Change password flow opened")}
                className="flex w-full items-center gap-3 rounded-xl border border-[#f5e3ec] p-3 text-left hover:bg-[#fff0f6]"
              >
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#fff0f6] text-[#b31459]">
                  <Settings2 className="h-4 w-4" />
                </div>
                <div className="flex-1">
                  <div className="text-[11px] font-semibold">
                    Change my password
                  </div>
                  <div className="mt-0.5 text-[10px] text-[#82677a]">
                    Update credentials and review active sessions
                  </div>
                </div>
                <ArrowUpRight className="h-3.5 w-3.5 text-[#6f287f]" />
              </button>
              <button
                onClick={() => onAction("Password reset settings opened")}
                className="flex w-full items-center gap-3 rounded-xl border border-[#f5e3ec] p-3 text-left hover:bg-[#fff0f6]"
              >
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#fff3e1] text-[#9b7446]">
                  <Users className="h-4 w-4" />
                </div>
                <div className="flex-1">
                  <div className="text-[11px] font-semibold">
                    Reset and recovery policy
                  </div>
                  <div className="mt-0.5 text-[10px] text-[#82677a]">
                    Configure reset links, expiry, and account lockout
                  </div>
                </div>
                <ArrowUpRight className="h-3.5 w-3.5 text-[#6f287f]" />
              </button>
            </CardContent>
          </Card>
          <Card className="border-0 bg-[#fffafd]/85 shadow-[0_10px_35px_rgba(28,40,54,0.05)]">
            <CardHeader className="px-5 pb-3 pt-5">
              <CardTitle className="text-[15px]">Team access</CardTitle>
              <p className="mt-1 text-[11px] text-[#82677a]">
                Invite teams and assign access by property, role, and module.
              </p>
            </CardHeader>
            <CardContent className="space-y-2 px-5 pb-5">
              <div className="flex items-center justify-between rounded-xl bg-[#fff0f6]/60 p-3">
                <div>
                  <div className="text-[11px] font-semibold">
                    42 active users
                  </div>
                  <div className="mt-0.5 text-[10px] text-[#82677a]">
                    8 roles · 3 properties
                  </div>
                </div>
                <Button
                  onClick={() => onAction("Invite user dialog opened")}
                  className="h-8 rounded-lg bg-gradient-to-r from-[#ec1765] to-[#7027c8] px-3 text-[10px] hover:bg-[#28475d]"
                >
                  Invite user
                </Button>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-[#f5e3ec] p-3">
                <div>
                  <div className="text-[11px] font-semibold">
                    Role templates
                  </div>
                  <div className="mt-0.5 text-[10px] text-[#82677a]">
                    Front desk, housekeeping, finance, manager
                  </div>
                </div>
                <button
                  onClick={() => onAction("Role templates opened")}
                  className="text-[10px] font-semibold text-[#b31459]"
                >
                  Manage →
                </button>
              </div>
            </CardContent>
          </Card>
        </div>
      ) : (
        <Card className="mt-6 border-0 bg-[#fffafd]/85 shadow-[0_10px_35px_rgba(28,40,54,0.05)]">
          <CardContent className="flex min-h-[280px] flex-col items-center justify-center p-8 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#fff0f6] text-[#b31459]">
              <Icon className="h-6 w-6" />
            </div>
            <h3 className="mt-4 text-[17px] font-semibold tracking-[-0.03em]">
              {active} workspace ready
            </h3>
            <p className="mt-2 max-w-md text-[12px] leading-5 text-[#89969e]">
              This focused workspace is the next layer of the BTD operating
              system. Your team’s live records, workflows, and approvals will
              appear here.
            </p>
            <Button
              onClick={() => onAction(`Opening ${active} setup`)}
              variant="outline"
              className="mt-5 h-9 rounded-xl border-[#dce6ea] bg-[#fffafd] text-[11px]"
            >
              Open setup <ArrowUpRight className="ml-1.5 h-3.5 w-3.5" />
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
