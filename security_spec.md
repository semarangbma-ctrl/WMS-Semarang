# Security Specification & Payload-First TDD (`Operasional BMA Semarang`)

## 1. Data Invariants
1. **Strict Ownership**: Every document in `products`, `warehouseLocations`, `stockBatches`, `shipments`, `stockMovements`, `stockOpnames`, `transactions`, `inspections`, and `warehouseMeta` MUST belong to a verified authenticated user (`ownerId == request.auth.uid`) and require `request.auth.token.email_verified == true`.
2. **Referential Integrity (No Orphaned Records)**:
   - A `StockBatch` cannot be created unless its referenced `/products/{productId}` and `/warehouseLocations/{locationId}` exist (or are created atomically via `existsAfter`) and belong to the same `ownerId`.
   - A `Shipment`, `StockMovement`, or `StockOpname` cannot be created unless its referenced `/products/{productId}` exists (or is created via `existsAfter`) and belongs to the same `ownerId`.
3. **Immutable Audit Fields & Server Timestamps**: `ownerId`, `createdAt`, and `productId` are immutable once created. `createdAt` on create and `updatedAt` on update MUST equal `request.time`.
4. **FIFO & Location Integrity**: `remainingQty >= 0` on `StockBatch`; `status` must strictly match `'active'` when `remainingQty > 0` or `'depleted'` when `remainingQty == 0`. `occupiedZak >= 0` on `WarehouseLocation`.
5. **Terminal State Locking**: Once a `Shipment` reaches `status == 'Selesai'`, no further updates are allowed by non-admin users.
6. **Bounded Arrays & Strict Keys**: `fifoAllocations` on `Shipment` (`size() >= 1 && size() <= 20`) and `checklist` on `Inspection` (`size() >= 1 && size() <= 15`) are strictly bounded and validated. Every document write enforces `hasAll(...) && hasOnly(...)` on create and `affectedKeys().hasOnly(...)` on update.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated Product Create**: Unauthenticated user tries to create `/products/prod_1`.
2. **Unverified Email Create**: User with `email_verified: false` tries to create `/products/prod_1`.
3. **Identity Spoofing**: Authenticated user A (`uid_A`) creates `/warehouseLocations/loc_1` with `ownerId: "uid_B"`.
4. **Shadow Field Injection**: User A creates `/products/prod_1` with an extra ghost field `isAdmin: true`.
5. **ID Poisoning**: User A attempts `get` or `create` on `/products/bad$id..1500chars...` failing `isValidId()`.
6. **Client Timestamp Forgery**: User A creates `/inspections/insp_1` with `createdAt` set to a past date instead of `request.time`.
7. **Cross-Tenant List Scraping**: User A runs a collection query on `shipments` or `transactions` without `where('ownerId', '==', uid_A)`.
8. **Orphaned StockBatch**: User A creates `/stockBatches/batch_1` referencing a non-existent `productId: "missing_prod"` or missing `locationId`.
9. **Negative Remaining Qty / Occupied Zak**: User A updates `/stockBatches/batch_1` setting `remainingQty: -5` or `/warehouseLocations/loc_1` setting `occupiedZak: -1`.
10. **Immutable Owner Mutation**: User A updates `/transactions/tx_1` attempting to reassign `ownerId` to `uid_B`.
11. **Terminal Shipment Bypass**: User A updates `/shipments/ship_1` after its `status` is already `'Selesai'`.
12. **Unbounded Array Poisoning**: User A creates `/inspections/insp_1` with `checklist: []` or `> 15` items, or `/shipments/ship_1` with `fifoAllocations: []` or `> 20` items.
