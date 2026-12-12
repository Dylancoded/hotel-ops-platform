import { useMemo, useState } from "react";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { formatKsh } from "@/lib/currency";
import {
  ArrowUpRight,
  BedDouble,
  Check,
  CreditCard,
  FileText,
  PackageCheck,
  Plus,
  Receipt,
  ShieldCheck,
  ShoppingCart,
  Store,
  Users,
  WalletCards,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import PosWorkspace from "@/components/PosWorkspace";
import { buildDefaultReservationDates } from "@shared/reservation";

type HotelAccountRole =
  | "group_admin"
  | "group_operations"
  | "property_manager"
  | "front_desk"
  | "housekeeping"
  | "procurement"
  | "finance"
  | "pos"
  | "viewer";

const moduleMeta: Record<
  string,
  {
    eyebrow: string;
    title: string;
    description: string;
    icon: typeof Users;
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
  Rooms: {
    eyebrow: "Stay operations",
    title: "Rooms",
    description:
      "Give every team member a clear view of room readiness, assignments, and service priorities.",
    icon: BedDouble,
    stats: [
      ["94", "Clean & ready", "79.7% of inventory"],
      ["12", "In service", "4 priority rooms"],
      ["8", "Dirty rooms", "2 overdue"],
    ],
  },
  Housekeeping: {
    eyebrow: "Stay operations",
    title: "Housekeeping",
    description:
      "Sequence cleaning, inspection, turndown, and maintenance work across the selected property.",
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
    icon: ShieldCheck,
    stats: [
      ["3", "Properties", "Active workspaces"],
      ["42", "Team members", "8 roles configured"],
      ["12", "POS devices", "Online now"],
    ],
  },
};

const statusTone: Record<string, string> = {
  ready: "bg-[#fff3e1] text-[#aa651c]",
  occupied: "bg-[#fff0f6] text-[#b31459]",
  dirty: "bg-[#f2e8fb] text-[#6f287f]",
  inspect: "bg-[#f0e8fa] text-[#5d2b87]",
  out_of_order: "bg-[#24111f] text-[#fffafd]",
};

function EmptyState({
  title,
  description,
  action,
  onAction,
}: {
  title: string;
  description: string;
  action?: string;
  onAction?: () => void;
}) {
  return (
    <div className="flex min-h-[230px] flex-col items-center justify-center p-8 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#fff0f6] text-[#b31459]">
        <Receipt className="h-5 w-5" />
      </div>
      <h3 className="mt-4 text-[16px] font-semibold">{title}</h3>
      <p className="mt-2 max-w-md text-[12px] leading-5 text-[#82677a]">
        {description}
      </p>
      {action && (
        <Button
          onClick={onAction}
          variant="outline"
          className="mt-4 h-9 rounded-xl border-[#f2d9e4] bg-[#fffafd] text-[11px]"
        >
          {action}
          <ArrowUpRight className="ml-1.5 h-3.5 w-3.5" />
        </Button>
      )}
    </div>
  );
}

export default function OperationalModuleView({
  active,
  onAction,
  organizationId,
  propertyId,
}: {
  active: string;
  onAction: (message: string) => void;
  organizationId?: number;
  propertyId?: number;
}) {
  const { isAuthenticated } = useAuth();
  const scope = useMemo(
    () =>
      propertyId ? { propertyId } : organizationId ? { organizationId } : {},
    [organizationId, propertyId]
  );
  const meta = moduleMeta[active] ?? moduleMeta["Front desk"];
  const Icon = meta.icon;
  const contextQuery = trpc.hotel.context.useQuery(
    {},
    { enabled: isAuthenticated }
  );
  const contextOrganizationId = contextQuery.data?.properties.find(
    item => !propertyId || item.id === propertyId
  )?.organizationId;
  const actionOrganizationId = organizationId ?? contextOrganizationId;
  const hasLiveScope = Boolean(actionOrganizationId);
  const activeAccount =
    contextQuery.data?.memberships.find(
      item => item.organizationId === actionOrganizationId
    ) ?? contextQuery.data?.memberships[0];
  const planRank: Record<string, number> = {
    starter: 1,
    growth: 2,
    enterprise: 3,
  };
  const planName = activeAccount?.plan ?? "starter";
  const featureModules = [
    { label: "Front desk", key: "front_desk", minPlan: "starter" },
    { label: "Rooms & housekeeping", key: "housekeeping", minPlan: "starter" },
    { label: "POS sales", key: "pos", minPlan: "starter" },
    { label: "Procurement & stores", key: "procurement", minPlan: "growth" },
    { label: "Finance", key: "finance", minPlan: "growth" },
    { label: "Reports & AI", key: "reports", minPlan: "enterprise" },
  ];
  const accessibleProperties =
    contextQuery.data?.properties.filter(
      item =>
        item.organizationId === actionOrganizationId && item.id !== propertyId
    ) ?? [];
  const organizationScope = useMemo(
    () => ({ organizationId: actionOrganizationId ?? 0 }),
    [actionOrganizationId]
  );
  const moduleSettingsScope = useMemo(
    () => ({
      organizationId: actionOrganizationId ?? 0,
      propertyId: propertyId ?? undefined,
    }),
    [actionOrganizationId, propertyId]
  );
  const roomsQuery = trpc.hotel.rooms.useQuery(scope, {
    enabled:
      isAuthenticated &&
      hasLiveScope &&
      (active === "Rooms" ||
        active === "Housekeeping" ||
        active === "Front desk"),
  });
  const reservationsQuery = trpc.hotel.reservations.useQuery(scope, {
    enabled: isAuthenticated && hasLiveScope && active === "Front desk",
  });
  const inventoryQuery = trpc.hotel.inventory.useQuery(scope, {
    enabled: isAuthenticated && hasLiveScope && active === "Stores & inventory",
  });
  const ordersQuery = trpc.hotel.purchaseOrders.useQuery(scope, {
    enabled: isAuthenticated && hasLiveScope && active === "Procurement",
  });
  const financeQuery = trpc.hotel.finance.useQuery(scope, {
    enabled:
      isAuthenticated &&
      hasLiveScope &&
      (active === "Finance" || active === "Reports"),
  });
  const dashboardQuery = trpc.hotel.dashboard.useQuery(scope, {
    enabled: isAuthenticated && hasLiveScope && active !== "Administration",
  });
  const reportDashboardQuery = dashboardQuery;
  const financeDetailsQuery = trpc.hotel.financeDetails.useQuery(scope, {
    enabled:
      isAuthenticated &&
      hasLiveScope &&
      (active === "Finance" || active === "Reports"),
  });
  const posProductsQuery = trpc.hotel.posProducts.useQuery(scope, {
    enabled: isAuthenticated && hasLiveScope && active === "POS sales",
  });
  const posSalesQuery = trpc.hotel.posSales.useQuery(scope, {
    enabled: isAuthenticated && hasLiveScope && active === "POS sales",
  });
  const posSummaryQuery = trpc.hotel.posSummary.useQuery(scope, {
    enabled: isAuthenticated && hasLiveScope && active === "POS sales",
  });
  const readinessChecks = [
    { label: "Account configured", complete: Boolean(activeAccount) },
    {
      label: "Property connected",
      complete: Boolean(contextQuery.data?.properties.length),
    },
    { label: "Role access assigned", complete: Boolean(activeAccount?.role) },
    {
      label: "POS catalog ready",
      complete: Boolean(posProductsQuery.data?.length),
    },
  ];
  const readinessPercent = Math.round(
    (readinessChecks.filter(item => item.complete).length /
      readinessChecks.length) *
      100
  );
  const updateRoomStatusMutation = trpc.hotel.updateRoomStatus.useMutation({
    onSuccess: () => {
      void roomsQuery.refetch();
      onAction("Room status updated");
    },
    onError: () => onAction("Room status could not be updated"),
  });
  const reservationStatusMutation =
    trpc.hotel.updateReservationStatus.useMutation({
      onSuccess: () => {
        void reservationsQuery.refetch();
        onAction("Reservation status updated");
      },
      onError: () => onAction("Reservation status could not be updated"),
    });
  const createPosProductMutation = trpc.hotel.createPosProduct.useMutation({
    onSuccess: () => {
      void posProductsQuery.refetch();
      setActionOpen(false);
      setProductName("");
      setProductSku("");
      setProductPrice("");
      onAction("Sellable product added to POS catalog");
    },
    onError: error => onAction(error.message),
  });
  const [actionOpen, setActionOpen] = useState(false);
  const [actionValue, setActionValue] = useState("");
  const [actionDetail, setActionDetail] = useState("");
  const [actionAmount, setActionAmount] = useState("");
  const [actionEmail, setActionEmail] = useState("");
  const [actionName, setActionName] = useState("");
  const [actionUsername, setActionUsername] = useState("");
  const [actionPassword, setActionPassword] = useState("");
  const [actionRoomId, setActionRoomId] = useState("");
  const [actionMode, setActionMode] = useState<
    | "default"
    | "onboarding"
    | "supplier"
    | "folio"
    | "payment"
    | "transfer"
    | "product"
  >("default");
  const [accountName, setAccountName] = useState("");
  const [accountSlug, setAccountSlug] = useState("");
  const [propertyName, setPropertyName] = useState("");
  const [propertyCode, setPropertyCode] = useState("");
  const [roomCount, setRoomCount] = useState("40");
  const [supplierName, setSupplierName] = useState("");
  const [supplierEmail, setSupplierEmail] = useState("");
  const [productName, setProductName] = useState("");
  const [productSku, setProductSku] = useState("");
  const [productCategory, setProductCategory] = useState("Food & beverage");
  const [productOutlet, setProductOutlet] = useState("Counter 01");
  const [productPrice, setProductPrice] = useState("");
  const [folioId, setFolioId] = useState("");
  const [transferTargetPropertyId, setTransferTargetPropertyId] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<
    "cash" | "card" | "bank_transfer" | "mobile_money" | "other"
  >("cash");
  const [selectedReport, setSelectedReport] = useState<string | null>(null);
  const [actionDate] = useState(() => new Date().toISOString().slice(0, 10));
  const securityQuery = trpc.security.status.useQuery(undefined, {
    enabled: isAuthenticated && active === "Administration",
  });
  const membersQuery = trpc.organization.members.useQuery(
    organizationScope,
    {
      enabled:
        isAuthenticated &&
        active === "Administration" &&
        Boolean(actionOrganizationId),
    }
  );
  const moduleSettingsQuery = trpc.organization.moduleSettings.useQuery(
    moduleSettingsScope,
    {
      enabled:
        isAuthenticated &&
        active === "Administration" &&
        Boolean(actionOrganizationId),
    }
  );
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [resetPassword, setResetPassword] = useState("");
  const passwordMutation = trpc.security.setPassword.useMutation({
    onSuccess: () => {
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      void securityQuery.refetch();
      onAction("Password updated securely");
    },
    onError: error => onAction(error.message),
  });
  const requestResetMutation = trpc.security.requestReset.useMutation({
    onSuccess: result => {
      setResetToken(result.token);
      onAction(
        `Recovery token ready · expires ${new Date(result.expiresAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`
      );
    },
    onError: error => onAction(error.message),
  });
  const resetPasswordMutation = trpc.security.resetWithToken.useMutation({
    onSuccess: () => {
      setResetToken("");
      setResetPassword("");
      onAction("Password reset securely");
    },
    onError: error => onAction(error.message),
  });
  const createGuestProfileMutation = trpc.hotel.createGuestProfile.useMutation({
    onError: error => onAction(error.message),
  });
  const createReservationMutation = trpc.hotel.createReservation.useMutation({
    onSuccess: () => {
      void reservationsQuery.refetch();
      setActionOpen(false);
      onAction("Reservation created and guest profile saved");
    },
    onError: error => onAction(error.message),
  });
  const createSupplierMutation = trpc.hotel.createSupplier.useMutation({
    onSuccess: () => {
      void ordersQuery.refetch();
      setActionOpen(false);
      onAction("Supplier saved");
    },
    onError: error => onAction(error.message),
  });
  const createPurchaseRequestMutation =
    trpc.hotel.createPurchaseRequest.useMutation({
      onSuccess: () => {
        void ordersQuery.refetch();
        setActionOpen(false);
        onAction("Purchase request submitted");
      },
      onError: error => onAction(error.message),
    });
  const receivePurchaseOrderMutation =
    trpc.hotel.receivePurchaseOrder.useMutation({
      onSuccess: () => {
        void ordersQuery.refetch();
        onAction("Goods receipt recorded");
      },
      onError: error => onAction(error.message),
    });
  const createInventoryMovementMutation =
    trpc.hotel.createInventoryMovement.useMutation({
      onSuccess: () => {
        void inventoryQuery.refetch();
        setActionOpen(false);
        onAction("Stock issue recorded");
      },
      onError: error => onAction(error.message),
    });
  const transferInventoryMutation = trpc.hotel.transferInventory.useMutation({
    onSuccess: () => {
      void inventoryQuery.refetch();
      setActionOpen(false);
      setTransferTargetPropertyId("");
      onAction("Stock transfer recorded");
    },
    onError: error => onAction(error.message),
  });
  const createExpenseMutation = trpc.hotel.createExpense.useMutation({
    onSuccess: () => {
      void financeQuery.refetch();
      void financeDetailsQuery.refetch();
      setActionOpen(false);
      onAction("Expense recorded");
    },
    onError: error => onAction(error.message),
  });
  const postFolioChargeMutation = trpc.hotel.postFolioCharge.useMutation({
    onSuccess: () => {
      void financeQuery.refetch();
      void financeDetailsQuery.refetch();
      setActionOpen(false);
      onAction("Guest charge posted");
    },
    onError: error => onAction(error.message),
  });
  const postFolioPaymentMutation = trpc.hotel.postFolioPayment.useMutation({
    onSuccess: result => {
      void financeQuery.refetch();
      void financeDetailsQuery.refetch();
      setActionOpen(false);
      onAction(
        result.status === "settled"
          ? "Folio settled successfully"
          : "Folio payment recorded"
      );
    },
    onError: error => onAction(error.message),
  });
  const createUserMutation = trpc.organization.createUser.useMutation({
    onSuccess: () => {
      setActionOpen(false);
      void membersQuery.refetch();
      setActionEmail("");
      setActionName("");
      setActionUsername("");
      setActionPassword("");
      onAction("Local hotel account created");
    },
    onError: error => onAction(error.message),
  });
  const updateMembershipStatusMutation =
    trpc.organization.updateMembershipStatus.useMutation({
      onSuccess: () => {
        void membersQuery.refetch();
        onAction("Team access updated");
      },
      onError: error => onAction(error.message),
    });
  const updateMembershipRoleMutation =
    trpc.organization.updateMembershipRole.useMutation({
      onSuccess: () => {
        void membersQuery.refetch();
        onAction("Member role updated");
      },
      onError: error => onAction(error.message),
    });
  const updateModuleSettingMutation =
    trpc.organization.updateModuleSetting.useMutation({
      onSuccess: () => {
        void moduleSettingsQuery.refetch();
        onAction("Module configuration saved");
      },
      onError: error => onAction(error.message),
    });
  const createOrganizationMutation =
    trpc.onboarding.createOrganization.useMutation({
      onSuccess: workspace => {
        setActionOpen(false);
        onAction(`${accountName} workspace created`);
      },
      onError: error => onAction(error.message),
    });
  const loadingStats: [string, string, string][] = [
    ["—", "Live summary", "Loading scoped data"],
    ["—", "Live summary", "Loading scoped data"],
    ["—", "Live summary", "Loading scoped data"],
  ];
  const noScopeStats: [string, string, string][] = [
    ["—", "No hotel scope", "Select an account or request access"],
    ["—", "No hotel scope", "Select an account or request access"],
    ["—", "No hotel scope", "Select an account or request access"],
  ];
  const scopedCounts = dashboardQuery.data?.counts;
  const moduleStats: [string, string, string][] = !isAuthenticated
    ? meta.stats
    : !hasLiveScope
      ? noScopeStats
      : active === "Front desk"
        ? [
            [
              String(scopedCounts?.arrivals ?? "—"),
              "Arrivals today",
              "Live selected scope",
            ],
            [
              String(scopedCounts?.departures ?? "—"),
              "Departures",
              "Live selected scope",
            ],
            [
              String(scopedCounts?.rooms ?? "—"),
              "Rooms in scope",
              "Front desk inventory",
            ],
          ]
        : active === "Rooms" || active === "Housekeeping"
          ? [
              [
                String(scopedCounts?.readyRooms ?? "—"),
                "Clean & ready",
                scopedCounts
                  ? `${scopedCounts.rooms} rooms in scope`
                  : "Live room status",
              ],
              [
                String(
                  scopedCounts
                    ? Math.max(scopedCounts.rooms - scopedCounts.readyRooms, 0)
                    : "—"
                ),
                "Not ready",
                "Requires rooms or housekeeping review",
              ],
              [
                String(scopedCounts?.rooms ?? "—"),
                "Total rooms",
                "Selected property scope",
              ],
            ]
          : active === "POS sales"
            ? posSummaryQuery.data
              ? [
                  [
                    `${formatKsh(posSummaryQuery.data.sales)}`,
                    "Sales today",
                    "Paid POS transactions",
                  ],
                  [
                    String(posSummaryQuery.data.transactions),
                    "Transactions",
                    "Paid checks in scope",
                  ],
                  [
                    posSummaryQuery.data.transactions
                      ? `${formatKsh(Number(posSummaryQuery.data.sales) / posSummaryQuery.data.transactions)}`
                      : "KSh 0.00",
                    "Average check",
                    "Calculated from paid checks",
                  ],
                ]
              : loadingStats
            : active === "Procurement"
              ? ordersQuery.data
                ? [
                    [
                      String(
                        scopedCounts?.openPurchaseOrders ??
                          ordersQuery.data.length
                      ),
                      "Open orders",
                      "Live selected scope",
                    ],
                    [
                      String(ordersQuery.data.length),
                      "Order records",
                      "Purchase order history",
                    ],
                    [
                      String(
                        ordersQuery.data.filter(
                          ({ order }) => order.status === "received"
                        ).length
                      ),
                      "Received",
                      "Goods receipt status",
                    ],
                  ]
                : loadingStats
              : active === "Stores & inventory"
                ? inventoryQuery.data
                  ? [
                      [
                        String(inventoryQuery.data.length),
                        "Tracked items",
                        "Live inventory records",
                      ],
                      [
                        String(scopedCounts?.lowStockItems ?? 0),
                        "Below par",
                        "Reorder attention",
                      ],
                      [
                        `${formatKsh(inventoryQuery.data.reduce((total, item) => total + Number(item.onHand) * Number(item.unitCost), 0))}`,
                        "Stock on hand",
                        "At recorded unit cost",
                      ],
                    ]
                  : loadingStats
                : active === "Finance"
                  ? financeQuery.data
                    ? [
                        [
                          `${formatKsh(financeQuery.data.revenue)}`,
                          "Net revenue MTD",
                          "Live finance summary",
                        ],
                        [
                          `${formatKsh(financeQuery.data.expenses)}`,
                          "Expenses MTD",
                          "Recorded expense value",
                        ],
                        [
                          `${formatKsh(financeQuery.data.folioBalance)}`,
                          "Open folio balance",
                          "Guest balances in scope",
                        ],
                      ]
                    : loadingStats
                  : active === "Reports"
                    ? reportDashboardQuery.data && financeQuery.data
                      ? [
                          [
                            `${reportDashboardQuery.data.counts.readyRooms} / ${reportDashboardQuery.data.counts.rooms}`,
                            "Rooms ready",
                            "Operational scope",
                          ],
                          [
                            `${formatKsh(financeQuery.data.revenue)}`,
                            "Revenue recorded",
                            "Finance scope",
                          ],
                          [
                            `${formatKsh(financeQuery.data.payments)}`,
                            "Payments recorded",
                            "Daily close scope",
                          ],
                        ]
                      : loadingStats
                    : active === "Administration"
                      ? [
                          [
                            String(contextQuery.data?.properties.length ?? "—"),
                            "Properties",
                            "Accessible workspaces",
                          ],
                          [
                            String(membersQuery.data?.length ?? "—"),
                            "Team members",
                            "Organization access",
                          ],
                          [
                            String(
                              new Set(
                                membersQuery.data?.map(member => member.membership.role)
                              ).size ?? 0
                            ),
                            "Roles in use",
                            "Hotel account access",
                          ],
                        ]
                      : loadingStats;

  return (
    <div className="animate-in fade-in duration-300">
      <div className="mb-7 flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
        <div>
          <div className="mb-2 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.15em] text-[#b31459]">
            <Icon className="h-3.5 w-3.5" />
            {meta.eyebrow}
            {!isAuthenticated && (
              <Badge className="ml-1 border-0 bg-[#fff3e1] px-1.5 py-0.5 text-[8px] text-[#aa651c]">
                Preview
              </Badge>
            )}
          </div>
          <h2 className="text-[28px] font-semibold tracking-[-0.045em]">
            {meta.title}
          </h2>
          <p className="mt-1 max-w-xl text-[13px] text-[#796276]">
            {meta.description}
          </p>
        </div>
        <Button
          onClick={() => {
            setActionMode("default");
            setActionDetail("viewer");
            setActionName("");
            setActionUsername("");
            setActionEmail("");
            setActionPassword("");
            setActionOpen(true);
          }}
          className="h-9 rounded-xl bg-gradient-to-r from-[#ec1765] to-[#7027c8] text-[11px] hover:from-[#d9105b] hover:to-[#5d1ead]"
        >
          <Plus className="mr-1.5 h-3.5 w-3.5" />
          New action
        </Button>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        {moduleStats.map(([value, label, note], index) => (
          <Card
            key={`${label}-${index}`}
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

      {active === "Front desk" && (
        <Card className="mt-6 border-0 bg-[#fffafd]/85 shadow-[0_10px_35px_rgba(28,40,54,0.05)]">
          <CardHeader className="flex flex-row items-center justify-between px-5 pb-3 pt-5">
            <div>
              <CardTitle className="text-[15px]">
                Today’s guest movement
              </CardTitle>
              <p className="mt-1 text-[11px] text-[#82677a]">
                Arrivals, departures, and in-house guest records
              </p>
            </div>
            <Button
              onClick={() => setActionOpen(true)}
              className="h-8 rounded-lg bg-[#fff0f6] px-3 text-[10px] text-[#b31459] hover:bg-[#ffe4ef]"
            >
              <Plus className="mr-1 h-3.5 w-3.5" />
              Reservation
            </Button>
          </CardHeader>
          <CardContent className="p-0">
            {reservationsQuery.data?.length ? (
              <div className="divide-y divide-[#f5e3ec]">
                {reservationsQuery.data.slice(0, 8).map(reservation => (
                  <div
                    key={reservation.id}
                    className="flex items-center gap-3 px-5 py-3.5"
                  >
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#f0e8fa] text-[10px] font-bold text-[#6f287f]">
                      {reservation.guestName.slice(0, 2).toUpperCase()}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[12px] font-semibold">
                        {reservation.guestName}
                      </div>
                      <div className="truncate text-[10px] text-[#82677a]">
                        {reservation.roomType} · {reservation.confirmationCode}
                      </div>
                    </div>
                    <button
                      onClick={() => {
                        if (isAuthenticated && propertyId) {
                          const nextStatus =
                            reservation.status === "confirmed"
                              ? "checked_in"
                              : reservation.status === "checked_in"
                                ? "checked_out"
                                : "confirmed";
                          reservationStatusMutation.mutate({
                            propertyId,
                            reservationId: reservation.id,
                            status: nextStatus,
                          });
                        } else onAction("Sign in to update reservation status");
                      }}
                    >
                      <Badge className="border-0 bg-[#fff0f6] text-[9px] text-[#b31459]">
                        {reservation.status.replace("_", " ")}
                      </Badge>
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState
                title="Front desk workspace ready"
                description="Connect a hotel account to show live reservations, arrivals, departures, guest profiles, room assignment, and folios here."
                action="Open reservation setup"
                onAction={() => onAction("Reservation setup opened")}
              />
            )}
          </CardContent>
        </Card>
      )}

      {(active === "Rooms" || active === "Housekeeping") && (
        <Card className="mt-6 border-0 bg-[#fffafd]/85 shadow-[0_10px_35px_rgba(28,40,54,0.05)]">
          <CardHeader className="px-5 pb-3 pt-5">
            <CardTitle className="text-[15px]">Room readiness board</CardTitle>
            <p className="mt-1 text-[11px] text-[#82677a]">
              Live room status and housekeeping priorities
            </p>
          </CardHeader>
          <CardContent className="px-5 pb-5">
            {roomsQuery.data?.length ? (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {roomsQuery.data.map(room => (
                  <div
                    key={room.id}
                    className="rounded-2xl border border-[#f2d9e4] bg-[#fffafd] p-4 text-left transition-colors hover:bg-[#fff0f6]"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[18px] font-semibold">
                        {room.roomNumber}
                      </span>
                      <Badge
                        className={`border-0 text-[9px] ${statusTone[room.status] ?? "bg-[#f0e8fa] text-[#6f287f]"}`}
                      >
                        {room.status.replace("_", " ")}
                      </Badge>
                    </div>
                    <div className="mt-2 text-[11px] text-[#82677a]">
                      {room.roomType} · Floor {room.floor}
                    </div>
                    {room.guestName && (
                      <div className="mt-1 text-[11px] font-medium text-[#b31459]">
                        {room.guestName}
                      </div>
                    )}
                    <select
                      aria-label={`Update room ${room.roomNumber} status`}
                      value={room.status}
                      onChange={event => {
                        if (isAuthenticated && propertyId)
                          updateRoomStatusMutation.mutate({
                            propertyId,
                            roomId: room.id,
                            status: event.target.value as
                              | "ready"
                              | "occupied"
                              | "dirty"
                              | "inspect"
                              | "in_service"
                              | "out_of_order",
                          });
                        else
                          onAction(`Sign in to update room ${room.roomNumber}`);
                      }}
                      className="mt-3 h-9 w-full rounded-xl border border-[#f2d9e4] bg-[#fffafd] px-2 text-[10px] font-medium text-[#6f287f]"
                    >
                      <option value="dirty">Mark dirty</option>
                      <option value="inspect">Send to inspection</option>
                      <option value="ready">Mark clean &amp; ready</option>
                      <option value="in_service">Place in service</option>
                      <option value="occupied">Mark occupied</option>
                      <option value="out_of_order">Mark out of order</option>
                    </select>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState
                title="Housekeeping board ready"
                description="Room readiness, assignments, inspection queues, and out-of-order rooms will appear here once a property is connected."
                action="Configure room inventory"
                onAction={() => onAction("Room inventory setup opened")}
              />
            )}
          </CardContent>
        </Card>
      )}

      {active === "POS sales" && (
        <PosWorkspace
          products={posProductsQuery.data ?? []}
          productsLoading={posProductsQuery.isLoading}
          productsError={posProductsQuery.error?.message}
          organizationId={actionOrganizationId}
          propertyId={propertyId}
          onAction={onAction}
          onAddProduct={() => {
            setActionMode("product");
            setActionOpen(true);
          }}
        />
      )}

      {active === "POS sales" && (
        <Card className="mt-6 border-0 bg-[#fffafd]/85 shadow-[0_10px_35px_rgba(28,40,54,0.05)]">
          <CardHeader className="px-5 pb-3 pt-5">
            <CardTitle className="text-[15px]">Receipt history</CardTitle>
            <p className="mt-1 text-[11px] text-[#82677a]">
              Persisted paid checks for the selected property scope
            </p>
          </CardHeader>
          <CardContent className="p-0">
            {posSummaryQuery.data && (
              <div className="grid grid-cols-2 gap-3 border-b border-[#f5e3ec] p-5">
                <div className="rounded-2xl bg-[#fff0f6] p-4">
                  <div className="text-[10px] uppercase tracking-[0.12em] text-[#b31459]">
                    Paid sales
                  </div>
                  <div className="mt-2 text-[22px] font-semibold">
                    {formatKsh(posSummaryQuery.data.sales)}
                  </div>
                </div>
                <div className="rounded-2xl bg-[#f0e8fa] p-4">
                  <div className="text-[10px] uppercase tracking-[0.12em] text-[#6f287f]">
                    Transactions
                  </div>
                  <div className="mt-2 text-[22px] font-semibold">
                    {posSummaryQuery.data.transactions}
                  </div>
                </div>
              </div>
            )}
            {posSalesQuery.data?.length ? (
              <div className="divide-y divide-[#f5e3ec]">
                {posSalesQuery.data.map(sale => (
                  <div
                    key={sale.id}
                    className="flex items-center gap-4 px-5 py-3.5"
                  >
                    <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#fff3e1] text-[#aa651c]">
                      <Receipt className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-[12px] font-semibold">
                        {sale.receiptNumber}
                      </div>
                      <div className="text-[10px] text-[#82677a]">
                        {sale.outlet} · {sale.paymentMethod ?? "Unpaid"}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-[12px] font-semibold">
                        ${sale.total}
                      </div>
                      <div className="text-[10px] text-[#82677a]">
                        {new Date(sale.createdAt).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState
                title="No paid receipts yet"
                description="Completed POS payments will be retained here for outlet review, receipt lookup, and daily sales reporting."
              />
            )}
          </CardContent>
        </Card>
      )}

      {active === "Procurement" && (
        <Card className="mt-6 border-0 bg-[#fffafd]/85 shadow-[0_10px_35px_rgba(28,40,54,0.05)]">
          <CardHeader className="flex flex-row items-center justify-between px-5 pb-3 pt-5">
            <div>
              <CardTitle className="text-[15px]">
                Purchase order control
              </CardTitle>
              <p className="mt-1 text-[11px] text-[#82677a]">
                Approval status, supplier, and expected delivery
              </p>
            </div>
            <div className="flex gap-2">
              <Button
                onClick={() => {
                  setActionMode("default");
                  setActionOpen(true);
                }}
                className="h-8 rounded-lg bg-[#fff0f6] px-3 text-[10px] text-[#b31459] hover:bg-[#ffe4ef]"
              >
                <Plus className="mr-1 h-3.5 w-3.5" />
                Purchase request
              </Button>
              <Button
                onClick={() => {
                  setActionMode("supplier");
                  setActionOpen(true);
                }}
                variant="outline"
                className="h-8 rounded-lg border-[#f2d9e4] bg-[#fffafd] px-3 text-[10px] text-[#6f287f]"
              >
                Supplier
              </Button>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {ordersQuery.data?.length ? (
              <div className="overflow-x-auto">
                <div className="min-w-[640px]">
                  <div className="grid grid-cols-[120px_1fr_160px_120px] border-b border-[#f5e3ec] px-5 py-2 text-[9px] font-semibold uppercase tracking-[0.13em] text-[#90697f]">
                    <span>Order</span>
                    <span>Supplier</span>
                    <span>Status</span>
                    <span>Value</span>
                  </div>
                  {ordersQuery.data.map(({ order, supplier }) => (
                    <div
                      key={order.id}
                      className="grid grid-cols-[120px_1fr_160px_120px] items-center border-b border-[#f5e3ec] px-5 py-3 text-[11px]"
                    >
                      <span className="font-semibold">{order.number}</span>
                      <span className="text-[#6f287f]">
                        {supplier?.name ?? "Unassigned supplier"}
                      </span>
                      <Badge className="w-fit border-0 bg-[#fff3e1] text-[9px] text-[#aa651c]">
                        {order.status.replace("_", " ")}
                      </Badge>
                      <span className="font-medium">${order.totalAmount}</span>
                      <button
                        onClick={() => {
                          if (
                            isAuthenticated &&
                            propertyId &&
                            actionOrganizationId
                          )
                            receivePurchaseOrderMutation.mutate({
                              organizationId: actionOrganizationId,
                              propertyId,
                              purchaseOrderId: order.id,
                              reference: `BTD receipt ${new Date().toISOString().slice(0, 10)}`,
                            });
                          else
                            onAction(
                              "Sign in and select a property before receiving goods"
                            );
                        }}
                        className="rounded-lg bg-[#fff0f6] px-2 py-1 text-[9px] font-semibold text-[#b31459] hover:bg-[#ffe4ef]"
                      >
                        Receive
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <EmptyState
                title="Procurement workspace ready"
                description="Purchase requests, supplier records, approvals, goods receiving, and property-level orders will appear here once procurement data is connected."
                action="Open supplier setup"
                onAction={() => onAction("Supplier setup opened")}
              />
            )}
          </CardContent>
        </Card>
      )}

      {active === "Stores & inventory" && (
        <Card className="mt-6 border-0 bg-[#fffafd]/85 shadow-[0_10px_35px_rgba(28,40,54,0.05)]">
          <CardHeader className="flex flex-row items-center justify-between px-5 pb-3 pt-5">
            <div>
              <CardTitle className="text-[15px]">Inventory balances</CardTitle>
              <p className="mt-1 text-[11px] text-[#82677a]">
                On-hand stock against par and reorder levels
              </p>
            </div>
            <div className="flex gap-2">
              <Button
                onClick={() => {
                  setActionMode("default");
                  setActionOpen(true);
                }}
                className="h-8 rounded-lg bg-[#fff0f6] px-3 text-[10px] text-[#b31459] hover:bg-[#ffe4ef]"
              >
                <Plus className="mr-1 h-3.5 w-3.5" />
                Stock issue
              </Button>
              <Button
                onClick={() => {
                  setActionMode("transfer");
                  setActionOpen(true);
                }}
                variant="outline"
                className="h-8 rounded-lg border-[#f2d9e4] bg-[#fffafd] px-3 text-[10px] text-[#6f287f]"
              >
                Transfer
              </Button>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {inventoryQuery.data?.length ? (
              <div className="divide-y divide-[#f5e3ec]">
                {inventoryQuery.data.map(item => (
                  <div
                    key={item.id}
                    className="flex items-center gap-4 px-5 py-3.5"
                  >
                    <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#f0e8fa] text-[#6f287f]">
                      <PackageCheck className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[12px] font-semibold">
                        {item.name}
                      </div>
                      <div className="text-[10px] text-[#82677a]">
                        {item.sku} · {item.unit}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-[12px] font-semibold">
                        {item.onHand} / {item.parLevel}
                      </div>
                      <div className="text-[10px] text-[#b31459]">
                        {Number(item.onHand) <= Number(item.reorderLevel)
                          ? "Reorder now"
                          : "At healthy level"}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState
                title="Stores workspace ready"
                description="Property inventory balances, stock issues, receiving, transfers, and par-level alerts will appear here once stores data is connected."
                action="Configure inventory"
                onAction={() => onAction("Inventory setup opened")}
              />
            )}
          </CardContent>
        </Card>
      )}

      {active === "Finance" && (
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <Card className="border-0 bg-[#fffafd]/85 shadow-[0_10px_35px_rgba(28,40,54,0.05)]">
            <CardHeader className="flex flex-row items-center justify-between px-5 pb-3 pt-5">
              <div>
                <CardTitle className="text-[15px]">
                  Daily finance pulse
                </CardTitle>
                <p className="mt-1 text-[11px] text-[#82677a]">
                  Live totals from folios, payments, and expenses
                </p>
              </div>
              <div className="flex gap-2">
                <Button
                  onClick={() => {
                    setActionMode("folio");
                    setActionOpen(true);
                  }}
                  className="h-8 rounded-lg bg-[#fff0f6] px-3 text-[10px] text-[#b31459]"
                >
                  Guest charge
                </Button>
                <Button
                  onClick={() => {
                    setActionMode("payment");
                    setActionOpen(true);
                  }}
                  variant="outline"
                  className="h-8 rounded-lg border-[#f2d9e4] bg-[#fffafd] px-3 text-[10px] text-[#6f287f]"
                >
                  Settle folio
                </Button>
                <Button
                  onClick={() => {
                    setActionMode("default");
                    setActionOpen(true);
                  }}
                  variant="outline"
                  className="h-8 rounded-lg border-[#f2d9e4] bg-[#fffafd] px-3 text-[10px] text-[#6f287f]"
                >
                  Record expense
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {isAuthenticated && !hasLiveScope ? (
                <EmptyState
                  title="Finance scope unavailable"
                  description="Select a hotel account with finance access to load live financial data."
                  action="Open account selector"
                  onAction={() =>
                    onAction("Select a hotel account before opening finance")
                  }
                />
              ) : isAuthenticated && financeQuery.isLoading ? (
                <div className="rounded-xl bg-[#fff0f6]/60 p-4 text-[11px] text-[#82677a]">
                  Loading finance summary…
                </div>
              ) : isAuthenticated && financeQuery.error ? (
                <div className="rounded-xl border border-dashed border-[#f2d9e4] p-4 text-[11px] text-[#82677a]">
                  Finance summary could not be loaded.{" "}
                  <button
                    onClick={() => void financeQuery.refetch()}
                    className="font-semibold text-[#b31459]"
                  >
                    Retry
                  </button>
                </div>
              ) : financeQuery.data ? (
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-2xl bg-[#fff0f6] p-4">
                    <div className="text-[10px] uppercase tracking-[0.12em] text-[#b31459]">
                      Payments
                    </div>
                    <div className="mt-2 text-[22px] font-semibold">
                      {formatKsh(financeQuery.data.payments)}
                    </div>
                  </div>
                  <div className="rounded-2xl bg-[#fff3e1] p-4">
                    <div className="text-[10px] uppercase tracking-[0.12em] text-[#aa651c]">
                      Expenses
                    </div>
                    <div className="mt-2 text-[22px] font-semibold">
                      {formatKsh(financeQuery.data.expenses)}
                    </div>
                  </div>
                  <div className="rounded-2xl bg-[#f0e8fa] p-4">
                    <div className="text-[10px] uppercase tracking-[0.12em] text-[#6f287f]">
                      Open folios
                    </div>
                    <div className="mt-2 text-[22px] font-semibold">
                      {formatKsh(financeQuery.data.folioBalance)}
                    </div>
                  </div>
                  <div className="rounded-2xl bg-[#24111f] p-4 text-white">
                    <div className="text-[10px] uppercase tracking-[0.12em] text-[#f2c9dc]">
                      Net revenue
                    </div>
                    <div className="mt-2 text-[22px] font-semibold">
                      {formatKsh(financeQuery.data.revenue)}
                    </div>
                  </div>
                </div>
              ) : (
                <EmptyState
                  title="Finance workspace ready"
                  description="Guest folios, charges, payments, expenses, daily revenue summaries, and group reporting will appear here once finance data is connected."
                  action="Open finance setup"
                  onAction={() => onAction("Finance setup opened")}
                />
              )}
            </CardContent>
          </Card>
          <Card className="border-0 bg-[#fffafd]/85 shadow-[0_10px_35px_rgba(28,40,54,0.05)]">
            <CardHeader className="px-5 pb-3 pt-5">
              <CardTitle className="text-[15px]">
                Finance detail ledger
              </CardTitle>
              <p className="mt-1 text-[11px] text-[#82677a]">
                Recent activity within the selected property scope
              </p>
            </CardHeader>
            <CardContent className="space-y-4">
              {isAuthenticated && !hasLiveScope ? (
                <EmptyState
                  title="Finance scope unavailable"
                  description="Select a hotel account with finance access to load folios, charges, payments, and expenses."
                  action="Open account selector"
                  onAction={() =>
                    onAction("Select a hotel account before opening finance")
                  }
                />
              ) : isAuthenticated && financeDetailsQuery.isLoading ? (
                <div className="rounded-xl bg-[#fff0f6]/60 p-4 text-[11px] text-[#82677a]">
                  Loading finance activity…
                </div>
              ) : isAuthenticated && financeDetailsQuery.error ? (
                <div className="rounded-xl border border-dashed border-[#f2d9e4] p-4 text-[11px] text-[#82677a]">
                  Finance activity could not be loaded.{" "}
                  <button
                    onClick={() => void financeDetailsQuery.refetch()}
                    className="font-semibold text-[#b31459]"
                  >
                    Retry
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  <div>
                    <div className="mb-2 flex items-center justify-between">
                      <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#6f287f]">
                        Guest folios
                      </div>
                      <Badge className="border-0 bg-[#f0e8fa] text-[9px] text-[#6f287f]">
                        {financeDetailsQuery.data?.folios.length ?? 0}
                      </Badge>
                    </div>
                    {financeDetailsQuery.isLoading ? (
                      <div className="rounded-xl bg-[#fff0f6]/60 p-3 text-[11px] text-[#82677a]">
                        Loading folios…
                      </div>
                    ) : financeDetailsQuery.data?.folios.length ? (
                      <div className="space-y-1.5">
                        {financeDetailsQuery.data.folios
                          .slice(0, 4)
                          .map(({ folio, property }) => (
                            <div
                              key={folio.id}
                              className="flex items-center gap-3 rounded-xl bg-[#fff0f6]/60 p-3"
                            >
                              <div className="min-w-0 flex-1">
                                <div className="truncate text-[11px] font-semibold">
                                  {folio.guestName}
                                </div>
                                <div className="text-[10px] text-[#82677a]">
                                  {property.name} · {folio.status}
                                </div>
                              </div>
                              <div className="text-right">
                                <div className="text-[11px] font-semibold">
                                  {formatKsh(folio.balance)}
                                </div>
                                <div className="text-[9px] text-[#82677a]">
                                  Folio #{folio.id}
                                </div>
                              </div>
                            </div>
                          ))}
                      </div>
                    ) : (
                      <div className="rounded-xl border border-dashed border-[#f2d9e4] p-3 text-[11px] text-[#82677a]">
                        No guest folios in this scope yet.
                      </div>
                    )}
                  </div>
                  <div>
                    <div className="mb-2 flex items-center justify-between">
                      <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#6f287f]">
                        Posted charges
                      </div>
                      <Badge className="border-0 bg-[#fff3e1] text-[9px] text-[#aa651c]">
                        {financeDetailsQuery.data?.charges.length ?? 0}
                      </Badge>
                    </div>
                    {financeDetailsQuery.data?.charges.length ? (
                      <div className="space-y-1.5">
                        {financeDetailsQuery.data.charges
                          .slice(0, 4)
                          .map(({ charge, property }) => (
                            <div
                              key={charge.id}
                              className="flex items-center gap-3 rounded-xl bg-[#fff3e1]/60 p-3"
                            >
                              <div className="min-w-0 flex-1">
                                <div className="truncate text-[11px] font-semibold">
                                  {charge.description}
                                </div>
                                <div className="text-[10px] text-[#82677a]">
                                  {charge.category} · {property.name}
                                </div>
                              </div>
                              <div className="text-right">
                                <div className="text-[11px] font-semibold">
                                  {formatKsh(charge.amount)}
                                </div>
                                <div className="text-[9px] text-[#82677a]">
                                  {new Date(
                                    charge.postedAt
                                  ).toLocaleDateString()}
                                </div>
                              </div>
                            </div>
                          ))}
                      </div>
                    ) : (
                      <div className="rounded-xl border border-dashed border-[#f2d9e4] p-3 text-[11px] text-[#82677a]">
                        No posted charges in this scope yet.
                      </div>
                    )}
                  </div>
                  <div>
                    <div className="mb-2 flex items-center justify-between">
                      <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#6f287f]">
                        Payment reconciliation
                      </div>
                      <Badge className="border-0 bg-[#fff0f6] text-[9px] text-[#b31459]">
                        {financeDetailsQuery.data?.payments.length ?? 0}
                      </Badge>
                    </div>
                    {financeDetailsQuery.data?.payments.length ? (
                      <div className="max-h-44 space-y-1.5 overflow-y-auto">
                        {financeDetailsQuery.data.payments
                          .slice(0, 6)
                          .map(({ payment, property }) => (
                            <div
                              key={payment.id}
                              className="flex items-center gap-3 rounded-xl border border-[#f5e3ec] p-3"
                            >
                              <div className="min-w-0 flex-1">
                                <div className="text-[11px] font-semibold">
                                  {payment.method.replace("_", " ")}
                                </div>
                                <div className="truncate text-[10px] text-[#82677a]">
                                  {property.name} ·{" "}
                                  {payment.reference ?? "No reference"}
                                </div>
                              </div>
                              <div className="text-right">
                                <div className="text-[11px] font-semibold">
                                  {formatKsh(payment.amount)}
                                </div>
                                <Badge
                                  className={`border-0 text-[9px] ${payment.status === "completed" ? "bg-[#e9f8ef] text-[#2f7a4c]" : "bg-[#fff3e1] text-[#aa651c]"}`}
                                >
                                  {payment.status}
                                </Badge>
                              </div>
                            </div>
                          ))}
                      </div>
                    ) : (
                      <div className="rounded-xl border border-dashed border-[#f2d9e4] p-3 text-[11px] text-[#82677a]">
                        No payments to reconcile in this scope yet.
                      </div>
                    )}
                  </div>
                  <div>
                    <div className="mb-2 flex items-center justify-between">
                      <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#6f287f]">
                        Expense tracking
                      </div>
                      <Badge className="border-0 bg-[#f0e8fa] text-[9px] text-[#6f287f]">
                        {financeDetailsQuery.data?.expenses.length ?? 0}
                      </Badge>
                    </div>
                    {financeDetailsQuery.data?.expenses.length ? (
                      <div className="space-y-1.5">
                        {financeDetailsQuery.data.expenses
                          .slice(0, 4)
                          .map(({ expense, property }) => (
                            <div
                              key={expense.id}
                              className="flex items-center gap-3 rounded-xl bg-[#f0e8fa]/60 p-3"
                            >
                              <div className="min-w-0 flex-1">
                                <div className="truncate text-[11px] font-semibold">
                                  {expense.description}
                                </div>
                                <div className="text-[10px] text-[#82677a]">
                                  {expense.category} · {property.name} ·{" "}
                                  {expense.status}
                                </div>
                              </div>
                              <div className="text-right">
                                <div className="text-[11px] font-semibold">
                                  {formatKsh(expense.amount)}
                                </div>
                                <div className="text-[9px] text-[#82677a]">
                                  {new Date(
                                    expense.incurredAt
                                  ).toLocaleDateString()}
                                </div>
                              </div>
                            </div>
                          ))}
                      </div>
                    ) : (
                      <div className="rounded-xl border border-dashed border-[#f2d9e4] p-3 text-[11px] text-[#82677a]">
                        No expenses recorded in this scope yet.
                      </div>
                    )}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {active === "Reports" && (
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <Card className="border-0 bg-[#fffafd]/85 shadow-[0_10px_35px_rgba(28,40,54,0.05)]">
            <CardHeader className="px-5 pb-3 pt-5">
              <CardTitle className="text-[15px]">Report library</CardTitle>
              <p className="mt-1 text-[11px] text-[#82677a]">
                Reliable operational and financial views for property leaders
                and head office.
              </p>
            </CardHeader>
            <CardContent className="space-y-2">
              {isAuthenticated &&
                hasLiveScope &&
                (reportDashboardQuery.isLoading ||
                  financeQuery.isLoading ||
                  financeDetailsQuery.isLoading) && (
                  <div className="rounded-xl bg-[#fff0f6]/60 p-3 text-[11px] text-[#82677a]">
                    Loading scoped reports…
                  </div>
                )}
              {isAuthenticated &&
                hasLiveScope &&
                (reportDashboardQuery.error ||
                  financeQuery.error ||
                  financeDetailsQuery.error) && (
                  <div className="rounded-xl border border-dashed border-[#f2d9e4] p-3 text-[11px] text-[#82677a]">
                    One or more report sources could not be loaded.{" "}
                    <button
                      onClick={() => {
                        void reportDashboardQuery.refetch();
                        void financeQuery.refetch();
                        void financeDetailsQuery.refetch();
                      }}
                      className="font-semibold text-[#b31459]"
                    >
                      Retry all
                    </button>
                  </div>
                )}
              {[
                {
                  title: "Occupancy & room revenue",
                  value: !isAuthenticated
                    ? "Preview"
                    : !hasLiveScope
                      ? "No scope"
                      : reportDashboardQuery.error
                        ? "Unavailable"
                        : reportDashboardQuery.data
                          ? `${reportDashboardQuery.data.counts.readyRooms} ready / ${reportDashboardQuery.data.counts.rooms} rooms`
                          : "Loading scope",
                  detail: "Room readiness snapshot",
                },
                {
                  title: "Daily revenue close",
                  value: !isAuthenticated
                    ? "Preview"
                    : !hasLiveScope
                      ? "No scope"
                      : financeQuery.error
                        ? "Unavailable"
                        : financeQuery.data
                          ? `${formatKsh(financeQuery.data.revenue)}`
                          : "Loading scope",
                  detail: "Payments recorded in selected scope",
                },
                {
                  title: "Payment reconciliation",
                  value: !isAuthenticated
                    ? "Preview"
                    : !hasLiveScope
                      ? "No scope"
                      : financeDetailsQuery.error
                        ? "Unavailable"
                        : financeDetailsQuery.data
                          ? `${financeDetailsQuery.data.payments.length} payment records`
                          : "Loading scope",
                  detail: "Recent payment methods and references",
                },
                {
                  title: "Expense tracking",
                  value: !isAuthenticated
                    ? "Preview"
                    : !hasLiveScope
                      ? "No scope"
                      : financeQuery.error
                        ? "Unavailable"
                        : financeQuery.data
                          ? `${formatKsh(financeQuery.data.expenses)}`
                          : "Loading scope",
                  detail: "Recorded expense value",
                },
                {
                  title: "Guest folio aging",
                  value: !isAuthenticated
                    ? "Preview"
                    : !hasLiveScope
                      ? "No scope"
                      : financeQuery.error
                        ? "Unavailable"
                        : financeQuery.data
                          ? `${formatKsh(financeQuery.data.folioBalance)}`
                          : "Loading scope",
                  detail: "Open folio balance",
                },
              ].map(report => (
                <button
                  key={report.title}
                  onClick={() => setSelectedReport(report.title)}
                  className="flex w-full items-center gap-3 rounded-xl border border-[#f2d9e4] p-3 text-left hover:bg-[#fff0f6]"
                >
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#fff0f6] text-[#b31459]">
                    <FileText className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-[11px] font-semibold">
                      {report.title}
                    </div>
                    <div className="mt-0.5 truncate text-[10px] text-[#82677a]">
                      {report.detail}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[10px] font-semibold text-[#6f287f]">
                      {report.value}
                    </div>
                    <ArrowUpRight className="ml-auto mt-1 h-3.5 w-3.5 text-[#6f287f]" />
                  </div>
                </button>
              ))}
              {selectedReport && (
                <div className="mt-4 rounded-2xl bg-[#fff0f6]/60 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#b31459]">
                        Scoped report view
                      </div>
                      <div className="mt-1 text-[13px] font-semibold">
                        {selectedReport}
                      </div>
                      <div className="mt-1 text-[10px] text-[#82677a]">
                        Selected property or permitted group scope
                      </div>
                    </div>
                    <button
                      onClick={() => setSelectedReport(null)}
                      className="rounded-lg px-2 py-1 text-[10px] font-semibold text-[#6f287f] hover:bg-[#fffafd]"
                    >
                      Close
                    </button>
                  </div>
                  {selectedReport === "Occupancy & room revenue" && (
                    <div className="mt-4 grid grid-cols-2 gap-2 text-[11px]">
                      <div className="rounded-xl bg-[#fffafd] p-3">
                        <div className="text-[9px] uppercase tracking-[0.12em] text-[#90697f]">
                          Rooms
                        </div>
                        <div className="mt-1 font-semibold">
                          {reportDashboardQuery.data?.counts.rooms ?? "—"}
                        </div>
                      </div>
                      <div className="rounded-xl bg-[#fffafd] p-3">
                        <div className="text-[9px] uppercase tracking-[0.12em] text-[#90697f]">
                          Ready
                        </div>
                        <div className="mt-1 font-semibold">
                          {reportDashboardQuery.data?.counts.readyRooms ?? "—"}
                        </div>
                      </div>
                      <div className="rounded-xl bg-[#fffafd] p-3">
                        <div className="text-[9px] uppercase tracking-[0.12em] text-[#90697f]">
                          Arrivals
                        </div>
                        <div className="mt-1 font-semibold">
                          {reportDashboardQuery.data?.counts.arrivals ?? "—"}
                        </div>
                      </div>
                      <div className="rounded-xl bg-[#fffafd] p-3">
                        <div className="text-[9px] uppercase tracking-[0.12em] text-[#90697f]">
                          Departures
                        </div>
                        <div className="mt-1 font-semibold">
                          {reportDashboardQuery.data?.counts.departures ?? "—"}
                        </div>
                      </div>
                    </div>
                  )}
                  {selectedReport === "Daily revenue close" && (
                    <div className="mt-4 grid grid-cols-2 gap-2 text-[11px]">
                      <div className="rounded-xl bg-[#fffafd] p-3">
                        <div className="text-[9px] uppercase tracking-[0.12em] text-[#90697f]">
                          Revenue
                        </div>
                        <div className="mt-1 font-semibold">
                          {financeQuery.data?.revenue != null
                            ? formatKsh(financeQuery.data?.revenue)
                            : "?"}
                        </div>
                      </div>
                      <div className="rounded-xl bg-[#fffafd] p-3">
                        <div className="text-[9px] uppercase tracking-[0.12em] text-[#90697f]">
                          Payments
                        </div>
                        <div className="mt-1 font-semibold">
                          {financeQuery.data?.payments != null
                            ? formatKsh(financeQuery.data?.payments)
                            : "?"}
                        </div>
                      </div>
                      <div className="rounded-xl bg-[#fffafd] p-3">
                        <div className="text-[9px] uppercase tracking-[0.12em] text-[#90697f]">
                          Expenses
                        </div>
                        <div className="mt-1 font-semibold">
                          {financeQuery.data?.expenses != null
                            ? formatKsh(financeQuery.data?.expenses)
                            : "?"}
                        </div>
                      </div>
                      <div className="rounded-xl bg-[#fffafd] p-3">
                        <div className="text-[9px] uppercase tracking-[0.12em] text-[#90697f]">
                          Open folios
                        </div>
                        <div className="mt-1 font-semibold">
                          {financeQuery.data?.folioBalance != null
                            ? formatKsh(financeQuery.data?.folioBalance)
                            : "?"}
                        </div>
                      </div>
                    </div>
                  )}
                  {selectedReport === "Payment reconciliation" && (
                    <div className="mt-4 space-y-1.5">
                      {financeDetailsQuery.data?.payments
                        .slice(0, 5)
                        .map(({ payment, property }) => (
                          <div
                            key={payment.id}
                            className="flex items-center justify-between rounded-xl bg-[#fffafd] p-3 text-[10px]"
                          >
                            <span className="truncate">
                              {property.name} ·{" "}
                              {payment.method.replace("_", " ")}
                            </span>
                            <span className="font-semibold">
                              {formatKsh(payment.amount)}
                            </span>
                          </div>
                        ))}
                      {!financeDetailsQuery.data?.payments.length && (
                        <div className="text-[11px] text-[#82677a]">
                          No payment records in this scope.
                        </div>
                      )}
                    </div>
                  )}
                  {selectedReport === "Expense tracking" && (
                    <div className="mt-4 space-y-1.5">
                      {financeDetailsQuery.data?.expenses
                        .slice(0, 5)
                        .map(({ expense, property }) => (
                          <div
                            key={expense.id}
                            className="flex items-center justify-between rounded-xl bg-[#fffafd] p-3 text-[10px]"
                          >
                            <span className="truncate">
                              {property.name} · {expense.description}
                            </span>
                            <span className="font-semibold">
                              {formatKsh(expense.amount)}
                            </span>
                          </div>
                        ))}
                      {!financeDetailsQuery.data?.expenses.length && (
                        <div className="text-[11px] text-[#82677a]">
                          No expense records in this scope.
                        </div>
                      )}
                    </div>
                  )}
                  {selectedReport === "Guest folio aging" && (
                    <div className="mt-4 space-y-1.5">
                      {financeDetailsQuery.data?.folios
                        .filter(({ folio }) => folio.status === "open")
                        .slice(0, 5)
                        .map(({ folio, property }) => (
                          <div
                            key={folio.id}
                            className="flex items-center justify-between rounded-xl bg-[#fffafd] p-3 text-[10px]"
                          >
                            <span className="truncate">
                              {property.name} · {folio.guestName}
                            </span>
                            <span className="font-semibold">
                              {formatKsh(folio.balance)}
                            </span>
                          </div>
                        ))}
                      {!financeDetailsQuery.data?.folios.filter(
                        ({ folio }) => folio.status === "open"
                      ).length && (
                        <div className="text-[11px] text-[#82677a]">
                          No open folios in this scope.
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
          <Card className="border-0 bg-gradient-to-br from-[#25102e] via-[#65134f] to-[#231128] text-white shadow-[0_10px_35px_rgba(28,40,54,0.14)]">
            <CardContent className="flex min-h-[280px] flex-col justify-between p-6">
              <div>
                <div className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#f2c9dc]">
                  BTD intelligence
                </div>
                <div className="mt-3 text-[20px] font-semibold tracking-[-0.03em]">
                  Ask better questions of your hotel data.
                </div>
                <p className="mt-2 text-[12px] leading-5 text-[#f2c9dc]">
                  Use the BTD Reporting Assistant to understand occupancy,
                  revenue, rooms, POS, procurement, stores, and finance in plain
                  language.
                </p>
              </div>
              <Button
                onClick={() => onAction("BTD Reporting Assistant opened")}
                className="mt-6 h-10 w-fit rounded-xl bg-[#f6b52b] px-4 text-[11px] text-[#24111f] hover:bg-[#ffd875]"
              >
                <SparklesIcon />
                Ask BTD AI
              </Button>
            </CardContent>
          </Card>
        </div>
      )}
      {active === "Administration" && (
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <Card className="border-0 bg-[#24111f] text-white shadow-[0_10px_35px_rgba(28,40,54,0.14)] lg:col-span-2">
            <CardContent className="p-5">
              <div className="flex flex-col justify-between gap-5 md:flex-row md:items-start">
                <div>
                  <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#f2c9dc]">
                    Commercial readiness
                  </div>
                  <div className="mt-2 text-[20px] font-semibold">
                    {activeAccount
                      ? `${activeAccount.organizationName} · ${planName} plan`
                      : "Prepare your BTD hotel workspace"}
                  </div>
                  <p className="mt-1 max-w-2xl text-[11px] leading-5 text-[#f2c9dc]">
                    Use this readiness view to configure the right BTD operating
                    modules for your hotel group before rollout.{" "}
                    {propertyId
                      ? "The controls below override the selected property."
                      : "With a group view selected, the controls apply as tenant defaults."}
                  </p>
                </div>
                <div className="text-left md:text-right">
                  <div className="text-[28px] font-semibold text-[#ffd875]">
                    {readinessPercent}%
                  </div>
                  <div className="text-[10px] text-[#f2c9dc]">
                    Implementation readiness
                  </div>
                </div>
              </div>
              <div className="mt-5 grid gap-2 sm:grid-cols-4">
                {readinessChecks.map(item => (
                  <div key={item.label} className="rounded-xl bg-white/10 p-3">
                    <div
                      className={`text-[10px] font-semibold ${item.complete ? "text-[#ffd875]" : "text-[#f2c9dc]"}`}
                    >
                      {item.complete ? "Ready" : "Next"}
                    </div>
                    <div className="mt-1 text-[10px] text-white/80">
                      {item.label}
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-5 flex flex-wrap gap-2">
                {featureModules.map(item => {
                  const planEligible =
                    Boolean(activeAccount) &&
                    (planRank[planName] ?? 1) >= (planRank[item.minPlan] ?? 1);
                  const configured =
                    moduleSettingsQuery.data?.find(
                      setting =>
                        setting.moduleKey === item.key &&
                        setting.propertyId === propertyId
                    ) ??
                    moduleSettingsQuery.data?.find(
                      setting =>
                        setting.moduleKey === item.key &&
                        setting.propertyId === null
                    );
                  const enabled = planEligible && configured?.enabled !== 0;
                  return (
                    <button
                      key={item.key}
                      onClick={() => {
                        if (!planEligible) {
                          onAction(
                            `${item.label} is available on the ${item.minPlan} plan`
                          );
                          return;
                        }
                        if (!actionOrganizationId) {
                          onAction(
                            "Select an account before configuring modules"
                          );
                          return;
                        }
                        updateModuleSettingMutation.mutate({
                          organizationId: actionOrganizationId,
                          propertyId: propertyId ?? undefined,
                          moduleKey: item.key,
                          enabled: !enabled,
                        });
                      }}
                      disabled={updateModuleSettingMutation.isPending}
                      className={`rounded-full px-3 py-1.5 text-[10px] font-semibold transition-colors ${enabled ? "bg-[#ffd875] text-[#24111f]" : "bg-white/10 text-[#f2c9dc]"}`}
                    >
                      {item.label} ·{" "}
                      {planEligible
                        ? enabled
                          ? "Enabled"
                          : "Disabled"
                        : `Upgrade to ${item.minPlan}`}
                    </button>
                  );
                })}
              </div>
            </CardContent>
          </Card>
          <Card className="border-0 bg-[#fffafd]/85 shadow-[0_10px_35px_rgba(28,40,54,0.05)]">
            <CardHeader className="px-5 pb-3 pt-5">
              <CardTitle className="text-[15px]">
                Password &amp; security
              </CardTitle>
              <p className="mt-1 text-[11px] text-[#82677a]">
                {securityQuery.data?.configured
                  ? "Password configured · update it when needed"
                  : "Set a local recovery credential for this account"}
              </p>
            </CardHeader>
            <CardContent className="space-y-2 px-5 pb-5">
              <Input
                type="password"
                value={currentPassword}
                onChange={event => setCurrentPassword(event.target.value)}
                placeholder="Current password (if already set)"
                className="h-9 rounded-xl border-[#f2d9e4] bg-[#fffafd] text-[11px]"
              />
              <Input
                type="password"
                value={newPassword}
                onChange={event => setNewPassword(event.target.value)}
                placeholder="New password · 12+ chars"
                className="h-9 rounded-xl border-[#f2d9e4] bg-[#fffafd] text-[11px]"
              />
              <Input
                type="password"
                value={confirmPassword}
                onChange={event => setConfirmPassword(event.target.value)}
                placeholder="Confirm new password"
                className="h-9 rounded-xl border-[#f2d9e4] bg-[#fffafd] text-[11px]"
              />
              <p className="text-[10px] leading-4 text-[#82677a]">
                Use at least 12 characters with uppercase, lowercase, and a
                number.
              </p>
              <Button
                onClick={() => {
                  if (!isAuthenticated) {
                    onAction("Sign in to manage your password");
                    return;
                  }
                  if (newPassword !== confirmPassword) {
                    onAction("New passwords do not match");
                    return;
                  }
                  passwordMutation.mutate({
                    currentPassword: currentPassword || undefined,
                    newPassword,
                  });
                }}
                disabled={
                  passwordMutation.isPending || !newPassword || !confirmPassword
                }
                className="h-9 w-full rounded-xl bg-gradient-to-r from-[#ec1765] to-[#7027c8] text-[11px]"
              >
                {passwordMutation.isPending
                  ? "Saving securely…"
                  : "Save password"}
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  if (!isAuthenticated) {
                    onAction("Sign in to request password recovery");
                    return;
                  }
                  requestResetMutation.mutate();
                }}
                className="h-8 w-full rounded-xl border-[#f2d9e4] bg-[#fffafd] text-[10px] text-[#6f287f]"
              >
                Request recovery link
              </Button>
              <div className="mt-3 border-t border-[#f5e3ec] pt-3">
                <div className="mb-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#6f287f]">
                  Complete recovery
                </div>
                <Input
                  value={resetToken}
                  onChange={event => setResetToken(event.target.value)}
                  placeholder="Recovery token"
                  className="h-8 rounded-xl border-[#f2d9e4] bg-[#fffafd] text-[10px]"
                />
                <Input
                  type="password"
                  value={resetPassword}
                  onChange={event => setResetPassword(event.target.value)}
                  placeholder="New recovery password"
                  className="mt-2 h-8 rounded-xl border-[#f2d9e4] bg-[#fffafd] text-[10px]"
                />
                <Button
                  variant="outline"
                  onClick={() =>
                    resetPasswordMutation.mutate({
                      token: resetToken,
                      newPassword: resetPassword,
                    })
                  }
                  disabled={
                    !resetToken ||
                    !resetPassword ||
                    resetPasswordMutation.isPending
                  }
                  className="mt-2 h-8 w-full rounded-xl border-[#f2d9e4] bg-[#fffafd] text-[10px] text-[#6f287f]"
                >
                  {resetPasswordMutation.isPending
                    ? "Resetting securely…"
                    : "Complete reset"}
                </Button>
              </div>
            </CardContent>
          </Card>
          <Card className="border-0 bg-[#fffafd]/85 shadow-[0_10px_35px_rgba(28,40,54,0.05)]">
            <CardHeader className="px-5 pb-3 pt-5">
              <CardTitle className="text-[15px]">Team access</CardTitle>
              <p className="mt-1 text-[11px] text-[#82677a]">
                Create local accounts and assign access by property, role, and module.
              </p>
            </CardHeader>
            <CardContent className="space-y-2 px-5 pb-5">
              <div className="flex items-center justify-between rounded-xl bg-[#fff0f6]/60 p-3">
                <div>
                  <div className="text-[11px] font-semibold">
                    Organization members
                  </div>
                  <div className="mt-0.5 text-[10px] text-[#82677a]">
                    Accounts use local usernames and passwords.
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button
                    onClick={() => {
                      setActionMode("default");
                      setActionOpen(true);
                    }}
                    className="h-8 rounded-lg bg-gradient-to-r from-[#ec1765] to-[#7027c8] px-3 text-[10px]"
                  >
                    Add user
                  </Button>
                  <Button
                    onClick={() => {
                      setActionMode("onboarding");
                      setActionOpen(true);
                    }}
                    variant="outline"
                    className="h-8 rounded-lg border-[#f2d9e4] bg-[#fffafd] px-3 text-[10px] text-[#6f287f]"
                  >
                    New hotel
                  </Button>
                </div>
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
              {membersQuery.data?.length ? (
                <div className="rounded-xl bg-[#fffafd] p-3">
                  <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#6f287f]">
                    Active team access
                  </div>
                  <div className="mt-2 space-y-1.5">
                    {membersQuery.data.slice(0, 5).map(member => (
                      <div
                        key={member.membership.id}
                        className="flex items-center gap-2 text-[10px]"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="truncate font-semibold">
                            {member.user.name ??
                              member.user.email ??
                              "BTD user"}
                          </div>
                          <div className="truncate text-[#82677a]">
                            {member.membership.role.replace("_", " ")}
                          </div>
                        </div>
                        <span
                          className={`font-semibold ${member.membership.status === "suspended" ? "text-[#aa651c]" : "text-[#b31459]"}`}
                        >
                          {member.membership.status}
                        </span>
                        {member.membership.role !== "owner" && (
                          <>
                            <select
                              aria-label={`Role for ${member.user.email ?? "member"}`}
                              value={member.membership.role}
                              onChange={event =>
                                updateMembershipRoleMutation.mutate({
                                  organizationId: actionOrganizationId!,
                                  membershipId: member.membership.id,
                                  role: event.target.value as
                                    | "group_admin"
                                    | "group_operations"
                                    | "property_manager"
                                    | "front_desk"
                                    | "housekeeping"
                                    | "procurement"
                                    | "finance"
                                    | "pos"
                                    | "viewer",
                                })
                              }
                              className="h-7 rounded-lg border border-[#f2d9e4] bg-[#fffafd] px-1.5 text-[9px] text-[#6f287f]"
                            >
                              <option value="group_operations">
                                Group operations
                              </option>
                              <option value="property_manager">
                                Property manager
                              </option>
                              <option value="front_desk">Front desk</option>
                              <option value="housekeeping">Housekeeping</option>
                              <option value="procurement">Procurement</option>
                              <option value="finance">Finance</option>
                              <option value="pos">POS</option>
                              <option value="viewer">Viewer</option>
                            </select>
                            <button
                              onClick={() =>
                                updateMembershipStatusMutation.mutate({
                                  organizationId: actionOrganizationId!,
                                  membershipId: member.membership.id,
                                  status:
                                    member.membership.status === "suspended"
                                      ? "active"
                                      : "suspended",
                                })
                              }
                              className="rounded-lg bg-[#fff0f6] px-2 py-1 font-semibold text-[#b31459]"
                            >
                              {member.membership.status === "suspended"
                                ? "Restore"
                                : "Suspend"}
                            </button>
                          </>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
            </CardContent>
          </Card>
        </div>
      )}
      {actionOpen && (
        <div className="fixed inset-0 z-[70] flex items-end justify-center bg-[#260c2a]/25 p-4 sm:items-center">
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-lg rounded-3xl border border-[#f2c9dc] bg-[#fffafd] p-5 shadow-2xl"
          >
            <div className="flex items-start justify-between">
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-[0.15em] text-[#b31459]">
                  BTD action center
                </div>
                <h3 className="mt-1 text-[19px] font-semibold">
                  {actionMode === "onboarding"
                    ? "Create hotel workspace"
                    : actionMode === "supplier"
                      ? "Add supplier"
                      : actionMode === "folio"
                        ? "Post guest charge"
                        : actionMode === "payment"
                          ? "Settle guest folio"
                          : actionMode === "transfer"
                            ? "Transfer stock"
                            : actionMode === "product"
                              ? "Add sellable product"
                              : active === "Front desk"
                                ? "Create reservation"
                                : active === "Procurement"
                                  ? "Submit purchase request"
                                  : active === "Finance"
                                    ? "Record expense"
                                    : active === "Administration"
                                    ? "Create local account"
                                      : `Start ${active} action`}
                </h3>
                <p className="mt-1 text-[11px] text-[#82677a]">
                  {actionMode === "onboarding"
                    ? "Create a customer account and its first property for BTD."
                    : propertyId
                      ? "This action will be saved to the selected property."
                      : "Select a property before submitting a property-level action."}
                </p>
              </div>
              <button
                onClick={() => setActionOpen(false)}
                className="rounded-xl p-2 text-[#6f287f] hover:bg-[#fff0f6]"
                aria-label="Close action center"
              >
                ×
              </button>
            </div>
            {actionMode === "supplier" && (
              <div className="mt-5 space-y-3">
                <Input
                  value={supplierName}
                  onChange={event => setSupplierName(event.target.value)}
                  placeholder="Supplier or vendor name"
                  className="h-10 rounded-xl border-[#f2d9e4] bg-[#fffafd] text-[12px]"
                />
                <Input
                  type="email"
                  value={supplierEmail}
                  onChange={event => setSupplierEmail(event.target.value)}
                  placeholder="Supplier email (optional)"
                  className="h-10 rounded-xl border-[#f2d9e4] bg-[#fffafd] text-[12px]"
                />
              </div>
            )}
            {actionMode === "onboarding" && (
              <div className="mt-5 space-y-3">
                <Input
                  value={accountName}
                  onChange={event => setAccountName(event.target.value)}
                  placeholder="Hotel group or company name"
                  className="h-10 rounded-xl border-[#f2d9e4] bg-[#fffafd] text-[12px]"
                />
                <div className="grid grid-cols-2 gap-3">
                  <Input
                    value={accountSlug}
                    onChange={event =>
                      setAccountSlug(
                        event.target.value
                          .toLowerCase()
                          .replace(/[^a-z0-9-]/g, "-")
                      )
                    }
                    placeholder="Account slug e.g. meridian-hotels"
                    className="h-10 rounded-xl border-[#f2d9e4] bg-[#fffafd] text-[12px]"
                  />
                  <Input
                    value={propertyCode}
                    onChange={event =>
                      setPropertyCode(event.target.value.toUpperCase())
                    }
                    placeholder="Property code"
                    className="h-10 rounded-xl border-[#f2d9e4] bg-[#fffafd] text-[12px]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <Input
                    value={propertyName}
                    onChange={event => setPropertyName(event.target.value)}
                    placeholder="First property name"
                    className="h-10 rounded-xl border-[#f2d9e4] bg-[#fffafd] text-[12px]"
                  />
                  <Input
                    type="number"
                    min="1"
                    value={roomCount}
                    onChange={event => setRoomCount(event.target.value)}
                    placeholder="Room count"
                    className="h-10 rounded-xl border-[#f2d9e4] bg-[#fffafd] text-[12px]"
                  />
                </div>
              </div>
            )}
            {actionMode === "product" && (
              <div className="mt-5 space-y-3">
                <Input
                  value={productName}
                  onChange={event => setProductName(event.target.value)}
                  placeholder="Product name e.g. Club sandwich"
                  className="h-10 rounded-xl border-[#f2d9e4] bg-[#fffafd] text-[12px]"
                />
                <div className="grid grid-cols-2 gap-3">
                  <Input
                    value={productSku}
                    onChange={event =>
                      setProductSku(event.target.value.toUpperCase())
                    }
                    placeholder="SKU"
                    className="h-10 rounded-xl border-[#f2d9e4] bg-[#fffafd] text-[12px]"
                  />
                  <Input
                    type="number"
                    min="0"
                    step="0.01"
                    value={productPrice}
                    onChange={event => setProductPrice(event.target.value)}
                    placeholder="Price"
                    className="h-10 rounded-xl border-[#f2d9e4] bg-[#fffafd] text-[12px]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <Input
                    value={productCategory}
                    onChange={event => setProductCategory(event.target.value)}
                    placeholder="Category"
                    className="h-10 rounded-xl border-[#f2d9e4] bg-[#fffafd] text-[12px]"
                  />
                  <Input
                    value={productOutlet}
                    onChange={event => setProductOutlet(event.target.value)}
                    placeholder="Outlet"
                    className="h-10 rounded-xl border-[#f2d9e4] bg-[#fffafd] text-[12px]"
                  />
                </div>
              </div>
            )}
            {active === "Front desk" && (
              <div className="mt-5 space-y-3">
                <Input
                  value={actionValue}
                  onChange={event => setActionValue(event.target.value)}
                  placeholder="Guest full name"
                  className="h-10 rounded-xl border-[#f2d9e4] bg-[#fffafd] text-[12px]"
                />
                <Input
                  value={actionDetail}
                  onChange={event => setActionDetail(event.target.value)}
                  placeholder="Room type e.g. Deluxe King"
                  className="h-10 rounded-xl border-[#f2d9e4] bg-[#fffafd] text-[12px]"
                />
                {roomsQuery.data?.length ? (
                  <select
                    value={actionRoomId}
                    onChange={event => setActionRoomId(event.target.value)}
                    className="h-10 w-full rounded-xl border border-[#f2d9e4] bg-[#fffafd] px-3 text-[12px] text-[#24111f]"
                  >
                    <option value="">Assign room later</option>
                    {roomsQuery.data
                      .filter(room => room.status === "ready")
                      .map(room => (
                        <option key={room.id} value={room.id}>
                          {room.roomNumber} · {room.roomType}
                        </option>
                      ))}
                  </select>
                ) : null}
                <div className="grid grid-cols-2 gap-3">
                  <Input
                    type="date"
                    defaultValue={actionDate}
                    className="h-10 rounded-xl border-[#f2d9e4] bg-[#fffafd] text-[12px]"
                  />
                  <Input
                    type="date"
                    defaultValue={actionDate}
                    className="h-10 rounded-xl border-[#f2d9e4] bg-[#fffafd] text-[12px]"
                  />
                </div>
              </div>
            )}
            {active === "Procurement" && (
              <div className="mt-5 space-y-3">
                <Input
                  value={actionValue}
                  onChange={event => setActionValue(event.target.value)}
                  placeholder="Item or service required"
                  className="h-10 rounded-xl border-[#f2d9e4] bg-[#fffafd] text-[12px]"
                />
                <Input
                  type="number"
                  min="1"
                  value={actionAmount}
                  onChange={event => setActionAmount(event.target.value)}
                  placeholder="Quantity"
                  className="h-10 rounded-xl border-[#f2d9e4] bg-[#fffafd] text-[12px]"
                />
              </div>
            )}
            {active === "Stores & inventory" && actionMode === "transfer" && (
              <div className="mt-5 space-y-3">
                <select
                  value={actionRoomId}
                  onChange={event => setActionRoomId(event.target.value)}
                  className="h-10 w-full rounded-xl border border-[#f2d9e4] bg-[#fffafd] px-3 text-[12px] text-[#24111f]"
                >
                  <option value="">Select source inventory item</option>
                  {inventoryQuery.data?.map(item => (
                    <option key={item.id} value={item.id}>
                      {item.name} · {item.onHand} {item.unit} on hand
                    </option>
                  ))}
                </select>
                <select
                  value={transferTargetPropertyId}
                  onChange={event =>
                    setTransferTargetPropertyId(event.target.value)
                  }
                  className="h-10 w-full rounded-xl border border-[#f2d9e4] bg-[#fffafd] px-3 text-[12px] text-[#24111f]"
                >
                  <option value="">Select destination property</option>
                  {accessibleProperties.map(item => (
                    <option key={item.id} value={item.id}>
                      {item.name} · {item.code}
                    </option>
                  ))}
                </select>
                <Input
                  type="number"
                  min="1"
                  value={actionAmount}
                  onChange={event => setActionAmount(event.target.value)}
                  placeholder="Quantity to transfer"
                  className="h-10 w-full rounded-xl border-[#f2d9dc] bg-[#fffafd] text-[12px]"
                />
                <Input
                  value={actionDetail}
                  onChange={event => setActionDetail(event.target.value)}
                  placeholder="Transfer reference"
                  className="h-10 w-full rounded-xl border-[#f2d9e4] bg-[#fffafd] text-[12px]"
                />
              </div>
            )}
            {active === "Stores & inventory" && actionMode !== "transfer" && (
              <div className="mt-5 space-y-3">
                <select
                  value={actionRoomId}
                  onChange={event => setActionRoomId(event.target.value)}
                  className="h-10 w-full rounded-xl border border-[#f2d9e4] bg-[#fffafd] px-3 text-[12px] text-[#24111f]"
                >
                  <option value="">Select inventory item</option>
                  {inventoryQuery.data?.map(item => (
                    <option key={item.id} value={item.id}>
                      {item.name} · {item.onHand} {item.unit} on hand
                    </option>
                  ))}
                </select>
                <Input
                  type="number"
                  min="1"
                  value={actionAmount}
                  onChange={event => setActionAmount(event.target.value)}
                  placeholder="Quantity to issue"
                  className="h-10 w-full rounded-xl border border-[#f2d9e4] bg-[#fffafd] text-[12px]"
                />
                <Input
                  value={actionDetail}
                  onChange={event => setActionDetail(event.target.value)}
                  placeholder="Issue reference or destination"
                  className="h-10 w-full rounded-xl border border-[#f2d9e4] bg-[#fffafd] text-[12px]"
                />
              </div>
            )}
            {active === "Finance" && actionMode === "folio" && (
              <div className="mt-5 space-y-3">
                <Input
                  value={folioId}
                  onChange={event => setFolioId(event.target.value)}
                  placeholder="Guest folio ID"
                  className="h-10 rounded-xl border-[#f2d9e4] bg-[#fffafd] text-[12px]"
                />
                <Input
                  value={actionValue}
                  onChange={event => setActionValue(event.target.value)}
                  placeholder="Charge description"
                  className="h-10 rounded-xl border-[#f2d9e4] bg-[#fffafd] text-[12px]"
                />
                <div className="grid grid-cols-2 gap-3">
                  <Input
                    value={actionDetail}
                    onChange={event => setActionDetail(event.target.value)}
                    placeholder="Charge category"
                    className="h-10 rounded-xl border-[#f2d9e4] bg-[#fffafd] text-[12px]"
                  />
                  <Input
                    type="number"
                    min="0.01"
                    value={actionAmount}
                    onChange={event => setActionAmount(event.target.value)}
                    placeholder="Amount"
                    className="h-10 rounded-xl border-[#f2d9e4] bg-[#fffafd] text-[12px]"
                  />
                </div>
              </div>
            )}
            {active === "Finance" && actionMode === "payment" && (
              <div className="mt-5 space-y-3">
                <select
                  value={folioId}
                  onChange={event => setFolioId(event.target.value)}
                  className="h-10 w-full rounded-xl border border-[#f2d9e4] bg-[#fffafd] px-3 text-[12px] text-[#24111f]"
                >
                  <option value="">Select open guest folio</option>
                  {financeDetailsQuery.data?.folios
                    .filter(({ folio }) => folio.status === "open")
                    .map(({ folio, property }) => (
                      <option key={folio.id} value={folio.id}>
                        {folio.guestName} · {formatKsh(folio.balance)} ·{" "}
                        {property.name}
                      </option>
                    ))}
                </select>
                <select
                  value={paymentMethod}
                  onChange={event =>
                    setPaymentMethod(event.target.value as typeof paymentMethod)
                  }
                  className="h-10 w-full rounded-xl border border-[#f2d9e4] bg-[#fffafd] px-3 text-[12px] text-[#24111f]"
                >
                  <option value="cash">Cash</option>
                  <option value="card">Card</option>
                  <option value="bank_transfer">Bank transfer</option>
                  <option value="mobile_money">Mobile money</option>
                  <option value="other">Other</option>
                </select>
                <Input
                  type="number"
                  min="0.01"
                  value={actionAmount}
                  onChange={event => setActionAmount(event.target.value)}
                  placeholder="Payment amount"
                  className="h-10 w-full rounded-xl border-[#f2d9e4] bg-[#fffafd] text-[12px]"
                />
                <Input
                  value={actionDetail}
                  onChange={event => setActionDetail(event.target.value)}
                  placeholder="Payment reference (optional)"
                  className="h-10 w-full rounded-xl border-[#f2d9e4] bg-[#fffafd] text-[12px]"
                />
              </div>
            )}
            {active === "Finance" &&
              actionMode !== "folio" &&
              actionMode !== "payment" && (
                <div className="mt-5 space-y-3">
                  <Input
                    value={actionValue}
                    onChange={event => setActionValue(event.target.value)}
                    placeholder="Expense description"
                    className="h-10 rounded-xl border-[#f2d9e4] bg-[#fffafd] text-[12px]"
                  />
                  <div className="grid grid-cols-2 gap-3">
                    <Input
                      value={actionDetail}
                      onChange={event => setActionDetail(event.target.value)}
                      placeholder="Category"
                      className="h-10 rounded-xl border-[#f2d9e4] bg-[#fffafd] text-[12px]"
                    />
                    <Input
                      type="number"
                      min="0"
                      value={actionAmount}
                      onChange={event => setActionAmount(event.target.value)}
                      placeholder="Amount"
                      className="h-10 rounded-xl border-[#f2d9e4] bg-[#fffafd] text-[12px]"
                    />
                  </div>
                </div>
              )}
            {active === "Administration" && actionMode !== "onboarding" && (
              <div className="mt-5 space-y-3">
                <Input
                  value={actionName}
                  onChange={event => setActionName(event.target.value)}
                  placeholder="Team member's full name"
                  className="h-10 rounded-xl border-[#f2d9e4] bg-[#fffafd] text-[12px]"
                />
                <Input
                  value={actionUsername}
                  onChange={event =>
                    setActionUsername(
                      event.target.value
                        .toLowerCase()
                        .replace(/[^a-z0-9._-]/g, "")
                    )
                  }
                  placeholder="Username"
                  className="h-10 rounded-xl border-[#f2d9e4] bg-[#fffafd] text-[12px]"
                />
                <Input
                  type="email"
                  value={actionEmail}
                  onChange={event => setActionEmail(event.target.value)}
                  placeholder="Email (optional)"
                  className="h-10 rounded-xl border-[#f2d9e4] bg-[#fffafd] text-[12px]"
                />
                <Input
                  type="password"
                  value={actionPassword}
                  onChange={event => setActionPassword(event.target.value)}
                  placeholder="Temporary password (12+ characters)"
                  className="h-10 rounded-xl border-[#f2d9e4] bg-[#fffafd] text-[12px]"
                />
                <select
                  value={actionDetail || "viewer"}
                  onChange={event => setActionDetail(event.target.value)}
                  className="h-10 w-full rounded-xl border border-[#f2d9e4] bg-[#fffafd] px-3 text-[12px] text-[#24111f]"
                >
                  <option value="viewer">Viewer</option>
                  <option value="group_admin">Group administrator</option>
                  <option value="group_operations">Group operations</option>
                  <option value="front_desk">Front desk</option>
                  <option value="housekeeping">Housekeeping</option>
                  <option value="procurement">Procurement</option>
                  <option value="finance">Finance</option>
                  <option value="pos">POS</option>
                  <option value="property_manager">Property manager</option>
                </select>
              </div>
            )}
            {![
              "Front desk",
              "Procurement",
              "Finance",
              "Administration",
            ].includes(active) && (
              <div className="mt-5 rounded-2xl bg-[#fff0f6] p-4 text-[12px] text-[#6f287f]">
                Choose a focused action from this workspace. Your role and
                property access will be checked before anything is saved.
              </div>
            )}
            <div className="mt-6 flex justify-end gap-2">
              <Button
                variant="outline"
                onClick={() => setActionOpen(false)}
                className="h-10 rounded-xl border-[#f2d9e4] bg-[#fffafd] text-[11px]"
              >
                Cancel
              </Button>
              <Button
                onClick={() => {
                  if (
                    !isAuthenticated ||
                    (actionMode !== "onboarding" &&
                      actionMode !== "supplier" &&
                      active !== "Administration" &&
                      (!propertyId || !actionOrganizationId)) ||
                    (actionMode === "supplier" && !actionOrganizationId)
                  ) {
                    onAction(
                      actionMode === "onboarding"
                        ? "Sign in to create a hotel workspace"
                        : "Sign in and select a property before submitting"
                    );
                    return;
                  }
                  if (
                    active === "Administration" &&
                    actionMode === "onboarding"
                  )
                    createOrganizationMutation.mutate({
                      name: accountName,
                      slug: accountSlug,
                      timezone: "UTC",
                      currency: "KES",
                      propertyName,
                      propertyCode,
                      rooms: Number(roomCount) || 1,
                    });
                  else if (actionMode === "supplier")
                    createSupplierMutation.mutate({
                      organizationId: actionOrganizationId!,
                      name: supplierName,
                      email: supplierEmail || undefined,
                    });
                  else if (actionMode === "product") {
                    if (
                      !productName ||
                      !productSku ||
                      !productPrice ||
                      Number(productPrice) < 0
                    ) {
                      onAction(
                        "Enter a product name, SKU, and valid price before saving"
                      );
                      return;
                    }
                    createPosProductMutation.mutate({
                      organizationId: actionOrganizationId!,
                      propertyId: propertyId!,
                      outlet: productOutlet,
                      sku: productSku,
                      name: productName,
                      category: productCategory,
                      price: Number(productPrice).toFixed(2),
                    });
                  } else if (active === "Front desk") {
                    const nameParts = actionValue.trim().split(/\s+/);
                    const firstName = nameParts.shift() || "Guest";
                    const lastName = nameParts.join(" ") || "Profile";
                    createGuestProfileMutation.mutate({
                      organizationId: actionOrganizationId!,
                      propertyId: propertyId!,
                      firstName,
                      lastName,
                    });
                    const { arrivalAt, departureAt } =
                      buildDefaultReservationDates(actionDate);
                    createReservationMutation.mutate({
                      organizationId: actionOrganizationId!,
                      propertyId: propertyId!,
                      confirmationCode: `BTD-${Date.now().toString().slice(-6)}`,
                      guestName: actionValue,
                      roomType: actionDetail || "Standard room",
                      roomId: actionRoomId ? Number(actionRoomId) : undefined,
                      arrivalAt,
                      departureAt,
                      adults: 1,
                      children: 0,
                      totalAmount: "0.00",
                    });
                  } else if (active === "Procurement")
                    createPurchaseRequestMutation.mutate({
                      organizationId: actionOrganizationId!,
                      propertyId: propertyId!,
                      itemName: actionValue,
                      quantity: Number(actionAmount) || 1,
                      unit: "unit",
                      reason: "Submitted from BTD action center",
                    });
                  else if (active === "Finance" && actionMode === "folio")
                    postFolioChargeMutation.mutate({
                      organizationId: actionOrganizationId!,
                      propertyId: propertyId!,
                      folioId: Number(folioId),
                      category: actionDetail || "Room charge",
                      description: actionValue,
                      quantity: 1,
                      amount: Number(actionAmount) || 0,
                    });
                  else if (active === "Finance" && actionMode === "payment") {
                    if (!folioId || !actionAmount) {
                      onAction(
                        "Select an open folio and payment amount before settling"
                      );
                      return;
                    }
                    postFolioPaymentMutation.mutate({
                      organizationId: actionOrganizationId!,
                      propertyId: propertyId!,
                      folioId: Number(folioId),
                      method: paymentMethod,
                      reference: actionDetail || undefined,
                      amount: Number(actionAmount),
                    });
                  } else if (active === "Finance")
                    createExpenseMutation.mutate({
                      organizationId: actionOrganizationId!,
                      propertyId: propertyId!,
                      category: actionDetail || "General",
                      description: actionValue,
                      amount: Number(actionAmount) || 0,
                    });
                  else if (
                    active === "Stores & inventory" &&
                    actionMode === "transfer"
                  ) {
                    if (
                      !transferTargetPropertyId ||
                      !actionRoomId ||
                      !actionAmount
                    ) {
                      onAction(
                        "Select an item, destination property, and quantity before transferring"
                      );
                      return;
                    }
                    transferInventoryMutation.mutate({
                      organizationId: actionOrganizationId!,
                      sourcePropertyId: propertyId!,
                      targetPropertyId: Number(transferTargetPropertyId),
                      inventoryItemId: Number(actionRoomId),
                      quantity: Number(actionAmount),
                      reference: actionDetail || "BTD stock transfer",
                    });
                  } else if (active === "Stores & inventory")
                    createInventoryMovementMutation.mutate({
                      organizationId: actionOrganizationId!,
                      propertyId: propertyId!,
                      inventoryItemId: Number(actionRoomId),
                      movementType: "issue",
                      quantity: Number(actionAmount) || 1,
                      reference: actionDetail || "BTD stock issue",
                    });
                  else if (active === "Administration") {
                    if (!actionName.trim() || !actionUsername.trim() || !actionPassword) {
                      onAction("Enter a name, username, and temporary password");
                      return;
                    }
                    createUserMutation.mutate({
                      organizationId: actionOrganizationId!,
                      propertyId: propertyId ?? undefined,
                      name: actionName,
                      username: actionUsername,
                      email: actionEmail || undefined,
                      password: actionPassword,
                      role: (actionDetail || "viewer") as HotelAccountRole,
                    });
                  } else onAction(`${active} setup opened`);
                }}
                className="h-10 rounded-xl bg-gradient-to-r from-[#ec1765] to-[#7027c8] text-[11px]"
              >
                {active === "Administration" && actionMode === "onboarding"
                  ? "Create workspace"
                  : actionMode === "supplier"
                    ? "Save supplier"
                    : actionMode === "payment"
                      ? "Settle folio"
                      : actionMode === "transfer"
                        ? "Transfer stock"
                        : actionMode === "product"
                          ? "Add product"
                          : active === "Administration"
                            ? "Create account"
                            : "Submit action"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function SparklesIcon() {
  return (
    <span className="mr-2 inline-flex h-4 w-4 items-center justify-center">
      ✦
    </span>
  );
}
