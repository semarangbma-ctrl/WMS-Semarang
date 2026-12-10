import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  ClipboardList,
  Forklift,
  Plus,
  RefreshCw,
  Zap,
} from 'lucide-react';
import { formatDateTimeID } from '../lib/fifoEngine';
import { createInspection } from '../services/wmsService';
import {
  ChecklistCondition,
  InspectionChecklistItem,
  InspectionOverallStatus,
  InspectionRecord,
  PengecekanCategory,
} from '../types/wms';

interface PengecekanViewProps {
  ownerId: string;
  inspections: InspectionRecord[];
  activeCategory: PengecekanCategory;
  onSelectCategory: (cat: PengecekanCategory) => void;
}

const SUB_MENUS: {
  id: PengecekanCategory;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  defaultUnitPlaceholder: string;
  checklistTemplates: string[];
}[] = [
  {
    id: 'FORKLIFT',
    label: 'Cek Forklift',
    icon: Forklift,
    defaultUnitPlaceholder: 'Contoh: Forklift Toyota 2.5T #01',
    checklistTemplates: [
      'Rem & Pedal Kopling',
      'Garpu (Fork) & Mast Hidrolik',
      'Ban & Tekanan Angin',
      'Oli Hidrolik & Mesin',
      'Baterai / Bahan Bakar Solar',
      'Klakson, Lampu & Sirine Mundur',
      'Kebersihan & Kondisi Bodi Unit',
    ],
  },
  {
    id: 'GENSET',
    label: 'Cek Genset',
    icon: Zap,
    defaultUnitPlaceholder: 'Contoh: Genset Perkins 100 kVA',
    checklistTemplates: [
      'Level Bahan Bakar Solar',
      'Oli Mesin & Filter Oli',
      'Air Radiator & Sistem Pendingin',
      'Tegangan Aki Starter',
      'Uji Nyala Tanpa Beban (Warm Up)',
      'Panel Indikator, Voltase & MCB',
      'Kebersihan Ruang Genset & Sirkulasi',
    ],
  },
  {
    id: 'MESIN_WRAPP',
    label: 'Cek Mesin Wrapp',
    icon: RefreshCw,
    defaultUnitPlaceholder: 'Contoh: Mesin Wrapping Pallet Line 1',
    checklistTemplates: [
      'Putaran Meja Turntable',
      'Sensor Ketinggian Pallet',
      'Roller & Tarikan Stretch Film',
      'Panel Kontrol & Tombol Emergency',
      'Kondisi Kabel & Motor Penggerak',
      'Kebersihan Area Wrapping',
    ],
  },
  {
    id: 'BANGUNAN',
    label: 'Cek Kelayakan Bangunan',
    icon: Building2,
    defaultUnitPlaceholder: 'Contoh: Gudang Utama BMA Semarang Blok A-B',
    checklistTemplates: [
      'Atap & Talang (Bebas Kebocoran)',
      'Lantai Gudang & Marka Garis Area',
      'Penerangan Lampu Area Penyimpanan',
      'Ventilasi & Sirkulasi Udara',
      'APAR & Jalur Evakuasi',
      'Pintu Loading Dock & Keamanan Gudang',
    ],
  },
];

export const PengecekanView: React.FC<PengecekanViewProps> = ({
  ownerId,
  inspections,
  activeCategory,
  onSelectCategory,
}) => {
  const currentConfig = useMemo(
    () => SUB_MENUS.find((s) => s.id === activeCategory) ?? SUB_MENUS[0],
    [activeCategory]
  );

  const [unitName, setUnitName] = useState('');
  const [inspectorName, setInspectorName] = useState('');
  const [overallStatus, setOverallStatus] =
    useState<InspectionOverallStatus>('Layak');
  const [checklist, setChecklist] = useState<InspectionChecklistItem[]>([]);
  const [summaryNote, setSummaryNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    setChecklist(
      currentConfig.checklistTemplates.map((item) => ({
        item,
        condition: 'Baik',
        note: '',
      }))
    );
    setUnitName('');
    setOverallStatus('Layak');
    setSummaryNote('');
    setErrorMsg(null);
    setSuccessMsg(null);
  }, [currentConfig]);

  const categoryHistory = useMemo(
    () => inspections.filter((i) => i.category === activeCategory),
    [inspections, activeCategory]
  );

  const handleConditionChange = (index: number, condition: ChecklistCondition) => {
    setChecklist((prev) => {
      const next = prev.map((row, idx) =>
        idx === index ? { ...row, condition } : row
      );
      const hasBroken = next.some((r) => r.condition === 'Bermasalah');
      const hasWarning = next.some((r) => r.condition === 'Cukup');
      if (hasBroken) {
        setOverallStatus('Perlu Perawatan');
      } else if (hasWarning) {
        setOverallStatus('Perlu Perawatan');
      } else {
        setOverallStatus('Layak');
      }
      return next;
    });
  };

  const handleNoteChange = (index: number, note: string) => {
    setChecklist((prev) =>
      prev.map((row, idx) => (idx === index ? { ...row, note } : row))
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!unitName.trim() || !inspectorName.trim()) {
      setErrorMsg('Nama unit/area dan nama petugas pemeriksa wajib diisi.');
      return;
    }

    setSubmitting(true);
    try {
      await createInspection({
        ownerId,
        category: activeCategory,
        unitName,
        inspectorName,
        overallStatus,
        checklist,
        summaryNote,
        checkedAt: new Date(),
      });
      setSuccessMsg(
        `Hasil ${currentConfig.label} berhasil disimpan dan otomatis masuk ke Rekapan Pengecekan di Ringkasan & Laporan.`
      );
      setUnitName('');
      setSummaryNote('');
      setChecklist(
        currentConfig.checklistTemplates.map((item) => ({
          item,
          condition: 'Baik',
          note: '',
        }))
      );
      setOverallStatus('Layak');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal menyimpan hasil pengecekan.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Pengecekan Operasional & Fasilitas
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Hasil pengecekan langsung tercatat ke Rekapan Pengecekan di menu Ringkasan dan Laporan.
          </p>
        </div>
      </div>

      {/* Submenu Pengecekan: 2 kolom di HP agar mudah disentuh, 4 kolom/bar rapi di PC */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
        {SUB_MENUS.map((sub) => {
          const Icon = sub.icon;
          const isActive = sub.id === activeCategory;
          return (
            <button
              key={sub.id}
              type="button"
              onClick={() => onSelectCategory(sub.id)}
              className={`inline-flex items-center justify-center sm:justify-start gap-2 px-3.5 py-2.5 min-h-[44px] lg:min-h-[40px] text-xs sm:text-sm font-medium rounded-xl border transition-colors whitespace-nowrap ${
                isActive
                  ? 'bg-emerald-700 text-white border-emerald-700 shadow-xs'
                  : 'bg-white text-slate-700 border-emerald-200/80 hover:bg-emerald-50 hover:text-emerald-950'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{sub.label}</span>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Form Pengecekan */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 bg-white border border-emerald-200/80 rounded-xl overflow-hidden"
        >
          <div className="px-6 py-4 border-b border-emerald-100 bg-emerald-50/40 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Form {currentConfig.label}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Isi kondisi setiap komponen pemeriksaan secara berkala.
              </p>
            </div>
            <ClipboardList className="w-5 h-5 text-emerald-700" />
          </div>

          <div className="p-6 space-y-5">
            {errorMsg && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}
            {successMsg && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-800 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{successMsg}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Nama Unit / Area Gudang
                </label>
                <input
                  type="text"
                  value={unitName}
                  onChange={(e) => setUnitName(e.target.value)}
                  placeholder={currentConfig.defaultUnitPlaceholder}
                  required
                  maxLength={80}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Nama Pemeriksa
                </label>
                <input
                  type="text"
                  value={inspectorName}
                  onChange={(e) => setInspectorName(e.target.value)}
                  placeholder="Nama petugas"
                  required
                  maxLength={80}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                />
              </div>
            </div>

            {/* Checklist Items */}
            <div className="space-y-2">
              <label className="block text-xs font-medium text-slate-700">
                Daftar Pemeriksaan
              </label>
              <div className="border border-slate-200 rounded-lg divide-y divide-slate-200">
                {checklist.map((row, idx) => (
                  <div
                    key={row.item}
                    className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium text-slate-800">
                        {idx + 1}. {row.item}
                      </div>
                      <input
                        type="text"
                        value={row.note}
                        onChange={(e) => handleNoteChange(idx, e.target.value)}
                        placeholder="Catatan singkat (opsional)"
                        maxLength={150}
                        className="mt-1.5 w-full px-2.5 py-1 text-xs border border-slate-200 rounded focus:outline-none focus:border-emerald-600"
                      />
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {(['Baik', 'Cukup', 'Bermasalah'] as ChecklistCondition[]).map(
                        (cond) => {
                          const selected = row.condition === cond;
                          const activeColor =
                            cond === 'Baik'
                              ? 'bg-emerald-600 text-white border-emerald-600'
                              : cond === 'Cukup'
                              ? 'bg-amber-500 text-white border-amber-500'
                              : 'bg-red-600 text-white border-red-600';
                          return (
                            <button
                              key={cond}
                              type="button"
                              onClick={() => handleConditionChange(idx, cond)}
                              className={`px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
                                selected
                                  ? activeColor
                                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                              }`}
                            >
                              {cond}
                            </button>
                          );
                        }
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Kesimpulan & Catatan */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Kesimpulan Kelayakan
                </label>
                <select
                  value={overallStatus}
                  onChange={(e) =>
                    setOverallStatus(e.target.value as InspectionOverallStatus)
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                >
                  <option value="Layak">Layak</option>
                  <option value="Perlu Perawatan">Perlu Perawatan</option>
                  <option value="Rusak">Rusak</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Catatan Temuan / Tindak Lanjut
                </label>
                <input
                  type="text"
                  value={summaryNote}
                  onChange={(e) => setSummaryNote(e.target.value)}
                  placeholder="Catatan tambahan hasil inspeksi..."
                  maxLength={300}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                />
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors disabled:opacity-60"
              >
                <Plus className="w-4 h-4" />
                {submitting ? 'Menyimpan...' : `Simpan Hasil ${currentConfig.label}`}
              </button>
            </div>
          </div>
        </form>

        {/* Riwayat Pengecekan Kategori Aktif */}
        <div className="lg:col-span-5 bg-white border border-emerald-200/80 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-emerald-100 bg-emerald-50/40 flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">
              Riwayat {currentConfig.label}
            </h2>
            <span className="text-xs text-emerald-800 font-mono tabular-nums">
              {categoryHistory.length} data
            </span>
          </div>

          <div className="divide-y divide-slate-200 max-h-[680px] overflow-y-auto">
            {categoryHistory.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                Belum ada riwayat untuk {currentConfig.label}.
              </div>
            ) : (
              categoryHistory.map((item) => {
                const statusColor =
                  item.overallStatus === 'Layak'
                    ? 'text-emerald-700'
                    : item.overallStatus === 'Perlu Perawatan'
                    ? 'text-amber-700'
                    : 'text-red-700';
                const problemItems = item.checklist.filter(
                  (c) => c.condition !== 'Baik'
                );

                return (
                  <div key={item.id} className="p-4 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-semibold text-slate-900">
                          {item.unitName}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          Pemeriksa: {item.inspectorName} · {formatDateTimeID(item.checkedAt?.toDate?.())}
                        </div>
                      </div>
                      <span className={`text-xs font-semibold shrink-0 ${statusColor}`}>
                        {item.overallStatus}
                      </span>
                    </div>

                    {item.summaryNote && (
                      <p className="text-xs text-slate-600">{item.summaryNote}</p>
                    )}

                    {problemItems.length > 0 && (
                      <div className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
                        Temuan: {problemItems.map((p) => `${p.item} (${p.condition})`).join(', ')}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
