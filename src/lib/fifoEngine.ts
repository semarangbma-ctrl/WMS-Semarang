import {
  DispatchMode,
  FifoPreviewAllocation,
  HandlingType,
  KG_PER_ZAK,
  StockBatch,
  ZAK_PER_PALLET_CURAH,
  ZAK_PER_PALLET_PALLET,
} from '../types/wms';

export interface FifoSimulationResult {
  isSufficient: boolean;
  requestedQty: number;
  availableTotal: number;
  shortfall: number;
  totalValue: number;
  allocations: FifoPreviewAllocation[];
  exceedsBatchLimit: boolean;
}

export function getZakPerPallet(handlingType: HandlingType): number {
  return handlingType === 'Curah' ? ZAK_PER_PALLET_CURAH : ZAK_PER_PALLET_PALLET;
}

export function calculateWeightKg(zak: number): number {
  return zak * KG_PER_ZAK;
}

export function calculatePalletEstimate(zak: number, handlingType: HandlingType): number {
  const perPallet = getZakPerPallet(handlingType);
  return perPallet > 0 ? zak / perPallet : 0;
}

/**
 * Mengurutkan lot aktif berdasarkan waktu kedatangan paling awal (FIFO: First In, First Out).
 */
export function sortBatchesFifo(batches: StockBatch[]): StockBatch[] {
  return [...batches].sort((a, b) => {
    const timeA = a.receivedAt?.toMillis?.() ?? 0;
    const timeB = b.receivedAt?.toMillis?.() ?? 0;
    if (timeA !== timeB) return timeA - timeB;

    const createdA = a.createdAt?.toMillis?.() ?? 0;
    const createdB = b.createdAt?.toMillis?.() ?? 0;
    if (createdA !== createdB) return createdA - createdB;

    return a.batchCode.localeCompare(b.batchCode);
  });
}

/**
 * Menghitung alokasi pengurangan stok lot secara otomatis (FIFO) atau berdasarkan Request Lokasi Khusus.
 */
export function computeFifoAllocation(
  productBatches: StockBatch[],
  requestedQty: number,
  maxAllocations = 20,
  mode: DispatchMode = 'FIFO',
  requestedLocationId?: string
): FifoSimulationResult {
  const filteredByMode =
    mode === 'CUSTOM_LOCATION' && requestedLocationId
      ? productBatches.filter(
          (batch) => batch.remainingQty > 0 && batch.locationId === requestedLocationId
        )
      : productBatches.filter((batch) => batch.remainingQty > 0);

  const activeSorted = sortBatchesFifo(filteredByMode);

  const availableTotal = activeSorted.reduce(
    (sum, batch) => sum + batch.remainingQty,
    0
  );

  if (requestedQty <= 0 || !Number.isFinite(requestedQty)) {
    return {
      isSufficient: false,
      requestedQty: 0,
      availableTotal,
      shortfall: 0,
      totalValue: 0,
      allocations: [],
      exceedsBatchLimit: false,
    };
  }

  let remainingToFulfill = requestedQty;
  const allocations: FifoPreviewAllocation[] = [];
  let totalValue = 0;

  for (let i = 0; i < activeSorted.length; i++) {
    if (remainingToFulfill <= 0) break;
    const batch = activeSorted[i];
    const takeQty = Math.min(batch.remainingQty, remainingToFulfill);
    const subtotalValue = takeQty * batch.unitCost;

    allocations.push({
      batchId: batch.id,
      batchCode: batch.batchCode,
      rackLocation: batch.rackLocation,
      locationId: batch.locationId,
      areaName: batch.areaName,
      deductedQty: takeQty,
      unitCost: batch.unitCost,
      receivedAtIso:
        batch.receivedAt?.toDate?.()?.toISOString() ?? new Date().toISOString(),
      availableBefore: batch.remainingQty,
      remainingAfter: batch.remainingQty - takeQty,
      subtotalValue,
      fifoRank: i + 1,
    });

    totalValue += subtotalValue;
    remainingToFulfill -= takeQty;
  }

  const shortfall = Math.max(0, remainingToFulfill);
  const isSufficient = shortfall === 0 && allocations.length > 0;
  const exceedsBatchLimit = allocations.length > maxAllocations;

  return {
    isSufficient: isSufficient && !exceedsBatchLimit,
    requestedQty,
    availableTotal,
    shortfall,
    totalValue,
    allocations,
    exceedsBatchLimit,
  };
}

export function formatNumberID(value: number, maxFractionDigits = 0): string {
  return new Intl.NumberFormat('id-ID', {
    maximumFractionDigits: maxFractionDigits,
  }).format(value);
}

export function formatCurrencyIDR(value: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatDateTimeID(date: Date | null | undefined): string {
  if (!date) return '-';
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatDateShortID(date: Date | null | undefined): string {
  if (!date) return '-';
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function exportRowsToCsv(
  filename: string,
  headers: string[],
  rows: (string | number)[][]
): void {
  const escapeCell = (cell: string | number) => {
    const str = String(cell ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csvContent = [
    headers.map(escapeCell).join(','),
    ...rows.map((row) => row.map(escapeCell).join(',')),
  ].join('\n');

  const blob = new Blob(['\uFEFF' + csvContent], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
