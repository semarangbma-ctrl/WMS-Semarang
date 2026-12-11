import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownToLine,
  ArrowRight,
  ArrowUpFromLine,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  Database,
  Forklift,
  Layers,
  MapPin,
  Package,
  RefreshCw,
  Search,
  Settings2,
  X,
  Zap,
} from 'lucide-react';
import {
  calculatePalletEstimate,
  calculateWeightKg,
  formatDateTimeID,
  formatNumberID,
  getZakPerPallet,
} from '../lib/fifoEngine';
import {
  InspectionRecord,
  MainMenu,
  PengecekanCategory,
  Product,
  StockBatch,
  StokSubMenu,
  WarehouseLocation,
} from '../types/wms';

interface RingkasanViewProps {
  products: Product[];
  locations: WarehouseLocation[];
  batches: StockBatch[];
  inspections: InspectionRecord[];
  sampleSeeded: boolean;
  seeding: boolean;
  onSeedSample: () => Promise<void>;
  onNavigateStok: (sub: StokSubMenu, masterTab?: 'sku' | 'lokasi') => void;
  onNavigatePengecekan: (cat: PengecekanCategory) => void;
  onNavigateMenu: (menu: MainMenu) => void;
}

const INSPECTION_CATEGORY_META: Record<
  PengecekanCategory,
  { label: string; icon: React.ComponentType<{ className?: string }> }
> = {
  FORKLIFT: { label: 'Cek Forklift', icon: Forklift },
  GENSET: { label: 'Cek Genset', icon: Zap },
  MESIN_WRAPP: { label: 'Cek Mesin Wrapp', icon: RefreshCw },
  BANGUNAN: { label: 'Cek Kelayakan Bangunan', icon: Building2 },
};

export const RingkasanView: React.FC<RingkasanViewProps> = ({
  products,
  locations,
  batches,
  inspections,
  sampleSeeded,
  seeding,
  onSeedSample,
  onNavigateStok,
  onNavigatePengecekan,
  onNavigateMenu,
}) => {
  const [selectedLocationId, setSelectedLocationId] = useState<string | null>(
    null
  );
  const [areaFilter, setAreaFilter] = useState<string>('ALL');
  const [locationSearch, setLocationSearch] = useState('');

  const activeBatches = useMemo(
    () => batches.filter((b) => b.remainingQty > 0),
    [batches]
  );

  // Hitung isi aktual per lokasi dari batch aktif & metadata lokasi
  const locationSummaryMap = useMemo(() => {
    const map = new Map<
      string,
      {
        totalZak: number;
        batches: StockBatch[];
        primaryProductName: string;
        distinctProducts: string[];
      }
    >();

    for (const loc of locations) {
      const locBatches = activeBatches.filter((b) => b.locationId === loc.id);
      const batchZakSum = locBatches.reduce((sum, b) => sum + b.remainingQty, 0);
      const totalZak = locBatches.length > 0 ? batchZakSum : loc.occupiedZak;
      const distinctProducts = Array.from(
        new Set(locBatches.map((b) => b.productName))
      );
      const primaryProductName =
        distinctProducts.length === 0
          ? totalZak > 0
            ? 'Stok Terdaftar'
            : 'Kosong'
          : distinctProducts.length === 1
          ? distinctProducts[0]
          : `${distinctProducts[0]} (+${distinctProducts.length - 1})`;

      map.set(loc.id, {
        totalZak,
        batches: locBatches,
        primaryProductName,
        distinctProducts,
      });
    }
    return map;
  }, [locations, activeBatches]);

  const areas = useMemo(() => {
    const set = new Set(locations.map((l) => l.area));
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [locations]);

  const filteredLocations = useMemo(() => {
    const q = locationSearch.trim().toLowerCase();
    const list = locations.filter((l) => {
      if (areaFilter !== 'ALL' && l.area !== areaFilter) return false;
      if (!q) return true;
      const summary = locationSummaryMap.get(l.id);
      const productText = summary?.primaryProductName.toLowerCase() ?? '';
      return (
        l.areaNo.toLowerCase().includes(q) ||
        l.area.toLowerCase().includes(q) ||
        productText.includes(q)
      );
    });
    return [...list].sort((a, b) => {
      const areaCmp = a.area.localeCompare(b.area);
      return areaCmp !== 0 ? areaCmp : a.areaNo.localeCompare(b.areaNo);
    });
  }, [locations, areaFilter, locationSearch, locationSummaryMap]);

  const groupedByArea = useMemo(() => {
    const groups = new Map<string, WarehouseLocation[]>();
    for (const loc of filteredLocations) {
      const arr = groups.get(loc.area) ?? [];
      arr.push(loc);
      groups.set(loc.area, arr);
    }
    return Array.from(groups.entries());
  }, [filteredLocations]);

  // Statistik KPI
  const totalZak = useMemo(
    () => products.reduce((sum, p) => sum + p.totalStock, 0),
    [products]
  );
  const totalKg = calculateWeightKg(totalZak);
  const totalPalletEstimate = useMemo(
    () =>
      products.reduce(
        (sum, p) => sum + calculatePalletEstimate(p.totalStock, p.handlingType),
        0
      ),
    [products]
  );

  const locationCounts = useMemo(() => {
    let full = 0;
    let partial = 0;
    let empty = 0;
    for (const loc of locations) {
      const summary = locationSummaryMap.get(loc.id);
      const qty = summary?.totalZak ?? loc.occupiedZak;
      if (qty <= 0) empty++;
      else if (qty >= loc.capacityZak) full++;
      else partial++;
    }
    return { full, partial, empty, total: locations.length };
  }, [locations, locationSummaryMap]);

  const latestInspectionByCategory = useMemo(() => {
    const categories: PengecekanCategory[] = [
      'FORKLIFT',
      'GENSET',
      'MESIN_WRAPP',
      'BANGUNAN',
    ];
    return categories.map((cat) => {
      const matching = inspections.filter((i) => i.category === cat);
      const latest = matching[0] ?? null;
      return { category: cat, latest, totalCount: matching.length };
    });
  }, [inspections]);

  const selectedLocation = useMemo(
    () => locations.find((l) => l.id === selectedLocationId) ?? null,
    [locations, selectedLocationId]
  );
  const selectedLocationDetail = selectedLocation
    ? locationSummaryMap.get(selectedLocation.id)
    : null;

  const isEmptyWarehouse = products.length === 0 && locations.length === 0;

  return (
    <div className="space-y-6 lg:space-y-8">
      {/* Header Bagian Ringkasan */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
            Ringkasan Operasional Gudang
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-1">
            Distributor Biji Plastik BMA Semarang · 1 Zak = 25 kg · Curah 50 zak/plt · Palletan 55 zak/plt
          </p>
        </div>
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2.5">
          {!sampleSeeded && (
            <button
              type="button"
              onClick={onSeedSample}
              disabled={seeding}
              className="col-span-2 sm:col-span-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] sm:min-h-[40px] text-xs sm:text-sm font-medium text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-xl transition-colors whitespace-nowrap disabled:opacity-60"
            >
              <Database className="w-4 h-4 shrink-0" />
              {seeding ? 'Memuat Contoh...' : 'Muat Data Contoh BMA'}
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigateStok('masuk')}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] sm:min-h-[40px] text-xs sm:text-sm font-medium text-emerald-800 bg-white hover:bg-emerald-50 border border-emerald-200 rounded-xl transition-colors whitespace-nowrap"
          >
            <ArrowDownToLine className="w-4 h-4 shrink-0" />
            Barang Masuk
          </button>
          <button
            type="button"
            onClick={() => onNavigateStok('keluar')}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] sm:min-h-[40px] text-xs sm:text-sm font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-xl transition-colors whitespace-nowrap"
          >
            <ArrowUpFromLine className="w-4 h-4 shrink-0" />
            Kirim Barang (FIFO)
          </button>
        </div>
      </div>

      {/* Empty onboarding banner jika gudang belum ada data */}
      {isEmptyWarehouse && (
        <div className="bg-white border border-emerald-200/80 rounded-xl p-5 sm:p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-slate-900">
              Mulai Operasional Gudang BMA Semarang
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 max-w-2xl">
              Belum ada data Master SKU dan Denah Lokasi. Muat data contoh biji plastik atau atur Master SKU & Lokasi sendiri.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0 w-full md:w-auto">
            <button
              type="button"
              onClick={() => onNavigateStok('master')}
              className="flex-1 md:flex-none px-4 py-2.5 min-h-[44px] sm:min-h-[40px] text-xs sm:text-sm font-medium text-emerald-800 bg-white border border-emerald-200 hover:bg-emerald-50 rounded-xl transition-colors whitespace-nowrap"
            >
              Atur Master SKU & Lokasi
            </button>
            {!sampleSeeded && (
              <button
                type="button"
                onClick={onSeedSample}
                disabled={seeding}
                className="flex-1 md:flex-none px-4 py-2.5 min-h-[44px] sm:min-h-[40px] text-xs sm:text-sm font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-xl transition-colors whitespace-nowrap disabled:opacity-60"
              >
                {seeding ? 'Memuat...' : 'Muat Data Contoh'}
              </button>
            )}
          </div>
        </div>
      )}

      {/* KPI Strip: 2 kolom di HP, 4 kolom di PC */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white border border-emerald-200/80 rounded-xl p-4 sm:p-5">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span className="truncate">Total Stok</span>
            <Package className="w-4 h-4 text-emerald-600 shrink-0" />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-xl sm:text-2xl font-bold text-slate-900 font-mono tabular-nums">
              {formatNumberID(totalZak)}
            </span>
            <span className="text-xs sm:text-sm font-medium text-slate-500">zak</span>
          </div>
          <p className="mt-1 text-[11px] sm:text-xs text-slate-500 font-mono tabular-nums">
            {formatNumberID(totalKg)} kg · ~{formatNumberID(totalPalletEstimate, 1)} plt
          </p>
        </div>

        <div className="bg-white border border-emerald-200/80 rounded-xl p-4 sm:p-5">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span className="truncate">SKU & Lot Aktif</span>
            <Layers className="w-4 h-4 text-emerald-600 shrink-0" />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-xl sm:text-2xl font-bold text-slate-900 font-mono tabular-nums">
              {products.length}
            </span>
            <span className="text-xs sm:text-sm font-medium text-slate-500">SKU</span>
          </div>
          <p className="mt-1 text-[11px] sm:text-xs text-slate-500 font-mono tabular-nums">
            {activeBatches.length} lot aktif di gudang
          </p>
        </div>

        <div className="bg-white border border-emerald-200/80 rounded-xl p-4 sm:p-5">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span className="truncate">Denah Lokasi</span>
            <MapPin className="w-4 h-4 text-emerald-600 shrink-0" />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-xl sm:text-2xl font-bold text-slate-900 font-mono tabular-nums">
              {locationCounts.total}
            </span>
            <span className="text-xs sm:text-sm font-medium text-slate-500">slot</span>
          </div>
          <p className="mt-1 text-[11px] sm:text-xs text-slate-600 font-mono tabular-nums">
            {locationCounts.full} penuh · {locationCounts.partial} isi · {locationCounts.empty} kosong
          </p>
        </div>

        <div className="bg-white border border-emerald-200/80 rounded-xl p-4 sm:p-5">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span className="truncate">Pengecekan</span>
            <ClipboardCheck className="w-4 h-4 text-emerald-600 shrink-0" />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-xl sm:text-2xl font-bold text-slate-900 font-mono tabular-nums">
              {inspections.length}
            </span>
            <span className="text-xs sm:text-sm font-medium text-slate-500">rekapan</span>
          </div>
          <p className="mt-1 text-[11px] sm:text-xs text-slate-500">
            {inspections.filter((i) => i.overallStatus !== 'Layak').length} butuh perhatian
          </p>
        </div>
      </div>

      {/* SECTION 1: DENAH LOKASI GUDANG */}
      <section className="bg-white border border-emerald-200/80 rounded-xl overflow-hidden">
        <div className="px-4 sm:px-6 py-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="text-base sm:text-lg font-semibold text-slate-900">
              Denah Lokasi Gudang BMA Semarang
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Klik kotak lokasi untuk melihat detail lot yang tersimpan. Warna mengikuti kapasitas area yang diatur user.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 sm:gap-4">
            {/* Legenda warna jelas (Merah Full, Kuning Tidak Full, Hijau Kosong) */}
            <div className="flex flex-wrap items-center gap-3 text-xs font-medium">
              <span className="inline-flex items-center gap-1.5 text-red-800">
                <span className="w-3.5 h-3.5 rounded bg-red-500 inline-block" aria-hidden="true" />
                Merah: Full
              </span>
              <span className="inline-flex items-center gap-1.5 text-amber-800">
                <span className="w-3.5 h-3.5 rounded bg-amber-400 inline-block" aria-hidden="true" />
                Kuning: Tidak Full
              </span>
              <span className="inline-flex items-center gap-1.5 text-emerald-800">
                <span className="w-3.5 h-3.5 rounded bg-emerald-500 inline-block" aria-hidden="true" />
                Hijau: Kosong
              </span>
            </div>

            <button
              type="button"
              onClick={() => onNavigateStok('master', 'lokasi')}
              className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] text-xs font-medium text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors whitespace-nowrap"
            >
              <Settings2 className="w-3.5 h-3.5" />
              Setting Area & Kapasitas
            </button>
          </div>
        </div>

        {/* Bar Filter Area & Pencarian Cek Lokasi */}
        {locations.length > 0 && (
          <div className="px-4 sm:px-6 py-3 bg-emerald-50/40 border-b border-emerald-100 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-center gap-2 overflow-x-auto pb-1 md:pb-0">
              <span className="text-xs font-medium text-emerald-900/70 shrink-0 mr-1">
                Area:
              </span>
              <button
                type="button"
                onClick={() => setAreaFilter('ALL')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  areaFilter === 'ALL'
                    ? 'bg-emerald-700 text-white'
                    : 'bg-white text-slate-600 border border-emerald-200 hover:text-emerald-900'
                }`}
              >
                Semua ({locations.length})
              </button>
              {areas.map((area) => (
                <button
                  key={area}
                  type="button"
                  onClick={() => setAreaFilter(area)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    areaFilter === area
                      ? 'bg-emerald-700 text-white'
                      : 'bg-white text-slate-600 border border-emerald-200 hover:text-emerald-900'
                  }`}
                >
                  {area}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <div className="relative flex-1 sm:w-56">
                <Search className="w-3.5 h-3.5 text-emerald-600/70 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={locationSearch}
                  onChange={(e) => setLocationSearch(e.target.value)}
                  placeholder="Cek no area / barang..."
                  className="w-full pl-8 pr-7 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                />
                {locationSearch && (
                  <button
                    type="button"
                    onClick={() => setLocationSearch('')}
                    aria-label="Tampilkan semua lokasi"
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <span className="text-[11px] font-mono text-emerald-900/70 whitespace-nowrap tabular-nums">
                {filteredLocations.length === locations.length
                  ? `Semua ${locations.length}`
                  : `${filteredLocations.length}/${locations.length}`}
              </span>
            </div>
          </div>
        )}

        <div className="wms-scroll max-h-[500px] sm:max-h-[560px] overflow-y-auto p-4 sm:p-6">
          {locations.length === 0 ? (
            <div className="text-center py-10">
              <MapPin className="w-8 h-8 text-emerald-300 mx-auto mb-2" />
              <p className="text-sm font-medium text-slate-700">
                Belum ada denah lokasi gudang yang diatur
              </p>
              <p className="text-xs text-slate-500 mt-1 mb-4">
                Tambahkan Area, No Area, dan kapasitas penyimpanan (zak) di menu Master SKU & Lokasi.
              </p>
              <button
                type="button"
                onClick={() => onNavigateStok('master', 'lokasi')}
                className="px-4 py-2 text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors"
              >
                Atur Lokasi Gudang
              </button>
            </div>
          ) : filteredLocations.length === 0 ? (
            <div className="text-center py-8 space-y-2">
              <p className="text-sm text-slate-600">
                Tidak ada lokasi yang cocok dengan filter saat ini.
              </p>
              <button
                type="button"
                onClick={() => {
                  setAreaFilter('ALL');
                  setLocationSearch('');
                }}
                className="px-3.5 py-1.5 text-xs font-medium text-emerald-800 bg-emerald-50 hover:bg-emerald-100 rounded-lg"
              >
                Tampilkan Semua Lokasi ({locations.length})
              </button>
            </div>
          ) : (
            <div className="space-y-6">
              {groupedByArea.map(([areaName, areaSlots]) => (
                <div key={areaName} className="space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <h3 className="text-sm font-semibold text-slate-800">
                      {areaName}
                    </h3>
                    <span className="text-xs text-slate-500 font-mono tabular-nums">
                      {areaSlots.length} slot area
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-3">
                    {areaSlots.map((slot) => {
                      const summary = locationSummaryMap.get(slot.id);
                      const occupiedZak = summary?.totalZak ?? slot.occupiedZak;
                      const isEmpty = occupiedZak <= 0;
                      const isFull = occupiedZak >= slot.capacityZak;

                      // Aturan warna exact: Full = Merah, Tidak Full = Kuning, Kosong = Hijau
                      const colorStyle = isEmpty
                        ? 'bg-emerald-50 border-emerald-400 hover:bg-emerald-100/80 text-emerald-950'
                        : isFull
                        ? 'bg-red-50 border-red-400 hover:bg-red-100/80 text-red-950'
                        : 'bg-amber-50 border-amber-400 hover:bg-amber-100/80 text-amber-950';

                      const statusText = isEmpty
                        ? 'Kosong'
                        : isFull
                        ? 'Full'
                        : 'Terisi';

                      const statusTextColor = isEmpty
                        ? 'text-emerald-700'
                        : isFull
                        ? 'text-red-700'
                        : 'text-amber-700';

                      return (
                        <button
                          key={slot.id}
                          type="button"
                          onClick={() => setSelectedLocationId(slot.id)}
                          className={`text-left p-3.5 rounded-xl border-2 transition-all cursor-pointer flex flex-col justify-between min-h-[118px] ${colorStyle}`}
                        >
                          <div className="flex items-center justify-between gap-2 w-full">
                            <span className="font-mono font-bold text-sm tracking-tight">
                              {slot.areaNo}
                            </span>
                            <span className={`text-[11px] font-semibold ${statusTextColor}`}>
                              {statusText}
                            </span>
                          </div>

                          <div className="my-2">
                            <p className="text-xs font-semibold leading-snug line-clamp-2">
                              {summary?.primaryProductName ?? 'Kosong'}
                            </p>
                          </div>

                          <div className="pt-1.5 border-t border-black/10 flex items-baseline justify-between gap-1 w-full">
                            <span className="font-mono font-bold text-sm tabular-nums">
                              {formatNumberID(occupiedZak)} zak
                            </span>
                            <span className="text-[11px] opacity-75 font-mono tabular-nums">
                              / {formatNumberID(slot.capacityZak)}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* SECTION 2: STOK GUDANG */}
      <section className="bg-white border border-emerald-200/80 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-emerald-100 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Stok Gudang Biji Plastik
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Ringkasan ketersediaan stok seluruh SKU beserta konversi berat (25 kg/zak) dan estimasi pallet.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateStok('master')}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 hover:text-emerald-800 whitespace-nowrap"
          >
            Kelola Stok
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="wms-scroll max-h-[420px] overflow-y-auto overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="sticky top-0 z-10 bg-emerald-50/80 shadow-[inset_0_-1px_0_0_#a7f3d0]">
              <tr className="text-xs font-medium text-slate-600">
                <th className="py-3 px-4">Kode SKU</th>
                <th className="py-3 px-4">Nama Barang & Grade</th>
                <th className="py-3 px-4">Supplier</th>
                <th className="py-3 px-4">Penanganan</th>
                <th className="py-3 px-4 text-right">Stok (Zak)</th>
                <th className="py-3 px-4 text-right">Berat (Kg)</th>
                <th className="py-3 px-4 text-right">Est. Pallet</th>
                <th className="py-3 px-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {products.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-500 text-sm">
                    Belum ada data Master SKU biji plastik.
                  </td>
                </tr>
              ) : (
                products.map((product) => {
                  const weightKg = calculateWeightKg(product.totalStock);
                  const palletEst = calculatePalletEstimate(
                    product.totalStock,
                    product.handlingType
                  );
                  const zakPerPlt = getZakPerPallet(product.handlingType);
                  const isEmptyStock = product.totalStock <= 0;
                  const lotCount = activeBatches.filter(
                    (b) => b.productId === product.id
                  ).length;

                  return (
                    <tr key={product.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-4 font-mono text-xs font-semibold text-slate-900 whitespace-nowrap">
                        {product.sku}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-900">
                          {product.name}
                        </div>
                        <div className="text-xs text-slate-500">
                          {product.grade} · {lotCount} lot aktif
                        </div>
                      </td>
                      <td className="py-3 px-4 text-slate-600 text-xs">
                        {product.supplier}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-700 whitespace-nowrap">
                        {product.handlingType} ({zakPerPlt} zak/plt)
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                        {formatNumberID(product.totalStock)} zak
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-slate-700 tabular-nums whitespace-nowrap">
                        {formatNumberID(weightKg)} kg
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-slate-700 tabular-nums whitespace-nowrap">
                        {formatNumberID(palletEst, 1)} plt
                      </td>
                      <td className="py-3 px-4 text-xs font-medium whitespace-nowrap">
                        {isEmptyStock ? (
                          <span className="inline-flex items-center gap-1 text-red-700">
                            <AlertTriangle className="w-3.5 h-3.5" />
                            Habis
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-emerald-700">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Tersedia
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* SECTION 3: REKAPAN PENGECEKAN HASIL DARI MENU PENGECEKAN */}
      <section className="bg-white border border-emerald-200/80 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-emerald-100 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Rekapan Pengecekan Fasilitas & Alat
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Ringkasan otomatis hasil pengecekan Forklift, Genset, Mesin Wrapp, dan Kelayakan Bangunan.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateMenu('pengecekan')}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 hover:text-emerald-800 whitespace-nowrap"
          >
            Buka Menu Pengecekan
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-emerald-100">
          {latestInspectionByCategory.map(({ category, latest, totalCount }) => {
            const catMeta = INSPECTION_CATEGORY_META[category];
            const CatIcon = catMeta.icon;
            const statusColor = !latest
              ? 'text-slate-500'
              : latest.overallStatus === 'Layak'
              ? 'text-emerald-700'
              : latest.overallStatus === 'Perlu Perawatan'
              ? 'text-amber-700'
              : 'text-red-700';

            return (
              <div key={category} className="p-5 flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-900">
                      {catMeta.label}
                    </span>
                    <CatIcon className="w-4 h-4 text-emerald-700 shrink-0" />
                  </div>

                  {latest ? (
                    <div className="mt-3 space-y-1.5">
                      <div className={`text-sm font-semibold ${statusColor}`}>
                        Status: {latest.overallStatus}
                      </div>
                      <div className="text-xs font-medium text-slate-800">
                        {latest.unitName}
                      </div>
                      <p className="text-xs text-slate-500 line-clamp-2">
                        {latest.summaryNote || 'Tidak ada catatan temuan.'}
                      </p>
                      <div className="text-[11px] text-slate-500 pt-1">
                        Pemeriksa: {latest.inspectorName} · {formatDateTimeID(latest.checkedAt?.toDate?.())}
                      </div>
                    </div>
                  ) : (
                    <p className="mt-3 text-xs text-slate-500">
                      Belum ada riwayat pengecekan untuk kategori ini.
                    </p>
                  )}
                </div>

                <div className="pt-3 border-t border-emerald-100 flex items-center justify-between text-xs">
                  <span className="text-slate-500 font-mono tabular-nums">
                    {totalCount} rekapan
                  </span>
                  <button
                    type="button"
                    onClick={() => onNavigatePengecekan(category)}
                    className="font-medium text-emerald-700 hover:text-emerald-800"
                  >
                    Isi Pengecekan →
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Modal Detail Lokasi saat kotak denah diklik */}
      {selectedLocation && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4"
          onClick={() => setSelectedLocationId(null)}
        >
          <div
            className="bg-white border border-slate-200 rounded-xl max-w-xl w-full overflow-hidden shadow-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Detail Lokasi {selectedLocation.areaNo} — {selectedLocation.area}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
                  {selectedLocation.handlingType ? `${selectedLocation.handlingType} · ` : ''}
                  Terisi {formatNumberID(selectedLocationDetail?.totalZak ?? selectedLocation.occupiedZak)} / {formatNumberID(selectedLocation.capacityZak)} zak ({formatNumberID(calculateWeightKg(selectedLocationDetail?.totalZak ?? selectedLocation.occupiedZak))} kg)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedLocationId(null)}
                className="p-1.5 text-slate-500 hover:text-slate-800 rounded-lg hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4 max-h-[65vh] overflow-y-auto">
              {selectedLocation.notes && (
                <p className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
                  Catatan Area: {selectedLocation.notes}
                </p>
              )}

              {!selectedLocationDetail || selectedLocationDetail.batches.length === 0 ? (
                <div className="text-center py-6">
                  <p className="text-sm text-slate-600">
                    Slot lokasi ini saat ini kosong (0 zak).
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedLocationId(null);
                      onNavigateStok('masuk');
                    }}
                    className="mt-3 px-4 py-2 text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg"
                  >
                    Catat Barang Masuk ke Lokasi Ini
                  </button>
                </div>
              ) : (
                <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg">
                  {selectedLocationDetail.batches.map((b) => (
                    <div key={b.id} className="p-3.5 flex items-center justify-between gap-4">
                      <div>
                        <div className="text-sm font-semibold text-slate-900">
                          {b.productName}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5 font-mono">
                          SKU: {b.sku} · Lot: {b.batchCode} · {b.handlingType}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          Masuk: {formatDateTimeID(b.receivedAt?.toDate?.())} · Supplier: {b.supplier}
                          {b.inboundSource ? ` · ${b.inboundSource}` : ''}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="font-mono font-bold text-sm text-slate-900 tabular-nums">
                          {formatNumberID(b.remainingQty)} zak
                        </div>
                        <div className="text-xs text-slate-500 font-mono tabular-nums">
                          {formatNumberID(calculateWeightKg(b.remainingQty))} kg
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
