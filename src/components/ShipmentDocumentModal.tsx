import React from 'react';
import { Printer, X } from 'lucide-react';
import {
  calculatePalletEstimate,
  calculateWeightKg,
  formatCurrencyIDR,
  formatDateShortID,
  formatDateTimeID,
  formatNumberID,
  getZakPerPallet,
} from '../lib/fifoEngine';
import { Shipment } from '../types/wms';

interface ShipmentDocumentModalProps {
  shipment: Shipment | null;
  onClose: () => void;
}

export const ShipmentDocumentModal: React.FC<ShipmentDocumentModalProps> = ({
  shipment,
  onClose,
}) => {
  if (!shipment) return null;

  const palletEst = calculatePalletEstimate(
    shipment.totalQty,
    shipment.handlingType
  );
  const zakPerPallet = getZakPerPallet(shipment.handlingType);

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white border border-slate-200 rounded-xl max-w-3xl w-full max-h-[90vh] overflow-y-auto shadow-xl print-container"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between no-print">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Surat Jalan & Laporan Pengiriman Otomatis
            </h3>
            <p className="text-xs text-slate-500 font-mono">
              {shipment.shipmentNumber} · {shipment.dispatchMode === 'CUSTOM_LOCATION' ? 'Request Lokasi Khusus' : 'Metode FIFO Otomatis'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors"
            >
              <Printer className="w-3.5 h-3.5" />
              Cetak Surat Jalan
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-lg"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-slate-200 pb-5">
            <div>
              <div className="text-lg font-bold text-slate-900">
                Operasional BMA Semarang
              </div>
              <p className="text-xs text-slate-600 mt-0.5">
                Distributor Biji Plastik · Surat Jalan & Rincian Pengambilan Lot
              </p>
            </div>
            <div className="sm:text-right">
              <div className="text-xs text-slate-500">Nomor Surat Jalan</div>
              <div className="text-base font-bold font-mono text-slate-900">
                {shipment.shipmentNumber}
              </div>
              <div className="text-xs text-slate-500 mt-0.5">
                {formatDateTimeID(shipment.shippedAt?.toDate?.())}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-sm">
            <div className="space-y-1.5">
              <div className="text-xs font-medium text-slate-500">
                Penerima & Tujuan Pengiriman
              </div>
              <div className="font-semibold text-slate-900">
                {shipment.recipientName}
              </div>
              <div className="text-slate-600 text-xs leading-relaxed">
                {shipment.destination}
              </div>
            </div>

            <div className="space-y-1.5 sm:text-right">
              <div className="text-xs font-medium text-slate-500">
                Barang & Metode Pengeluaran
              </div>
              <div className="font-semibold text-slate-900">
                {shipment.productName} ({shipment.grade})
              </div>
              <div className="text-xs text-slate-600 font-mono">
                SKU: {shipment.sku} · {shipment.handlingType} ({zakPerPallet} zak/plt)
              </div>
              <div className="text-xs font-medium text-emerald-700">
                {shipment.dispatchMode === 'CUSTOM_LOCATION'
                  ? `Request Lokasi Khusus: ${shipment.requestedLocation}`
                  : 'Pengambilan Otomatis: Sistem FIFO (First In, First Out)'}
              </div>
            </div>
          </div>

          {/* Ringkasan Kuantitas */}
          <div className="grid grid-cols-3 gap-4 border border-slate-200 rounded-lg p-4 bg-slate-50">
            <div>
              <div className="text-xs text-slate-500">Total Dikirim</div>
              <div className="text-base font-bold font-mono text-slate-900 tabular-nums mt-0.5">
                {formatNumberID(shipment.totalQty)} zak
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Berat Bersih (25 kg/zak)</div>
              <div className="text-base font-bold font-mono text-slate-900 tabular-nums mt-0.5">
                {formatNumberID(shipment.totalWeightKg)} kg
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Estimasi Muatan Pallet</div>
              <div className="text-base font-bold font-mono text-slate-900 tabular-nums mt-0.5">
                {formatNumberID(palletEst, 2)} pallet
              </div>
            </div>
          </div>

          {/* Tabel Alokasi Lot */}
          <div>
            <h4 className="text-xs font-semibold text-slate-700 mb-2">
              Rincian Pemotongan Lot & Lokasi Pengambilan
            </h4>
            <div className="border border-slate-200 rounded-lg overflow-hidden">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-medium">
                    <th className="py-2.5 px-3">Urutan</th>
                    <th className="py-2.5 px-3">Nomor Lot</th>
                    <th className="py-2.5 px-3">No Area</th>
                    <th className="py-2.5 px-3">Tgl Masuk Lot</th>
                    <th className="py-2.5 px-3 text-right">Jumlah (Zak)</th>
                    <th className="py-2.5 px-3 text-right">Berat (Kg)</th>
                    <th className="py-2.5 px-3 text-right">Nilai Pokok</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {shipment.fifoAllocations.map((alloc, idx) => (
                    <tr key={`${alloc.batchId}_${idx}`}>
                      <td className="py-2.5 px-3 font-mono text-slate-600">
                        #{idx + 1}
                      </td>
                      <td className="py-2.5 px-3 font-mono font-semibold text-slate-900">
                        {alloc.batchCode}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-slate-700">
                        {alloc.rackLocation}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600">
                        {formatDateShortID(new Date(alloc.receivedAtIso))}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-semibold text-slate-900 tabular-nums">
                        {formatNumberID(alloc.deductedQty)} zak
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-slate-700 tabular-nums">
                        {formatNumberID(calculateWeightKg(alloc.deductedQty))} kg
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-slate-700 tabular-nums">
                        {formatCurrencyIDR(alloc.deductedQty * alloc.unitCost)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="bg-slate-50 border-t border-slate-200 font-semibold text-slate-900">
                    <td colSpan={4} className="py-2.5 px-3">
                      Total Pengiriman
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      {formatNumberID(shipment.totalQty)} zak
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      {formatNumberID(shipment.totalWeightKg)} kg
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      {formatCurrencyIDR(shipment.totalValue)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          {shipment.notes && (
            <div className="text-xs text-slate-600 border border-slate-200 rounded-lg p-3">
              <span className="font-semibold text-slate-800">Catatan:</span>{' '}
              {shipment.notes}
            </div>
          )}

          <div className="grid grid-cols-3 gap-6 pt-6 text-center text-xs text-slate-600">
            <div>
              <div className="mb-12">Dibuat Oleh (Admin Gudang)</div>
              <div className="border-t border-slate-300 pt-1">
                Operasional BMA Semarang
              </div>
            </div>
            <div>
              <div className="mb-12">Petugas Muat / Forklift</div>
              <div className="border-t border-slate-300 pt-1">
                ( ................................ )
              </div>
            </div>
            <div>
              <div className="mb-12">Diterima Oleh (Customer)</div>
              <div className="border-t border-slate-300 pt-1">
                {shipment.recipientName}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
