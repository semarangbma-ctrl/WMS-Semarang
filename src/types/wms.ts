import { Timestamp } from 'firebase/firestore';

export type MainMenu = 'ringkasan' | 'stok' | 'pengecekan' | 'laporan';

export type StokSubMenu =
  | 'master'
  | 'masuk'
  | 'keluar'
  | 'kartu_stok'
  | 'opname'
  | 'transaksi';

export type PengecekanCategory =
  | 'FORKLIFT'
  | 'GENSET'
  | 'MESIN_WRAPP'
  | 'BANGUNAN';

export type LaporanTab =
  | 'stok_denah'
  | 'pengiriman'
  | 'kartu_stok'
  | 'opname'
  | 'transaksi'
  | 'pengecekan';

export type HandlingType = 'Curah' | 'Pallet';
export type DispatchMode = 'FIFO' | 'CUSTOM_LOCATION';
export type BatchStatus = 'active' | 'depleted';
export type ShipmentStatus = 'Dikirim' | 'Selesai';
export type MovementType =
  | 'INBOUND'
  | 'OUTBOUND_FIFO'
  | 'OUTBOUND_CUSTOM'
  | 'OPNAME';
export type TransactionType = 'PEMBELIAN' | 'PENJUALAN';
export type PaymentStatus = 'Belum Lunas' | 'Sebagian' | 'Lunas';
export type InspectionOverallStatus = 'Layak' | 'Perlu Perawatan' | 'Rusak';
export type ChecklistCondition = 'Baik' | 'Cukup' | 'Bermasalah';
export type InboundSource = 'Barang Bukit' | 'Alokasi';
export type InboundSource = 'Barang Bukit' | 'Alokasi';

export const KG_PER_ZAK = 25;
export const ZAK_PER_PALLET_CURAH = 50;
export const ZAK_PER_PALLET_PALLET = 55;

// Validation Synchronicity constants matching firebase-blueprint.json & firestore.rules
export const BLUEPRINT_LIMITS = {
  idPattern: /^[a-zA-Z0-9_\-]+$/,
  skuPattern: /^[a-zA-Z0-9_\-\.]+$/,
  batchCodePattern: /^[a-zA-Z0-9_\-\.]+$/,
  shipmentNumberPattern: /^[a-zA-Z0-9_\-]+$/,
  skuMin: 2,
  skuMax: 40,
  nameMin: 2,
  nameMax: 120,
  gradeMin: 1,
  gradeMax: 60,
  supplierMin: 1,
  supplierMax: 100,
  locationMin: 1,
  locationMax: 40,
  areaMin: 1,
  areaMax: 60,
  areaNoMin: 1,
  areaNoMax: 30,
  batchCodeMin: 2,
  batchCodeMax: 60,
  receiptNoMax: 60,
  destinationMin: 2,
  destinationMax: 150,
  recipientMin: 2,
  recipientMax: 100,
  notesMax: 300,
  movementNoteMax: 200,
  fifoMaxAllocations: 20,
  checklistMaxItems: 15,
} as const;

export interface Product {
  id: string;
  ownerId: string;
  sku: string;
  name: string;
  grade: string;
  supplier: string;
  handlingType: HandlingType;
  totalStock: number;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface WarehouseLocation {
  id: string;
  ownerId: string;
  area: string;
  areaNo: string;
  handlingType?: HandlingType;
  capacityZak: number;
  occupiedZak: number;
  notes: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface StockBatch {
  id: string;
  ownerId: string;
  productId: string;
  sku: string;
  productName: string;
  grade: string;
  handlingType: HandlingType;
  batchCode: string;
  receiptNo: string;
  locationId: string;
  areaName: string;
  rackLocation: string;
  supplier: string;
  initialQty: number;
  remainingQty: number;
  unitCost: number;
  receivedAt: Timestamp;
  inboundSource?: InboundSource;
  status: BatchStatus;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface FifoAllocation {
  batchId: string;
  batchCode: string;
  rackLocation: string;
  deductedQty: number;
  unitCost: number;
  receivedAtIso: string;
}

export interface FifoPreviewAllocation extends FifoAllocation {
  locationId: string;
  areaName: string;
  availableBefore: number;
  remainingAfter: number;
  subtotalValue: number;
  fifoRank: number;
}

export interface Shipment {
  id: string;
  ownerId: string;
  shipmentNumber: string;
  productId: string;
  sku: string;
  productName: string;
  grade: string;
  handlingType: HandlingType;
  dispatchMode: DispatchMode;
  requestedLocation: string;
  destination: string;
  recipientName: string;
  totalQty: number;
  totalWeightKg: number;
  totalValue: number;
  notes: string;
  fifoAllocations: FifoAllocation[];
  status: ShipmentStatus;
  shippedAt: Timestamp;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface StockMovement {
  id: string;
  ownerId: string;
  type: MovementType;
  referenceNo: string;
  productId: string;
  sku: string;
  productName: string;
  batchCode: string;
  rackLocation: string;
  qty: number;
  balanceAfter: number;
  unit: string;
  inboundSource?: InboundSource;
  note: string;
  createdAt: Timestamp | null;
}

export interface StockOpname {
  id: string;
  ownerId: string;
  opnameNo: string;
  productId: string;
  sku: string;
  productName: string;
  batchId: string;
  batchCode: string;
  locationId: string;
  rackLocation: string;
  systemQty: number;
  physicalQty: number;
  varianceQty: number;
  reason: string;
  auditorName: string;
  createdAt: Timestamp | null;
}

export interface TransactionRecord {
  id: string;
  ownerId: string;
  txType: TransactionType;
  referenceNo: string;
  counterparty: string;
  description: string;
  totalQtyZak: number;
  totalAmount: number;
  paidAmount: number;
  paymentStatus: PaymentStatus;
  paymentMethod: string;
  dueDate: string;
  notes: string;
  txDate: Timestamp;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface InspectionChecklistItem {
  item: string;
  condition: ChecklistCondition;
  note: string;
}

export interface InspectionRecord {
  id: string;
  ownerId: string;
  category: PengecekanCategory;
  unitName: string;
  inspectorName: string;
  overallStatus: InspectionOverallStatus;
  checklist: InspectionChecklistItem[];
  summaryNote: string;
  checkedAt: Timestamp;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}
