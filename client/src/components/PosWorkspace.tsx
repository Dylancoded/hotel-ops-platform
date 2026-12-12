import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/_core/hooks/useAuth";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { trpc } from "@/lib/trpc";
import { formatKsh } from "@/lib/currency";
import { Banknote, CreditCard, Minus, Plus, Receipt, Search, Store, Trash2, UserRound } from "lucide-react";

type PosProduct = {
  id: number;
  sku: string;
  name: string;
  category: string;
  outlet: string;
  price: string;
};

type Props = {
  products: PosProduct[];
  productsLoading?: boolean;
  productsError?: string;
  organizationId?: number;
  propertyId?: number;
  onAction: (message: string) => void;
  onAddProduct: () => void;
};

type PaymentMethod = "cash" | "card" | "mobile_money" | "room_charge" | "other";

const previewProducts: PosProduct[] = [
  { id: -1, sku: "PREVIEW-001", name: "House blend coffee", category: "Beverages", outlet: "Lobby Café", price: "4.50" },
  { id: -2, sku: "PREVIEW-002", name: "Fresh juice", category: "Beverages", outlet: "Lobby Café", price: "7.00" },
  { id: -3, sku: "PREVIEW-003", name: "Club sandwich", category: "Food", outlet: "Lobby Café", price: "16.00" },
  { id: -4, sku: "PREVIEW-004", name: "Sparkling water", category: "Beverages", outlet: "Lobby Café", price: "3.50" },
];

export default function PosWorkspace({ products, productsLoading = false, productsError, organizationId, propertyId, onAction, onAddProduct }: Props) {
  const { isAuthenticated } = useAuth();
  const canTransact = isAuthenticated && Boolean(organizationId && propertyId);
  const scope = useMemo(() => ({
    ...(organizationId ? { organizationId } : {}),
    ...(propertyId ? { propertyId } : {}),
  }), [organizationId, propertyId]);
  const foliosQuery = trpc.hotel.posFolios.useQuery(scope, {
    enabled: canTransact,
    refetchOnWindowFocus: false,
  });
  const utils = trpc.useUtils();
  const checkoutMutation = trpc.hotel.createPosSale.useMutation({
    onSuccess: async (sale) => {
      await Promise.all([
        utils.hotel.posProducts.invalidate(scope),
        utils.hotel.posSales.invalidate(scope),
        utils.hotel.posSummary.invalidate(scope),
        utils.hotel.posFolios.invalidate(scope),
      ]);
      setCart([]);
      setSelectedFolioId("");
      onAction(`Receipt ${sale.receiptNumber} completed · ${formatKsh(Number(sale.total))}`);
    },
    onError: (error) => onAction(error.message),
  });

  const catalog = isAuthenticated ? products : previewProducts;
  const outlets = useMemo(() => Array.from(new Set(catalog.map((product) => product.outlet))).sort(), [catalog]);
  const [selectedOutlet, setSelectedOutlet] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All items");
  const [search, setSearch] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("card");
  const [selectedFolioId, setSelectedFolioId] = useState("");
  const [cart, setCart] = useState<{ product: PosProduct; quantity: number }[]>([]);
  const money = useMemo(() => ({ format: formatKsh }), []);

  useEffect(() => {
    if (!outlets.includes(selectedOutlet)) setSelectedOutlet(outlets[0] ?? "");
  }, [outlets, selectedOutlet]);

  useEffect(() => {
    setCart([]);
    setSelectedCategory("All items");
  }, [selectedOutlet]);

  const outletProducts = catalog.filter((product) => product.outlet === selectedOutlet);
  const categories = ["All items", ...Array.from(new Set(outletProducts.map((product) => product.category)))];
  const filteredProducts = outletProducts.filter((product) => {
    const matchesCategory = selectedCategory === "All items" || product.category === selectedCategory;
    const query = search.trim().toLocaleLowerCase();
    const matchesSearch = !query || `${product.name} ${product.sku}`.toLocaleLowerCase().includes(query);
    return matchesCategory && matchesSearch;
  });
  const total = cart.reduce((sum, row) => sum + Math.round(Number(row.product.price) * 100) * row.quantity, 0) / 100;
  const openFolios = foliosQuery.data ?? [];

  const changeQuantity = (productId: number, difference: number) => {
    setCart((current) => current
      .map((row) => row.product.id === productId ? { ...row, quantity: row.quantity + difference } : row)
      .filter((row) => row.quantity > 0));
  };

  const addProduct = (product: PosProduct) => {
    setCart((current) => {
      const existing = current.find((row) => row.product.id === product.id);
      if (existing) return current.map((row) => row.product.id === product.id ? { ...row, quantity: row.quantity + 1 } : row);
      return [...current, { product, quantity: 1 }];
    });
  };

  const checkout = () => {
    if (!canTransact || !organizationId || !propertyId) {
      onAction("Choose a hotel property and sign in before completing a POS sale.");
      return;
    }
    if (!cart.length) {
      onAction("Add at least one catalog item to the check.");
      return;
    }
    if (paymentMethod === "room_charge" && !selectedFolioId) {
      onAction("Select the in-house guest folio to charge.");
      return;
    }
    checkoutMutation.mutate({
      organizationId,
      propertyId,
      outlet: selectedOutlet,
      paymentMethod,
      ...(paymentMethod === "room_charge" ? { folioId: Number(selectedFolioId) } : {}),
      items: cart.map(({ product, quantity }) => ({ productId: product.id, quantity })),
    });
  };

  return (
    <div className="mt-6 grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
      <Card className="border-0 bg-[#fffafd]/85 shadow-[0_10px_35px_rgba(28,40,54,0.05)]">
        <CardHeader className="flex flex-row items-start justify-between gap-4 px-5 pb-3 pt-5">
          <div>
            <CardTitle className="text-[15px]">Hotel point of sale</CardTitle>
            <p className="mt-1 text-[11px] text-[#82677a]">
              {isAuthenticated ? "Select an outlet, build a check, then tender or charge to a guest room." : "Preview mode · sample catalog only"}
            </p>
          </div>
          <Button onClick={onAddProduct} disabled={!canTransact} variant="outline" className="h-8 shrink-0 rounded-lg border-[#f2d9e4] bg-[#fffafd] px-3 text-[10px]">
            <Plus className="mr-1 h-3.5 w-3.5" />Product
          </Button>
        </CardHeader>
        <CardContent className="space-y-4 px-5 pb-5">
          <div className="flex flex-col gap-3 sm:flex-row">
            <label className="flex-1 text-[10px] font-semibold text-[#82677a]">
              Outlet
              <select
                aria-label="POS outlet"
                className="mt-1 h-9 w-full rounded-xl border border-[#f2d9e4] bg-[#fffafd] px-3 text-[12px] text-[#24111f]"
                disabled={!outlets.length || cart.length > 0}
                value={selectedOutlet}
                onChange={(event) => setSelectedOutlet(event.target.value)}
              >
                {outlets.length ? outlets.map((outlet) => <option key={outlet} value={outlet}>{outlet}</option>) : <option value="">No outlets configured</option>}
              </select>
            </label>
            <label className="flex-1 text-[10px] font-semibold text-[#82677a]">
              Find menu item
              <span className="relative mt-1 block">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-[#aa8a9b]" />
                <Input aria-label="Search POS catalog" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Name or SKU" className="h-9 rounded-xl border-[#f2d9e4] pl-9 text-[12px]" />
              </span>
            </label>
          </div>

          <div className="flex flex-wrap gap-2" aria-label="Menu categories">
            {categories.map((category) => (
              <button
                key={category}
                type="button"
                onClick={() => setSelectedCategory(category)}
                className={`rounded-full px-3 py-1.5 text-[10px] font-semibold ${selectedCategory === category ? "bg-[#b31459] text-white" : "bg-[#fff0f6] text-[#82677a] hover:bg-[#ffe4ef]"}`}
              >
                {category}
              </button>
            ))}
          </div>

          {!canTransact && isAuthenticated && (
            <div className="rounded-xl border border-dashed border-[#efc7d8] bg-[#fff0f6]/60 p-4 text-[11px] text-[#82677a]">
              Select an individual property with POS access to load the live menu and take payment.
            </div>
          )}
          {productsError && <div role="alert" className="rounded-xl border border-[#e7a6b8] bg-[#fff0f6] p-4 text-[11px] text-[#9c174b]">Menu could not be loaded: {productsError}</div>}
          {productsLoading && <div className="rounded-xl bg-[#fff0f6]/60 p-4 text-[11px] text-[#82677a]">Loading the active menu…</div>}
          {isAuthenticated && products.length === 0 && canTransact && !productsLoading && !productsError && (
            <div className="rounded-xl border border-dashed border-[#efc7d8] bg-[#fff0f6]/60 p-4 text-[11px] text-[#82677a]">
              No active menu items yet. Add products to start taking orders.
            </div>
          )}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {filteredProducts.map((product) => (
              <button
                key={product.id}
                type="button"
                onClick={() => addProduct(product)}
                className="min-h-28 rounded-2xl border border-[#f2d9e4] bg-[#fffafd] p-4 text-left transition-colors hover:bg-[#fff0f6] active:scale-[0.98]"
              >
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#fff0f6] text-[#b31459]"><Store className="h-4 w-4" /></div>
                <div className="mt-3 line-clamp-2 text-[11px] font-semibold">{product.name}</div>
                <div className="mt-1 flex items-center justify-between gap-2 text-[10px] text-[#82677a]">
                  <span className="truncate">{product.category}</span>
                  <span className="shrink-0 font-semibold text-[#b31459]">{money.format(Number(product.price))}</span>
                </div>
              </button>
            ))}
          </div>
          {!filteredProducts.length && !productsLoading && !productsError && (products.length > 0 || !isAuthenticated) && (
            <div className="rounded-xl bg-[#fff0f6]/60 p-5 text-center text-[11px] text-[#82677a]">No menu items match this outlet or search.</div>
          )}
        </CardContent>
      </Card>

      <Card className="border-0 bg-[#24111f] text-white shadow-[0_10px_35px_rgba(28,40,54,0.12)]">
        <CardHeader className="flex flex-row items-center justify-between px-5 pb-3 pt-5">
          <div>
            <CardTitle className="text-[15px] text-white">Current check</CardTitle>
            <p className="mt-1 text-[11px] text-[#f2c9dc]">{selectedOutlet || "Choose an outlet"} · {cart.reduce((sum, row) => sum + row.quantity, 0)} item(s)</p>
          </div>
          {cart.length > 0 && <Button variant="ghost" size="sm" onClick={() => setCart([])} className="h-8 text-[10px] text-[#f2c9dc] hover:bg-white/10 hover:text-white"><Trash2 className="mr-1 h-3.5 w-3.5" />Clear</Button>}
        </CardHeader>
        <CardContent className="flex min-h-[420px] flex-col px-5 pb-5">
          {cart.length ? (
            <div className="divide-y divide-white/10">
              {cart.map(({ product, quantity }) => (
                <div key={product.id} className="flex items-center gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[12px] font-semibold">{product.name}</div>
                    <div className="text-[10px] text-[#f2c9dc]">{money.format(Number(product.price))} each</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button aria-label={`Remove one ${product.name}`} variant="ghost" size="icon" onClick={() => changeQuantity(product.id, -1)} className="h-7 w-7 rounded-lg text-white hover:bg-white/10"><Minus className="h-3.5 w-3.5" /></Button>
                    <span className="w-5 text-center text-[12px] font-semibold">{quantity}</span>
                    <Button aria-label={`Add one ${product.name}`} variant="ghost" size="icon" onClick={() => changeQuantity(product.id, 1)} className="h-7 w-7 rounded-lg text-white hover:bg-white/10"><Plus className="h-3.5 w-3.5" /></Button>
                  </div>
                  <span className="w-16 text-right text-[11px] font-semibold">{money.format(Number(product.price) * quantity)}</span>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center text-center text-[12px] text-[#f2c9dc]">
              <Receipt className="mb-3 h-8 w-8 opacity-60" />
              Tap a menu item to start a check.
            </div>
          )}

          <div className="mt-auto border-t border-white/15 pt-4">
            <div className="flex items-center justify-between text-[13px] font-semibold"><span>Subtotal</span><span>{money.format(total)}</span></div>
            <div className="mt-1 flex items-center justify-between text-[15px] font-bold"><span>Total</span><span>{money.format(total)}</span></div>
            <label className="mt-4 block text-[10px] font-semibold text-[#f2c9dc]">
              Tender
              <select
                aria-label="Payment method"
                value={paymentMethod}
                onChange={(event) => setPaymentMethod(event.target.value as PaymentMethod)}
                className="mt-1 h-10 w-full rounded-xl border border-white/20 bg-[#351d30] px-3 text-[12px] text-white"
              >
                <option value="card">Card · record payment</option>
                <option value="cash">Cash</option>
                <option value="mobile_money">Mobile money</option>
                <option value="other">Other</option>
                <option value="room_charge">Charge to guest room</option>
              </select>
            </label>
            {paymentMethod === "room_charge" && (
              <label className="mt-3 block text-[10px] font-semibold text-[#f2c9dc]">
                In-house guest folio
                <select
                  aria-label="Guest folio"
                  value={selectedFolioId}
                  onChange={(event) => setSelectedFolioId(event.target.value)}
                  disabled={foliosQuery.isLoading || openFolios.length === 0}
                  className="mt-1 h-10 w-full rounded-xl border border-white/20 bg-[#351d30] px-3 text-[12px] text-white"
                >
                  <option value="">Select a guest folio</option>
                  {openFolios.map(({ folio, roomNumber }) => (
                    <option key={folio.id} value={folio.id}>
                      {roomNumber ? `Room ${roomNumber} · ` : ""}{folio.guestName} · {money.format(Number(folio.balance))}
                    </option>
                  ))}
                </select>
                {foliosQuery.error && <span role="alert" className="mt-1 block text-[10px] text-[#f0b9d0]">Guest folios could not be loaded: {foliosQuery.error.message}</span>}
                {!foliosQuery.isLoading && !openFolios.length && <span className="mt-1 block text-[10px] text-[#f0b9d0]">No open guest folios are available for this property.</span>}
              </label>
            )}
            <Button
              disabled={!cart.length || checkoutMutation.isPending || !canTransact}
              onClick={checkout}
              className="mt-4 h-11 w-full rounded-xl bg-[#f6b52b] text-[#24111f] hover:bg-[#ffd875]"
            >
              {paymentMethod === "room_charge" ? <UserRound className="mr-2 h-4 w-4" /> : paymentMethod === "cash" ? <Banknote className="mr-2 h-4 w-4" /> : <CreditCard className="mr-2 h-4 w-4" />}
              {checkoutMutation.isPending ? "Completing sale…" : paymentMethod === "room_charge" ? "Charge guest folio" : "Complete sale"}
            </Button>
            {paymentMethod === "card" && <p className="mt-2 text-center text-[9px] text-[#f2c9dc]">Card tender is recorded in the hotel ledger; connect a payment terminal/gateway to process cards.</p>}
            {!isAuthenticated && <Badge className="mt-3 justify-center border-0 bg-white/10 text-[9px] text-[#f2c9dc]">Preview only · checkout disabled</Badge>}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
