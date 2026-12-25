# Rent A Ride Desk — Invoice & Billing Section Plan

*Last Updated: 2026-12-25*

> **Target Platform:** Web Operations Dashboard (`backend-laravel` + `frontend-react`)  
> **Status:** Planning & Architectural Specification  
> **Created:** 2026-12-04  

---

## 1. Executive Summary & Goal

The **Invoice & Billing** section completes the financial lifecycle of **Rent A Ride Desk**. Currently, the platform tracks bookings (`bookings`), trip fares (`estimated_fare`, `final_fare`), billable trip expenses (`booking_expenses` with `is_billable`), and business tax/GST configuration (`settings`: `company_name`, `company_gst_number`, `tax_percentage`, `currency_symbol`, `currency_code`, `terms_and_conditions`), but lacks a dedicated invoicing module to issue, track, collect, and print formal customer invoices.

This plan defines the full-stack implementation for:
1. **Auto-generating itemized GST/Tax Invoices** directly from rental bookings (combining base fare + approved/non-rejected billable expenses + configured tax rate).
2. **A dedicated `Invoices` workspace** in the main navigation sidebar for Admin and Staff.
3. **Payment collection & receivables tracking** (`draft`, `issued`, `partially_paid`, `paid`, `overdue`, `void`).
4. **Print / Save-as-PDF Tax Invoice template** using company branding, GSTIN, and terms from `Settings`.
5. **Seamless integration** with `Bookings.jsx` (1-click "Generate / View Invoice" in the Booking Detail Drawer) and `Reports.jsx`.

---

## 2. Existing Foundations to Reuse

| Existing Asset | Current Role | How Invoices Will Leverage It |
|---|---|---|
| `Booking` model (`bookings`) | Stores `pricing_type`, `rate_amount`, `actual_distance_km`, `estimated_fare`, `final_fare`, `customer_id`, `office_id` | Source of base rental fare, trip dates, distance, and customer/office references. |
| `BookingExpense` model (`booking_expenses`) | Stores `is_billable`, `amount`, `category`, `status` (`pending_approval`, `approved`, `reimbursed`, `rejected`) | Non-rejected expenses with `is_billable = true` auto-populate as itemized invoice lines. |
| `Setting` model (`settings`) | Stores `company_name`, `company_gst_number`, `company_email`, `company_phone`, `currency_symbol`, `currency_code`, `tax_percentage`, `terms_and_conditions` | Supplies tax rate, currency formatting, company header, GSTIN, and invoice footer terms. |
| `Customer` & `Office` models | Customer contact records and branch offices | Enables branch-level filtering, customer billing history, and office scoping. |

---

## 3. Database Schema & Migrations (`backend-laravel`)

### 3.1 `invoices` Table
- `id` (primary key)
- `invoice_number` (string, unique — e.g., `INV-2026-00001`)
- `booking_id` (nullable foreignId -> `bookings.id`, `nullOnDelete`)
- `customer_id` (nullable foreignId -> `customers.id`, `nullOnDelete`)
- `office_id` (nullable foreignId -> `offices.id`, `nullOnDelete`)
- `created_by` (nullable foreignId -> `users.id`, `nullOnDelete`)
- `issue_date` (date)
- `due_date` (date, nullable)
- `status` (string: `draft`, `issued`, `partially_paid`, `paid`, `overdue`, `void`; default `issued`)
- `subtotal` (decimal 12,2 — sum of base fare + billable expenses + extra charges)
- `discount_amount` (decimal 12,2, default `0.00`)
- `tax_percentage` (decimal 5,2, default `0.00`)
- `tax_amount` (decimal 12,2, default `0.00`)
- `total_amount` (decimal 12,2 — `max(0, subtotal - discount_amount) + tax_amount`)
- `amount_paid` (decimal 12,2, default `0.00`)
- `balance_due` (decimal 12,2 — `total_amount - amount_paid`)
- `currency_code` (string 3, snapshot from `settings`)
- `currency_symbol` (string 10, snapshot from `settings`)
- `customer_name` (string — snapshot)
- `customer_phone` (string — snapshot)
- `company_gst_snapshot` (string nullable — snapshot of `company_gst_number`)
- `terms_snapshot` (text nullable — snapshot of `terms_and_conditions`)
- `notes` (text nullable)
- `void_reason` (string nullable)
- `voided_at` (timestamp nullable)
- `timestamps()`
- **Indexes:** `['status', 'issue_date']`, `['office_id', 'status']`, `['booking_id']`, `['customer_id']`

### 3.2 `invoice_items` Table
- `id` (primary key)
- `invoice_id` (foreignId -> `invoices.id`, `cascadeOnDelete`)
- `item_type` (string: `base_fare`, `billable_expense`, `extra_charge`, `discount`)
- `booking_expense_id` (nullable foreignId -> `booking_expenses.id`, `nullOnDelete`)
- `description` (string)
- `quantity` (decimal 10,2, default `1.00`)
- `unit_price` (decimal 12,2)
- `line_total` (decimal 12,2)
- `timestamps()`

### 3.3 `invoice_payments` Table
- `id` (primary key)
- `invoice_id` (foreignId -> `invoices.id`, `cascadeOnDelete`)
- `amount` (decimal 12,2)
- `payment_method` (string: `cash`, `upi`, `card`, `bank_transfer`, `cheque`)
- `reference_number` (string nullable — UPI/UTR/Txn ID)
- `paid_at` (date)
- `notes` (text nullable)
- `recorded_by` (nullable foreignId -> `users.id`, `nullOnDelete`)
- `timestamps()`

---

## 4. Backend Architecture (`backend-laravel`)

### 4.1 Models & Relationships
- **`Invoice` (`app/Models/Invoice.php`):**
  - `belongsTo(Booking::class)`, `belongsTo(Customer::class)`, `belongsTo(Office::class)`, `belongsTo(User::class, 'created_by')`
  - `hasMany(InvoiceItem::class)`, `hasMany(InvoicePayment::class)`
- **`InvoiceItem` (`app/Models/InvoiceItem.php`):**
  - `belongsTo(Invoice::class)`, `belongsTo(BookingExpense::class)`
- **`InvoicePayment` (`app/Models/InvoicePayment.php`):**
  - `belongsTo(Invoice::class)`, `belongsTo(User::class, 'recorded_by')`
- **`Booking` (`app/Models/Booking.php`):**
  - Add `invoice()` (`hasOne(Invoice::class)->where('status', '!=', 'void')`) so bookings know whether an active invoice exists.

### 4.2 `InvoiceService` (`app/Services/InvoiceService.php`)
- **Sequential Numbering:** Generate collision-safe numbers (`INV-YYYY-00001`) inside a DB transaction.
- **Auto-Generation from Booking:**
  - Validate booking is not `cancelled` and does not already have a non-void invoice.
  - Line 1 (`base_fare`): Use `final_fare ?? estimated_fare` with description showing pricing type (`Daily` days count or `Per-km` distance) and vehicle reg number.
  - Lines 2..N (`billable_expense`): Include all `booking_expenses` where `is_billable = true` and `status != 'rejected'`.
  - Apply `tax_percentage` from `Setting::getValue('tax_percentage', 0)` on `(subtotal - discount_amount)`.
  - Snapshot `company_gst_number`, `currency_code`, `currency_symbol`, and `terms_and_conditions`.
- **Recalculation & Status Sync:**
  - Whenever items change or a payment is recorded, recompute `subtotal`, `tax_amount`, `total_amount`, `amount_paid`, and `balance_due`.
  - Automatically transition status: `balance_due <= 0` -> `paid`; `0 < amount_paid < total_amount` -> `partially_paid`; past `due_date` with `balance_due > 0` -> `overdue` (computed or synced).

### 4.3 API Endpoints (`routes/api.php` & `InvoiceController`)
All invoice endpoints require `auth:sanctum` and `role:admin,staff` (drivers do not manage customer billing):

| Method | Endpoint | Action | Purpose |
|---|---|---|---|
| `GET` | `/api/invoices` | `index` | Paginated list with filters (`search`, `status`, `office_id`, `date_from`, `date_to`) + KPI summary (`total_billed`, `total_collected`, `total_outstanding`, `overdue_count`). |
| `POST` | `/api/invoices/from-booking/{booking}` | `generateFromBooking` | Auto-generate an invoice from an existing booking. |
| `POST` | `/api/invoices` | `store` | Create a manual/custom invoice (optional booking link, custom line items). |
| `GET` | `/api/invoices/{invoice}` | `show` | Full invoice with `items`, `payments`, `booking`, `customer`, `office`, and company settings. |
| `PUT/PATCH` | `/api/invoices/{invoice}` | `update` | Update `due_date`, `discount_amount`, `tax_percentage`, `notes`, or custom `items` (blocked if `paid` or `void`). |
| `POST` | `/api/invoices/{invoice}/payments` | `recordPayment` | Record a partial or full payment and update `amount_paid` / `balance_due` / `status`. |
| `POST` | `/api/invoices/{invoice}/void` | `void` | Void an invoice with `void_reason` (allows regenerating a fresh invoice for the booking). |

---

## 5. Frontend Architecture (`frontend-react`)

### 5.1 API Client & Navigation
- **`frontend-react/src/api/client.js`:** Add `InvoiceAPI` (`list`, `get`, `create`, `generateFromBooking`, `update`, `recordPayment`, `void`).
- **`frontend-react/src/App.jsx`:**
  - Lazy-load `Invoices` (`./pages/Invoices.jsx`).
  - Add `invoices` to `pageMeta` and `navSections` under **Fleet Operations** (visible when `!isDriver`), with a clean receipt/invoice SVG icon in `NavIcon`.

### 5.2 Invoices Workspace (`pages/Invoices.jsx` + `styles/invoices.css`)
- **Executive KPI Strip (4 Cards):**
  1. Total Billed (filtered period)
  2. Collected Revenue (`amount_paid`)
  3. Outstanding Receivables (`balance_due`)
  4. Overdue Invoices Count (clickable quick-filter)
- **Filter & Action Toolbar:**
  - Live search (Invoice #, Customer name/phone, Booking `#BK-...`).
  - Status filter pills (`All`, `Issued`, `Partially Paid`, `Paid`, `Overdue`, `Draft`, `Void`).
  - Office branch dropdown & Date range (`From` / `To`).
  - `+ Create Manual Invoice` button and `Export CSV` button.
- **Invoices Ledger Table:**
  - Columns: `Invoice #`, `Booking Ref`, `Customer`, `Branch`, `Issue / Due Date`, `Total`, `Paid / Balance`, `Status Pill`, `Actions` (`View / Print`, `Record Payment`, `Void`).
- **Slide-In Invoice Detail Drawer & Printable View:**
  - Header with Invoice #, Status badge, and quick actions: `🖨️ Print / Save PDF`, `💳 Record Payment`, `✏️ Edit`, `🚫 Void`.
  - Clean A4-friendly `@media print` stylesheet showing:
    - Company Name, Email, Phone, GSTIN (`company_gst_number`)
    - Billed To (Customer Name, Phone, Branch Office)
    - Trip Reference (Booking #, Pickup/Return dates, Vehicle Reg, Route)
    - Itemized Table (Description, Qty, Unit Price, Amount)
    - Totals Summary (Subtotal, Discount, Tax/GST %, Grand Total, Amount Paid, Balance Due)
    - Payment History Table & `terms_and_conditions` footer.

### 5.3 Cross-Module Integration
- **`Bookings.jsx`:**
  - In the Booking Detail Drawer (Pricing/Fare tab & header actions):
    - If `booking.invoice` exists: show status badge (e.g. `INV-2026-00012 · Paid`) and a **View / Print Invoice** button.
    - If no active invoice exists (and booking is `confirmed`, `active`, or `completed`): show **🧾 Generate Invoice** button that calls `InvoiceAPI.generateFromBooking(booking.id)` and opens the invoice view.
- **`Reports.jsx` & `DashboardOverview.jsx`:**
  - Surface invoice collection vs. outstanding receivables metrics alongside existing booking revenue and expense P&L.

---

## 6. Phased Rollout & Done Criteria

| Phase | Scope | Done When |
|---|---|---|
| **Phase 1: Database & Models** | Migrations for `invoices`, `invoice_items`, `invoice_payments`; Eloquent models and `Booking::invoice()` relation. | `php artisan migrate` succeeds cleanly; relationships verified. |
| **Phase 2: Backend API & Service** | `InvoiceService`, `InvoiceController`, Form Requests, and routes in `routes/api.php`. | Feature tests cover generation from booking, billable expenses inclusion, GST math, partial/full payments, voiding, and role access (`driver` blocked, `admin/staff` allowed). |
| **Phase 3: Frontend Invoices Page** | `InvoiceAPI`, `App.jsx` nav item, `Invoices.jsx`, `invoices.css`, Record Payment modal, and `@media print` tax invoice layout. | Staff/Admin can list, filter, create, record payments, void, and print/save-PDF invoices. |
| **Phase 4: Bookings Integration & QA** | `Bookings.jsx` 1-click Generate/View Invoice action, production build (`npm run build`), and full backend + E2E test pass. | `php artisan test` and `npm run build` pass with zero regressions. |
