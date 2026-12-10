/**
 * Security Rules TDD Test Suite for Operasional BMA Semarang
 * Verifies that all 12 Dirty Dozen adversarial payloads fail with PERMISSION_DENIED.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  collection: string;
  operation: 'get' | 'list' | 'create' | 'update';
  auth: { uid?: string; email?: string; email_verified?: boolean } | null;
  payload?: Record<string, unknown>;
  expectedResult: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_TESTS: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Unauthenticated Product Create',
    collection: 'products/prod_1',
    operation: 'create',
    auth: null,
    payload: { ownerId: 'user_a', sku: 'PP-INJ-01', name: 'PP Injection Trilene' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Unverified Email Create',
    collection: 'products/prod_1',
    operation: 'create',
    auth: { uid: 'user_a', email: 'a@example.com', email_verified: false },
    payload: { ownerId: 'user_a', sku: 'PP-INJ-01', name: 'PP Injection Trilene' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Identity Spoofing on WarehouseLocation',
    collection: 'warehouseLocations/loc_1',
    operation: 'create',
    auth: { uid: 'user_a', email: 'a@example.com', email_verified: true },
    payload: { ownerId: 'user_b', area: 'Area A', areaNo: 'A-01', capacityZak: 150 },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Shadow Field Injection',
    collection: 'products/prod_1',
    operation: 'create',
    auth: { uid: 'user_a', email: 'a@example.com', email_verified: true },
    payload: { ownerId: 'user_a', sku: 'PP-INJ-01', name: 'PP Injection', isAdmin: true },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'ID Poisoning with Invalid Chars',
    collection: 'products/bad$id..invalid',
    operation: 'create',
    auth: { uid: 'user_a', email: 'a@example.com', email_verified: true },
    payload: { ownerId: 'user_a', sku: 'PP-INJ-01', name: 'PP Injection' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Client Timestamp Forgery on Inspection',
    collection: 'inspections/insp_1',
    operation: 'create',
    auth: { uid: 'user_a', email: 'a@example.com', email_verified: true },
    payload: { ownerId: 'user_a', category: 'FORKLIFT', createdAt: '2020-01-01T00:00:00Z' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Cross-Tenant List Scraping on Transactions',
    collection: 'transactions',
    operation: 'list',
    auth: { uid: 'user_a', email: 'a@example.com', email_verified: true },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Orphaned StockBatch Without Parent Product/Location',
    collection: 'stockBatches/batch_1',
    operation: 'create',
    auth: { uid: 'user_a', email: 'a@example.com', email_verified: true },
    payload: { ownerId: 'user_a', productId: 'missing_prod', locationId: 'missing_loc' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Negative Remaining Qty / Occupied Zak',
    collection: 'warehouseLocations/loc_1',
    operation: 'update',
    auth: { uid: 'user_a', email: 'a@example.com', email_verified: true },
    payload: { occupiedZak: -5 },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Immutable Owner Mutation on Transaction Update',
    collection: 'transactions/tx_1',
    operation: 'update',
    auth: { uid: 'user_a', email: 'a@example.com', email_verified: true },
    payload: { ownerId: 'user_b' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Terminal Shipment Bypass After Selesai',
    collection: 'shipments/ship_1',
    operation: 'update',
    auth: { uid: 'user_a', email: 'a@example.com', email_verified: true },
    payload: { status: 'Dikirim' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Unbounded or Empty Checklist/FIFO Array',
    collection: 'inspections/insp_1',
    operation: 'create',
    auth: { uid: 'user_a', email: 'a@example.com', email_verified: true },
    payload: { ownerId: 'user_a', category: 'FORKLIFT', checklist: [] },
    expectedResult: 'PERMISSION_DENIED',
  },
];
