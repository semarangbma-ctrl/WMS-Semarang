import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowDownToLine,
  ArrowUpFromLine,
  CheckCircle2,
  Edit3,
  FileText,
  History,
  Layers,
  MapPin,
  Package,
  Plus,
  Scale,
  Search,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import {
  calculatePalletEstimate,
  calculateWeightKg,
  computeFifoAllocation,
  formatCurrencyIDR,
  formatDateShortID,
  formatDateTimeID,
  formatNumberID,
  getZakPerPallet,
} from '../lib/fifoEngine';
import {
  addInboundMultiLot,
  createProduct,
  createTransactionRecord,
  createWarehouseLocation,
  deleteWarehouseLocation,
  markShipmentCompleted,
  MultiLotLineInput,
  performStockOpname,
  processOutboundShipment,
  updateProductMetadata,
  updateTransactionPayment,
  updateWarehouseLocation,
} from '../services/wmsService';
import {
  BLUEPRINT_LIMITS,
  DispatchMode,
  HandlingType,
  InboundSource,
  PaymentStatus,
  Product,
  Shipment,
  StockBatch,
  StockMovement,
  StockOpname,
  StokSubMenu,
  TransactionRecord,
  TransactionType,
  WarehouseLocation,
} from '../types/wms';

interface StokViewProps {
  ownerId: string;
  activeSubMenu: StokSubMenu;
  onSelectSubMenu: (sub: StokSubMenu) => void;
  activeMasterTab: 'sku' | 'lokasi';
  onSelectMasterTab: (tab: 'sku' | 'lokasi') => void;
  products: Product[];
  locations: WarehouseLocation[];
  batches: StockBatch[];
  shipments: Shipment[];
  movements: StockMovement[];
  opnames: StockOpname[];
  transactions: TransactionRecord[];
  onInspectShipment: (s: Shipment) => void;
}

const SUB_MENUS: {
  id: StokSubMenu;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'master', label: 'Master SKU & Lokasi', icon: Layers },
  { id: 'masuk', label: 'Barang Masuk (Multi-Lot)', icon: ArrowDownToLine },
  { id: 'keluar', label: 'Barang Keluar (FIFO)', icon: ArrowUpFromLine },
  { id: 'kartu_stok', label: 'Kartu Stok', icon: History },
  { id: 'opname', label: 'Stok Opname', icon: Scale },
  { id: 'transaksi', label: 'Rekap Transaksi & Pembayaran', icon: Wallet },
];

export const StokView: React.FC<StokViewProps> = ({
  ownerId,
  activeSubMenu,
  onSelectSubMenu,
  activeMasterTab,
  onSelectMasterTab,
  products,
  locations,
  batches,
  shipments,
  movements,
  opnames,
  transactions,
  onInspectShipment,
}) => {
  // === STATE SUBMENU 1: MASTER SKU & LOKASI ===
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [skuInput, setSkuInput] = useState('');
  const [nameInput, setNameInput] = useState('');
  const [gradeInput, setGradeInput] = useState('Injection Grade');
  const [supplierInput, setSupplierInput] = useState('');
  const [handlingInput, setHandlingInput] = useState<HandlingType>('Curah');
  const [skuSaving, setSkuSaving] = useState(false);
  const [skuFeedback, setSkuFeedback] = useState<{
    type: 'ok' | 'err';
    msg: string;
  } | null>(null);

  const [editSkuName, setEditSkuName] = useState('');
  const [editSkuGrade, setEditSkuGrade] = useState('');
  const [editSkuSupplier, setEditSkuSupplier] = useState('');
  const [editSkuHandling, setEditSkuHandling] = useState<HandlingType>('Curah');
  const [editSkuSaving, setEditSkuSaving] = useState(false);
  const [editSkuError, setEditSkuError] = useState<string | null>(null);

  const [editingLocation, setEditingLocation] =
    useState<WarehouseLocation | null>(null);
  const [areaNoInput, setAreaNoInput] = useState('');
  const [areaInput, setAreaInput] = useState('Zona A');
  const [locHandlingInput, setLocHandlingInput] = useState<HandlingType>('Curah');
  const [locPalletCountInput, setLocPalletCountInput] = useState<string>('2');
  const [capacityZakInput, setCapacityZakInput] = useState<string>('100');
  const [locNotesInput, setLocNotesInput] = useState('');
  const [locSaving, setLocSaving] = useState(false);
  const [locFeedback, setLocFeedback] = useState<{
    type: 'ok' | 'err';
    msg: string;
  } | null>(null);
  const [locSearch, setLocSearch] = useState('');
  const [inspectLocationId, setInspectLocationId] = useState<string | null>(null);

  const [editLocAreaNo, setEditLocAreaNo] = useState('');
  const [editLocArea, setEditLocArea] = useState('');
  const [editLocHandling, setEditLocHandling] = useState<HandlingType>('Curah');
  const [editLocPalletCount, setEditLocPalletCount] = useState<string>('2');
  const [editLocCapacityZak, setEditLocCapacityZak] = useState<string>('100');
  const [editLocNotes, setEditLocNotes] = useState('');
  const [editLocSaving, setEditLocSaving] = useState(false);
  const [editLocError, setEditLocError] = useState<string | null>(null);

  // === STATE SUBMENU 2: BARANG MASUK (MULTI-LOT) ===
  const [inSkuInput, setInSkuInput] = useState('');
  const [inSkuInitialized, setInSkuInitialized] = useState(false);
  const [inSkuFocused, setInSkuFocused] = useState(false);
  const [inNewName, setInNewName] = useState('');
  const [inNewGrade, setInNewGrade] = useState('Injection Grade');
  const [inNewSupplier, setInNewSupplier] = useState('');
  const [inNewHandling, setInNewHandling] = useState<HandlingType>('Curah');
  const [inInboundSource, setInInboundSource] =
    useState<InboundSource>('Barang Bukit');
  const [inReceiptNo, setInReceiptNo] = useState('');
  const [inReceivedDate, setInReceivedDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [inNote, setInNote] = useState('');
  const [inLots, setInLots] = useState<MultiLotLineInput[]>([
    { batchCode: '', locationId: '', qtyZak: 50, unitCost: 485000 },
  ]);
  const [inSaving, setInSaving] = useState(false);
  const [inFeedback, setInFeedback] = useState<{
    type: 'ok' | 'err';
    msg: string;
  } | null>(null);

  // === STATE SUBMENU 3: BARANG KELUAR (FIFO & LOKASI KHUSUS) ===
  const [outProductId, setOutProductId] = useState('');
  const [outDispatchMode, setOutDispatchMode] = useState<DispatchMode>('FIFO');
  const [outCustomLocId, setOutCustomLocId] = useState('');
  const [outQtyZak, setOutQtyZak] = useState(25);
  const [outShipmentNo, setOutShipmentNo] = useState('');
  const [outRecipient, setOutRecipient] = useState('');
  const [outDestination, setOutDestination] = useState('');
  const [outNotes, setOutNotes] = useState('');
  const [outRecordTx, setOutRecordTx] = useState(true);
  const [outSellingPrice, setOutSellingPrice] = useState(525000);
  const [outPayStatus, setOutPayStatus] = useState<PaymentStatus>('Belum Lunas');
  const [outPayMethod, setOutPayMethod] = useState('Transfer Bank');
  const [outPaidAmount, setOutPaidAmount] = useState(0);
  const [outDueDate, setOutDueDate] = useState('');
  const [outSaving, setOutSaving] = useState(false);
  const [outFeedback, setOutFeedback] = useState<{
    type: 'ok' | 'err';
    msg: string;
  } | null>(null);

  // === STATE SUBMENU 4: KARTU STOK ===
  const [cardSearch, setCardSearch] = useState('');
  const [cardSkuFilter, setCardSkuFilter] = useState('ALL');
  const [cardTypeFilter, setCardTypeFilter] = useState('ALL');

  // === STATE SUBMENU 5: STOK OPNAME ===
  const [opnameBatchId, setOpnameBatchId] = useState('');
  const [opnamePhysicalQty, setOpnamePhysicalQty] = useState(0);
  const [opnameAuditor, setOpnameAuditor] = useState('');
  const [opnameReason, setOpnameReason] = useState('');
  const [opnameNo, setOpnameNo] = useState('');
  const [opnameSaving, setOpnameSaving] = useState(false);
  const [opnameFeedback, setOpnameFeedback] = useState<{
    type: 'ok' | 'err';
    msg: string;
  } | null>(null);

  // === STATE SUBMENU 6: REKAP TRANSAKSI & PEMBAYARAN ===
  const [txFilterType, setTxFilterType] = useState<'ALL' | TransactionType>('ALL');
  const [txFilterStatus, setTxFilterStatus] = useState<'ALL' | PaymentStatus>('ALL');
  const [editingTx, setEditingTx] = useState<TransactionRecord | null>(null);
  const [editPaid, setEditPaid] = useState(0);
  const [editPayStatus, setEditPayStatus] = useState<PaymentStatus>('Lunas');
  const [editPayMethod, setEditPayMethod] = useState('Transfer Bank');
  const [editDueDate, setEditDueDate] = useState('');
  const [editPayNotes, setEditPayNotes] = useState('');
  const [showNewTxForm, setShowNewTxForm] = useState(false);
  const [newTxType, setNewTxType] = useState<TransactionType>('PENJUALAN');
  const [newTxRef, setNewTxRef] = useState('');
  const [newTxParty, setNewTxParty] = useState('');
  const [newTxDesc, setNewTxDesc] = useState('');
  const [newTxZak, setNewTxZak] = useState(0);
  const [newTxTotal, setNewTxTotal] = useState(0);
  const [newTxPaid, setNewTxPaid] = useState(0);
  const [newTxStatus, setNewTxStatus] = useState<PaymentStatus>('Belum Lunas');
  const [newTxMethod, setNewTxMethod] = useState('Transfer Bank');
  const [newTxDue, setNewTxDue] = useState('');
  const [txFeedback, setTxFeedback] = useState<{
    type: 'ok' | 'err';
    msg: string;
  } | null>(null);

  // Auto-select first product / location for forms
  useEffect(() => {
    if (!inSkuInitialized && products.length > 0) {
      setInSkuInput(products[0].sku);
      setInSkuInitialized(true);
    }
    if (!outProductId && products.length > 0) {
      setOutProductId(products[0].id);
    }
  }, [products, inSkuInitialized, outProductId]);

  useEffect(() => {
    if (locations.length > 0) {
      setInLots((prev) =>
        prev.map((row) =>
          row.locationId ? row : { ...row, locationId: locations[0].id }
        )
      );
    }
  }, [locations]);

  // === HANDLER MASTER SKU ===
  const resetProductForm = () => {
    setSkuInput('');
    setNameInput('');
    setGradeInput('Injection Grade');
    setSupplierInput('');
    setHandlingInput('Curah');
  };

  const handleEditProduct = (p: Product) => {
    setEditingProduct(p);
    setEditSkuName(p.name ?? '');
    setEditSkuGrade(p.grade ?? '');
    setEditSkuSupplier(p.supplier ?? '');
    setEditSkuHandling(p.handlingType ?? 'Curah');
    setEditSkuError(null);
    setSkuFeedback(null);
  };

  const handleSubmitProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setSkuFeedback(null);
    setSkuSaving(true);
    try {
      await createProduct({
        ownerId,
        sku: skuInput,
        name: nameInput,
        grade: gradeInput,
        supplier: supplierInput,
        handlingType: handlingInput,
      });
      setSkuFeedback({
        type: 'ok',
        msg: `SKU baru ${skuInput.toUpperCase()} berhasil ditambahkan.`,
      });
      resetProductForm();
    } catch (err) {
      setSkuFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Gagal menyimpan Master SKU.',
      });
    } finally {
      setSkuSaving(false);
    }
  };

  const handleSaveEditProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;
    setEditSkuError(null);
    setEditSkuSaving(true);
    try {
      await updateProductMetadata(editingProduct.id, {
        name: editSkuName,
        grade: editSkuGrade,
        supplier: editSkuSupplier,
        handlingType: editSkuHandling,
      });
      setSkuFeedback({
        type: 'ok',
        msg: `Master SKU ${editingProduct.sku} berhasil diperbarui.`,
      });
      setEditingProduct(null);
    } catch (err) {
      setEditSkuError(
        err instanceof Error ? err.message : 'Gagal memperbarui Master SKU.'
      );
    } finally {
      setEditSkuSaving(false);
    }
  };

  // === HANDLER MASTER LOKASI & KAPASITAS ===
  const resetLocationForm = () => {
    setAreaNoInput('');
    setAreaInput('Zona A');
    setLocHandlingInput('Curah');
    setLocPalletCountInput('2');
    setCapacityZakInput('100');
    setLocNotesInput('');
  };

  const handleLocHandlingChange = (nextType: HandlingType) => {
    setLocHandlingInput(nextType);
    const perPallet = getZakPerPallet(nextType);
    const pallets = Math.max(1, Math.round(Number(locPalletCountInput) || 1));
    setLocPalletCountInput(String(pallets));
    setCapacityZakInput(String(pallets * perPallet));
  };

  const handleLocPalletCountChange = (raw: string) => {
    setLocPalletCountInput(raw);
    const parsed = Number(raw);
    if (raw.trim() !== '' && Number.isFinite(parsed) && parsed > 0) {
      const safeCount = Math.max(1, Math.round(parsed));
      setCapacityZakInput(String(safeCount * getZakPerPallet(locHandlingInput)));
    }
  };

  const handleEditLocation = (loc: WarehouseLocation) => {
    const inferredType: HandlingType =
      loc.handlingType ??
      (loc.capacityZak % 55 === 0 && loc.capacityZak % 50 !== 0
        ? 'Pallet'
        : 'Curah');
    const perPallet = getZakPerPallet(inferredType);
    const safeCap = Math.max(1, Math.round(Number(loc.capacityZak) || perPallet));
    setEditingLocation(loc);
    setEditLocAreaNo(loc.areaNo ?? '');
    setEditLocArea(loc.area ?? '');
    setEditLocHandling(inferredType);
    setEditLocPalletCount(String(Math.max(1, Math.round(safeCap / perPallet))));
    setEditLocCapacityZak(String(safeCap));
    setEditLocNotes(loc.notes ?? '');
    setEditLocError(null);
    setLocFeedback(null);
  };

  const handleSubmitLocation = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocFeedback(null);
    const parsedCap = Math.floor(Number(capacityZakInput));
    if (!Number.isFinite(parsedCap) || parsedCap < 1) {
      setLocFeedback({
        type: 'err',
        msg: 'Kapasitas maksimal penyimpanan minimal 1 zak.',
      });
      return;
    }

    setLocSaving(true);
    try {
      await createWarehouseLocation({
        ownerId,
        area: areaInput,
        areaNo: areaNoInput,
        handlingType: locHandlingInput,
        capacityZak: parsedCap,
        notes: locNotesInput,
      });
      setLocFeedback({
        type: 'ok',
        msg: `Master Lokasi ${areaNoInput.trim().toUpperCase()} (${locHandlingInput} · maks ${formatNumberID(parsedCap)} zak) ditambahkan.`,
      });
      resetLocationForm();
    } catch (err) {
      setLocFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Gagal menyimpan lokasi.',
      });
    } finally {
      setLocSaving(false);
    }
  };

  const handleSaveEditLocation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingLocation) return;
    setEditLocError(null);

    const parsedCap = Math.floor(Number(editLocCapacityZak));
    if (!Number.isFinite(parsedCap) || parsedCap < 1) {
      setEditLocError('Kapasitas maksimal penyimpanan minimal 1 zak.');
      return;
    }
    if (!editLocAreaNo.trim() || !editLocArea.trim()) {
      setEditLocError('Kode Lokasi dan Zona wajib diisi.');
      return;
    }

    setEditLocSaving(true);
    try {
      const nextArea = editLocArea.trim();
      const nextAreaNo = editLocAreaNo.trim().toUpperCase();
      const locationChanged =
        nextArea !== editingLocation.area ||
        nextAreaNo !== editingLocation.areaNo;
      const batchIdsToSync = locationChanged
        ? batches
            .filter((b) => b.locationId === editingLocation.id)
            .map((b) => b.id)
        : [];

      await updateWarehouseLocation(editingLocation.id, {
        area: nextArea,
        areaNo: nextAreaNo,
        handlingType: editLocHandling,
        capacityZak: parsedCap,
        notes: editLocNotes,
        batchIdsToSync,
      });

      setLocFeedback({
        type: 'ok',
        msg: `Master Lokasi ${nextAreaNo} (${editLocHandling} · maks ${formatNumberID(parsedCap)} zak) berhasil diperbarui.`,
      });
      setEditingLocation(null);
    } catch (err) {
      setEditLocError(
        err instanceof Error ? err.message : 'Gagal memperbarui Master Lokasi.'
      );
    } finally {
      setEditLocSaving(false);
    }
  };

  const handleDeleteLocation = async (loc: WarehouseLocation) => {
    const summary = locationStockSummaryMap.get(loc.id);
    const currentOccupied = summary?.totalZak ?? loc.occupiedZak;
    if (currentOccupied > 0) {
      setLocFeedback({
        type: 'err',
        msg: `Lokasi ${loc.areaNo} tidak bisa dihapus karena masih terisi ${currentOccupied} zak.`,
      });
      return;
    }
    try {
      await deleteWarehouseLocation(loc.id);
      setLocFeedback({
        type: 'ok',
        msg: `Lokasi ${loc.areaNo} berhasil dihapus.`,
      });
    } catch (err) {
      setLocFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Gagal menghapus lokasi.',
      });
    }
  };

  // === HANDLER BARANG MASUK MULTI-LOT ===
  const selectedInboundProduct = useMemo(() => {
    const normalized = inSkuInput.trim().toUpperCase();
    if (!normalized) return null;
    return products.find((p) => p.sku.toUpperCase() === normalized) ?? null;
  }, [products, inSkuInput]);

  const inboundSkuSuggestions = useMemo(() => {
    const q = inSkuInput.trim().toLowerCase();
    if (!q) return products.slice(0, 12);
    return products
      .filter(
        (p) =>
          p.sku.toLowerCase().includes(q) ||
          p.name.toLowerCase().includes(q) ||
          p.grade.toLowerCase().includes(q) ||
          p.supplier.toLowerCase().includes(q)
      )
      .slice(0, 12);
  }, [products, inSkuInput]);

  const isManualNewSku =
    inSkuInput.trim().length >= BLUEPRINT_LIMITS.skuMin &&
    !selectedInboundProduct;

  const effectiveInboundHandling: HandlingType = selectedInboundProduct
    ? selectedInboundProduct.handlingType
    : inNewHandling;

  const inboundTotals = useMemo(() => {
    const totalZak = inLots.reduce(
      (s, l) => s + (Number.isFinite(l.qtyZak) ? Math.max(0, l.qtyZak) : 0),
      0
    );
    return {
      totalZak,
      totalKg: calculateWeightKg(totalZak),
      totalPallets: calculatePalletEstimate(totalZak, effectiveInboundHandling),
    };
  }, [inLots, effectiveInboundHandling]);

  const handleAddLotRow = () => {
    setInLots((prev) => [
      ...prev,
      {
        batchCode: '',
        locationId: locations[0]?.id ?? '',
        qtyZak: 50,
        unitCost: prev[prev.length - 1]?.unitCost ?? 485000,
      },
    ]);
  };

  const handleRemoveLotRow = (idx: number) => {
    setInLots((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev));
  };

  const handleSubmitInbound = async (e: React.FormEvent) => {
    e.preventDefault();
    setInFeedback(null);
    const trimmedSku = inSkuInput.trim();
    if (!trimmedSku) {
      setInFeedback({
        type: 'err',
        msg: 'Ketik atau pilih Master SKU terlebih dahulu.',
      });
      return;
    }
    if (locations.length === 0) {
      setInFeedback({
        type: 'err',
        msg: 'Buat minimal 1 Lokasi di menu Master SKU & Lokasi terlebih dahulu.',
      });
      return;
    }

    setInSaving(true);
    try {
      const receipt =
        inReceiptNo.trim() || `MSK-${Date.now().toString().slice(-6)}`;
      await addInboundMultiLot({
        ownerId,
        productId: selectedInboundProduct?.id,
        newProduct: selectedInboundProduct
          ? undefined
          : {
              sku: trimmedSku,
              name: inNewName,
              grade: inNewGrade,
              supplier: inNewSupplier,
              handlingType: inNewHandling,
            },
        receiptNo: receipt,
        inboundSource: inInboundSource,
        receivedAt: new Date(`${inReceivedDate}T08:00:00`),
        note: inNote,
        lots: inLots,
      });

      setInFeedback({
        type: 'ok',
        msg: `Penerimaan ${inInboundSource} (${inLots.length} lot · ${formatNumberID(inboundTotals.totalZak)} zak / ${formatNumberID(inboundTotals.totalKg)} kg) berhasil disimpan.`,
      });
      setInReceiptNo('');
      setInNote('');
      if (!selectedInboundProduct) {
        setInNewName('');
        setInNewSupplier('');
      }
      setInLots([
        {
          batchCode: '',
          locationId: locations[0]?.id ?? '',
          qtyZak: 50,
          unitCost: 485000,
        },
      ]);
    } catch (err) {
      setInFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Gagal mencatat barang masuk.',
      });
    } finally {
      setInSaving(false);
    }
  };

  // === HANDLER BARANG KELUAR (FIFO & LOKASI KHUSUS) ===
  const selectedOutboundProduct = useMemo(
    () => products.find((p) => p.id === outProductId) ?? null,
    [products, outProductId]
  );

  const productActiveBatches = useMemo(
    () =>
      batches.filter(
        (b) => b.productId === outProductId && b.remainingQty > 0
      ),
    [batches, outProductId]
  );

  // Daftar lokasi yang memiliki stok SKU terpilih (untuk Request Lokasi Khusus)
  const locationsWithProductStock = useMemo(() => {
    const map = new Map<
      string,
      { locationId: string; areaName: string; areaNo: string; availableZak: number }
    >();
    for (const b of productActiveBatches) {
      const prev = map.get(b.locationId);
      if (prev) {
        prev.availableZak += b.remainingQty;
      } else {
        map.set(b.locationId, {
          locationId: b.locationId,
          areaName: b.areaName,
          areaNo: b.rackLocation,
          availableZak: b.remainingQty,
        });
      }
    }
    return Array.from(map.values());
  }, [productActiveBatches]);

  useEffect(() => {
    if (
      outDispatchMode === 'CUSTOM_LOCATION' &&
      locationsWithProductStock.length > 0 &&
      !locationsWithProductStock.some((l) => l.locationId === outCustomLocId)
    ) {
      setOutCustomLocId(locationsWithProductStock[0].locationId);
    }
  }, [outDispatchMode, locationsWithProductStock, outCustomLocId]);

  const fifoSimulation = useMemo(
    () =>
      computeFifoAllocation(
        productActiveBatches,
        outQtyZak,
        BLUEPRINT_LIMITS.fifoMaxAllocations,
        outDispatchMode,
        outCustomLocId
      ),
    [productActiveBatches, outQtyZak, outDispatchMode, outCustomLocId]
  );

  const handleSubmitOutbound = async (e: React.FormEvent) => {
    e.preventDefault();
    setOutFeedback(null);
    if (!selectedOutboundProduct) {
      setOutFeedback({ type: 'err', msg: 'Pilih SKU barang yang akan dikirim.' });
      return;
    }

    const chosenLoc = locationsWithProductStock.find(
      (l) => l.locationId === outCustomLocId
    );
    const sjNum =
      outShipmentNo.trim() || `SJ-${Date.now().toString().slice(-6)}`;

    setOutSaving(true);
    try {
      const shipmentId = await processOutboundShipment({
        ownerId,
        shipmentNumber: sjNum,
        productId: selectedOutboundProduct.id,
        destination: outDestination,
        recipientName: outRecipient,
        qty: outQtyZak,
        notes: outNotes,
        dispatchMode: outDispatchMode,
        requestedLocationId:
          outDispatchMode === 'CUSTOM_LOCATION' ? outCustomLocId : undefined,
        requestedLocationLabel:
          outDispatchMode === 'CUSTOM_LOCATION' && chosenLoc
            ? `${chosenLoc.areaNo} (${chosenLoc.areaName})`
            : undefined,
        candidateBatchIds: productActiveBatches.map((b) => b.id),
        recordTransaction: outRecordTx,
        sellingUnitPrice: outSellingPrice,
        paymentMethod: outPayMethod,
        paymentStatus: outPayStatus,
        paidAmount: outPaidAmount,
        dueDate: outDueDate,
      });

      setOutFeedback({
        type: 'ok',
        msg: `Pengiriman ${sjNum.toUpperCase()} (${formatNumberID(outQtyZak)} zak / ${formatNumberID(calculateWeightKg(outQtyZak))} kg) berhasil diproses dan laporan otomatis telah dibuat.`,
      });
      setOutShipmentNo('');
      setOutRecipient('');
      setOutDestination('');
      setOutNotes('');
      void shipmentId;
    } catch (err) {
      setOutFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Gagal memproses barang keluar.',
      });
    } finally {
      setOutSaving(false);
    }
  };

  // === HANDLER STOK OPNAME ===
  const activeBatches = useMemo(
    () => batches.filter((b) => b.remainingQty > 0),
    [batches]
  );

  // Ringkasan isi per lokasi dari batch aktif + fallback occupiedZak agar sinkron dengan Denah Lokasi
  const locationStockSummaryMap = useMemo(() => {
    const map = new Map<
      string,
      {
        totalZak: number;
        batches: StockBatch[];
        primaryProductName: string;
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
      });
    }
    return map;
  }, [locations, activeBatches]);

  // Menampilkan semua lokasi yang diinput (tidak ada yang disembunyikan secara default)
  const visibleLocations = useMemo(() => {
    const q = locSearch.trim().toLowerCase();
    if (!q) return locations;
    return locations.filter((loc) => {
      const summary = locationStockSummaryMap.get(loc.id);
      const productText = summary?.primaryProductName.toLowerCase() ?? '';
      return (
        loc.areaNo.toLowerCase().includes(q) ||
        loc.area.toLowerCase().includes(q) ||
        loc.notes.toLowerCase().includes(q) ||
        productText.includes(q)
      );
    });
  }, [locations, locSearch, locationStockSummaryMap]);

  const inspectedLocation = useMemo(
    () => locations.find((l) => l.id === inspectLocationId) ?? null,
    [locations, inspectLocationId]
  );
  const inspectedLocationDetail = inspectedLocation
    ? locationStockSummaryMap.get(inspectedLocation.id) ?? null
    : null;

  const selectedOpnameBatch = useMemo(
    () => batches.find((b) => b.id === opnameBatchId) ?? null,
    [batches, opnameBatchId]
  );

  useEffect(() => {
    if (!opnameBatchId && activeBatches.length > 0) {
      setOpnameBatchId(activeBatches[0].id);
      setOpnamePhysicalQty(activeBatches[0].remainingQty);
    }
  }, [activeBatches, opnameBatchId]);

  const handleSelectOpnameBatch = (id: string) => {
    setOpnameBatchId(id);
    const b = batches.find((item) => item.id === id);
    if (b) {
      setOpnamePhysicalQty(b.remainingQty);
    }
  };

  const handleSubmitOpname = async (e: React.FormEvent) => {
    e.preventDefault();
    setOpnameFeedback(null);
    if (!selectedOpnameBatch) {
      setOpnameFeedback({ type: 'err', msg: 'Pilih Lot yang akan di-opname.' });
      return;
    }
    setOpnameSaving(true);
    try {
      const no = opnameNo.trim() || `OPN-${Date.now().toString().slice(-6)}`;
      await performStockOpname({
        ownerId,
        opnameNo: no,
        batchId: selectedOpnameBatch.id,
        physicalQty: opnamePhysicalQty,
        reason: opnameReason,
        auditorName: opnameAuditor,
      });
      setOpnameFeedback({
        type: 'ok',
        msg: `Stok opname ${no.toUpperCase()} tersimpan. Stok lot, SKU, denah lokasi, dan kartu stok telah disesuaikan.`,
      });
      setOpnameNo('');
      setOpnameReason('');
    } catch (err) {
      setOpnameFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Gagal menyimpan stok opname.',
      });
    } finally {
      setOpnameSaving(false);
    }
  };

  // === FILTER KARTU STOK ===
  const filteredMovements = useMemo(() => {
    const q = cardSearch.trim().toLowerCase();
    return movements.filter((m) => {
      if (cardSkuFilter !== 'ALL' && m.productId !== cardSkuFilter) return false;
      if (cardTypeFilter !== 'ALL' && m.type !== cardTypeFilter) return false;
      if (!q) return true;
      return (
        m.referenceNo.toLowerCase().includes(q) ||
        m.batchCode.toLowerCase().includes(q) ||
        m.productName.toLowerCase().includes(q) ||
        m.rackLocation.toLowerCase().includes(q)
      );
    });
  }, [movements, cardSkuFilter, cardTypeFilter, cardSearch]);

  // === TRANSAKSI & PEMBAYARAN ===
  const txSummary = useMemo(() => {
    let totalPenjualan = 0;
    let piutangBelumLunas = 0;
    let totalPembelian = 0;
    let hutangBelumLunas = 0;
    for (const t of transactions) {
      const sisa = Math.max(0, t.totalAmount - t.paidAmount);
      if (t.txType === 'PENJUALAN') {
        totalPenjualan += t.totalAmount;
        piutangBelumLunas += sisa;
      } else {
        totalPembelian += t.totalAmount;
        hutangBelumLunas += sisa;
      }
    }
    return { totalPenjualan, piutangBelumLunas, totalPembelian, hutangBelumLunas };
  }, [transactions]);

  const filteredTransactions = useMemo(() => {
    return transactions.filter((t) => {
      if (txFilterType !== 'ALL' && t.txType !== txFilterType) return false;
      if (txFilterStatus !== 'ALL' && t.paymentStatus !== txFilterStatus)
        return false;
      return true;
    });
  }, [transactions, txFilterType, txFilterStatus]);

  const openEditPaymentModal = (t: TransactionRecord) => {
    setEditingTx(t);
    setEditPaid(t.paidAmount);
    setEditPayStatus(t.paymentStatus);
    setEditPayMethod(t.paymentMethod);
    setEditDueDate(t.dueDate);
    setEditPayNotes(t.notes);
  };

  const handleSavePaymentUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTx) return;
    setTxFeedback(null);
    try {
      await updateTransactionPayment(editingTx.id, editingTx.totalAmount, {
        paidAmount: editPaid,
        paymentStatus: editPayStatus,
        paymentMethod: editPayMethod,
        dueDate: editDueDate,
        notes: editPayNotes,
      });
      setTxFeedback({
        type: 'ok',
        msg: `Pembayaran untuk ${editingTx.referenceNo} berhasil diperbarui.`,
      });
      setEditingTx(null);
    } catch (err) {
      setTxFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Gagal memperbarui pembayaran.',
      });
    }
  };

  const handleCreateManualTx = async (e: React.FormEvent) => {
    e.preventDefault();
    setTxFeedback(null);
    try {
      await createTransactionRecord({
        ownerId,
        txType: newTxType,
        referenceNo: newTxRef || `TRX-${Date.now().toString().slice(-6)}`,
        counterparty: newTxParty,
        description: newTxDesc,
        totalQtyZak: newTxZak,
        totalAmount: newTxTotal,
        paidAmount: newTxPaid,
        paymentStatus: newTxStatus,
        paymentMethod: newTxMethod,
        dueDate: newTxDue,
        notes: '',
        txDate: new Date(),
      });
      setTxFeedback({ type: 'ok', msg: 'Transaksi baru berhasil dicatat.' });
      setShowNewTxForm(false);
      setNewTxRef('');
      setNewTxParty('');
      setNewTxDesc('');
      setNewTxZak(0);
      setNewTxTotal(0);
      setNewTxPaid(0);
    } catch (err) {
      setTxFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Gagal mencatat transaksi.',
      });
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
          Manajemen Stok Gudang Biji Plastik
        </h1>
        <p className="text-xs sm:text-sm text-slate-600 mt-1">
          Kelola Master SKU & Lokasi, Multi-Lot Masuk, Pengeluaran FIFO / Lokasi Khusus, Kartu Stok, Opname, dan Pembayaran.
        </p>
      </div>

      {/* Sub-Menu Navigation: 2 kolom di HP agar mudah disentuh, fleksibel rapi di PC */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:flex lg:flex-wrap items-center gap-2">
        {SUB_MENUS.map((sub) => {
          const Icon = sub.icon;
          const active = activeSubMenu === sub.id;
          return (
            <button
              key={sub.id}
              type="button"
              onClick={() => onSelectSubMenu(sub.id)}
              className={`inline-flex items-center justify-center sm:justify-start gap-2 px-3.5 py-2.5 min-h-[44px] lg:min-h-[40px] text-xs sm:text-sm font-medium rounded-xl border transition-colors whitespace-nowrap ${
                active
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

      {/* ================= SUBMENU 1: MASTER SKU & LOKASI ================= */}
      {activeSubMenu === 'master' && (
        <div className="space-y-6">
          {/* Sub-Tab Switcher Terpisah: Master SKU vs Master Lokasi */}
          <div className="bg-white border border-emerald-200/80 rounded-xl p-1.5 inline-grid grid-cols-2 gap-1.5 w-full sm:w-auto">
            <button
              type="button"
              onClick={() => onSelectMasterTab('sku')}
              className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[42px] text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap ${
                activeMasterTab === 'sku'
                  ? 'bg-emerald-700 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-emerald-50 hover:text-emerald-900'
              }`}
            >
              <Package className="w-4 h-4 shrink-0" />
              <span>Master SKU ({products.length})</span>
            </button>
            <button
              type="button"
              onClick={() => onSelectMasterTab('lokasi')}
              className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[42px] text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap ${
                activeMasterTab === 'lokasi'
                  ? 'bg-emerald-700 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-emerald-50 hover:text-emerald-900'
              }`}
            >
              <MapPin className="w-4 h-4 shrink-0" />
              <span>Master Lokasi ({locations.length})</span>
            </button>
          </div>

          {/* SUB-TAB A: MASTER SKU BIJI PLASTIK */}
          {activeMasterTab === 'sku' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <form
                onSubmit={handleSubmitProduct}
                className="lg:col-span-4 bg-white border border-emerald-200/80 rounded-xl p-5 space-y-4"
              >
                <div className="flex items-center justify-between border-b border-emerald-100 pb-3">
                  <h2 className="text-base font-semibold text-slate-900">
                    Tambah Master SKU
                  </h2>
                </div>

                {skuFeedback && (
                  <div
                    className={`p-3 rounded-lg text-xs border flex items-center gap-2 ${
                      skuFeedback.type === 'ok'
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                        : 'bg-red-50 border-red-200 text-red-700'
                    }`}
                  >
                    {skuFeedback.type === 'ok' ? (
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                    ) : (
                      <AlertCircle className="w-4 h-4 shrink-0" />
                    )}
                    <span>{skuFeedback.msg}</span>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Kode SKU
                  </label>
                  <input
                    type="text"
                    value={skuInput}
                    onChange={(e) => setSkuInput(e.target.value)}
                    placeholder="Misal: PP-INJ-TRILENE"
                    required
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Nama Barang (Biji Plastik)
                  </label>
                  <input
                    type="text"
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                    placeholder="Misal: PP Injection Trilene HI10HO"
                    required
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Grade
                    </label>
                    <input
                      type="text"
                      value={gradeInput}
                      onChange={(e) => setGradeInput(e.target.value)}
                      placeholder="Injection / Blowing / Film"
                      required
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Curah / Pallet
                    </label>
                    <select
                      value={handlingInput}
                      onChange={(e) =>
                        setHandlingInput(e.target.value as HandlingType)
                      }
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                    >
                      <option value="Curah">Curah (50 zak/plt)</option>
                      <option value="Pallet">Pallet (55 zak/plt)</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Supplier Utama
                  </label>
                  <input
                    type="text"
                    value={supplierInput}
                    onChange={(e) => setSupplierInput(e.target.value)}
                    placeholder="Nama supplier resin"
                    required
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                  />
                </div>

                <button
                  type="submit"
                  disabled={skuSaving}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors disabled:opacity-60"
                >
                  <Plus className="w-4 h-4" />
                  {skuSaving ? 'Menyimpan...' : 'Simpan Master SKU'}
                </button>
              </form>

              {/* Tabel Master SKU */}
              <div className="lg:col-span-8 bg-white border border-emerald-200/80 rounded-xl overflow-hidden">
                <div className="px-5 sm:px-6 py-4 border-b border-emerald-100 flex items-center justify-between">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900">
                      Daftar Master SKU Biji Plastik
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      1 zak = 25 kg · Curah 50 zak/pallet (1.250 kg) · Palletan 55 zak/pallet (1.375 kg)
                    </p>
                  </div>
                  <span className="text-xs font-mono text-emerald-800 shrink-0">
                    {products.length} SKU
                  </span>
                </div>

                <div className="wms-scroll max-h-[500px] overflow-y-auto overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs sm:text-sm">
                    <thead className="sticky top-0 z-10 bg-emerald-50/90 shadow-[inset_0_-1px_0_0_#a7f3d0]">
                      <tr className="text-xs font-medium text-emerald-950/80">
                        <th className="py-3 px-4 whitespace-nowrap">Kode SKU</th>
                        <th className="py-3 px-4 whitespace-nowrap">Nama Barang & Grade</th>
                        <th className="py-3 px-4 whitespace-nowrap">Supplier</th>
                        <th className="py-3 px-4 whitespace-nowrap">Curah / Pallet</th>
                        <th className="py-3 px-4 text-right whitespace-nowrap">Total (Zak / Kg)</th>
                        <th className="py-3 px-4 text-right whitespace-nowrap">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {products.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-8 text-center text-slate-500">
                            Belum ada SKU. Tambahkan Master SKU di formulir sebelah kiri.
                          </td>
                        </tr>
                      ) : (
                        products.map((p) => (
                          <tr key={p.id} className="hover:bg-emerald-50/40">
                            <td className="py-3 px-4 font-mono font-semibold text-slate-900 whitespace-nowrap">
                              {p.sku}
                            </td>
                            <td className="py-3 px-4">
                              <div className="font-medium text-slate-900">{p.name}</div>
                              <div className="text-xs text-slate-500">{p.grade}</div>
                            </td>
                            <td className="py-3 px-4 text-xs text-slate-600">{p.supplier}</td>
                            <td className="py-3 px-4 text-xs text-slate-700 whitespace-nowrap">
                              {p.handlingType} ({getZakPerPallet(p.handlingType)} zak/plt)
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                              <div className="font-semibold text-slate-900">
                                {formatNumberID(p.totalStock)} zak
                              </div>
                              <div className="text-xs text-slate-500">
                                {formatNumberID(calculateWeightKg(p.totalStock))} kg
                              </div>
                            </td>
                            <td className="py-3 px-4 text-right whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => handleEditProduct(p)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-emerald-800 bg-emerald-50 hover:bg-emerald-100 rounded-lg"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                                Ubah
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Modal Edit Master SKU */}
              {editingProduct && (
                <div
                  className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4"
                  onClick={() => !editSkuSaving && setEditingProduct(null)}
                >
                  <form
                    onSubmit={handleSaveEditProduct}
                    onClick={(e) => e.stopPropagation()}
                    className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-5 sm:p-6 space-y-4 shadow-lg"
                  >
                    <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                      <div>
                        <h3 className="text-base font-semibold text-slate-900">
                          Ubah Master SKU
                        </h3>
                        <p className="text-xs font-mono text-slate-500 mt-0.5">
                          Kode SKU: {editingProduct.sku}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setEditingProduct(null)}
                        disabled={editSkuSaving}
                        className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    {editSkuError && (
                      <div className="p-3 rounded-lg text-xs border bg-red-50 border-red-200 text-red-700 flex items-center gap-2">
                        <AlertCircle className="w-4 h-4 shrink-0" />
                        <span>{editSkuError}</span>
                      </div>
                    )}

                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Nama Barang (Biji Plastik)
                      </label>
                      <input
                        type="text"
                        value={editSkuName}
                        onChange={(e) => setEditSkuName(e.target.value)}
                        required
                        className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Grade
                        </label>
                        <input
                          type="text"
                          value={editSkuGrade}
                          onChange={(e) => setEditSkuGrade(e.target.value)}
                          required
                          className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Curah / Pallet
                        </label>
                        <select
                          value={editSkuHandling}
                          onChange={(e) =>
                            setEditSkuHandling(e.target.value as HandlingType)
                          }
                          className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                        >
                          <option value="Curah">Curah (50 zak/plt)</option>
                          <option value="Pallet">Pallet (55 zak/plt)</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Supplier Utama
                      </label>
                      <input
                        type="text"
                        value={editSkuSupplier}
                        onChange={(e) => setEditSkuSupplier(e.target.value)}
                        required
                        className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                      />
                    </div>

                    <div className="flex justify-end gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => setEditingProduct(null)}
                        disabled={editSkuSaving}
                        className="px-4 py-2.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
                      >
                        Batal
                      </button>
                      <button
                        type="submit"
                        disabled={editSkuSaving}
                        className="px-4 py-2.5 text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg disabled:opacity-60"
                      >
                        {editSkuSaving ? 'Menyimpan...' : 'Simpan Perubahan SKU'}
                      </button>
                    </div>
                  </form>
                </div>
              )}
            </div>
          )}

          {/* SUB-TAB B: MASTER LOKASI (KODE LOKASI, ZONA, JENIS CURAH/PALLET, KAPASITAS MAKSIMAL ZAK) */}
          {activeMasterTab === 'lokasi' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <form
                onSubmit={handleSubmitLocation}
                className="lg:col-span-4 bg-white border border-emerald-200/80 rounded-xl p-5 space-y-4"
              >
                <div className="flex items-center justify-between border-b border-emerald-100 pb-3">
                  <h2 className="text-base font-semibold text-slate-900">
                    Tambah Master Lokasi
                  </h2>
                </div>

                {locFeedback && (
                  <div
                    className={`p-3 rounded-lg text-xs border flex items-center gap-2 ${
                      locFeedback.type === 'ok'
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                        : 'bg-red-50 border-red-200 text-red-700'
                    }`}
                  >
                    {locFeedback.type === 'ok' ? (
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                    ) : (
                      <AlertCircle className="w-4 h-4 shrink-0" />
                    )}
                    <span>{locFeedback.msg}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Kode Lokasi
                    </label>
                    <input
                      type="text"
                      value={areaNoInput}
                      onChange={(e) => setAreaNoInput(e.target.value)}
                      placeholder="Misal: A-01"
                      required
                      className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Zona
                    </label>
                    <input
                      type="text"
                      value={areaInput}
                      onChange={(e) => setAreaInput(e.target.value)}
                      placeholder="Misal: Zona A"
                      required
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Jenis Penyimpanan Lokasi
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {(['Curah', 'Pallet'] as HandlingType[]).map((type) => {
                      const active = locHandlingInput === type;
                      const perPlt = getZakPerPallet(type);
                      return (
                        <button
                          key={type}
                          type="button"
                          onClick={() => handleLocHandlingChange(type)}
                          className={`px-3 py-2.5 min-h-[44px] text-left rounded-lg border transition-colors ${
                            active
                              ? 'bg-emerald-50 border-emerald-600 text-emerald-900'
                              : 'bg-white border-slate-200 text-slate-700 hover:bg-emerald-50/50'
                          }`}
                        >
                          <div className="text-xs font-semibold">{type}</div>
                          <div className="text-[11px] font-mono text-slate-500">
                            {perPlt} zak / pallet
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Jumlah Pallet
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={locPalletCountInput}
                      onChange={(e) => handleLocPalletCountChange(e.target.value)}
                      className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Kapasitas Maksimal (Zak)
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={capacityZakInput}
                      onChange={(e) => {
                        const raw = e.target.value;
                        setCapacityZakInput(raw);
                        const val = Number(raw);
                        const perPlt = getZakPerPallet(locHandlingInput);
                        if (raw.trim() !== '' && Number.isFinite(val) && val > 0) {
                          setLocPalletCountInput(String(Math.max(1, Math.round(val / perPlt))));
                        }
                      }}
                      required
                      className="w-full px-3 py-2 text-sm font-mono font-semibold border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Keterangan Zona (Opsional)
                  </label>
                  <input
                    type="text"
                    value={locNotesInput}
                    onChange={(e) => setLocNotesInput(e.target.value)}
                    placeholder="Contoh: Zona dekat pintu loading"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                  />
                </div>

                <button
                  type="submit"
                  disabled={locSaving}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors disabled:opacity-60"
                >
                  <MapPin className="w-4 h-4" />
                  {locSaving ? 'Menyimpan...' : 'Tambah Master Lokasi'}
                </button>
              </form>

              {/* Daftar Lokasi, Kapasitas & Warna Denah (Scroll Tersendiri, Semua Lokasi Ditampilkan) */}
              <div className="lg:col-span-8 bg-white border border-emerald-200/80 rounded-xl overflow-hidden flex flex-col">
                <div className="px-4 sm:px-6 py-4 border-b border-emerald-100 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <h2 className="text-base font-semibold text-slate-900">
                        Daftar Lokasi, Kapasitas & Warna Denah
                      </h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Hijau = Kosong (0 zak) · Kuning = Tidak Full · Merah = Full (≥ kapasitas maks). Scroll di bawah untuk cek semua lokasi.
                      </p>
                    </div>
                    <span className="text-xs font-mono font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg self-start sm:self-auto shrink-0 tabular-nums">
                      {locSearch.trim()
                        ? `${visibleLocations.length} / ${locations.length} Lokasi`
                        : `Semua ${locations.length} Lokasi`}
                    </span>
                  </div>

                  {/* Pencarian cepat untuk cek lokasi tanpa menyembunyikan data default */}
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                    <div className="relative flex-1">
                      <Search className="w-3.5 h-3.5 text-emerald-600/70 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={locSearch}
                        onChange={(e) => setLocSearch(e.target.value)}
                        placeholder="Cari kode lokasi, zona, atau nama barang..."
                        className="w-full pl-8 pr-8 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                      />
                      {locSearch && (
                        <button
                          type="button"
                          onClick={() => setLocSearch('')}
                          aria-label="Tampilkan semua lokasi"
                          className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    {locSearch.trim() !== '' && (
                      <button
                        type="button"
                        onClick={() => setLocSearch('')}
                        className="px-3 py-2 text-xs font-medium text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg whitespace-nowrap"
                      >
                        Tampilkan Semua ({locations.length})
                      </button>
                    )}
                  </div>
                </div>

                {/* Tampilan Mobile (HP < 640px): Daftar Kartu dengan Scroll Tersendiri */}
                <div className="sm:hidden wms-scroll max-h-[460px] overflow-y-auto divide-y divide-slate-200">
                  {visibleLocations.length === 0 ? (
                    <div className="py-8 px-4 text-center text-xs text-slate-500">
                      {locations.length === 0
                        ? 'Belum ada Master Lokasi diatur. Tambahkan di formulir di atas.'
                        : 'Tidak ada lokasi yang cocok dengan pencarian.'}
                    </div>
                  ) : (
                    visibleLocations.map((loc) => {
                      const summary = locationStockSummaryMap.get(loc.id);
                      const occupiedZak = summary?.totalZak ?? loc.occupiedZak;
                      const isEmpty = occupiedZak <= 0;
                      const isFull = occupiedZak >= loc.capacityZak;
                      const dotClass = isEmpty
                        ? 'bg-emerald-500'
                        : isFull
                        ? 'bg-red-500'
                        : 'bg-amber-400';
                      const statusColor = isEmpty
                        ? 'text-emerald-700'
                        : isFull
                        ? 'text-red-700'
                        : 'text-amber-700';
                      const statusText = isEmpty
                        ? 'Hijau · Kosong'
                        : isFull
                        ? 'Merah · Full'
                        : 'Kuning · Tidak Full';
                      const locType =
                        loc.handlingType ??
                        (loc.capacityZak % 55 === 0 && loc.capacityZak % 50 !== 0
                          ? 'Pallet'
                          : 'Curah');

                      return (
                        <div key={loc.id} className="p-4 space-y-2.5 bg-white">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span
                                  className={`w-3 h-3 rounded-sm shrink-0 ${dotClass}`}
                                  aria-hidden="true"
                                />
                                <span className="font-mono font-bold text-sm text-slate-900">
                                  {loc.areaNo}
                                </span>
                                <span className="text-xs text-slate-500 truncate">
                                  · {loc.area}
                                </span>
                              </div>
                              <div className="text-xs text-slate-600 mt-1 truncate">
                                {summary?.primaryProductName ?? 'Kosong'}
                              </div>
                            </div>
                            <span className={`text-xs font-semibold shrink-0 ${statusColor}`}>
                              {statusText}
                            </span>
                          </div>

                          <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 border border-slate-200 rounded-lg p-2.5 font-mono tabular-nums">
                            <div>
                              <div className="text-[11px] font-sans text-slate-500">
                                Terisi / Kapasitas
                              </div>
                              <div className="font-semibold text-slate-900">
                                {formatNumberID(occupiedZak)} / {formatNumberID(loc.capacityZak)} zak
                              </div>
                            </div>
                            <div className="text-right">
                              <div className="text-[11px] font-sans text-slate-500">
                                Jenis Penanganan
                              </div>
                              <div className="font-semibold text-slate-800">
                                {locType} ({getZakPerPallet(locType)}/plt)
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center justify-end gap-2 pt-0.5">
                            <button
                              type="button"
                              onClick={() => setInspectLocationId(loc.id)}
                              className="px-3 py-2 min-h-[38px] text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
                            >
                              Cek Lokasi
                            </button>
                            <button
                              type="button"
                              onClick={() => handleEditLocation(loc)}
                              className="inline-flex items-center gap-1 px-3 py-2 min-h-[38px] text-xs font-medium text-emerald-800 bg-emerald-50 hover:bg-emerald-100 rounded-lg"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              Ubah
                            </button>
                            {occupiedZak === 0 && (
                              <button
                                type="button"
                                onClick={() => handleDeleteLocation(loc)}
                                className="inline-flex items-center gap-1 px-3 py-2 min-h-[38px] text-xs font-medium text-red-600 bg-red-50 hover:bg-red-100 rounded-lg"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                Hapus
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Tampilan Tablet & PC (>= 640px): Tabel dengan Scroll Tersendiri + Header Sticky */}
                <div className="hidden sm:block wms-scroll max-h-[520px] overflow-y-auto overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs sm:text-sm">
                    <thead className="sticky top-0 z-10 bg-emerald-50/90 shadow-[inset_0_-1px_0_0_#a7f3d0]">
                      <tr className="text-xs font-medium text-emerald-950/80">
                        <th className="py-3 px-4 whitespace-nowrap">Kode Lokasi</th>
                        <th className="py-3 px-4 whitespace-nowrap">Zona</th>
                        <th className="py-3 px-4 whitespace-nowrap">Barang Tersimpan</th>
                        <th className="py-3 px-4 whitespace-nowrap">Jenis</th>
                        <th className="py-3 px-4 text-right whitespace-nowrap">Terisi / Maks</th>
                        <th className="py-3 px-4 whitespace-nowrap">Warna Denah</th>
                        <th className="py-3 px-4 text-right whitespace-nowrap">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {visibleLocations.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-8 text-center text-slate-500">
                            {locations.length === 0
                              ? 'Belum ada Master Lokasi diatur. Tambahkan di formulir sebelah kiri.'
                              : 'Tidak ada lokasi yang cocok dengan kata kunci pencarian.'}
                          </td>
                        </tr>
                      ) : (
                        visibleLocations.map((loc) => {
                          const summary = locationStockSummaryMap.get(loc.id);
                          const occupiedZak = summary?.totalZak ?? loc.occupiedZak;
                          const isEmpty = occupiedZak <= 0;
                          const isFull = occupiedZak >= loc.capacityZak;
                          const dotClass = isEmpty
                            ? 'bg-emerald-500'
                            : isFull
                            ? 'bg-red-500'
                            : 'bg-amber-400';
                          const statusColor = isEmpty
                            ? 'text-emerald-700'
                            : isFull
                            ? 'text-red-700'
                            : 'text-amber-700';
                          const statusText = isEmpty
                            ? 'Hijau · Kosong'
                            : isFull
                            ? 'Merah · Full'
                            : 'Kuning · Tidak Full';
                          const locType =
                            loc.handlingType ??
                            (loc.capacityZak % 55 === 0 && loc.capacityZak % 50 !== 0
                              ? 'Pallet'
                              : 'Curah');

                          return (
                            <tr key={loc.id} className="hover:bg-emerald-50/40">
                              <td className="py-3 px-4 font-mono font-semibold text-slate-900 whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() => setInspectLocationId(loc.id)}
                                  className="inline-flex items-center gap-2 hover:text-emerald-700"
                                  title="Klik untuk cek isi lokasi"
                                >
                                  <span
                                    className={`w-2.5 h-2.5 rounded-sm shrink-0 ${dotClass}`}
                                    aria-hidden="true"
                                  />
                                  <span>{loc.areaNo}</span>
                                </button>
                              </td>
                              <td className="py-3 px-4 text-slate-800 whitespace-nowrap">
                                {loc.area}
                              </td>
                              <td className="py-3 px-4 text-xs text-slate-700 max-w-[200px]">
                                <div className="font-medium text-slate-900 truncate">
                                  {summary?.primaryProductName ?? 'Kosong'}
                                </div>
                                {loc.notes && (
                                  <div className="text-[11px] text-slate-500 truncate">
                                    {loc.notes}
                                  </div>
                                )}
                              </td>
                              <td className="py-3 px-4 text-xs text-slate-700 whitespace-nowrap">
                                {locType} ({getZakPerPallet(locType)} zak/plt)
                              </td>
                              <td className="py-3 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                                <span className="font-semibold text-slate-900">
                                  {formatNumberID(occupiedZak)}
                                </span>
                                <span className="text-slate-500">
                                  {' '}/ {formatNumberID(loc.capacityZak)} zak
                                </span>
                              </td>
                              <td className={`py-3 px-4 text-xs font-semibold whitespace-nowrap ${statusColor}`}>
                                {statusText}
                              </td>
                              <td className="py-3 px-4 text-right whitespace-nowrap space-x-2.5">
                                <button
                                  type="button"
                                  onClick={() => setInspectLocationId(loc.id)}
                                  className="text-xs font-medium text-slate-700 hover:text-emerald-900"
                                >
                                  Cek
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleEditLocation(loc)}
                                  className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:text-emerald-800"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                  Ubah
                                </button>
                                {occupiedZak === 0 && (
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteLocation(loc)}
                                    className="inline-flex items-center gap-1 text-xs font-medium text-red-600 hover:text-red-700"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                    Hapus
                                  </button>
                                )}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Modal Cek Detail Isi Lokasi */}
                {inspectedLocation && (
                  <div
                    className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4"
                    onClick={() => setInspectLocationId(null)}
                  >
                    <div
                      className="bg-white border border-slate-200 rounded-xl max-w-lg w-full overflow-hidden shadow-lg"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
                        <div>
                          <h3 className="text-base font-semibold text-slate-900">
                            Cek Lokasi {inspectedLocation.areaNo} — {inspectedLocation.area}
                          </h3>
                          <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
                            Terisi {formatNumberID(inspectedLocationDetail?.totalZak ?? inspectedLocation.occupiedZak)} / {formatNumberID(inspectedLocation.capacityZak)} zak ({formatNumberID(calculateWeightKg(inspectedLocationDetail?.totalZak ?? inspectedLocation.occupiedZak))} kg)
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setInspectLocationId(null)}
                          className="p-1.5 text-slate-500 hover:text-slate-800 rounded-lg hover:bg-slate-100"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="p-5 space-y-3 wms-scroll max-h-[60vh] overflow-y-auto">
                        {inspectedLocation.notes && (
                          <p className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
                            Catatan Zona: {inspectedLocation.notes}
                          </p>
                        )}
                        {!inspectedLocationDetail || inspectedLocationDetail.batches.length === 0 ? (
                          <div className="py-6 text-center text-sm text-slate-600">
                            Slot lokasi ini saat ini kosong (0 zak).
                          </div>
                        ) : (
                          <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg">
                            {inspectedLocationDetail.batches.map((b) => (
                              <div key={b.id} className="p-3 flex items-center justify-between gap-3">
                                <div className="min-w-0">
                                  <div className="text-sm font-semibold text-slate-900 truncate">
                                    {b.productName}
                                  </div>
                                  <div className="text-xs font-mono text-slate-500 mt-0.5">
                                    {b.sku} · Lot {b.batchCode} · {b.handlingType}
                                  </div>
                                  <div className="text-[11px] text-slate-500 mt-0.5">
                                    Masuk: {formatDateTimeID(b.receivedAt?.toDate?.())} · {b.supplier}
                                    {b.inboundSource ? ` · ${b.inboundSource}` : ''}
                                  </div>
                                </div>
                                <div className="text-right font-mono tabular-nums shrink-0">
                                  <div className="text-sm font-bold text-slate-900">
                                    {formatNumberID(b.remainingQty)} zak
                                  </div>
                                  <div className="text-xs text-slate-500">
                                    {formatNumberID(calculateWeightKg(b.remainingQty))} kg
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="px-5 py-3 border-t border-emerald-100 bg-emerald-50/40 flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            const target = inspectedLocation;
                            setInspectLocationId(null);
                            handleEditLocation(target);
                          }}
                          className="px-3.5 py-2 text-xs font-medium text-emerald-800 bg-white border border-emerald-200 hover:bg-emerald-50 rounded-lg"
                        >
                          Ubah Kapasitas Lokasi
                        </button>
                        <button
                          type="button"
                          onClick={() => setInspectLocationId(null)}
                          className="px-3.5 py-2 text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg"
                        >
                          Tutup
                        </button>
                      </div>
                    </div>
                  </div>
                )}
                {/* Modal Edit Master Lokasi (terbuka saat tombol Ubah diklik) */}
                {editingLocation && (
                  <div
                    className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4"
                    onClick={() => !editLocSaving && setEditingLocation(null)}
                  >
                    <form
                      onSubmit={handleSaveEditLocation}
                      onClick={(e) => e.stopPropagation()}
                      className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-5 sm:p-6 space-y-4 shadow-lg"
                    >
                      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                        <div>
                          <h3 className="text-base font-semibold text-slate-900">
                            Ubah Master Lokasi: {editingLocation.areaNo}
                          </h3>
                          <p className="text-xs text-slate-500 mt-0.5">
                            Perbarui kode lokasi, zona, jenis penyimpanan, atau kapasitas maksimal zak.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setEditingLocation(null)}
                          disabled={editLocSaving}
                          className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>

                      {editLocError && (
                        <div className="p-3 rounded-lg text-xs border bg-red-50 border-red-200 text-red-700 flex items-center gap-2">
                          <AlertCircle className="w-4 h-4 shrink-0" />
                          <span>{editLocError}</span>
                        </div>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-medium text-slate-700 mb-1">
                            Kode Lokasi
                          </label>
                          <input
                            type="text"
                            value={editLocAreaNo}
                            onChange={(e) => setEditLocAreaNo(e.target.value)}
                            required
                            className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-700 mb-1">
                            Zona
                          </label>
                          <input
                            type="text"
                            value={editLocArea}
                            onChange={(e) => setEditLocArea(e.target.value)}
                            required
                            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Jenis Penyimpanan Lokasi
                        </label>
                        <div className="grid grid-cols-2 gap-2">
                          {(['Curah', 'Pallet'] as HandlingType[]).map((type) => {
                            const active = editLocHandling === type;
                            const perPlt = getZakPerPallet(type);
                            return (
                              <button
                                key={type}
                                type="button"
                                onClick={() => {
                                  setEditLocHandling(type);
                                  const cap = Number(editLocCapacityZak);
                                  if (Number.isFinite(cap) && cap > 0) {
                                    setEditLocPalletCount(
                                      String(Math.max(1, Math.round(cap / perPlt)))
                                    );
                                  }
                                }}
                                className={`px-3 py-2.5 min-h-[44px] text-left rounded-lg border transition-colors ${
                                  active
                                    ? 'bg-emerald-50 border-emerald-600 text-emerald-900'
                                    : 'bg-white border-slate-200 text-slate-700 hover:bg-emerald-50/50'
                                }`}
                              >
                                <div className="text-xs font-semibold">{type}</div>
                                <div className="text-[11px] font-mono text-slate-500">
                                  {perPlt} zak / pallet
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-medium text-slate-700 mb-1">
                            Jumlah Pallet
                          </label>
                          <input
                            type="number"
                            min={1}
                            value={editLocPalletCount}
                            onChange={(e) => {
                              const raw = e.target.value;
                              setEditLocPalletCount(raw);
                              const parsed = Number(raw);
                              if (raw.trim() !== '' && Number.isFinite(parsed) && parsed > 0) {
                                setEditLocCapacityZak(
                                  String(
                                    Math.max(1, Math.round(parsed)) *
                                      getZakPerPallet(editLocHandling)
                                  )
                                );
                              }
                            }}
                            className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-700 mb-1">
                            Kapasitas Maksimal (Zak)
                          </label>
                          <input
                            type="number"
                            min={1}
                            value={editLocCapacityZak}
                            onChange={(e) => {
                              const raw = e.target.value;
                              setEditLocCapacityZak(raw);
                              const val = Number(raw);
                              const perPlt = getZakPerPallet(editLocHandling);
                              if (raw.trim() !== '' && Number.isFinite(val) && val > 0) {
                                setEditLocPalletCount(
                                  String(Math.max(1, Math.round(val / perPlt)))
                                );
                              }
                            }}
                            required
                            className="w-full px-3 py-2 text-sm font-mono font-semibold border border-slate-200 rounded-lg"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Keterangan Zona (Opsional)
                        </label>
                        <input
                          type="text"
                          value={editLocNotes}
                          onChange={(e) => setEditLocNotes(e.target.value)}
                          placeholder="Contoh: Zona dekat pintu loading"
                          className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                        />
                      </div>

                      <div className="flex justify-end gap-2 pt-2">
                        <button
                          type="button"
                          onClick={() => setEditingLocation(null)}
                          disabled={editLocSaving}
                          className="px-4 py-2.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
                        >
                          Batal
                        </button>
                        <button
                          type="submit"
                          disabled={editLocSaving}
                          className="px-4 py-2.5 text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg disabled:opacity-60"
                        >
                          {editLocSaving ? 'Menyimpan...' : 'Simpan Perubahan'}
                        </button>
                      </div>
                    </form>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ================= SUBMENU 2: BARANG MASUK (MULTI-LOT) ================= */}
      {activeSubMenu === 'masuk' && (
        <form
          onSubmit={handleSubmitInbound}
          className="bg-white border border-emerald-200/80 rounded-xl overflow-hidden"
        >
          <div className="px-6 py-4 border-b border-emerald-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Pencatatan Barang Masuk (Multi-Lot)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Ketik manual Master SKU atau pilih dari daftar — Grade dan Supplier otomatis mengikuti Master SKU.
              </p>
            </div>
            {(selectedInboundProduct || isManualNewSku) && (
              <div className="text-xs font-mono text-emerald-900 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-lg shrink-0">
                {effectiveInboundHandling} ·{' '}
                {getZakPerPallet(effectiveInboundHandling)} zak/pallet · 25 kg/zak
              </div>
            )}
          </div>

          <div className="p-6 space-y-6">
            {inFeedback && (
              <div
                className={`p-3.5 rounded-lg text-xs border flex items-center gap-2 ${
                  inFeedback.type === 'ok'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-red-50 border-red-200 text-red-700'
                }`}
              >
                {inFeedback.type === 'ok' ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0" />
                )}
                <span>{inFeedback.msg}</span>
              </div>
            )}

            {/* Pilihan Jenis Barang Masuk: Barang Bukit atau Alokasi */}
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">
                Jenis Barang Masuk
              </label>
              <div className="grid grid-cols-2 gap-2.5 max-w-md">
                {(['Barang Bukit', 'Alokasi'] as InboundSource[]).map((src) => {
                  const active = inInboundSource === src;
                  return (
                    <button
                      key={src}
                      type="button"
                      onClick={() => setInInboundSource(src)}
                      className={`px-4 py-2.5 min-h-[44px] text-xs sm:text-sm font-semibold rounded-lg border transition-colors ${
                        active
                          ? 'bg-emerald-700 text-white border-emerald-700 shadow-xs'
                          : 'bg-white text-slate-700 border-emerald-200/80 hover:bg-emerald-50 hover:text-emerald-950'
                      }`}
                    >
                      {src}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Header Kedatangan */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {/* Master SKU (ketik manual + autocomplete dari Master SKU) */}
              <div className="relative">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Master SKU (Ketik Manual / Pilih)
                </label>
                <div className="relative">
                  <input
                    type="text"
                    value={inSkuInput}
                    onFocus={() => setInSkuFocused(true)}
                    onBlur={() => setTimeout(() => setInSkuFocused(false), 150)}
                    onChange={(e) => {
                      setInSkuInput(e.target.value);
                      setInSkuFocused(true);
                    }}
                    placeholder="Ketik kode SKU, misal: PP-INJ-TRILENE"
                    required
                    className="w-full pl-3 pr-8 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                  />
                  {inSkuInput && (
                    <button
                      type="button"
                      onClick={() => {
                        setInSkuInput('');
                        setInSkuFocused(true);
                      }}
                      aria-label="Hapus ketikan SKU"
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {inSkuFocused && inboundSkuSuggestions.length > 0 && (
                  <div className="wms-scroll absolute z-30 left-0 right-0 mt-1 max-h-56 overflow-y-auto bg-white border border-emerald-200 rounded-lg shadow-lg divide-y divide-slate-100">
                    {inboundSkuSuggestions.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          setInSkuInput(p.sku);
                          setInSkuFocused(false);
                        }}
                        className="w-full text-left px-3 py-2 hover:bg-emerald-50 transition-colors"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-xs font-semibold text-emerald-900">
                            {p.sku}
                          </span>
                          <span className="text-[11px] text-slate-500">
                            {p.handlingType}
                          </span>
                        </div>
                        <div className="text-xs text-slate-700 truncate">
                          {p.name}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate">
                          {p.grade} · {p.supplier}
                        </div>
                      </button>
                    ))}
                  </div>
                )}

                {selectedInboundProduct ? (
                  <p className="text-[11px] text-emerald-700 mt-1">
                    Terhubung ke Master SKU ({selectedInboundProduct.handlingType})
                  </p>
                ) : isManualNewSku ? (
                  <p className="text-[11px] text-amber-700 mt-1">
                    SKU baru — lengkapi Nama Barang, Grade & Supplier untuk disimpan otomatis ke Master SKU.
                  </p>
                ) : null}
              </div>

              {/* Nama Barang */}
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Nama Barang (Otomatis dari Master SKU)
                </label>
                <input
                  type="text"
                  value={
                    selectedInboundProduct
                      ? selectedInboundProduct.name
                      : inNewName
                  }
                  onChange={(e) => setInNewName(e.target.value)}
                  readOnly={Boolean(selectedInboundProduct)}
                  required={isManualNewSku}
                  placeholder={
                    selectedInboundProduct
                      ? ''
                      : 'Isi nama barang jika SKU baru'
                  }
                  className={`w-full px-3 py-2 text-sm border rounded-lg ${
                    selectedInboundProduct
                      ? 'bg-emerald-50/50 border-emerald-200 text-slate-800'
                      : 'border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600'
                  }`}
                />
              </div>

              {/* Grade (otomatis mengikuti Master SKU) */}
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Grade (Otomatis dari Master SKU)
                </label>
                <input
                  type="text"
                  value={
                    selectedInboundProduct
                      ? selectedInboundProduct.grade
                      : inNewGrade
                  }
                  onChange={(e) => setInNewGrade(e.target.value)}
                  readOnly={Boolean(selectedInboundProduct)}
                  required={isManualNewSku}
                  placeholder="Injection / Blowing / Film"
                  className={`w-full px-3 py-2 text-sm border rounded-lg ${
                    selectedInboundProduct
                      ? 'bg-emerald-50/50 border-emerald-200 text-slate-800'
                      : 'border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600'
                  }`}
                />
              </div>

              {/* Nama Supplier (otomatis mengikuti Master SKU) */}
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Nama Supplier (Otomatis dari Master SKU)
                </label>
                <input
                  type="text"
                  value={
                    selectedInboundProduct
                      ? selectedInboundProduct.supplier
                      : inNewSupplier
                  }
                  onChange={(e) => setInNewSupplier(e.target.value)}
                  readOnly={Boolean(selectedInboundProduct)}
                  required={isManualNewSku}
                  placeholder="Isi nama supplier jika SKU baru"
                  className={`w-full px-3 py-2 text-sm border rounded-lg ${
                    selectedInboundProduct
                      ? 'bg-emerald-50/50 border-emerald-200 text-slate-800'
                      : 'border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600'
                  }`}
                />
              </div>

              {isManualNewSku && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Curah / Pallet (SKU Baru)
                  </label>
                  <select
                    value={inNewHandling}
                    onChange={(e) =>
                      setInNewHandling(e.target.value as HandlingType)
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                  >
                    <option value="Curah">Curah (50 zak/plt)</option>
                    <option value="Pallet">Pallet (55 zak/plt)</option>
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  No. Surat Jalan Kedatangan
                </label>
                <input
                  type="text"
                  value={inReceiptNo}
                  onChange={(e) => setInReceiptNo(e.target.value)}
                  placeholder="Otomatis jika dikosongkan"
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Tanggal Kedatangan (Urutan FIFO)
                </label>
                <input
                  type="date"
                  value={inReceivedDate}
                  onChange={(e) => setInReceivedDate(e.target.value)}
                  required
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                />
              </div>
            </div>

            {/* Tabel Baris Multi-Lot */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900">
                  Daftar Multi-Lot Kedatangan ({inLots.length} Lot)
                </h3>
                <button
                  type="button"
                  onClick={handleAddLotRow}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-emerald-800 bg-emerald-50 hover:bg-emerald-100 rounded-lg transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Tambah Baris Lot
                </button>
              </div>

              <div className="border border-emerald-200/80 rounded-xl overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs sm:text-sm">
                  <thead>
                    <tr className="bg-emerald-50/70 border-b border-emerald-200/80 text-xs font-medium text-emerald-950/80">
                      <th className="py-2.5 px-3 w-10">#</th>
                      <th className="py-2.5 px-3">Nomor Lot</th>
                      <th className="py-2.5 px-3">Penempatan Lokasi (Area / No Area)</th>
                      <th className="py-2.5 px-3 w-36">Jumlah (Zak)</th>
                      <th className="py-2.5 px-3 w-32 text-right">Konversi</th>
                      <th className="py-2.5 px-3 w-44">Harga / Zak (Rp)</th>
                      <th className="py-2.5 px-3 w-14"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {inLots.map((row, idx) => {
                      const rowKg = calculateWeightKg(row.qtyZak || 0);
                      const rowPlt = calculatePalletEstimate(
                        row.qtyZak || 0,
                        effectiveInboundHandling
                      );
                      const targetLoc = locations.find(
                        (l) => l.id === row.locationId
                      );
                      const remainingCap = targetLoc
                        ? targetLoc.capacityZak - targetLoc.occupiedZak
                        : 0;

                      return (
                        <tr key={idx}>
                          <td className="py-2.5 px-3 font-mono text-slate-500">
                            {idx + 1}
                          </td>
                          <td className="py-2.5 px-3">
                            <input
                              type="text"
                              value={row.batchCode}
                              onChange={(e) =>
                                setInLots((prev) =>
                                  prev.map((item, i) =>
                                    i === idx
                                      ? { ...item, batchCode: e.target.value }
                                      : item
                                  )
                                )
                              }
                              placeholder={`LOT-${idx + 1}`}
                              required
                              className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-200 rounded-md"
                            />
                          </td>
                          <td className="py-2.5 px-3">
                            <select
                              value={row.locationId}
                              onChange={(e) =>
                                setInLots((prev) =>
                                  prev.map((item, i) =>
                                    i === idx
                                      ? { ...item, locationId: e.target.value }
                                      : item
                                  )
                                )
                              }
                              required
                              className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-md bg-white"
                            >
                              <option value="">-- Pilih Lokasi --</option>
                              {locations.map((loc) => {
                                const sisa = loc.capacityZak - loc.occupiedZak;
                                const typeLabel = loc.handlingType ? ` · ${loc.handlingType}` : '';
                                return (
                                  <option key={loc.id} value={loc.id}>
                                    {loc.areaNo} ({loc.area}{typeLabel}) — Terisi {loc.occupiedZak}/{loc.capacityZak} zak (Sisa {sisa})
                                  </option>
                                );
                              })}
                            </select>
                            {targetLoc && row.qtyZak > remainingCap && (
                              <div className="text-[11px] text-amber-700 mt-1">
                                Melebihi sisa kapasitas area ({remainingCap} zak)
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 px-3">
                            <input
                              type="number"
                              min={1}
                              value={row.qtyZak}
                              onChange={(e) =>
                                setInLots((prev) =>
                                  prev.map((item, i) =>
                                    i === idx
                                      ? { ...item, qtyZak: Number(e.target.value) }
                                      : item
                                  )
                                )
                              }
                              required
                              className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-200 rounded-md"
                            />
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                            <div>{formatNumberID(rowKg)} kg</div>
                            <div>{formatNumberID(rowPlt, 1)} plt</div>
                          </td>
                          <td className="py-2.5 px-3">
                            <input
                              type="number"
                              min={0}
                              value={row.unitCost}
                              onChange={(e) =>
                                setInLots((prev) =>
                                  prev.map((item, i) =>
                                    i === idx
                                      ? { ...item, unitCost: Number(e.target.value) }
                                      : item
                                  )
                                )
                              }
                              className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-200 rounded-md"
                            />
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            {inLots.length > 1 && (
                              <button
                                type="button"
                                onClick={() => handleRemoveLotRow(idx)}
                                className="p-1.5 text-slate-400 hover:text-red-600 rounded"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Catatan Penerimaan & Ringkasan */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 pt-2 border-t border-emerald-100 items-end">
              <div className="lg:col-span-6 space-y-1.5">
                <label className="block text-xs font-medium text-slate-700">
                  Catatan Penerimaan
                </label>
                <input
                  type="text"
                  value={inNote}
                  onChange={(e) => setInNote(e.target.value)}
                  placeholder="Catatan kondisi barang / nomor kontainer / sopir..."
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                />
              </div>

              <div className="lg:col-span-6 p-4 bg-emerald-50/50 border border-emerald-200/80 rounded-lg grid grid-cols-4 gap-3 text-xs">
                <div>
                  <div className="text-slate-500">Jenis Masuk</div>
                  <div className="text-sm font-bold text-emerald-800">
                    {inInboundSource}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Total Masuk</div>
                  <div className="text-sm font-bold font-mono text-slate-900 tabular-nums">
                    {formatNumberID(inboundTotals.totalZak)} zak
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Total Berat</div>
                  <div className="text-sm font-bold font-mono text-slate-900 tabular-nums">
                    {formatNumberID(inboundTotals.totalKg)} kg
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Est. Pallet</div>
                  <div className="text-sm font-bold font-mono text-slate-900 tabular-nums">
                    {formatNumberID(inboundTotals.totalPallets, 1)} plt
                  </div>
                </div>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={inSaving}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors disabled:opacity-60"
              >
                <ArrowDownToLine className="w-4 h-4" />
                {inSaving ? 'Menyimpan Multi-Lot...' : 'Simpan Barang Masuk Multi-Lot'}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* ================= SUBMENU 3: BARANG KELUAR (FIFO & REQUEST LOKASI KHUSUS) ================= */}
      {activeSubMenu === 'keluar' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <form
              onSubmit={handleSubmitOutbound}
              className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-5"
            >
              <div className="border-b border-slate-100 pb-3">
                <h2 className="text-base font-semibold text-slate-900">
                  Proses Barang Keluar & Laporan Pengiriman Otomatis
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Secara default menggunakan metode FIFO (lot paling lama keluar lebih dulu), atau pilih Request Lokasi Khusus jika ada permintaan pengambilan area tertentu.
                </p>
              </div>

              {outFeedback && (
                <div
                  className={`p-3.5 rounded-lg text-xs border flex items-center gap-2 ${
                    outFeedback.type === 'ok'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      : 'bg-red-50 border-red-200 text-red-700'
                  }`}
                >
                  {outFeedback.type === 'ok' ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                  ) : (
                    <AlertCircle className="w-4 h-4 shrink-0" />
                  )}
                  <span>{outFeedback.msg}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Pilih SKU Biji Plastik
                  </label>
                  <select
                    value={outProductId}
                    onChange={(e) => setOutProductId(e.target.value)}
                    required
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                  >
                    <option value="">-- Pilih SKU --</option>
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.sku} — {p.name} (Tersedia {p.totalStock} zak)
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Metode Pengambilan Stok
                  </label>
                  <div className="grid grid-cols-2 gap-1.5 p-1 bg-emerald-50 border border-emerald-200/60 rounded-lg">
                    <button
                      type="button"
                      onClick={() => setOutDispatchMode('FIFO')}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                        outDispatchMode === 'FIFO'
                          ? 'bg-white text-emerald-900 shadow-xs'
                          : 'text-slate-600 hover:text-emerald-900'
                      }`}
                    >
                      Otomatis FIFO
                    </button>
                    <button
                      type="button"
                      onClick={() => setOutDispatchMode('CUSTOM_LOCATION')}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                        outDispatchMode === 'CUSTOM_LOCATION'
                          ? 'bg-white text-emerald-900 shadow-xs'
                          : 'text-slate-600 hover:text-emerald-900'
                      }`}
                    >
                      Request Lokasi Khusus
                    </button>
                  </div>
                </div>
              </div>

              {outDispatchMode === 'CUSTOM_LOCATION' && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Pilih Lokasi Khusus (Area & No Area)
                  </label>
                  <select
                    value={outCustomLocId}
                    onChange={(e) => setOutCustomLocId(e.target.value)}
                    required
                    className="w-full px-3 py-2 text-sm border border-amber-300 bg-amber-50/40 rounded-lg"
                  >
                    {locationsWithProductStock.length === 0 ? (
                      <option value="">Tidak ada stok di lokasi mana pun</option>
                    ) : (
                      locationsWithProductStock.map((loc) => (
                        <option key={loc.locationId} value={loc.locationId}>
                          {loc.areaNo} ({loc.areaName}) — Tersedia {loc.availableZak} zak
                        </option>
                      ))
                    )}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-medium text-slate-700">
                      Jumlah Kirim (Zak)
                    </label>
                    {selectedOutboundProduct && (
                      <button
                        type="button"
                        onClick={() =>
                          setOutQtyZak(
                            getZakPerPallet(selectedOutboundProduct.handlingType)
                          )
                        }
                        className="text-[11px] font-medium text-emerald-700 hover:underline"
                      >
                        Set 1 Pallet ({getZakPerPallet(selectedOutboundProduct.handlingType)} zak)
                      </button>
                    )}
                  </div>
                  <input
                    type="number"
                    min={1}
                    value={outQtyZak}
                    onChange={(e) => setOutQtyZak(Number(e.target.value))}
                    required
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
                  />
                  <div className="text-[11px] text-slate-500 font-mono mt-1 tabular-nums">
                    Berat: {formatNumberID(calculateWeightKg(outQtyZak || 0))} kg · Est.{' '}
                    {formatNumberID(
                      calculatePalletEstimate(
                        outQtyZak || 0,
                        selectedOutboundProduct?.handlingType ?? 'Curah'
                      ),
                      2
                    )}{' '}
                    pallet
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Nomor Surat Jalan
                  </label>
                  <input
                    type="text"
                    value={outShipmentNo}
                    onChange={(e) => setOutShipmentNo(e.target.value)}
                    placeholder="Otomatis jika dikosongkan"
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Nama Customer / Penerima
                  </label>
                  <input
                    type="text"
                    value={outRecipient}
                    onChange={(e) => setOutRecipient(e.target.value)}
                    placeholder="Misal: PT Maju Plastikindo"
                    required
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Alamat / Kota Tujuan
                  </label>
                  <input
                    type="text"
                    value={outDestination}
                    onChange={(e) => setOutDestination(e.target.value)}
                    placeholder="Misal: Kawasan Industri Candi, Semarang"
                    required
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Catatan Pengiriman (Opsional)
                </label>
                <input
                  type="text"
                  value={outNotes}
                  onChange={(e) => setOutNotes(e.target.value)}
                  placeholder="Nopol armada / instruksi bongkar..."
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>

              {/* Opsi Rekap Penjualan */}
              <div className="border border-slate-200 rounded-lg p-4 space-y-3">
                <label className="flex items-center gap-2 text-sm font-medium text-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={outRecordTx}
                    onChange={(e) => setOutRecordTx(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  Catat otomatis ke Rekap Transaksi & Pembayaran Customer
                </label>
                {outRecordTx && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-[11px] text-slate-600 mb-1">
                        Harga Jual/Zak (Rp)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={outSellingPrice}
                        onChange={(e) => setOutSellingPrice(Number(e.target.value))}
                        className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-200 rounded-md"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-600 mb-1">
                        Status Bayar
                      </label>
                      <select
                        value={outPayStatus}
                        onChange={(e) =>
                          setOutPayStatus(e.target.value as PaymentStatus)
                        }
                        className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-md bg-white"
                      >
                        <option value="Belum Lunas">Belum Lunas</option>
                        <option value="Sebagian">Sebagian</option>
                        <option value="Lunas">Lunas</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-600 mb-1">
                        Metode
                      </label>
                      <select
                        value={outPayMethod}
                        onChange={(e) => setOutPayMethod(e.target.value)}
                        className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-md bg-white"
                      >
                        <option value="Transfer Bank">Transfer Bank</option>
                        <option value="Giro / Tempo">Giro / Tempo</option>
                        <option value="Tunai">Tunai</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-600 mb-1">
                        Jatuh Tempo
                      </label>
                      <input
                        type="date"
                        value={outDueDate}
                        onChange={(e) => setOutDueDate(e.target.value)}
                        className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-200 rounded-md"
                      />
                    </div>
                    {outPayStatus === 'Sebagian' && (
                      <div className="col-span-2">
                        <label className="block text-[11px] text-slate-600 mb-1">
                          Nominal Terbayar (Rp)
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={outPaidAmount}
                          onChange={(e) => setOutPaidAmount(Number(e.target.value))}
                          className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-200 rounded-md"
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={outSaving || !fifoSimulation.isSufficient}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors disabled:opacity-50"
              >
                <ArrowUpFromLine className="w-4 h-4" />
                {outSaving
                  ? 'Memproses Pengiriman...'
                  : 'Proses Pengiriman & Buat Laporan Otomatis'}
              </button>
            </form>

            {/* Panel Pratinjau Alokasi FIFO / Lokasi Khusus */}
            <div className="lg:col-span-5 bg-white border border-emerald-200/80 rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-emerald-100 bg-emerald-50/40">
                <h3 className="text-base font-semibold text-slate-900">
                  Pratinjau Alokasi Lot (
                  {outDispatchMode === 'CUSTOM_LOCATION'
                    ? 'Request Lokasi Khusus'
                    : 'Urutan FIFO'}
                  )
                </h3>
                <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
                  Stok Tersedia: {formatNumberID(fifoSimulation.availableTotal)} zak (
                  {formatNumberID(calculateWeightKg(fifoSimulation.availableTotal))} kg)
                </p>
              </div>

              <div className="p-5 space-y-4">
                {!fifoSimulation.isSufficient && outQtyZak > 0 && (
                  <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
                    Stok tidak mencukupi. Kurang{' '}
                    <span className="font-mono font-semibold">
                      {formatNumberID(fifoSimulation.shortfall)} zak
                    </span>
                    .
                  </div>
                )}

                {fifoSimulation.allocations.length === 0 ? (
                  <p className="text-sm text-slate-500 py-6 text-center">
                    Pilih SKU dengan stok aktif dan masukkan jumlah kirim.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg">
                    {fifoSimulation.allocations.map((alloc) => (
                      <div
                        key={alloc.batchId}
                        className="p-3 flex items-center justify-between gap-3 text-xs"
                      >
                        <div>
                          <div className="font-mono font-semibold text-slate-900">
                            #{alloc.fifoRank} · {alloc.batchCode}
                          </div>
                          <div className="text-slate-500 mt-0.5">
                            No Area: <span className="font-mono">{alloc.rackLocation}</span> · Masuk{' '}
                            {formatDateShortID(new Date(alloc.receivedAtIso))}
                          </div>
                        </div>
                        <div className="text-right font-mono tabular-nums shrink-0">
                          <div className="font-bold text-emerald-700">
                            -{formatNumberID(alloc.deductedQty)} zak
                          </div>
                          <div className="text-[11px] text-slate-500">
                            Sisa: {formatNumberID(alloc.remainingAfter)} zak
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {fifoSimulation.allocations.length > 0 && (
                  <div className="bg-emerald-50/50 border border-emerald-200/80 rounded-lg p-3 text-xs space-y-1">
                    <div className="flex justify-between">
                      <span className="text-slate-600">Total Lot Terpotong</span>
                      <span className="font-mono font-semibold text-slate-900">
                        {fifoSimulation.allocations.length} Lot
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-600">Estimasi HPP Pokok</span>
                      <span className="font-mono font-semibold text-slate-900">
                        {formatCurrencyIDR(fifoSimulation.totalValue)}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Riwayat Surat Jalan Terbaru */}
          <div className="bg-white border border-emerald-200/80 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-emerald-100 flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900">
                Laporan Pengiriman Otomatis Terbaru
              </h3>
              <span className="text-xs font-mono text-emerald-800">
                {shipments.length} surat jalan
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="bg-emerald-50/70 border-b border-emerald-200/80 text-xs font-medium text-emerald-950/80">
                    <th className="py-3 px-4">No Surat Jalan</th>
                    <th className="py-3 px-4">Barang</th>
                    <th className="py-3 px-4">Metode</th>
                    <th className="py-3 px-4">Customer & Tujuan</th>
                    <th className="py-3 px-4 text-right">Qty (Zak / Kg)</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {shipments.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-500">
                        Belum ada pengiriman tercatat.
                      </td>
                    </tr>
                  ) : (
                    shipments.slice(0, 10).map((s) => (
                      <tr key={s.id} className="hover:bg-emerald-50/40">
                        <td className="py-3 px-4 font-mono text-xs font-semibold text-slate-900">
                          {s.shipmentNumber}
                          <div className="text-[11px] font-sans font-normal text-slate-500">
                            {formatDateTimeID(s.shippedAt?.toDate?.())}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-medium text-slate-900">{s.productName}</div>
                          <div className="text-xs font-mono text-slate-500">{s.sku}</div>
                        </td>
                        <td className="py-3 px-4 text-xs">
                          {s.dispatchMode === 'CUSTOM_LOCATION'
                            ? `Lokasi Khusus (${s.requestedLocation})`
                            : 'FIFO Otomatis'}
                        </td>
                        <td className="py-3 px-4 text-xs">
                          <div className="font-medium text-slate-800">{s.recipientName}</div>
                          <div className="text-slate-500">{s.destination}</div>
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums">
                          <div className="font-semibold">{formatNumberID(s.totalQty)} zak</div>
                          <div className="text-xs text-slate-500">
                            {formatNumberID(s.totalWeightKg)} kg
                          </div>
                        </td>
                        <td className="py-3 px-4 text-xs font-semibold">
                          {s.status === 'Selesai' ? (
                            <span className="text-emerald-700">Selesai</span>
                          ) : (
                            <span className="text-amber-700">Dikirim</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right space-x-3 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => onInspectShipment(s)}
                            className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:text-emerald-800"
                          >
                            <FileText className="w-3.5 h-3.5" />
                            Surat Jalan
                          </button>
                          {s.status !== 'Selesai' && (
                            <button
                              type="button"
                              onClick={() => markShipmentCompleted(s.id)}
                              className="text-xs font-medium text-emerald-700 hover:text-emerald-800"
                            >
                              Tandai Selesai
                            </button>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ================= SUBMENU 4: KARTU STOK ================= */}
      {activeSubMenu === 'kartu_stok' && (
        <div className="bg-white border border-emerald-200/80 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-emerald-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Kartu Stok Mutasi Multi-Lot
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Rekam jejak seluruh pergerakan stok masuk, keluar FIFO, keluar lokasi khusus, dan penyesuaian stok opname.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-emerald-600/70 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={cardSearch}
                  onChange={(e) => setCardSearch(e.target.value)}
                  placeholder="Cari lot / ref / area..."
                  className="pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                />
              </div>
              <select
                value={cardSkuFilter}
                onChange={(e) => setCardSkuFilter(e.target.value)}
                className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white"
              >
                <option value="ALL">Semua SKU</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.sku}
                  </option>
                ))}
              </select>
              <select
                value={cardTypeFilter}
                onChange={(e) => setCardTypeFilter(e.target.value)}
                className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white"
              >
                <option value="ALL">Semua Mutasi</option>
                <option value="INBOUND">Barang Masuk</option>
                <option value="OUTBOUND_FIFO">Keluar FIFO</option>
                <option value="OUTBOUND_CUSTOM">Keluar Lokasi Khusus</option>
                <option value="OPNAME">Stok Opname</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="bg-emerald-50/70 border-b border-emerald-200/80 text-xs font-medium text-emerald-950/80">
                  <th className="py-3 px-4">Tanggal & Waktu</th>
                  <th className="py-3 px-4">No Ref</th>
                  <th className="py-3 px-4">Barang & Lot</th>
                  <th className="py-3 px-4">No Area</th>
                  <th className="py-3 px-4">Jenis Mutasi</th>
                  <th className="py-3 px-4 text-right">Mutasi (Zak / Kg)</th>
                  <th className="py-3 px-4 text-right">Saldo SKU</th>
                  <th className="py-3 px-4">Keterangan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredMovements.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-slate-500">
                      Belum ada catatan kartu stok yang sesuai filter.
                    </td>
                  </tr>
                ) : (
                  filteredMovements.map((m) => (
                    <tr key={m.id} className="hover:bg-emerald-50/40">
                      <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                        {formatDateTimeID(m.createdAt?.toDate?.())}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs font-semibold text-slate-900">
                        {m.referenceNo}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-900">{m.productName}</div>
                        <div className="text-xs font-mono text-slate-500">
                          {m.sku} · Lot {m.batchCode}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-700">
                        {m.rackLocation}
                      </td>
                      <td className="py-3 px-4 text-xs font-medium">
                        {m.type === 'INBOUND'
                          ? 'Masuk'
                          : m.type === 'OUTBOUND_FIFO'
                          ? 'Keluar FIFO'
                          : m.type === 'OUTBOUND_CUSTOM'
                          ? 'Keluar Khusus'
                          : 'Opname'}
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${
                          m.qty >= 0 ? 'text-emerald-700' : 'text-red-700'
                        }`}
                      >
                        <div>
                          {m.qty > 0 ? `+${formatNumberID(m.qty)}` : formatNumberID(m.qty)} zak
                        </div>
                        <div className="text-[11px] font-normal opacity-80">
                          {formatNumberID(calculateWeightKg(m.qty))} kg
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                        {formatNumberID(m.balanceAfter)} zak
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600">{m.note}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ================= SUBMENU 5: STOK OPNAME ================= */}
      {activeSubMenu === 'opname' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleSubmitOpname}
            className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4"
          >
            <div className="border-b border-slate-100 pb-3">
              <h2 className="text-base font-semibold text-slate-900">
                Form Stok Opname Fisik vs Sistem
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Penyesuaian otomatis memperbarui sisa Lot, Total SKU, Denah Lokasi, dan Kartu Stok.
              </p>
            </div>

            {opnameFeedback && (
              <div
                className={`p-3 rounded-lg text-xs border flex items-center gap-2 ${
                  opnameFeedback.type === 'ok'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-red-50 border-red-200 text-red-700'
                }`}
              >
                {opnameFeedback.type === 'ok' ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0" />
                )}
                <span>{opnameFeedback.msg}</span>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Pilih Lot & Lokasi yang Diaudit
              </label>
              <select
                value={opnameBatchId}
                onChange={(e) => handleSelectOpnameBatch(e.target.value)}
                required
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                <option value="">-- Pilih Lot Aktif --</option>
                {activeBatches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.batchCode} ({b.rackLocation}) — {b.productName} [{b.remainingQty} zak]
                  </option>
                ))}
              </select>
            </div>

            {selectedOpnameBatch && (
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 text-xs space-y-1">
                <div className="flex justify-between">
                  <span className="text-slate-500">Stok Sistem Saat Ini</span>
                  <span className="font-mono font-bold text-slate-900 tabular-nums">
                    {formatNumberID(selectedOpnameBatch.remainingQty)} zak (
                    {formatNumberID(calculateWeightKg(selectedOpnameBatch.remainingQty))} kg)
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Lokasi Area</span>
                  <span className="font-mono text-slate-800">
                    {selectedOpnameBatch.rackLocation} ({selectedOpnameBatch.areaName})
                  </span>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Hitung Fisik (Zak)
                </label>
                <input
                  type="number"
                  min={0}
                  value={opnamePhysicalQty}
                  onChange={(e) => setOpnamePhysicalQty(Number(e.target.value))}
                  required
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  No Dokumen Opname
                </label>
                <input
                  type="text"
                  value={opnameNo}
                  onChange={(e) => setOpnameNo(e.target.value)}
                  placeholder="Otomatis jika kosong"
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
                />
              </div>
            </div>

            {selectedOpnameBatch && (
              <div className="text-xs font-mono tabular-nums px-3 py-2 rounded-lg border border-slate-200 bg-white flex justify-between">
                <span className="text-slate-600">Selisih (Fisik - Sistem):</span>
                <span
                  className={`font-bold ${
                    opnamePhysicalQty - selectedOpnameBatch.remainingQty === 0
                      ? 'text-slate-700'
                      : opnamePhysicalQty - selectedOpnameBatch.remainingQty > 0
                      ? 'text-emerald-700'
                      : 'text-red-700'
                  }`}
                >
                  {opnamePhysicalQty - selectedOpnameBatch.remainingQty > 0 ? '+' : ''}
                  {opnamePhysicalQty - selectedOpnameBatch.remainingQty} zak (
                  {formatNumberID(
                    calculateWeightKg(
                      opnamePhysicalQty - selectedOpnameBatch.remainingQty
                    )
                  )}{' '}
                  kg)
                </span>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Nama Petugas Opname
              </label>
              <input
                type="text"
                value={opnameAuditor}
                onChange={(e) => setOpnameAuditor(e.target.value)}
                placeholder="Nama petugas audit"
                required
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Alasan / Catatan Selisih
              </label>
              <input
                type="text"
                value={opnameReason}
                onChange={(e) => setOpnameReason(e.target.value)}
                placeholder="Misal: Audit rutin bulanan / 1 zak sobek..."
                required
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>

            <button
              type="submit"
              disabled={opnameSaving || !selectedOpnameBatch}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors disabled:opacity-50"
            >
              <Scale className="w-4 h-4" />
              {opnameSaving ? 'Menyesuaikan Stok...' : 'Simpan Hasil Stok Opname'}
            </button>
          </form>

          {/* Riwayat Stok Opname */}
          <div className="lg:col-span-7 bg-white border border-emerald-200/80 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-emerald-100 flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900">
                Riwayat Audit Stok Opname
              </h3>
              <span className="text-xs font-mono text-emerald-800">
                {opnames.length} audit
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="bg-emerald-50/70 border-b border-emerald-200/80 text-xs font-medium text-emerald-950/80">
                    <th className="py-3 px-4">No Opname</th>
                    <th className="py-3 px-4">Barang & Lot</th>
                    <th className="py-3 px-4 text-right">Sistem</th>
                    <th className="py-3 px-4 text-right">Fisik</th>
                    <th className="py-3 px-4 text-right">Selisih</th>
                    <th className="py-3 px-4">Petugas & Catatan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {opnames.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-slate-500">
                        Belum ada catatan stok opname.
                      </td>
                    </tr>
                  ) : (
                    opnames.map((o) => (
                      <tr key={o.id}>
                        <td className="py-3 px-4 font-mono text-xs font-semibold text-slate-900">
                          {o.opnameNo}
                          <div className="text-[11px] font-sans font-normal text-slate-500">
                            {formatDateTimeID(o.createdAt?.toDate?.())}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-medium text-slate-900">{o.productName}</div>
                          <div className="text-xs font-mono text-slate-500">
                            Lot {o.batchCode} · {o.rackLocation}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums">
                          {o.systemQty}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums">
                          {o.physicalQty}
                        </td>
                        <td
                          className={`py-3 px-4 text-right font-mono font-semibold tabular-nums ${
                            o.varianceQty === 0
                              ? 'text-slate-600'
                              : o.varianceQty > 0
                              ? 'text-emerald-700'
                              : 'text-red-700'
                          }`}
                        >
                          {o.varianceQty > 0 ? `+${o.varianceQty}` : o.varianceQty}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600">
                          <div className="font-medium text-slate-800">{o.auditorName}</div>
                          <div>{o.reason}</div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ================= SUBMENU 6: REKAP TRANSAKSI & PEMBAYARAN ================= */}
      {activeSubMenu === 'transaksi' && (
        <div className="space-y-6">
          {txFeedback && (
            <div
              className={`p-3.5 rounded-lg text-xs border flex items-center gap-2 ${
                txFeedback.type === 'ok'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-red-50 border-red-200 text-red-700'
              }`}
            >
              {txFeedback.type === 'ok' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{txFeedback.msg}</span>
            </div>
          )}

          {/* Ringkasan Keuangan Gudang */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500">Total Nilai Penjualan</div>
              <div className="text-lg font-bold font-mono text-slate-900 tabular-nums mt-1">
                {formatCurrencyIDR(txSummary.totalPenjualan)}
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500">Piutang Customer Belum Lunas</div>
              <div className="text-lg font-bold font-mono text-amber-700 tabular-nums mt-1">
                {formatCurrencyIDR(txSummary.piutangBelumLunas)}
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500">Total Pembelian Supplier</div>
              <div className="text-lg font-bold font-mono text-slate-900 tabular-nums mt-1">
                {formatCurrencyIDR(txSummary.totalPembelian)}
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500">Hutang Supplier Belum Lunas</div>
              <div className="text-lg font-bold font-mono text-red-700 tabular-nums mt-1">
                {formatCurrencyIDR(txSummary.hutangBelumLunas)}
              </div>
            </div>
          </div>

          <div className="bg-white border border-emerald-200/80 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-emerald-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={txFilterType}
                  onChange={(e) =>
                    setTxFilterType(e.target.value as 'ALL' | TransactionType)
                  }
                  className="px-3 py-1.5 text-xs font-medium border border-slate-200 rounded-lg bg-white"
                >
                  <option value="ALL">Semua Jenis Transaksi</option>
                  <option value="PENJUALAN">Penjualan (Customer)</option>
                  <option value="PEMBELIAN">Pembelian (Supplier)</option>
                </select>
                <select
                  value={txFilterStatus}
                  onChange={(e) =>
                    setTxFilterStatus(e.target.value as 'ALL' | PaymentStatus)
                  }
                  className="px-3 py-1.5 text-xs font-medium border border-slate-200 rounded-lg bg-white"
                >
                  <option value="ALL">Semua Status Bayar</option>
                  <option value="Belum Lunas">Belum Lunas</option>
                  <option value="Sebagian">Sebagian (DP)</option>
                  <option value="Lunas">Lunas</option>
                </select>
              </div>
              <button
                type="button"
                onClick={() => setShowNewTxForm((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Catat Transaksi Manual
              </button>
            </div>

            {showNewTxForm && (
              <form
                onSubmit={handleCreateManualTx}
                className="p-5 bg-emerald-50/40 border-b border-emerald-100 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
              >
                <select
                  value={newTxType}
                  onChange={(e) => setNewTxType(e.target.value as TransactionType)}
                  className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                >
                  <option value="PENJUALAN">Penjualan</option>
                  <option value="PEMBELIAN">Pembelian</option>
                </select>
                <input
                  type="text"
                  value={newTxRef}
                  onChange={(e) => setNewTxRef(e.target.value)}
                  placeholder="No Faktur / Ref"
                  className="px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg bg-white"
                />
                <input
                  type="text"
                  value={newTxParty}
                  onChange={(e) => setNewTxParty(e.target.value)}
                  placeholder="Nama Supplier / Customer"
                  required
                  className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                />
                <input
                  type="text"
                  value={newTxDesc}
                  onChange={(e) => setNewTxDesc(e.target.value)}
                  placeholder="Keterangan barang"
                  required
                  className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                />
                <input
                  type="number"
                  min={0}
                  value={newTxZak}
                  onChange={(e) => setNewTxZak(Number(e.target.value))}
                  placeholder="Jumlah (Zak)"
                  className="px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg bg-white"
                />
                <input
                  type="number"
                  min={0}
                  value={newTxTotal}
                  onChange={(e) => setNewTxTotal(Number(e.target.value))}
                  placeholder="Total Tagihan (Rp)"
                  required
                  className="px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg bg-white"
                />
                <select
                  value={newTxStatus}
                  onChange={(e) => setNewTxStatus(e.target.value as PaymentStatus)}
                  className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                >
                  <option value="Belum Lunas">Belum Lunas</option>
                  <option value="Sebagian">Sebagian</option>
                  <option value="Lunas">Lunas</option>
                </select>
                <div className="flex gap-2">
                  <input
                    type="number"
                    min={0}
                    value={newTxPaid}
                    onChange={(e) => setNewTxPaid(Number(e.target.value))}
                    placeholder="Terbayar (Rp)"
                    className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg bg-white"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg shrink-0"
                  >
                    Simpan
                  </button>
                </div>
              </form>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="bg-emerald-50/70 border-b border-emerald-200/80 text-xs font-medium text-emerald-950/80">
                    <th className="py-3 px-4">Tanggal & Ref</th>
                    <th className="py-3 px-4">Jenis</th>
                    <th className="py-3 px-4">Customer / Supplier</th>
                    <th className="py-3 px-4 text-right">Total Tagihan</th>
                    <th className="py-3 px-4 text-right">Terbayar</th>
                    <th className="py-3 px-4 text-right">Sisa</th>
                    <th className="py-3 px-4">Status & Metode</th>
                    <th className="py-3 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredTransactions.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-10 text-center text-slate-500">
                        Belum ada data transaksi pembayaran.
                      </td>
                    </tr>
                  ) : (
                    filteredTransactions.map((t) => {
                      const sisa = Math.max(0, t.totalAmount - t.paidAmount);
                      const statusCls =
                        t.paymentStatus === 'Lunas'
                          ? 'text-emerald-700'
                          : t.paymentStatus === 'Sebagian'
                          ? 'text-amber-700'
                          : 'text-red-700';
                      return (
                        <tr key={t.id} className="hover:bg-emerald-50/40">
                          <td className="py-3 px-4">
                            <div className="font-mono text-xs font-semibold text-slate-900">
                              {t.referenceNo}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {formatDateTimeID(t.txDate?.toDate?.())}
                            </div>
                          </td>
                          <td className="py-3 px-4 text-xs font-medium">
                            {t.txType === 'PENJUALAN' ? 'Penjualan' : 'Pembelian'}
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-medium text-slate-900">
                              {t.counterparty}
                            </div>
                            <div className="text-xs text-slate-500">{t.description}</div>
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums">
                            {formatCurrencyIDR(t.totalAmount)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-700">
                            {formatCurrencyIDR(t.paidAmount)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-red-700">
                            {formatCurrencyIDR(sisa)}
                          </td>
                          <td className="py-3 px-4 text-xs">
                            <div className={`font-semibold ${statusCls}`}>
                              {t.paymentStatus}
                            </div>
                            <div className="text-slate-500">
                              {t.paymentMethod}
                              {t.dueDate ? ` · Tempo ${t.dueDate}` : ''}
                            </div>
                          </td>
                          <td className="py-3 px-4 text-right">
                            <button
                              type="button"
                              onClick={() => openEditPaymentModal(t)}
                              className="text-xs font-medium text-emerald-700 hover:text-emerald-800 whitespace-nowrap"
                            >
                              Update Bayar
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Modal Update Pembayaran */}
          {editingTx && (
            <div
              className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4"
              onClick={() => setEditingTx(null)}
            >
              <form
                onSubmit={handleSavePaymentUpdate}
                onClick={(e) => e.stopPropagation()}
                className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-4 shadow-lg"
              >
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div>
                    <h3 className="text-base font-semibold text-slate-900">
                      Update Pembayaran {editingTx.referenceNo}
                    </h3>
                    <p className="text-xs text-slate-500">
                      Total Tagihan: {formatCurrencyIDR(editingTx.totalAmount)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditingTx(null)}
                    className="p-1 text-slate-400 hover:text-slate-700"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Status Pembayaran
                  </label>
                  <select
                    value={editPayStatus}
                    onChange={(e) => {
                      const val = e.target.value as PaymentStatus;
                      setEditPayStatus(val);
                      if (val === 'Lunas') setEditPaid(editingTx.totalAmount);
                    }}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                  >
                    <option value="Belum Lunas">Belum Lunas</option>
                    <option value="Sebagian">Sebagian (DP)</option>
                    <option value="Lunas">Lunas</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Nominal Sudah Dibayar (Rp)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={editingTx.totalAmount}
                    value={editPaid}
                    onChange={(e) => setEditPaid(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Metode Pembayaran
                    </label>
                    <select
                      value={editPayMethod}
                      onChange={(e) => setEditPayMethod(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                    >
                      <option value="Transfer Bank">Transfer Bank</option>
                      <option value="Giro / Tempo">Giro / Tempo</option>
                      <option value="Tunai">Tunai</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Jatuh Tempo
                    </label>
                    <input
                      type="date"
                      value={editDueDate}
                      onChange={(e) => setEditDueDate(e.target.value)}
                      className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Catatan Pembayaran
                  </label>
                  <input
                    type="text"
                    value={editPayNotes}
                    onChange={(e) => setEditPayNotes(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setEditingTx(null)}
                    className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg"
                  >
                    Simpan Pembayaran
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
