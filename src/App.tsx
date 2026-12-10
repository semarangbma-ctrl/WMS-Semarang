import { useEffect, useMemo, useState } from 'react';
import {
  collection,
  limit,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  BarChart3,
  Boxes,
  Building2,
  ClipboardCheck,
  Forklift,
  History,
  Layers,
  LayoutDashboard,
  Map as MapIcon,
  Menu,
  RefreshCw,
  Scale,
  Truck,
  Wallet,
  Warehouse,
  X,
  Zap,
} from 'lucide-react';
import {
  db,
  handleFirestoreError,
  OperationType,
} from './lib/firebase';
import {
  checkSampleSeeded,
  seedSampleWarehouse,
} from './services/wmsService';
import {
  InspectionRecord,
  LaporanTab,
  MainMenu,
  PengecekanCategory,
  Product,
  Shipment,
  StockBatch,
  StockMovement,
  StockOpname,
  StokSubMenu,
  TransactionRecord,
  WarehouseLocation,
} from './types/wms';
import { RingkasanView } from './components/RingkasanView';
import { StokView } from './components/StokView';
import { PengecekanView } from './components/PengecekanView';
import { LaporanView } from './components/LaporanView';
import { ShipmentDocumentModal } from './components/ShipmentDocumentModal';

const WORKSPACE_OWNER_ID = 'bma_semarang';

const MAIN_MENUS: {
  id: MainMenu;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'ringkasan', label: 'Ringkasan', icon: LayoutDashboard },
  { id: 'stok', label: 'Stok', icon: Boxes },
  { id: 'pengecekan', label: 'Pengecekan', icon: ClipboardCheck },
  { id: 'laporan', label: 'Laporan', icon: BarChart3 },
];

const STOK_SUB_ITEMS: {
  id: StokSubMenu;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'master', label: 'Master SKU & Lokasi', icon: Layers },
  { id: 'masuk', label: 'Barang Masuk (Multi-Lot)', icon: ArrowDownToLine },
  { id: 'keluar', label: 'Barang Keluar (FIFO)', icon: ArrowUpFromLine },
  { id: 'kartu_stok', label: 'Kartu Stok', icon: History },
  { id: 'opname', label: 'Stok Opname', icon: Scale },
  { id: 'transaksi', label: 'Rekap Transaksi & Bayar', icon: Wallet },
];

const PENGECEKAN_SUB_ITEMS: {
  id: PengecekanCategory;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'FORKLIFT', label: 'Cek Forklift', icon: Forklift },
  { id: 'GENSET', label: 'Cek Genset', icon: Zap },
  { id: 'MESIN_WRAPP', label: 'Cek Mesin Wrapp', icon: RefreshCw },
  { id: 'BANGUNAN', label: 'Cek Kelayakan Bangunan', icon: Building2 },
];

const LAPORAN_SUB_ITEMS: {
  id: LaporanTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'stok_denah', label: 'Stok & Denah Lokasi', icon: MapIcon },
  { id: 'pengiriman', label: 'Pengiriman Otomatis', icon: Truck },
  { id: 'kartu_stok', label: 'Kartu Stok', icon: History },
  { id: 'opname', label: 'Stok Opname', icon: Scale },
  { id: 'transaksi', label: 'Transaksi & Pembayaran', icon: Wallet },
  { id: 'pengecekan', label: 'Pengecekan Fasilitas', icon: ClipboardCheck },
];

export default function App() {
  const [activeMenu, setActiveMenu] = useState<MainMenu>('ringkasan');
  const [activeStokSub, setActiveStokSub] = useState<StokSubMenu>('master');
  const [activeMasterTab, setActiveMasterTab] = useState<'sku' | 'lokasi'>('sku');
  const [activePengecekanCat, setActivePengecekanCat] =
    useState<PengecekanCategory>('FORKLIFT');
  const [activeLaporanTab, setActiveLaporanTab] =
    useState<LaporanTab>('pengiriman');
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  const [products, setProducts] = useState<Product[]>([]);
  const [locations, setLocations] = useState<WarehouseLocation[]>([]);
  const [batches, setBatches] = useState<StockBatch[]>([]);
  const [shipments, setShipments] = useState<Shipment[]>([]);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [opnames, setOpnames] = useState<StockOpname[]>([]);
  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);
  const [inspections, setInspections] = useState<InspectionRecord[]>([]);

  const [sampleSeeded, setSampleSeeded] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [selectedShipment, setSelectedShipment] = useState<Shipment | null>(
    null
  );

  // Cek apakah contoh data sudah pernah dimuat
  useEffect(() => {
    let active = true;
    void checkSampleSeeded(WORKSPACE_OWNER_ID).then((seeded) => {
      if (active) setSampleSeeded(seeded);
    });
    return () => {
      active = false;
    };
  }, []);

  // Real-time Firestore listeners langsung untuk ruang kerja BMA Semarang
  useEffect(() => {
    const unsubProducts = onSnapshot(
      query(
        collection(db, 'products'),
        where('ownerId', '==', WORKSPACE_OWNER_ID),
        limit(500)
      ),
      (snap) => {
        setProducts(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<Product, 'id'>),
          }))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'products')
    );

    const unsubLocations = onSnapshot(
      query(
        collection(db, 'warehouseLocations'),
        where('ownerId', '==', WORKSPACE_OWNER_ID),
        limit(1000)
      ),
      (snap) => {
        setLocations(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<WarehouseLocation, 'id'>),
          }))
        );
      },
      (err) =>
        handleFirestoreError(err, OperationType.LIST, 'warehouseLocations')
    );

    const unsubBatches = onSnapshot(
      query(
        collection(db, 'stockBatches'),
        where('ownerId', '==', WORKSPACE_OWNER_ID),
        limit(1000)
      ),
      (snap) => {
        setBatches(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<StockBatch, 'id'>),
          }))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'stockBatches')
    );

    const unsubShipments = onSnapshot(
      query(
        collection(db, 'shipments'),
        where('ownerId', '==', WORKSPACE_OWNER_ID),
        limit(200)
      ),
      (snap) => {
        setShipments(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<Shipment, 'id'>),
          }))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'shipments')
    );

    const unsubMovements = onSnapshot(
      query(
        collection(db, 'stockMovements'),
        where('ownerId', '==', WORKSPACE_OWNER_ID),
        limit(400)
      ),
      (snap) => {
        setMovements(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<StockMovement, 'id'>),
          }))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'stockMovements')
    );

    const unsubOpnames = onSnapshot(
      query(
        collection(db, 'stockOpnames'),
        where('ownerId', '==', WORKSPACE_OWNER_ID),
        limit(200)
      ),
      (snap) => {
        setOpnames(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<StockOpname, 'id'>),
          }))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'stockOpnames')
    );

    const unsubTransactions = onSnapshot(
      query(
        collection(db, 'transactions'),
        where('ownerId', '==', WORKSPACE_OWNER_ID),
        limit(200)
      ),
      (snap) => {
        setTransactions(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<TransactionRecord, 'id'>),
          }))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'transactions')
    );

    const unsubInspections = onSnapshot(
      query(
        collection(db, 'inspections'),
        where('ownerId', '==', WORKSPACE_OWNER_ID),
        limit(200)
      ),
      (snap) => {
        setInspections(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<InspectionRecord, 'id'>),
          }))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'inspections')
    );

    return () => {
      unsubProducts();
      unsubLocations();
      unsubBatches();
      unsubShipments();
      unsubMovements();
      unsubOpnames();
      unsubTransactions();
      unsubInspections();
    };
  }, []);

  const sortedProducts = useMemo(
    () => [...products].sort((a, b) => a.sku.localeCompare(b.sku)),
    [products]
  );

  const sortedLocations = useMemo(
    () =>
      [...locations].sort((a, b) => {
        const areaCmp = a.area.localeCompare(b.area);
        return areaCmp !== 0 ? areaCmp : a.areaNo.localeCompare(b.areaNo);
      }),
    [locations]
  );

  const sortedShipments = useMemo(
    () =>
      [...shipments].sort(
        (a, b) =>
          (b.shippedAt?.toMillis?.() ?? 0) - (a.shippedAt?.toMillis?.() ?? 0)
      ),
    [shipments]
  );

  const sortedMovements = useMemo(
    () =>
      [...movements].sort(
        (a, b) =>
          (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0)
      ),
    [movements]
  );

  const sortedOpnames = useMemo(
    () =>
      [...opnames].sort(
        (a, b) =>
          (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0)
      ),
    [opnames]
  );

  const sortedTransactions = useMemo(
    () =>
      [...transactions].sort(
        (a, b) =>
          (b.txDate?.toMillis?.() ?? 0) - (a.txDate?.toMillis?.() ?? 0)
      ),
    [transactions]
  );

  const sortedInspections = useMemo(
    () =>
      [...inspections].sort(
        (a, b) =>
          (b.checkedAt?.toMillis?.() ?? 0) - (a.checkedAt?.toMillis?.() ?? 0)
      ),
    [inspections]
  );

  const handleSeedSample = async () => {
    setSeeding(true);
    try {
      await seedSampleWarehouse(WORKSPACE_OWNER_ID);
      setSampleSeeded(true);
    } finally {
      setSeeding(false);
    }
  };

  const activeBreadcrumb = useMemo(() => {
    if (activeMenu === 'ringkasan') return 'Ringkasan Gudang';
    if (activeMenu === 'stok') {
      const sub = STOK_SUB_ITEMS.find((s) => s.id === activeStokSub);
      return `Stok / ${sub?.label ?? ''}`;
    }
    if (activeMenu === 'pengecekan') {
      const sub = PENGECEKAN_SUB_ITEMS.find((s) => s.id === activePengecekanCat);
      return `Pengecekan / ${sub?.label ?? ''}`;
    }
    const sub = LAPORAN_SUB_ITEMS.find((s) => s.id === activeLaporanTab);
    return `Laporan / ${sub?.label ?? ''}`;
  }, [activeMenu, activeStokSub, activePengecekanCat, activeLaporanTab]);

  const navigateAndCloseDrawer = (fn: () => void) => {
    fn();
    setMobileDrawerOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const renderSidebarNavigation = () => (
    <div className="flex flex-col h-full">
      {/* Brand */}
      <div className="px-4 py-4 border-b border-emerald-200/80">
        <button
          type="button"
          onClick={() => navigateAndCloseDrawer(() => setActiveMenu('ringkasan'))}
          className="text-left w-full flex items-center gap-3 group"
        >
          <div className="w-9 h-9 rounded-xl bg-emerald-700 text-white flex items-center justify-center shrink-0 shadow-xs group-hover:bg-emerald-800 transition-colors">
            <Warehouse className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-bold tracking-tight text-slate-900 truncate">
              Operasional BMA Semarang
            </div>
            <div className="text-[11px] text-emerald-800/80 truncate">
              Gudang Distributor Biji Plastik
            </div>
          </div>
        </button>
      </div>

      {/* Menu Utama + Submenu Terstruktur (Semua Menu & Submenu Berikon) */}
      <nav className="flex-1 wms-scroll overflow-y-auto px-3 py-4 space-y-1">
        {MAIN_MENUS.map((menu) => {
          const Icon = menu.icon;
          const isMainActive = activeMenu === menu.id;

          return (
            <div key={menu.id} className="space-y-1">
              <button
                type="button"
                onClick={() =>
                  navigateAndCloseDrawer(() => setActiveMenu(menu.id))
                }
                className={`w-full flex items-center gap-3 px-3 py-2.5 min-h-[42px] text-sm font-semibold rounded-xl transition-colors ${
                  isMainActive
                    ? 'bg-emerald-700 text-white shadow-xs'
                    : 'text-slate-700 hover:bg-emerald-50 hover:text-emerald-950'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{menu.label}</span>
              </button>

              {/* Submenu Stok */}
              {menu.id === 'stok' && isMainActive && (
                <div className="pl-3 space-y-0.5 pt-0.5 pb-1">
                  {STOK_SUB_ITEMS.map((sub) => {
                    const SubIcon = sub.icon;
                    const active = activeStokSub === sub.id;
                    return (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() =>
                          navigateAndCloseDrawer(() => {
                            setActiveMenu('stok');
                            setActiveStokSub(sub.id);
                          })
                        }
                        className={`w-full flex items-center gap-2.5 text-left px-3 py-2 text-xs font-medium rounded-lg transition-colors ${
                          active
                            ? 'bg-emerald-100/80 text-emerald-900 font-semibold'
                            : 'text-slate-600 hover:bg-emerald-50/70 hover:text-emerald-950'
                        }`}
                      >
                        <SubIcon className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{sub.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Submenu Pengecekan */}
              {menu.id === 'pengecekan' && isMainActive && (
                <div className="pl-3 space-y-0.5 pt-0.5 pb-1">
                  {PENGECEKAN_SUB_ITEMS.map((sub) => {
                    const SubIcon = sub.icon;
                    const active = activePengecekanCat === sub.id;
                    return (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() =>
                          navigateAndCloseDrawer(() => {
                            setActiveMenu('pengecekan');
                            setActivePengecekanCat(sub.id);
                          })
                        }
                        className={`w-full flex items-center gap-2.5 text-left px-3 py-2 text-xs font-medium rounded-lg transition-colors ${
                          active
                            ? 'bg-emerald-100/80 text-emerald-900 font-semibold'
                            : 'text-slate-600 hover:bg-emerald-50/70 hover:text-emerald-950'
                        }`}
                      >
                        <SubIcon className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{sub.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Submenu Laporan */}
              {menu.id === 'laporan' && isMainActive && (
                <div className="pl-3 space-y-0.5 pt-0.5 pb-1">
                  {LAPORAN_SUB_ITEMS.map((sub) => {
                    const SubIcon = sub.icon;
                    const active = activeLaporanTab === sub.id;
                    return (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() =>
                          navigateAndCloseDrawer(() => {
                            setActiveMenu('laporan');
                            setActiveLaporanTab(sub.id);
                          })
                        }
                        className={`w-full flex items-center gap-2.5 text-left px-3 py-2 text-xs font-medium rounded-lg transition-colors ${
                          active
                            ? 'bg-emerald-100/80 text-emerald-900 font-semibold'
                            : 'text-slate-600 hover:bg-emerald-50/70 hover:text-emerald-950'
                        }`}
                      >
                        <SubIcon className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{sub.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      {/* Aksi Cepat Sidebar */}
      <div className="p-4 border-t border-emerald-200/80 space-y-2">
        <button
          type="button"
          onClick={() =>
            navigateAndCloseDrawer(() => {
              setActiveStokSub('masuk');
              setActiveMenu('stok');
            })
          }
          className="w-full inline-flex items-center justify-center gap-2 px-3 py-2.5 text-xs font-medium text-emerald-800 bg-white hover:bg-emerald-50 border border-emerald-200 rounded-xl transition-colors"
        >
          <ArrowDownToLine className="w-3.5 h-3.5" />
          Catat Barang Masuk
        </button>
        <button
          type="button"
          onClick={() =>
            navigateAndCloseDrawer(() => {
              setActiveStokSub('keluar');
              setActiveMenu('stok');
            })
          }
          className="w-full inline-flex items-center justify-center gap-2 px-3 py-2.5 text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-xl transition-colors"
        >
          <ArrowUpFromLine className="w-3.5 h-3.5" />
          Kirim Barang (FIFO)
        </button>
      </div>
    </div>
  );

  const ActiveMenuIcon =
    MAIN_MENUS.find((m) => m.id === activeMenu)?.icon ?? LayoutDashboard;

  return (
    <div className="min-h-screen bg-[#f2f7f4] flex overflow-x-hidden">
      {/* Sidebar Desktop (PC >= 1024px) */}
      <aside className="hidden lg:block w-64 shrink-0 bg-[#f8fcfa] border-r border-emerald-200/80 sticky top-0 h-screen no-print">
        {renderSidebarNavigation()}
      </aside>

      {/* Drawer Navigasi Mobile / Tablet (< 1024px) */}
      {mobileDrawerOpen && (
        <div
          className="fixed inset-0 z-50 bg-emerald-950/40 backdrop-blur-xs lg:hidden no-print"
          onClick={() => setMobileDrawerOpen(false)}
        >
          <div
            className="w-72 max-w-[85vw] h-full bg-[#f8fcfa] border-r border-emerald-200/80 shadow-xl relative"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(false)}
              aria-label="Tutup menu"
              className="absolute top-3.5 right-3 min-w-[40px] min-h-[40px] flex items-center justify-center text-slate-500 hover:text-emerald-900 rounded-lg hover:bg-emerald-50"
            >
              <X className="w-5 h-5" />
            </button>
            {renderSidebarNavigation()}
          </div>
        </div>
      )}

      {/* Workspace Kanan (Top Header + Main Viewport + Bottom Mobile Nav) */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar Ringkas: 48px di HP (hemat ruang), 64px di PC dengan breadcrumb */}
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-emerald-200/80 no-print">
          <div className="max-w-7xl mx-auto px-3 sm:px-6 h-12 lg:h-16 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(true)}
                aria-label="Buka menu navigasi"
                className="lg:hidden min-w-[40px] min-h-[40px] -ml-1.5 flex items-center justify-center text-emerald-900 hover:bg-emerald-50 rounded-lg shrink-0"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="min-w-0">
                <div className="lg:hidden flex items-center gap-2 text-sm font-bold text-slate-900 truncate">
                  <Warehouse className="w-4 h-4 text-emerald-700 shrink-0" />
                  <span className="truncate">Operasional BMA Semarang</span>
                </div>
                <div className="hidden lg:flex items-center gap-2 text-sm font-medium text-emerald-900 truncate">
                  <ActiveMenuIcon className="w-4 h-4 text-emerald-700 shrink-0" />
                  <span>{activeBreadcrumb}</span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setActiveStokSub('keluar');
                  setActiveMenu('stok');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 lg:px-4 lg:py-2 min-h-[36px] lg:min-h-[40px] text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <ArrowUpFromLine className="w-3.5 h-3.5 hidden sm:inline" />
                Barang Keluar
              </button>
            </div>
          </div>
        </header>

        {/* Main Content (beri ruang bawah pb-20 di HP agar tidak tertutup bottom bar) */}
        <main className="flex-1 max-w-7xl w-full mx-auto px-3.5 sm:px-6 py-5 lg:py-8 pb-24 lg:pb-10">
          {activeMenu === 'ringkasan' && (
            <RingkasanView
              products={sortedProducts}
              locations={sortedLocations}
              batches={batches}
              inspections={sortedInspections}
              sampleSeeded={sampleSeeded}
              seeding={seeding}
              onSeedSample={handleSeedSample}
              onNavigateStok={(sub, masterTab) => {
                setActiveStokSub(sub);
                if (masterTab) setActiveMasterTab(masterTab);
                setActiveMenu('stok');
              }}
              onNavigatePengecekan={(cat) => {
                setActivePengecekanCat(cat);
                setActiveMenu('pengecekan');
              }}
              onNavigateMenu={(menu) => setActiveMenu(menu)}
            />
          )}

          {activeMenu === 'stok' && (
            <StokView
              ownerId={WORKSPACE_OWNER_ID}
              activeSubMenu={activeStokSub}
              onSelectSubMenu={setActiveStokSub}
              activeMasterTab={activeMasterTab}
              onSelectMasterTab={setActiveMasterTab}
              products={sortedProducts}
              locations={sortedLocations}
              batches={batches}
              shipments={sortedShipments}
              movements={sortedMovements}
              opnames={sortedOpnames}
              transactions={sortedTransactions}
              onInspectShipment={(s) => setSelectedShipment(s)}
            />
          )}

          {activeMenu === 'pengecekan' && (
            <PengecekanView
              ownerId={WORKSPACE_OWNER_ID}
              inspections={sortedInspections}
              activeCategory={activePengecekanCat}
              onSelectCategory={setActivePengecekanCat}
            />
          )}

          {activeMenu === 'laporan' && (
            <LaporanView
              activeTab={activeLaporanTab}
              onSelectTab={setActiveLaporanTab}
              products={sortedProducts}
              locations={sortedLocations}
              shipments={sortedShipments}
              movements={sortedMovements}
              opnames={sortedOpnames}
              transactions={sortedTransactions}
              inspections={sortedInspections}
              onInspectShipment={(s) => setSelectedShipment(s)}
            />
          )}
        </main>
      </div>

      {/* Bottom Tab Bar Khusus HP/Tablet (< 1024px) di area jempol */}
      <nav
        aria-label="Navigasi utama mobile"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-emerald-200/80 no-print"
      >
        <div className="grid grid-cols-4 h-14">
          {MAIN_MENUS.map((menu) => {
            const Icon = menu.icon;
            const active = activeMenu === menu.id;
            return (
              <button
                key={menu.id}
                type="button"
                onClick={() => {
                  setActiveMenu(menu.id);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] transition-colors ${
                  active
                    ? 'text-emerald-700 font-semibold'
                    : 'text-slate-500 hover:text-emerald-900'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[11px] leading-none">{menu.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Modal Surat Jalan Pengiriman Otomatis */}
      <ShipmentDocumentModal
        shipment={selectedShipment}
        onClose={() => setSelectedShipment(null)}
      />
    </div>
  );
}
