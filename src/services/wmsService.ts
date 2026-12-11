import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  runTransaction,
  serverTimestamp,
  Timestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { computeFifoAllocation } from '../lib/fifoEngine';
import {
  BLUEPRINT_LIMITS,
  DispatchMode,
  FifoAllocation,
  HandlingType,
  InboundSource,
  InspectionChecklistItem,
  InspectionOverallStatus,
  PaymentStatus,
  PengecekanCategory,
  StockBatch,
  TransactionType,
} from '../types/wms';

export interface CreateProductInput {
  ownerId: string;
  sku: string;
  name: string;
  grade: string;
  supplier: string;
  handlingType: HandlingType;
}

export interface UpdateProductInput {
  name: string;
  grade: string;
  supplier: string;
  handlingType: HandlingType;
}

export interface LocationInput {
  ownerId: string;
  area: string;
  areaNo: string;
  handlingType: HandlingType;
  capacityZak: number;
  notes: string;
}

export interface MultiLotLineInput {
  batchCode: string;
  locationId: string;
  qtyZak: number;
  unitCost: number;
}

export interface AddInboundMultiLotInput {
  ownerId: string;
  productId?: string;
  newProduct?: {
    sku: string;
    name: string;
    grade: string;
    supplier: string;
    handlingType: HandlingType;
  };
  receiptNo: string;
  inboundSource: InboundSource;
  receivedAt: Date;
  note: string;
  lots: MultiLotLineInput[];
}

export interface ProcessShipmentInput {
  ownerId: string;
  shipmentNumber: string;
  productId: string;
  destination: string;
  recipientName: string;
  qty: number;
  notes: string;
  dispatchMode: DispatchMode;
  requestedLocationId?: string;
  requestedLocationLabel?: string;
  candidateBatchIds: string[];
  recordTransaction: boolean;
  sellingUnitPrice: number;
  paymentMethod: string;
  paymentStatus: PaymentStatus;
  paidAmount: number;
  dueDate: string;
}

export interface StockOpnameInput {
  ownerId: string;
  opnameNo: string;
  batchId: string;
  physicalQty: number;
  reason: string;
  auditorName: string;
}

export interface CreateTransactionInput {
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
  txDate: Date;
}

export interface UpdatePaymentInput {
  paidAmount: number;
  paymentStatus: PaymentStatus;
  paymentMethod: string;
  dueDate: string;
  notes: string;
}

export interface CreateInspectionInput {
  ownerId: string;
  category: PengecekanCategory;
  unitName: string;
  inspectorName: string;
  overallStatus: InspectionOverallStatus;
  checklist: InspectionChecklistItem[];
  summaryNote: string;
  checkedAt: Date;
}

function sanitizeText(value: string, maxLen: number): string {
  return value.trim().slice(0, maxLen);
}

export function validateSku(sku: string): string | null {
  const trimmed = sku.trim();
  if (
    trimmed.length < BLUEPRINT_LIMITS.skuMin ||
    trimmed.length > BLUEPRINT_LIMITS.skuMax
  ) {
    return `Kode SKU harus ${BLUEPRINT_LIMITS.skuMin}–${BLUEPRINT_LIMITS.skuMax} karakter.`;
  }
  if (!BLUEPRINT_LIMITS.skuPattern.test(trimmed)) {
    return 'Kode SKU hanya boleh berisi huruf, angka, (-), (_), atau (.).';
  }
  return null;
}

export function validateBatchCode(code: string): string | null {
  const trimmed = code.trim();
  if (
    trimmed.length < BLUEPRINT_LIMITS.batchCodeMin ||
    trimmed.length > BLUEPRINT_LIMITS.batchCodeMax
  ) {
    return `Nomor Lot harus ${BLUEPRINT_LIMITS.batchCodeMin}–${BLUEPRINT_LIMITS.batchCodeMax} karakter.`;
  }
  if (!BLUEPRINT_LIMITS.batchCodePattern.test(trimmed)) {
    return 'Nomor Lot hanya boleh berisi huruf, angka, (-), (_), atau (.).';
  }
  return null;
}

export function validateShipmentNumber(num: string): string | null {
  const trimmed = num.trim();
  if (trimmed.length < 3 || trimmed.length > 40) {
    return 'Nomor surat jalan harus 3–40 karakter.';
  }
  if (!BLUEPRINT_LIMITS.shipmentNumberPattern.test(trimmed)) {
    return 'Nomor surat jalan hanya boleh berisi huruf, angka, (-), atau (_).';
  }
  return null;
}

export async function createProduct(input: CreateProductInput): Promise<string> {
  const skuErr = validateSku(input.sku);
  if (skuErr) throw new Error(skuErr);

  const productRef = doc(collection(db, 'products'));
  const path = `products/${productRef.id}`;
  try {
    await runTransaction(db, async (tx) => {
      tx.set(productRef, {
        ownerId: input.ownerId,
        sku: sanitizeText(input.sku, BLUEPRINT_LIMITS.skuMax).toUpperCase(),
        name: sanitizeText(input.name, BLUEPRINT_LIMITS.nameMax),
        grade: sanitizeText(input.grade, BLUEPRINT_LIMITS.gradeMax),
        supplier: sanitizeText(input.supplier, BLUEPRINT_LIMITS.supplierMax),
        handlingType: input.handlingType,
        totalStock: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
    return productRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateProductMetadata(
  productId: string,
  input: UpdateProductInput
): Promise<void> {
  const path = `products/${productId}`;
  try {
    await updateDoc(doc(db, 'products', productId), {
      name: sanitizeText(input.name, BLUEPRINT_LIMITS.nameMax),
      grade: sanitizeText(input.grade, BLUEPRINT_LIMITS.gradeMax),
      supplier: sanitizeText(input.supplier, BLUEPRINT_LIMITS.supplierMax),
      handlingType: input.handlingType,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createWarehouseLocation(input: LocationInput): Promise<string> {
  const cleanArea = sanitizeText(input.area, BLUEPRINT_LIMITS.areaMax);
  const cleanAreaNo = sanitizeText(input.areaNo, BLUEPRINT_LIMITS.areaNoMax).toUpperCase();
  if (!cleanAreaNo) throw new Error('Kode Lokasi wajib diisi.');
  if (!cleanArea) throw new Error('Zona wajib diisi.');

  const cap = Math.floor(input.capacityZak);
  if (!Number.isFinite(cap) || cap < 1) {
    throw new Error('Kapasitas maksimal penyimpanan minimal 1 zak.');
  }

  const locRef = doc(collection(db, 'warehouseLocations'));
  const path = `warehouseLocations/${locRef.id}`;
  try {
    await runTransaction(db, async (tx) => {
      tx.set(locRef, {
        ownerId: input.ownerId,
        area: cleanArea,
        areaNo: cleanAreaNo,
        handlingType: input.handlingType,
        capacityZak: cap,
        occupiedZak: 0,
        notes: sanitizeText(input.notes || '', BLUEPRINT_LIMITS.movementNoteMax),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
    return locRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateWarehouseLocation(
  locationId: string,
  input: Omit<LocationInput, 'ownerId'> & { batchIdsToSync?: string[] }
): Promise<void> {
  const cleanArea = sanitizeText(input.area, BLUEPRINT_LIMITS.areaMax);
  const cleanAreaNo = sanitizeText(input.areaNo, BLUEPRINT_LIMITS.areaNoMax).toUpperCase();
  if (!cleanAreaNo) throw new Error('Kode Lokasi wajib diisi.');
  if (!cleanArea) throw new Error('Zona wajib diisi.');

  const cap = Math.floor(input.capacityZak);
  if (!Number.isFinite(cap) || cap < 1) {
    throw new Error('Kapasitas maksimal penyimpanan minimal 1 zak.');
  }

  const path = `warehouseLocations/${locationId}`;
  try {
    const batchIds = (input.batchIdsToSync ?? []).slice(0, 400);
    if (batchIds.length > 0) {
      const batch = writeBatch(db);
      batch.update(doc(db, 'warehouseLocations', locationId), {
        area: cleanArea,
        areaNo: cleanAreaNo,
        handlingType: input.handlingType,
        capacityZak: cap,
        notes: sanitizeText(input.notes || '', BLUEPRINT_LIMITS.movementNoteMax),
        updatedAt: serverTimestamp(),
      });
      for (const batchId of batchIds) {
        batch.update(doc(db, 'stockBatches', batchId), {
          areaName: cleanArea,
          rackLocation: cleanAreaNo,
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    } else {
      await updateDoc(doc(db, 'warehouseLocations', locationId), {
        area: cleanArea,
        areaNo: cleanAreaNo,
        handlingType: input.handlingType,
        capacityZak: cap,
        notes: sanitizeText(input.notes || '', BLUEPRINT_LIMITS.movementNoteMax),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteWarehouseLocation(locationId: string): Promise<void> {
  const path = `warehouseLocations/${locationId}`;
  try {
    await deleteDoc(doc(db, 'warehouseLocations', locationId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function addInboundMultiLot(
  input: AddInboundMultiLotInput
): Promise<string[]> {
  if (input.lots.length === 0) {
    throw new Error('Tambahkan minimal 1 baris Lot barang masuk.');
  }

  for (const lot of input.lots) {
    const err = validateBatchCode(lot.batchCode);
    if (err) throw new Error(err);
    if (lot.qtyZak <= 0 || !Number.isFinite(lot.qtyZak)) {
      throw new Error(`Jumlah zak untuk lot ${lot.batchCode} harus lebih dari 0.`);
    }
    if (!lot.locationId) {
      throw new Error(`Pilih lokasi penyimpanan untuk lot ${lot.batchCode}.`);
    }
  }

  if (!input.productId && !input.newProduct) {
    throw new Error('Isi atau pilih Master SKU terlebih dahulu.');
  }

  if (input.newProduct) {
    const skuErr = validateSku(input.newProduct.sku);
    if (skuErr) throw new Error(skuErr);
    if (!input.newProduct.name.trim()) {
      throw new Error('Nama Barang wajib diisi untuk SKU baru.');
    }
    if (!input.newProduct.grade.trim()) {
      throw new Error('Grade wajib diisi untuk SKU baru.');
    }
    if (!input.newProduct.supplier.trim()) {
      throw new Error('Nama Supplier wajib diisi untuk SKU baru.');
    }
  }

  const isNewProduct = !input.productId && Boolean(input.newProduct);
  const productRef = input.productId
    ? doc(db, 'products', input.productId)
    : doc(collection(db, 'products'));
  const uniqueLocationIds = Array.from(new Set(input.lots.map((l) => l.locationId)));
  const cleanReceiptNo = sanitizeText(
    input.receiptNo || `MSK-${Date.now().toString().slice(-6)}`,
    BLUEPRINT_LIMITS.receiptNoMax
  ).toUpperCase();

  const createdBatchIds: string[] = [];

  try {
    await runTransaction(db, async (tx) => {
      let resolvedProductId = productRef.id;
      let pData: {
        sku: string;
        name: string;
        grade: string;
        supplier: string;
        handlingType: HandlingType;
        totalStock: number;
      };

      if (!isNewProduct) {
        const productSnap = await tx.get(productRef);
        if (!productSnap.exists()) {
          throw new Error('Master SKU tidak ditemukan.');
        }
        const raw = productSnap.data();
        pData = {
          sku: String(raw.sku),
          name: String(raw.name),
          grade: String(raw.grade),
          supplier: String(raw.supplier),
          handlingType: (raw.handlingType as HandlingType) || 'Curah',
          totalStock: Number(raw.totalStock ?? 0),
        };
      } else {
        const np = input.newProduct!;
        pData = {
          sku: sanitizeText(np.sku, BLUEPRINT_LIMITS.skuMax).toUpperCase(),
          name: sanitizeText(np.name, BLUEPRINT_LIMITS.nameMax),
          grade: sanitizeText(np.grade, BLUEPRINT_LIMITS.gradeMax),
          supplier: sanitizeText(np.supplier, BLUEPRINT_LIMITS.supplierMax),
          handlingType: np.handlingType,
          totalStock: 0,
        };
      }

      const locSnaps = await Promise.all(
        uniqueLocationIds.map((locId) =>
          tx.get(doc(db, 'warehouseLocations', locId))
        )
      );

      const locMap = new Map<
        string,
        { area: string; areaNo: string; occupiedZak: number; capacityZak: number }
      >();

      locSnaps.forEach((snap, idx) => {
        if (!snap.exists()) {
          throw new Error('Lokasi penyimpanan tidak ditemukan.');
        }
        const d = snap.data();
        locMap.set(uniqueLocationIds[idx], {
          area: String(d.area),
          areaNo: String(d.areaNo),
          occupiedZak: Number(d.occupiedZak ?? 0),
          capacityZak: Number(d.capacityZak ?? 0),
        });
      });

      const qtyPerLocationAdd = new Map<string, number>();
      let totalAddedZak = 0;

      for (const lot of input.lots) {
        const q = Math.floor(lot.qtyZak);
        totalAddedZak += q;
        qtyPerLocationAdd.set(
          lot.locationId,
          (qtyPerLocationAdd.get(lot.locationId) ?? 0) + q
        );
      }

      const currentProductTotal = pData.totalStock;
      if (isNewProduct) {
        tx.set(productRef, {
          ownerId: input.ownerId,
          sku: pData.sku,
          name: pData.name,
          grade: pData.grade,
          supplier: pData.supplier,
          handlingType: pData.handlingType,
          totalStock: totalAddedZak,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.update(productRef, {
          totalStock: currentProductTotal + totalAddedZak,
          updatedAt: serverTimestamp(),
        });
      }

      for (const [locId, addQty] of qtyPerLocationAdd.entries()) {
        const locInfo = locMap.get(locId)!;
        tx.update(doc(db, 'warehouseLocations', locId), {
          occupiedZak: locInfo.occupiedZak + addQty,
          updatedAt: serverTimestamp(),
        });
      }

      let runningBalance = currentProductTotal;

      for (const lot of input.lots) {
        const q = Math.floor(lot.qtyZak);
        runningBalance += q;
        const locInfo = locMap.get(lot.locationId)!;
        const cleanLotCode = sanitizeText(
          lot.batchCode,
          BLUEPRINT_LIMITS.batchCodeMax
        ).toUpperCase();

        const batchRef = doc(collection(db, 'stockBatches'));
        const movementRef = doc(collection(db, 'stockMovements'));
        createdBatchIds.push(batchRef.id);

        tx.set(batchRef, {
          ownerId: input.ownerId,
          productId: resolvedProductId,
          sku: pData.sku,
          productName: pData.name,
          grade: pData.grade,
          handlingType: pData.handlingType,
          batchCode: cleanLotCode,
          receiptNo: cleanReceiptNo,
          locationId: lot.locationId,
          areaName: locInfo.area,
          rackLocation: locInfo.areaNo,
          supplier: pData.supplier,
          initialQty: q,
          remainingQty: q,
          unitCost: Math.max(0, Number(lot.unitCost) || 0),
          receivedAt: Timestamp.fromDate(input.receivedAt),
          inboundSource: input.inboundSource,
          status: 'active',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        tx.set(movementRef, {
          ownerId: input.ownerId,
          type: 'INBOUND',
          referenceNo: cleanReceiptNo,
          productId: resolvedProductId,
          sku: pData.sku,
          productName: pData.name,
          batchCode: cleanLotCode,
          rackLocation: locInfo.areaNo,
          qty: q,
          balanceAfter: runningBalance,
          unit: 'Zak',
          inboundSource: input.inboundSource,
          note: sanitizeText(
            input.note
              ? `[${input.inboundSource}] ${input.note}`
              : `[${input.inboundSource}] Masuk multi-lot dari ${pData.supplier}`,
            BLUEPRINT_LIMITS.movementNoteMax
          ),
          createdAt: serverTimestamp(),
        });
      }
    });

    return createdBatchIds;
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('Master SKU') ||
        error.message.includes('Lokasi penyimpanan') ||
        error.message.includes('Nama '))
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, 'stockBatches');
  }
}

export async function processOutboundShipment(
  input: ProcessShipmentInput
): Promise<string> {
  const numErr = validateShipmentNumber(input.shipmentNumber);
  if (numErr) throw new Error(numErr);

  const requestedQty = Math.floor(input.qty);
  if (requestedQty <= 0) {
    throw new Error('Jumlah pengiriman harus lebih dari 0 zak.');
  }

  if (input.dispatchMode === 'CUSTOM_LOCATION' && !input.requestedLocationId) {
    throw new Error('Pilih lokasi khusus yang diminta.');
  }

  const productRef = doc(db, 'products', input.productId);
  const shipmentRef = doc(collection(db, 'shipments'));
  const cleanShipmentNumber = sanitizeText(input.shipmentNumber, 40).toUpperCase();

  try {
    await runTransaction(db, async (tx) => {
      const productSnap = await tx.get(productRef);
      if (!productSnap.exists()) {
        throw new Error('Master SKU tidak ditemukan.');
      }
      const pData = productSnap.data();

      const batchRefs = input.candidateBatchIds.map((id) =>
        doc(db, 'stockBatches', id)
      );
      const batchSnaps = await Promise.all(batchRefs.map((ref) => tx.get(ref)));

      const freshBatches: StockBatch[] = batchSnaps
        .filter((snap) => snap.exists())
        .map((snap) => ({
          id: snap.id,
          ...(snap.data() as Omit<StockBatch, 'id'>),
        }));

      const simulation = computeFifoAllocation(
        freshBatches,
        requestedQty,
        BLUEPRINT_LIMITS.fifoMaxAllocations,
        input.dispatchMode,
        input.requestedLocationId
      );

      if (simulation.exceedsBatchLimit) {
        throw new Error(
          `Pengiriman membutuhkan lebih dari ${BLUEPRINT_LIMITS.fifoMaxAllocations} lot sekaligus.`
        );
      }

      if (!simulation.isSufficient) {
        const modeText =
          input.dispatchMode === 'CUSTOM_LOCATION'
            ? `di lokasi ${input.requestedLocationLabel || 'terpilih'}`
            : 'di gudang';
        throw new Error(
          `Stok ${modeText} tidak mencukupi. Tersedia ${simulation.availableTotal} zak, diminta ${requestedQty} zak.`
        );
      }

      const currentTotal = Number(pData.totalStock ?? 0);
      if (currentTotal < requestedQty) {
        throw new Error('Total stok SKU tidak mencukupi.');
      }

      // Read affected warehouseLocations before writing
      const uniqueLocIds = Array.from(
        new Set(simulation.allocations.map((a) => a.locationId))
      );
      const locSnaps = await Promise.all(
        uniqueLocIds.map((locId) => tx.get(doc(db, 'warehouseLocations', locId)))
      );
      const locOccupiedMap = new Map<string, number>();
      locSnaps.forEach((snap, idx) => {
        if (snap.exists()) {
          locOccupiedMap.set(
            uniqueLocIds[idx],
            Number(snap.data().occupiedZak ?? 0)
          );
        }
      });

      const deductPerLoc = new Map<string, number>();
      for (const alloc of simulation.allocations) {
        deductPerLoc.set(
          alloc.locationId,
          (deductPerLoc.get(alloc.locationId) ?? 0) + alloc.deductedQty
        );
      }

      tx.update(productRef, {
        totalStock: currentTotal - requestedQty,
        updatedAt: serverTimestamp(),
      });

      for (const [locId, decQty] of deductPerLoc.entries()) {
        if (locOccupiedMap.has(locId)) {
          const prevOcc = locOccupiedMap.get(locId)!;
          tx.update(doc(db, 'warehouseLocations', locId), {
            occupiedZak: Math.max(0, prevOcc - decQty),
            updatedAt: serverTimestamp(),
          });
        }
      }

      const persistedAllocations: FifoAllocation[] = [];
      let runningBalance = currentTotal;
      const movementType =
        input.dispatchMode === 'CUSTOM_LOCATION'
          ? 'OUTBOUND_CUSTOM'
          : 'OUTBOUND_FIFO';
      const modeLabel =
        input.dispatchMode === 'CUSTOM_LOCATION'
          ? `Request Lokasi ${input.requestedLocationLabel || ''}`
          : 'FIFO Otomatis';

      for (const alloc of simulation.allocations) {
        runningBalance -= alloc.deductedQty;
        const bRef = doc(db, 'stockBatches', alloc.batchId);
        tx.update(bRef, {
          remainingQty: alloc.remainingAfter,
          status: alloc.remainingAfter > 0 ? 'active' : 'depleted',
          updatedAt: serverTimestamp(),
        });

        const movementRef = doc(collection(db, 'stockMovements'));
        tx.set(movementRef, {
          ownerId: input.ownerId,
          type: movementType,
          referenceNo: cleanShipmentNumber,
          productId: input.productId,
          sku: String(pData.sku),
          productName: String(pData.name),
          batchCode: alloc.batchCode,
          rackLocation: alloc.rackLocation,
          qty: -alloc.deductedQty,
          balanceAfter: Math.max(0, runningBalance),
          unit: 'Zak',
          note: sanitizeText(
            `${modeLabel} ke ${input.recipientName} (${input.destination})`,
            BLUEPRINT_LIMITS.movementNoteMax
          ),
          createdAt: serverTimestamp(),
        });

        persistedAllocations.push({
          batchId: alloc.batchId,
          batchCode: alloc.batchCode,
          rackLocation: alloc.rackLocation,
          deductedQty: alloc.deductedQty,
          unitCost: alloc.unitCost,
          receivedAtIso: alloc.receivedAtIso,
        });
      }

      const totalWeightKg = requestedQty * 25;

      tx.set(shipmentRef, {
        ownerId: input.ownerId,
        shipmentNumber: cleanShipmentNumber,
        productId: input.productId,
        sku: String(pData.sku),
        productName: String(pData.name),
        grade: String(pData.grade),
        handlingType: String(pData.handlingType),
        dispatchMode: input.dispatchMode,
        requestedLocation:
          input.dispatchMode === 'CUSTOM_LOCATION'
            ? sanitizeText(input.requestedLocationLabel || '', 60)
            : '',
        destination: sanitizeText(
          input.destination,
          BLUEPRINT_LIMITS.destinationMax
        ),
        recipientName: sanitizeText(
          input.recipientName,
          BLUEPRINT_LIMITS.recipientMax
        ),
        totalQty: requestedQty,
        totalWeightKg,
        totalValue: simulation.totalValue,
        notes: sanitizeText(input.notes || '', BLUEPRINT_LIMITS.notesMax),
        fifoAllocations: persistedAllocations,
        status: 'Dikirim',
        shippedAt: serverTimestamp(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      if (input.recordTransaction) {
        const sellingTotal =
          input.sellingUnitPrice > 0
            ? requestedQty * input.sellingUnitPrice
            : simulation.totalValue;
        if (sellingTotal > 0) {
          const txRef = doc(collection(db, 'transactions'));
          const clampedPaid = Math.min(
            sellingTotal,
            Math.max(0, Number(input.paidAmount) || 0)
          );
          tx.set(txRef, {
            ownerId: input.ownerId,
            txType: 'PENJUALAN',
            referenceNo: cleanShipmentNumber,
            counterparty: sanitizeText(
              input.recipientName,
              BLUEPRINT_LIMITS.recipientMax
            ),
            description: sanitizeText(
              `${pData.name} (${requestedQty} zak / ${totalWeightKg} kg - ${modeLabel})`,
              200
            ),
            totalQtyZak: requestedQty,
            totalAmount: sellingTotal,
            paidAmount:
              input.paymentStatus === 'Lunas' ? sellingTotal : clampedPaid,
            paymentStatus: input.paymentStatus,
            paymentMethod: sanitizeText(input.paymentMethod || 'Transfer Bank', 50),
            dueDate: sanitizeText(input.dueDate || '', 30),
            notes: sanitizeText(input.notes || 'Penjualan pengiriman barang keluar', 200),
            txDate: serverTimestamp(),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      }
    });

    return shipmentRef.id;
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.startsWith('Stok ') ||
        error.message.startsWith('Pengiriman membutuhkan') ||
        error.message.startsWith('Master SKU') ||
        error.message.startsWith('Total stok'))
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `shipments/${shipmentRef.id}`);
  }
}

export async function markShipmentCompleted(shipmentId: string): Promise<void> {
  const path = `shipments/${shipmentId}`;
  try {
    await updateDoc(doc(db, 'shipments', shipmentId), {
      status: 'Selesai',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function performStockOpname(input: StockOpnameInput): Promise<string> {
  const physicalQty = Math.max(0, Math.floor(input.physicalQty));
  const batchRef = doc(db, 'stockBatches', input.batchId);
  const opnameRef = doc(collection(db, 'stockOpnames'));
  const movementRef = doc(collection(db, 'stockMovements'));
  const cleanOpnameNo = sanitizeText(
    input.opnameNo || `OPN-${Date.now().toString().slice(-6)}`,
    50
  ).toUpperCase();

  try {
    await runTransaction(db, async (tx) => {
      const batchSnap = await tx.get(batchRef);
      if (!batchSnap.exists()) {
        throw new Error('Lot tidak ditemukan.');
      }
      const bData = batchSnap.data();
      const productRef = doc(db, 'products', String(bData.productId));
      const locRef = doc(db, 'warehouseLocations', String(bData.locationId));

      const [productSnap, locSnap] = await Promise.all([
        tx.get(productRef),
        tx.get(locRef),
      ]);
      if (!productSnap.exists()) {
        throw new Error('Master SKU tidak ditemukan.');
      }
      const pData = productSnap.data();

      const systemQty = Number(bData.remainingQty ?? 0);
      const varianceQty = physicalQty - systemQty;
      const newProductTotal = Math.max(
        0,
        Number(pData.totalStock ?? 0) + varianceQty
      );

      tx.update(batchRef, {
        remainingQty: physicalQty,
        status: physicalQty > 0 ? 'active' : 'depleted',
        updatedAt: serverTimestamp(),
      });

      tx.update(productRef, {
        totalStock: newProductTotal,
        updatedAt: serverTimestamp(),
      });

      if (locSnap.exists()) {
        const prevOcc = Number(locSnap.data().occupiedZak ?? 0);
        tx.update(locRef, {
          occupiedZak: Math.max(0, prevOcc + varianceQty),
          updatedAt: serverTimestamp(),
        });
      }

      tx.set(opnameRef, {
        ownerId: input.ownerId,
        opnameNo: cleanOpnameNo,
        productId: String(bData.productId),
        sku: String(bData.sku),
        productName: String(bData.productName),
        batchId: input.batchId,
        batchCode: String(bData.batchCode),
        locationId: String(bData.locationId),
        rackLocation: String(bData.rackLocation),
        systemQty,
        physicalQty,
        varianceQty,
        reason: sanitizeText(input.reason, 200),
        auditorName: sanitizeText(input.auditorName, 100),
        createdAt: serverTimestamp(),
      });

      tx.set(movementRef, {
        ownerId: input.ownerId,
        type: 'OPNAME',
        referenceNo: cleanOpnameNo,
        productId: String(bData.productId),
        sku: String(bData.sku),
        productName: String(bData.productName),
        batchCode: String(bData.batchCode),
        rackLocation: String(bData.rackLocation),
        qty: varianceQty,
        balanceAfter: newProductTotal,
        unit: 'Zak',
        note: sanitizeText(
          `Opname oleh ${input.auditorName}: ${input.reason}`,
          BLUEPRINT_LIMITS.movementNoteMax
        ),
        createdAt: serverTimestamp(),
      });
    });

    return opnameRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `stockOpnames/${opnameRef.id}`);
  }
}

export async function createTransactionRecord(
  input: CreateTransactionInput
): Promise<string> {
  const txRef = doc(collection(db, 'transactions'));
  const totalAmount = Math.max(0, Number(input.totalAmount) || 0);
  const paidAmount =
    input.paymentStatus === 'Lunas'
      ? totalAmount
      : Math.min(totalAmount, Math.max(0, Number(input.paidAmount) || 0));

  try {
    await runTransaction(db, async (tx) => {
      tx.set(txRef, {
        ownerId: input.ownerId,
        txType: input.txType,
        referenceNo: sanitizeText(input.referenceNo, 60).toUpperCase(),
        counterparty: sanitizeText(input.counterparty, 100),
        description: sanitizeText(input.description, 200),
        totalQtyZak: Math.max(0, Math.floor(input.totalQtyZak)),
        totalAmount,
        paidAmount,
        paymentStatus: input.paymentStatus,
        paymentMethod: sanitizeText(input.paymentMethod || 'Transfer Bank', 50),
        dueDate: sanitizeText(input.dueDate || '', 30),
        notes: sanitizeText(input.notes || '', 200),
        txDate: Timestamp.fromDate(input.txDate),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
    return txRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `transactions/${txRef.id}`);
  }
}

export async function updateTransactionPayment(
  transactionId: string,
  totalAmount: number,
  input: UpdatePaymentInput
): Promise<void> {
  const path = `transactions/${transactionId}`;
  const clampedPaid =
    input.paymentStatus === 'Lunas'
      ? totalAmount
      : Math.min(totalAmount, Math.max(0, Number(input.paidAmount) || 0));
  try {
    await updateDoc(doc(db, 'transactions', transactionId), {
      paidAmount: clampedPaid,
      paymentStatus: input.paymentStatus,
      paymentMethod: sanitizeText(input.paymentMethod || 'Transfer Bank', 50),
      dueDate: sanitizeText(input.dueDate || '', 30),
      notes: sanitizeText(input.notes || '', 200),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createInspection(
  input: CreateInspectionInput
): Promise<string> {
  const inspRef = doc(collection(db, 'inspections'));
  const sanitizedChecklist = input.checklist
    .slice(0, BLUEPRINT_LIMITS.checklistMaxItems)
    .map((c) => ({
      item: sanitizeText(c.item, 100),
      condition: c.condition,
      note: sanitizeText(c.note || '', 150),
    }));

  try {
    await runTransaction(db, async (tx) => {
      tx.set(inspRef, {
        ownerId: input.ownerId,
        category: input.category,
        unitName: sanitizeText(input.unitName, 80),
        inspectorName: sanitizeText(input.inspectorName, 80),
        overallStatus: input.overallStatus,
        checklist: sanitizedChecklist,
        summaryNote: sanitizeText(input.summaryNote || '', 300),
        checkedAt: Timestamp.fromDate(input.checkedAt),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
    return inspRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `inspections/${inspRef.id}`);
  }
}

export async function checkSampleSeeded(uid: string): Promise<boolean> {
  const metaRef = doc(db, 'warehouseMeta', `meta_${uid}`);
  try {
    const snap = await getDoc(metaRef);
    return snap.exists() && snap.data()?.sampleSeeded === true;
  } catch {
    return false;
  }
}

/**
 * Memuat data contoh gudang biji plastik BMA Semarang (10 dokumen dalam 1 batch) secara eksplisit.
 */
export async function seedSampleWarehouse(uid: string): Promise<void> {
  const metaRef = doc(db, 'warehouseMeta', `meta_${uid}`);
  try {
    const existingMeta = await getDoc(metaRef);
    if (existingMeta.exists()) {
      return;
    }

    const now = Date.now();
    const dayMs = 24 * 60 * 60 * 1000;

    const p1Ref = doc(collection(db, 'products'));
    const p2Ref = doc(collection(db, 'products'));

    const loc1Ref = doc(collection(db, 'warehouseLocations'));
    const loc2Ref = doc(collection(db, 'warehouseLocations'));
    const loc3Ref = doc(collection(db, 'warehouseLocations'));

    const b1Ref = doc(collection(db, 'stockBatches'));
    const b2Ref = doc(collection(db, 'stockBatches'));

    const insp1Ref = doc(collection(db, 'inspections'));
    const insp2Ref = doc(collection(db, 'inspections'));

    const batch = writeBatch(db);

    batch.set(metaRef, {
      ownerId: uid,
      sampleSeeded: true,
      createdAt: serverTimestamp(),
    });

    // 2 Master SKU Biji Plastik (Curah 50 zak/plt & Pallet 55 zak/plt)
    batch.set(p1Ref, {
      ownerId: uid,
      sku: 'PP-INJ-TRILENE',
      name: 'PP Injection Trilene HI10HO',
      grade: 'Injection Grade',
      supplier: 'PT Chandra Asri Pacific',
      handlingType: 'Curah',
      totalStock: 100,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(p2Ref, {
      ownerId: uid,
      sku: 'HDPE-BLW-ASRENE',
      name: 'HDPE Blowing Asrene UB5502',
      grade: 'Blowing Grade',
      supplier: 'PT Lotte Chemical Titan',
      handlingType: 'Pallet',
      totalStock: 65,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // 3 Lokasi Gudang (Merah = Full, Kuning = Tidak Full, Hijau = Kosong)
    batch.set(loc1Ref, {
      ownerId: uid,
      area: 'Zona A',
      areaNo: 'A-01',
      handlingType: 'Curah',
      capacityZak: 100,
      occupiedZak: 100,
      notes: 'Kapasitas 2 Pallet Curah (2 x 50 zak)',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(loc2Ref, {
      ownerId: uid,
      area: 'Zona A',
      areaNo: 'A-02',
      handlingType: 'Pallet',
      capacityZak: 110,
      occupiedZak: 65,
      notes: 'Kapasitas 2 Pallet Palletan (2 x 55 zak)',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(loc3Ref, {
      ownerId: uid,
      area: 'Zona B',
      areaNo: 'B-01',
      handlingType: 'Curah',
      capacityZak: 150,
      occupiedZak: 0,
      notes: 'Slot kosong siap penerimaan 3 pallet curah',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // 2 Lot Stok Awal
    batch.set(b1Ref, {
      ownerId: uid,
      productId: p1Ref.id,
      sku: 'PP-INJ-TRILENE',
      productName: 'PP Injection Trilene HI10HO',
      grade: 'Injection Grade',
      handlingType: 'Curah',
      batchCode: 'LOT-CAP-2611A',
      receiptNo: 'MSK-BMA-001',
      locationId: loc1Ref.id,
      areaName: 'Zona A',
      rackLocation: 'A-01',
      supplier: 'PT Chandra Asri Pacific',
      initialQty: 100,
      remainingQty: 100,
      unitCost: 485000,
      receivedAt: Timestamp.fromDate(new Date(now - 10 * dayMs)),
      status: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(b2Ref, {
      ownerId: uid,
      productId: p2Ref.id,
      sku: 'HDPE-BLW-ASRENE',
      productName: 'HDPE Blowing Asrene UB5502',
      grade: 'Blowing Grade',
      handlingType: 'Pallet',
      batchCode: 'LOT-LCT-2612B',
      receiptNo: 'MSK-BMA-002',
      locationId: loc2Ref.id,
      areaName: 'Zona A',
      rackLocation: 'A-02',
      supplier: 'PT Lotte Chemical Titan',
      initialQty: 65,
      remainingQty: 65,
      unitCost: 515000,
      receivedAt: Timestamp.fromDate(new Date(now - 3 * dayMs)),
      status: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // 2 Rekapan Pengecekan Operasional
    batch.set(insp1Ref, {
      ownerId: uid,
      category: 'FORKLIFT',
      unitName: 'Forklift Toyota 2.5T #01',
      inspectorName: 'Hendra Wijaya',
      overallStatus: 'Layak',
      checklist: [
        { item: 'Rem & Pedal Kopling', condition: 'Baik', note: 'Responsif' },
        { item: 'Garpu (Fork) & Mast Hidrolik', condition: 'Baik', note: 'Tidak ada kebocoran' },
        { item: 'Ban & Tekanan Angin', condition: 'Baik', note: 'Layak jalan' },
      ],
      summaryNote: 'Unit siap operasional angkat pallet biji plastik.',
      checkedAt: Timestamp.fromDate(new Date(now - 1 * dayMs)),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(insp2Ref, {
      ownerId: uid,
      category: 'GENSET',
      unitName: 'Genset Perkins 100 kVA',
      inspectorName: 'Agus Setiawan',
      overallStatus: 'Perlu Perawatan',
      checklist: [
        { item: 'Level Bahan Bakar Solar', condition: 'Baik', note: 'Tangki 85%' },
        { item: 'Oli Mesin & Filter', condition: 'Cukup', note: 'Jadwalkan ganti oli 20 jam lagi' },
        { item: 'Tegangan Aki Starter', condition: 'Baik', note: '24.6 V normal' },
      ],
      summaryNote: 'Perlu penggantian oli berkala minggu depan.',
      checkedAt: Timestamp.fromDate(new Date(now - 2 * dayMs)),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `warehouseMeta/meta_${uid}`);
  }
}
