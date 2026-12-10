import React, { useMemo, useState } from 'react';
import {
  ClipboardCheck,
  Download,
  FileText,
  History,
  Map as MapIcon,
  Printer,
  Scale,
  Search,
  Truck,
  Wallet,
} from 'lucide-react';
import {
  calculatePalletEstimate,
  calculateWeightKg,
  exportRowsToCsv,
  formatCurrencyIDR,
  formatDateTimeID,
  formatNumberID,
} from '../lib/fifoEngine';
import {
  InspectionRecord,
  LaporanTab,
  PengecekanCategory,
  Product,
  Shipment,
  StockMovement,
  StockOpname,
  TransactionRecord,
  WarehouseLocation,
} from '../types/wms';

interface LaporanViewProps {
  activeTab: LaporanTab;
  onSelectTab: (tab: LaporanTab) => void;
  products: Product[];
  locations: WarehouseLocation[];
  shipments: Shipment[];
  movements: StockMovement[];
  opnames: StockOpname[];
  transactions: TransactionRecord[];
  inspections: InspectionRecord[];
  onInspectShipment: (s: Shipment) => void;
}

const REPORT_TABS: {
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

const CATEGORY_LABELS: Record<PengecekanCategory, string> = {
  FORKLIFT: 'Cek Forklift',
  GENSET: 'Cek Genset',
  MESIN_WRAPP: 'Cek Mesin Wrapp',
  BANGUNAN: 'Cek Kelayakan Bangunan',
};

export const LaporanView: React.FC<LaporanViewProps> = ({
  activeTab,
  onSelectTab,
  products,
  locations,
  shipments,
  movements,
  opnames,
  transactions,
  inspections,
  onInspectShipment,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [dispatchFilter, setDispatchFilter] = useState<'ALL' | 'FIFO' | 'CUSTOM_LOCATION'>('ALL');
  const [inspectionCatFilter, setInspectionCatFilter] = useState<'ALL' | PengecekanCategory>('ALL');
  const [txTypeFilter, setTxTypeFilter] = useState<'ALL' | 'PEMBELIAN' | 'PENJUALAN'>('ALL');
  const [movementTypeFilter, setMovementTypeFilter] = useState<string>('ALL');

  const q = searchTerm.trim().toLowerCase();

  const filteredProducts = useMemo(
    () =>
      products.filter(
        (p) =>
          !q ||
          p.sku.toLowerCase().includes(q) ||
          p.name.toLowerCase().includes(q) ||
          p.grade.toLowerCase().includes(q) ||
          p.supplier.toLowerCase().includes(q)
      ),
    [products, q]
  );

  const filteredLocations = useMemo(
    () =>
      locations.filter(
        (l) =>
          !q ||
          l.area.toLowerCase().includes(q) ||
          l.areaNo.toLowerCase().includes(q)
      ),
    [locations, q]
  );

  const filteredShipments = useMemo(
    () =>
      shipments.filter((s) => {
        if (dispatchFilter !== 'ALL' && s.dispatchMode !== dispatchFilter) return false;
        if (!q) return true;
        return (
          s.shipmentNumber.toLowerCase().includes(q) ||
          s.sku.toLowerCase().includes(q) ||
          s.productName.toLowerCase().includes(q) ||
          s.recipientName.toLowerCase().includes(q) ||
          s.destination.toLowerCase().includes(q)
        );
      }),
    [shipments, dispatchFilter, q]
  );

  const filteredMovements = useMemo(
    () =>
      movements.filter((m) => {
        if (movementTypeFilter !== 'ALL' && m.type !== movementTypeFilter) return false;
        if (!q) return true;
        return (
          m.referenceNo.toLowerCase().includes(q) ||
          m.sku.toLowerCase().includes(q) ||
          m.productName.toLowerCase().includes(q) ||
          m.batchCode.toLowerCase().includes(q)
        );
      }),
    [movements, movementTypeFilter, q]
  );

  const filteredOpnames = useMemo(
    () =>
      opnames.filter(
        (o) =>
          !q ||
          o.opnameNo.toLowerCase().includes(q) ||
          o.sku.toLowerCase().includes(q) ||
          o.batchCode.toLowerCase().includes(q) ||
          o.auditorName.toLowerCase().includes(q)
      ),
    [opnames, q]
  );

  const filteredTransactions = useMemo(
    () =>
      transactions.filter((t) => {
        if (txTypeFilter !== 'ALL' && t.txType !== txTypeFilter) return false;
        if (!q) return true;
        return (
          t.referenceNo.toLowerCase().includes(q) ||
          t.counterparty.toLowerCase().includes(q) ||
          t.description.toLowerCase().includes(q)
        );
      }),
    [transactions, txTypeFilter, q]
  );

  const filteredInspections = useMemo(
    () =>
      inspections.filter((i) => {
        if (inspectionCatFilter !== 'ALL' && i.category !== inspectionCatFilter)
          return false;
        if (!q) return true;
        return (
          i.unitName.toLowerCase().includes(q) ||
          i.inspectorName.toLowerCase().includes(q) ||
          i.summaryNote.toLowerCase().includes(q)
        );
      }),
    [inspections, inspectionCatFilter, q]
  );

  const handleExportCsv = () => {
    const dateStamp = new Date().toISOString().slice(0, 10);
    if (activeTab === 'stok_denah') {
      exportRowsToCsv(
        `laporan-stok-bma-${dateStamp}.csv`,
        ['SKU', 'Nama Barang', 'Grade', 'Supplier', 'Jenis', 'Stok (Zak)', 'Berat (Kg)', 'Est. Pallet'],
        filteredProducts.map((p) => [
          p.sku,
          p.name,
          p.grade,
          p.supplier,
          p.handlingType,
          p.totalStock,
          calculateWeightKg(p.totalStock),
          calculatePalletEstimate(p.totalStock, p.handlingType).toFixed(2),
        ])
      );
    } else if (activeTab === 'pengiriman') {
      exportRowsToCsv(
        `laporan-pengiriman-bma-${dateStamp}.csv`,
        ['No Surat Jalan', 'Tanggal', 'SKU', 'Nama Barang', 'Metode', 'Lokasi Khusus', 'Penerima', 'Tujuan', 'Jumlah (Zak)', 'Berat (Kg)', 'Nilai Pokok', 'Lot Terpotong', 'Status'],
        filteredShipments.map((s) => [
          s.shipmentNumber,
          formatDateTimeID(s.shippedAt?.toDate?.()),
          s.sku,
          s.productName,
          s.dispatchMode === 'CUSTOM_LOCATION' ? 'Request Lokasi Khusus' : 'FIFO Otomatis',
          s.requestedLocation || '-',
          s.recipientName,
          s.destination,
          s.totalQty,
          s.totalWeightKg,
          s.totalValue,
          s.fifoAllocations.map((a) => `${a.batchCode} (${a.rackLocation}: ${a.deductedQty} zak)`).join('; '),
          s.status,
        ])
      );
    } else if (activeTab === 'kartu_stok') {
      exportRowsToCsv(
        `laporan-kartu-stok-bma-${dateStamp}.csv`,
        ['Waktu', 'Jenis Mutasi', 'No Referensi', 'SKU', 'Nama Barang', 'Nomor Lot', 'No Area', 'Mutasi (Zak)', 'Berat (Kg)', 'Saldo Akhir (Zak)', 'Keterangan'],
        filteredMovements.map((m) => [
          formatDateTimeID(m.createdAt?.toDate?.()),
          m.type,
          m.referenceNo,
          m.sku,
          m.productName,
          m.batchCode,
          m.rackLocation,
          m.qty,
          calculateWeightKg(m.qty),
          m.balanceAfter,
          m.note,
        ])
      );
    } else if (activeTab === 'opname') {
      exportRowsToCsv(
        `laporan-stok-opname-bma-${dateStamp}.csv`,
        ['Waktu', 'No Opname', 'SKU', 'Nama Barang', 'Nomor Lot', 'No Area', 'Stok Sistem', 'Stok Fisik', 'Selisih (Zak)', 'Petugas', 'Alasan'],
        filteredOpnames.map((o) => [
          formatDateTimeID(o.createdAt?.toDate?.()),
          o.opnameNo,
          o.sku,
          o.productName,
          o.batchCode,
          o.rackLocation,
          o.systemQty,
          o.physicalQty,
          o.varianceQty,
          o.auditorName,
          o.reason,
        ])
      );
    } else if (activeTab === 'transaksi') {
      exportRowsToCsv(
        `laporan-transaksi-pembayaran-bma-${dateStamp}.csv`,
        ['Tanggal', 'Jenis', 'No Referensi', 'Pihak Terkait', 'Keterangan', 'Qty (Zak)', 'Total Tagihan', 'Terbayar', 'Sisa', 'Status', 'Metode', 'Jatuh Tempo'],
        filteredTransactions.map((t) => [
          formatDateTimeID(t.txDate?.toDate?.()),
          t.txType,
          t.referenceNo,
          t.counterparty,
          t.description,
          t.totalQtyZak,
          t.totalAmount,
          t.paidAmount,
          Math.max(0, t.totalAmount - t.paidAmount),
          t.paymentStatus,
          t.paymentMethod,
          t.dueDate || '-',
        ])
      );
    } else if (activeTab === 'pengecekan') {
      exportRowsToCsv(
        `laporan-pengecekan-bma-${dateStamp}.csv`,
        ['Tanggal', 'Kategori', 'Unit / Area', 'Pemeriksa', 'Status Kelayakan', 'Catatan Temuan'],
        filteredInspections.map((i) => [
          formatDateTimeID(i.checkedAt?.toDate?.()),
          CATEGORY_LABELS[i.category],
          i.unitName,
          i.inspectorName,
          i.overallStatus,
          i.summaryNote,
        ])
      );
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 no-print">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Laporan Operasional Terpisah Per Kriteria
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Pilih kategori laporan untuk melihat rincian data, mengunduh CSV, atau mencetak dokumen.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-emerald-800 bg-white hover:bg-emerald-50 border border-emerald-200 rounded-lg transition-colors whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap"
          >
            <Printer className="w-4 h-4" />
            Cetak Laporan
          </button>
        </div>
      </div>

      {/* Submenu Kriteria Laporan: Grid 2 kolom di HP, Bar horizontal rapi di tablet/PC */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:flex lg:flex-wrap items-center gap-2 no-print">
        {REPORT_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                onSelectTab(tab.id);
                setSearchTerm('');
              }}
              className={`inline-flex items-center justify-center sm:justify-start gap-2 px-3.5 py-2.5 min-h-[44px] lg:min-h-[40px] text-xs sm:text-sm font-medium rounded-xl border transition-colors whitespace-nowrap ${
                active
                  ? 'bg-emerald-700 text-white border-emerald-700 shadow-xs'
                  : 'bg-white text-slate-700 border-emerald-200/80 hover:bg-emerald-50 hover:text-emerald-950'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Filter Bar */}
      <div className="bg-white border border-emerald-200/80 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 no-print">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-emerald-600/70 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Cari nomor referensi, SKU, lot, nama barang, atau petugas..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
          />
        </div>

        {activeTab === 'pengiriman' && (
          <div className="flex items-center gap-1 p-1 bg-emerald-50 border border-emerald-200/60 rounded-lg">
            {[
              { id: 'ALL', label: 'Semua Metode' },
              { id: 'FIFO', label: 'FIFO Otomatis' },
              { id: 'CUSTOM_LOCATION', label: 'Lokasi Khusus' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() =>
                  setDispatchFilter(opt.id as 'ALL' | 'FIFO' | 'CUSTOM_LOCATION')
                }
                className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap ${
                  dispatchFilter === opt.id
                    ? 'bg-white text-emerald-900 shadow-xs'
                    : 'text-slate-600 hover:text-emerald-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        )}

        {activeTab === 'kartu_stok' && (
          <select
            value={movementTypeFilter}
            onChange={(e) => setMovementTypeFilter(e.target.value)}
            className="px-3 py-2 text-xs font-medium border border-slate-200 rounded-lg bg-white"
          >
            <option value="ALL">Semua Jenis Mutasi</option>
            <option value="INBOUND">Barang Masuk</option>
            <option value="OUTBOUND_FIFO">Keluar FIFO</option>
            <option value="OUTBOUND_CUSTOM">Keluar Lokasi Khusus</option>
            <option value="OPNAME">Stok Opname</option>
          </select>
        )}

        {activeTab === 'transaksi' && (
          <div className="flex items-center gap-1 p-1 bg-emerald-50 border border-emerald-200/60 rounded-lg">
            {[
              { id: 'ALL', label: 'Semua' },
              { id: 'PENJUALAN', label: 'Penjualan' },
              { id: 'PEMBELIAN', label: 'Pembelian' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() =>
                  setTxTypeFilter(opt.id as 'ALL' | 'PEMBELIAN' | 'PENJUALAN')
                }
                className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap ${
                  txTypeFilter === opt.id
                    ? 'bg-white text-emerald-900 shadow-xs'
                    : 'text-slate-600 hover:text-emerald-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        )}

        {activeTab === 'pengecekan' && (
          <select
            value={inspectionCatFilter}
            onChange={(e) =>
              setInspectionCatFilter(e.target.value as 'ALL' | PengecekanCategory)
            }
            className="px-3 py-2 text-xs font-medium border border-slate-200 rounded-lg bg-white"
          >
            <option value="ALL">Semua Kategori Pengecekan</option>
            <option value="FORKLIFT">Cek Forklift</option>
            <option value="GENSET">Cek Genset</option>
            <option value="MESIN_WRAPP">Cek Mesin Wrapp</option>
            <option value="BANGUNAN">Cek Kelayakan Bangunan</option>
          </select>
        )}
      </div>

      {/* KONTEN LAPORAN PER KRITERIA */}
      <div className="bg-white border border-emerald-200/80 rounded-xl overflow-hidden print-container">
        {/* 1. Laporan Stok & Denah Lokasi */}
        {activeTab === 'stok_denah' && (
          <div className="divide-y divide-slate-200">
            <div className="p-6">
              <h2 className="text-base font-semibold text-slate-900 mb-3">
                A. Laporan Stok Biji Plastik Per SKU
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs sm:text-sm">
                  <thead>
                    <tr className="bg-emerald-50/70 border-b border-emerald-200/80 text-xs font-medium text-emerald-950/80">
                      <th className="py-3 px-3">Kode SKU</th>
                      <th className="py-3 px-3">Nama Barang</th>
                      <th className="py-3 px-3">Grade</th>
                      <th className="py-3 px-3">Supplier</th>
                      <th className="py-3 px-3">Curah/Pallet</th>
                      <th className="py-3 px-3 text-right">Stok (Zak)</th>
                      <th className="py-3 px-3 text-right">Berat (Kg)</th>
                      <th className="py-3 px-3 text-right">Est. Pallet</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {filteredProducts.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="py-8 text-center text-slate-500">
                          Tidak ada data SKU.
                        </td>
                      </tr>
                    ) : (
                      filteredProducts.map((p) => (
                        <tr key={p.id}>
                          <td className="py-2.5 px-3 font-mono font-semibold text-slate-900">
                            {p.sku}
                          </td>
                          <td className="py-2.5 px-3 font-medium text-slate-900">
                            {p.name}
                          </td>
                          <td className="py-2.5 px-3 text-slate-600">{p.grade}</td>
                          <td className="py-2.5 px-3 text-slate-600">{p.supplier}</td>
                          <td className="py-2.5 px-3 text-slate-700">{p.handlingType}</td>
                          <td className="py-2.5 px-3 text-right font-mono font-semibold tabular-nums">
                            {formatNumberID(p.totalStock)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                            {formatNumberID(calculateWeightKg(p.totalStock))}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                            {formatNumberID(calculatePalletEstimate(p.totalStock, p.handlingType), 1)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="p-4 sm:p-6">
              <div className="flex items-center justify-between gap-2 mb-3">
                <h2 className="text-base font-semibold text-slate-900">
                  B. Laporan Okupansi Denah Lokasi Gudang
                </h2>
                <span className="text-xs font-mono text-slate-600 tabular-nums shrink-0">
                  {filteredLocations.length === locations.length
                    ? `Semua ${locations.length} lokasi`
                    : `${filteredLocations.length} / ${locations.length} lokasi`}
                </span>
              </div>
              <div className="wms-scroll max-h-[460px] overflow-y-auto overflow-x-auto border border-slate-200 rounded-lg">
                <table className="w-full text-left border-collapse text-xs sm:text-sm">
                  <thead className="sticky top-0 z-10 bg-emerald-50/90 shadow-[inset_0_-1px_0_0_#a7f3d0]">
                    <tr className="text-xs font-medium text-emerald-950/80">
                      <th className="py-3 px-3 whitespace-nowrap">Kode Lokasi</th>
                      <th className="py-3 px-3 whitespace-nowrap">Zona</th>
                      <th className="py-3 px-3 whitespace-nowrap">Jenis</th>
                      <th className="py-3 px-3 text-right whitespace-nowrap">Terisi (Zak)</th>
                      <th className="py-3 px-3 text-right whitespace-nowrap">Kapasitas Maks. (Zak)</th>
                      <th className="py-3 px-3 text-right whitespace-nowrap">Berat Terisi (Kg)</th>
                      <th className="py-3 px-3 whitespace-nowrap">Status Denah</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {filteredLocations.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-8 text-center text-slate-500">
                          Tidak ada data lokasi.
                        </td>
                      </tr>
                    ) : (
                      filteredLocations.map((loc) => {
                        const statusLabel =
                          loc.occupiedZak <= 0
                            ? 'Hijau (Kosong)'
                            : loc.occupiedZak >= loc.capacityZak
                            ? 'Merah (Full)'
                            : 'Kuning (Tidak Full)';
                        const statusCls =
                          loc.occupiedZak <= 0
                            ? 'text-emerald-700'
                            : loc.occupiedZak >= loc.capacityZak
                            ? 'text-red-700'
                            : 'text-amber-700';

                        return (
                          <tr key={loc.id}>
                            <td className="py-2.5 px-3 font-mono font-semibold text-slate-900">
                              {loc.areaNo}
                            </td>
                            <td className="py-2.5 px-3 text-slate-800">{loc.area}</td>
                            <td className="py-2.5 px-3 text-slate-700">
                              {loc.handlingType ?? '-'}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                              {formatNumberID(loc.occupiedZak)}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                              {formatNumberID(loc.capacityZak)}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                              {formatNumberID(calculateWeightKg(loc.occupiedZak))}
                            </td>
                            <td className={`py-2.5 px-3 font-semibold ${statusCls}`}>
                              {statusLabel}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* 2. Laporan Pengiriman Otomatis */}
        {activeTab === 'pengiriman' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="bg-emerald-50/70 border-b border-emerald-200/80 text-xs font-medium text-emerald-950/80">
                  <th className="py-3 px-4">No Surat Jalan</th>
                  <th className="py-3 px-4">Tanggal</th>
                  <th className="py-3 px-4">Barang (SKU)</th>
                  <th className="py-3 px-4">Metode</th>
                  <th className="py-3 px-4">Penerima & Tujuan</th>
                  <th className="py-3 px-4 text-right">Qty (Zak / Kg)</th>
                  <th className="py-3 px-4">Rincian Lot & Area</th>
                  <th className="py-3 px-4 text-right no-print">Dokumen</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredShipments.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-slate-500">
                      Belum ada laporan pengiriman tercatat.
                    </td>
                  </tr>
                ) : (
                  filteredShipments.map((s) => (
                    <tr key={s.id} className="hover:bg-emerald-50/40">
                      <td className="py-3 px-4 font-mono text-xs font-semibold text-slate-900 whitespace-nowrap">
                        {s.shipmentNumber}
                        <div className="text-[11px] font-sans font-normal text-slate-500">
                          Status: {s.status}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                        {formatDateTimeID(s.shippedAt?.toDate?.())}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-900">{s.productName}</div>
                        <div className="text-xs font-mono text-slate-500">{s.sku}</div>
                      </td>
                      <td className="py-3 px-4 text-xs">
                        {s.dispatchMode === 'CUSTOM_LOCATION' ? (
                          <span className="font-medium text-amber-700">
                            Lokasi Khusus ({s.requestedLocation})
                          </span>
                        ) : (
                          <span className="font-medium text-emerald-700">FIFO Otomatis</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs">
                        <div className="font-medium text-slate-800">{s.recipientName}</div>
                        <div className="text-slate-500">{s.destination}</div>
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                        <div className="font-semibold text-slate-900">
                          {formatNumberID(s.totalQty)} zak
                        </div>
                        <div className="text-xs text-slate-500">
                          {formatNumberID(s.totalWeightKg)} kg
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs font-mono text-slate-600">
                        {s.fifoAllocations
                          .map((a) => `${a.batchCode} [${a.rackLocation}]: ${a.deductedQty} zak`)
                          .join(' · ')}
                      </td>
                      <td className="py-3 px-4 text-right no-print">
                        <button
                          type="button"
                          onClick={() => onInspectShipment(s)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:text-emerald-800 whitespace-nowrap"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          Surat Jalan
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* 3. Laporan Kartu Stok */}
        {activeTab === 'kartu_stok' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="bg-emerald-50/70 border-b border-emerald-200/80 text-xs font-medium text-emerald-950/80">
                  <th className="py-3 px-4">Waktu</th>
                  <th className="py-3 px-4">Jenis</th>
                  <th className="py-3 px-4">No Ref</th>
                  <th className="py-3 px-4">Barang & Lot</th>
                  <th className="py-3 px-4">No Area</th>
                  <th className="py-3 px-4 text-right">Mutasi (Zak)</th>
                  <th className="py-3 px-4 text-right">Saldo (Zak)</th>
                  <th className="py-3 px-4">Keterangan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredMovements.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-slate-500">
                      Belum ada mutasi kartu stok.
                    </td>
                  </tr>
                ) : (
                  filteredMovements.map((m) => (
                    <tr key={m.id}>
                      <td className="py-2.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                        {formatDateTimeID(m.createdAt?.toDate?.())}
                      </td>
                      <td className="py-2.5 px-4 text-xs font-semibold whitespace-nowrap">
                        {m.type === 'INBOUND'
                          ? 'Masuk'
                          : m.type === 'OUTBOUND_FIFO'
                          ? 'Keluar FIFO'
                          : m.type === 'OUTBOUND_CUSTOM'
                          ? 'Keluar Khusus'
                          : 'Opname'}
                      </td>
                      <td className="py-2.5 px-4 font-mono text-xs text-slate-800 whitespace-nowrap">
                        {m.referenceNo}
                      </td>
                      <td className="py-2.5 px-4">
                        <div className="font-medium text-slate-900">{m.productName}</div>
                        <div className="text-xs font-mono text-slate-500">
                          {m.sku} · Lot {m.batchCode}
                        </div>
                      </td>
                      <td className="py-2.5 px-4 font-mono text-xs text-slate-700">
                        {m.rackLocation}
                      </td>
                      <td
                        className={`py-2.5 px-4 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${
                          m.qty >= 0 ? 'text-emerald-700' : 'text-red-700'
                        }`}
                      >
                        {m.qty > 0 ? `+${formatNumberID(m.qty)}` : formatNumberID(m.qty)} zak
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                        {formatNumberID(m.balanceAfter)} zak
                      </td>
                      <td className="py-2.5 px-4 text-xs text-slate-600">{m.note}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* 4. Laporan Stok Opname */}
        {activeTab === 'opname' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="bg-emerald-50/70 border-b border-emerald-200/80 text-xs font-medium text-emerald-950/80">
                  <th className="py-3 px-4">Waktu</th>
                  <th className="py-3 px-4">No Opname</th>
                  <th className="py-3 px-4">Barang & Lot</th>
                  <th className="py-3 px-4">No Area</th>
                  <th className="py-3 px-4 text-right">Sistem</th>
                  <th className="py-3 px-4 text-right">Fisik</th>
                  <th className="py-3 px-4 text-right">Selisih</th>
                  <th className="py-3 px-4">Petugas & Alasan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredOpnames.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-slate-500">
                      Belum ada riwayat stok opname.
                    </td>
                  </tr>
                ) : (
                  filteredOpnames.map((o) => (
                    <tr key={o.id}>
                      <td className="py-2.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                        {formatDateTimeID(o.createdAt?.toDate?.())}
                      </td>
                      <td className="py-2.5 px-4 font-mono text-xs font-semibold text-slate-900">
                        {o.opnameNo}
                      </td>
                      <td className="py-2.5 px-4">
                        <div className="font-medium text-slate-900">{o.productName}</div>
                        <div className="text-xs font-mono text-slate-500">
                          {o.sku} · Lot {o.batchCode}
                        </div>
                      </td>
                      <td className="py-2.5 px-4 font-mono text-xs">{o.rackLocation}</td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                        {formatNumberID(o.systemQty)} zak
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                        {formatNumberID(o.physicalQty)} zak
                      </td>
                      <td
                        className={`py-2.5 px-4 text-right font-mono font-semibold tabular-nums ${
                          o.varianceQty === 0
                            ? 'text-slate-600'
                            : o.varianceQty > 0
                            ? 'text-emerald-700'
                            : 'text-red-700'
                        }`}
                      >
                        {o.varianceQty > 0 ? `+${o.varianceQty}` : o.varianceQty} zak
                      </td>
                      <td className="py-2.5 px-4 text-xs text-slate-600">
                        <div className="font-medium text-slate-800">{o.auditorName}</div>
                        <div>{o.reason}</div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* 5. Laporan Transaksi & Pembayaran */}
        {activeTab === 'transaksi' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="bg-emerald-50/70 border-b border-emerald-200/80 text-xs font-medium text-emerald-950/80">
                  <th className="py-3 px-4">Tanggal</th>
                  <th className="py-3 px-4">Jenis</th>
                  <th className="py-3 px-4">No Ref</th>
                  <th className="py-3 px-4">Pihak Terkait</th>
                  <th className="py-3 px-4 text-right">Total Tagihan</th>
                  <th className="py-3 px-4 text-right">Terbayar</th>
                  <th className="py-3 px-4 text-right">Sisa</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredTransactions.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-slate-500">
                      Belum ada transaksi tercatat.
                    </td>
                  </tr>
                ) : (
                  filteredTransactions.map((t) => {
                    const sisa = Math.max(0, t.totalAmount - t.paidAmount);
                    return (
                      <tr key={t.id}>
                        <td className="py-2.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                          {formatDateTimeID(t.txDate?.toDate?.())}
                        </td>
                        <td className="py-2.5 px-4 text-xs font-semibold">
                          {t.txType === 'PENJUALAN' ? 'Penjualan' : 'Pembelian'}
                        </td>
                        <td className="py-2.5 px-4 font-mono text-xs text-slate-900">
                          {t.referenceNo}
                        </td>
                        <td className="py-2.5 px-4 text-xs">
                          <div className="font-medium text-slate-900">{t.counterparty}</div>
                          <div className="text-slate-500">{t.description}</div>
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                          {formatCurrencyIDR(t.totalAmount)}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums text-emerald-700">
                          {formatCurrencyIDR(t.paidAmount)}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums text-red-700">
                          {formatCurrencyIDR(sisa)}
                        </td>
                        <td className="py-2.5 px-4 text-xs font-semibold">
                          {t.paymentStatus} · {t.paymentMethod}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* 6. Laporan Pengecekan Operasional */}
        {activeTab === 'pengecekan' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="bg-emerald-50/70 border-b border-emerald-200/80 text-xs font-medium text-emerald-950/80">
                  <th className="py-3 px-4">Waktu Pengecekan</th>
                  <th className="py-3 px-4">Kategori</th>
                  <th className="py-3 px-4">Unit / Area</th>
                  <th className="py-3 px-4">Pemeriksa</th>
                  <th className="py-3 px-4">Status Kelayakan</th>
                  <th className="py-3 px-4">Temuan & Catatan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredInspections.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-slate-500">
                      Belum ada laporan pengecekan operasional.
                    </td>
                  </tr>
                ) : (
                  filteredInspections.map((i) => {
                    const cls =
                      i.overallStatus === 'Layak'
                        ? 'text-emerald-700'
                        : i.overallStatus === 'Perlu Perawatan'
                        ? 'text-amber-700'
                        : 'text-red-700';
                    return (
                      <tr key={i.id}>
                        <td className="py-2.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                          {formatDateTimeID(i.checkedAt?.toDate?.())}
                        </td>
                        <td className="py-2.5 px-4 text-xs font-medium text-slate-800 whitespace-nowrap">
                          {CATEGORY_LABELS[i.category]}
                        </td>
                        <td className="py-2.5 px-4 font-medium text-slate-900">
                          {i.unitName}
                        </td>
                        <td className="py-2.5 px-4 text-xs text-slate-700">
                          {i.inspectorName}
                        </td>
                        <td className={`py-2.5 px-4 text-xs font-semibold ${cls}`}>
                          {i.overallStatus}
                        </td>
                        <td className="py-2.5 px-4 text-xs text-slate-600">
                          {i.summaryNote || '-'}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
