# RideDesk — Complete Web Application Feature Documentation

*Last Updated: 2026-12-25*

> **Application Version:** `v1.7.0`  
> **Tech Stack:** Laravel 11 RESTful API + React 18 / Vite 5 SPA  
> **Target Audience:** Fleet Owners, Fleet Operations Managers, Dispatch Staff, and Drivers

---

## Table of Contents

1. [Executive Summary & Architecture](#1-executive-summary--architecture)
2. [User Roles & Access Control](#2-user-roles--access-control)
3. [Operations Command Hub (Dashboard)](#3-operations-command-hub-dashboard)
4. [Rental Booking Management](#4-rental-booking-management)
5. [Taxi Fleet Management & Vehicle Asset Records](#5-taxi-fleet-management--vehicle-asset-records)
6. [Driver Fleet Management](#6-driver-fleet-management)
7. [Compliance & Document Center](#7-compliance--document-center)
8. [Fleet Maintenance Desk](#8-fleet-maintenance-desk)
9. [Executive Operational Reports & Analytics](#9-executive-operational-reports--analytics)
10. [Multi-Location Office Management](#10-multi-location-office-management)
11. [Data Import & Historical Migration Engine](#11-data-import--historical-migration-engine)
12. [User Management](#12-user-management)
13. [Account Profile & Security Hub](#13-account-profile--security-hub)
14. [Admin System Settings](#14-admin-system-settings)
15. [Ride & Trip Operational Expense Management](#15-ride--trip-operational-expense-management)
16. [Security & Performance Hardening](#16-security--performance-hardening)
17. [Deployment & Release Packaging](#17-deployment--release-packaging)

---

## 1. Executive Summary & Architecture

RideDesk is an end-to-end taxi fleet rental and operations enterprise application. It bridges reservations, fleet availability, driver compliance, garage maintenance, branch logistics, en-route trip expenses, and financial P&L reporting into a centralized command center.

### Core Architectural Pillars
- **Decoupled / Single-Origin Support:** Designed to run either as a unified single-origin deployment (e.g. cPanel, Apache, Nginx serving the compiled React build directly through Laravel's public directory) or as a decoupled client-server architecture.
- **RESTful API Layer:** Strict request validation via dedicated `FormRequest` classes, Eloquent model relationships, eager loading to prevent $N+1$ query overhead, database indexing, and transactional integrity.
- **Modern Responsive React SPA:** Component-driven frontend built with Vite 5, featuring slide-in detail drawers (440px wide, zero horizontal overflow), modal popovers, real-time KPI ribbons, and persistent authentication across page refreshes.
- **Modular Stylesheet Architecture:** Scoped stylesheets (`taxis.css`, `taxi-form.css`, `bookings.css`, `booking-form.css`, `expenses.css`, etc.) adhering to a consistent deep navy/teal palette (`#153d4a`, `#102f3a`), warm gold/amber accents (`#c9933b`), rounded card elevations, and custom-styled form controls.

---

## 2. User Roles & Access Control

The platform enforces three distinct user access tiers:

| Role | Target Persona | Scope of Access | Key Capabilities |
|---|---|---|---|
| **Administrator** (`admin`) | Fleet Owners & General Managers | Global (All Branches) | Full read/write access: taxis, drivers, bookings, offices, data imports, system settings, user management, and financial P&L reports. |
| **Operations Staff** (`staff`) | Dispatchers & Branch Managers | Branch-Scoped (Assigned Office) | Create & manage bookings, dispatch taxis & drivers, log maintenance work orders, upload documents, record trip expenses, and view branch fleet metrics. |
| **Driver Partner** (`driver`) | Vehicle Drivers | Personal (Assigned Records) | View assigned fleet vehicle, personal trip roster, pickup/drop route details, submit reimbursable trip expenses, and view compliance document records. Restricted from administrative modules. |

---

## 3. Operations Command Hub (Dashboard)

The central operational dashboard provides real-time situational awareness across the entire fleet.

- **System Telemetry Indicator:** Live pulsing heartbeat dot displaying real-time operational status.
- **Calendar Date Pill & Branch Office Filter:** Filter the entire dashboard telemetry by specific branch office or view aggregated metrics across all locations.
- **1-Click Dispatch Action Bar:** Instant action buttons to launch:
  - `+ New Booking` (Opens Booking Creation Modal)
  - `+ Add Vehicle` (Opens Taxi Registration Modal)
  - `+ Add Driver` (Opens Driver Registration Modal)
  - `🛠️ Log Service` (Opens Maintenance Work Order Dialog)
  - `📊 Analytics` (Navigates to Financial Reports)
- **Executive KPI Ribbon (4 Hero Cards with Progress Bars):**
  1. **Available Fleet:** Current ready vehicles vs total fleet with dynamic utilization percentage gauge.
  2. **Active Drivers:** Real-time workforce status (Available / On Trip / On Leave).
  3. **Upcoming Trips:** Active trips on the road vs pending bookings awaiting dispatch.
  4. **Financial Revenue (MTD):** Month-to-date realized booking revenue vs maintenance expenses.
- **Urgent Action Required Watchlist:** Proactive banner surfacing critical operational bottlenecks:
  - Documents expiring within threshold days or already overdue.
  - Taxis with overdue maintenance service dates.
  - Pending bookings requiring dispatch confirmation.
- **Upcoming Dispatches Feed:** Real-time ledger of upcoming rides displaying route pickup/drop points, passenger contact info, assigned vehicle plate, driver name, and fare chips.
- **Fleet Readiness Gauge & Workforce Roster:** Visual breakdown of fleet and driver distribution.

---

## 4. Rental Booking Management

Comprehensive lifecycle management of vehicle reservations from initial quotation to trip completion.

- **Booking Status Lifecycle:**
  - `pending` $\rightarrow$ Initial booking inquiry awaiting vehicle/driver confirmation.
  - `confirmed` $\rightarrow$ Vehicle and driver assigned and reserved.
  - `active` $\rightarrow$ Passenger picked up; trip actively in progress.
  - `completed` $\rightarrow$ Trip ended; final odometer recorded and billing finalized.
  - `cancelled` $\rightarrow$ Reservation cancelled with required cancellation reason.
- **Real-Time KPI Status Strip:** Interactive top metric cards (Total Bookings, Active Trips, Confirmed, Pending, Completed, Cancelled). Clicking any card instantly filters the table.
- **Multi-Field Live Search:** Search bookings by customer name, contact phone, pickup location, drop-off destination, numeric booking ID, or assigned taxi registration plate.
- **Quick Date Filters:** Filter bookings by `All Time`, `Today`, `Tomorrow`, `Next 7 Days`, and `Next 30 Days`.
- **Slide-in Booking Command Center Drawer (Right Sidepanel):**
  - **Hero Header & Quick Actions:**
    - Live status badge pill with dynamic color styling, status icon, and trip duration indicator (`⏳ 3 days`).
    - Booking Reference ID Hero (`#BK-00042`) with 1-click clipboard copy button and animated `Copied!` confirmation.
    - Quick Customer Action Bar: 📞 Direct Call (`tel:`), ✉️ Direct Email (`mailto:`), and 📤 Share Summary (copies full structured dispatch details formatted for WhatsApp/SMS/Slack).
    - Blur backdrop overlay and keyboard `Esc` shortcut for instant dismissal.
  - **Segmented 5-Tab Navigation:**
    - 🧭 **Journey:** Visual Route Progress Timeline with green pickup node, scheduled date/time, dotted connector with duration & planned km badges, destination drop-off node, dispatching branch info, trip notes, and cancellation warning banner with stated reason.
    - 👤 **Passenger:** Customer Profile Hero card with dynamic gradient avatar initials, customer full name, passenger role tag, and direct contact rows (Phone call & copy, Email compose & copy, street address).
    - 🚕 **Fleet & Crew:** Assigned Fleet Vehicle card with Indian license plate badge (`IND MH-02-CB-1234`), make & model, vehicle class, capacity, and fuel type. Assigned Chauffeur card with driver avatar initials, name, 1-click call button, and commercial license number badge. Informative empty state cards with 1-click "Assign Now" shortcuts.
    - 💰 **Billing:** Fare Hero card (Final Billed vs Estimated Quote), rate structure matrix (per-km vs daily rental), start/end odometer mileage tracking, and system audit trail.
    - 💸 **Expenses:** Dedicated trip operational expense ledger, Trip P&L summary hero card, receipt attachments, and approval buttons.
  - **Sticky Bottom Action Footer:** Prominent "Edit Booking" and "Cancel Booking" buttons (gated by `canManage`).
  - **Zero-Overflow & Responsive Styling:** Complete zero-overflow protection (`word-break: break-word`, `overflow-wrap: anywhere`, `min-width: 0`, and custom slim scrollbars). Full mobile responsiveness ($\le 600\text{px}$) with full-width drawer and stacked action buttons.
- **Cancellation Protection Modal:** Dedicated modal preventing accidental deletion, capturing structured cancellation reasons, and gracefully freeing assigned taxi and driver records.

---

## 5. Taxi Fleet Management & Vehicle Asset Records

Enterprise asset tracking, vehicle photography, ownership classification, and fleet maintenance integration.

- **Dual View Modes:**
  - **Interactive Cards Grid View:** Elevated vehicle cards displaying category icons (Sedan, SUV, Hatchback, Mini Bus), registration number plate badges, assigned driver, office branch, and daily/per-km pricing tags.
  - **High-Density Table View:** Compact administrative table for rapid sorting, mass scanning, and quick-action access.
- **Live Fleet KPI Summary Strip:** Real-time counters showing Total Fleet, Available, On Rent, In Workshop, and Inactive vehicles.
- **Multi-Criteria Debounced Filtering:** Filter by vehicle make/model, registration plate, vehicle type, and current status.
- **Front & Rear Vehicle Photography:**
  - High-resolution photographic asset management capturing Front View (grille & license plate) and Rear View (boot & tailgate).
  - Native HTML5 drag-and-drop file uploaders with visual hover glow (`.is-dragging`).
  - Real-time thumbnail previews with aspect-ratio preservation and zoom-on-click modals.
  - Automated public disk storage (`taxis/photos`) with clean file deletion upon replacement, removal, or vehicle deletion.
  - Public asset URLs exposed via Eloquent accessors (`photo_front_url`, `photo_back_url`).
- **Vehicle Ownership Tracking:**
  - Multi-tier ownership classification supporting `Company Owned`, `Driver Owned`, `Leased`, `Attached Fleet`, and `Third-Party Partner`.
  - Free-form text input paired with 1-click quick-select suggestion chips.
  - Odometer mileage pairing and specifications tracking.
- **Rebuilt Add / Register Taxi Modal Form (`TaxiForm.jsx` & `taxi-form.css`):**
  - **Live Form Completeness Checklist Bar:** Interactive top strip tracking Registration, Model, Photos, Ownership, Rate, Status, and RC Document with 1-click section jumps. Prevents missing fields before saving.
  - **Stepped Tab Navigation (Zero-Scroll Mode):** 5 dedicated tabs:
    1. 🚗 *Identity*: Registration number with **live Indian License Plate visual box (`IND | UP 21 AB 1234`)**, model input with popular suggestions, interactive vehicle type cards (`Sedan`, `SUV`, `Hatchback`, `Mini Bus`), year dropdown, and passenger capacity chips.
    2. 📷 *Photographs*: Side-by-side front and rear upload cards with drag-and-drop, file drop feedback, replace/remove buttons, and zoom triggers.
    3. ⚙️ *Specs & Ownership*: Ownership presets, fuel type selector (Petrol, Diesel, CNG, EV), and odometer mileage.
    4. 💳 *Rates & Fleet*: Pricing model toggle (Daily Rental vs Per Kilometer), bold currency input with live billing helper text, operational status, branch office, and primary driver allocation.
    5. 📄 *Docs & Notes*: Registration Certificate (RC / permit) file attachment (PDF/JPG/PNG up to 4MB) with 1-click view link and vehicle remarks/insurance notes.
  - **"Show All Sections" Toggle:** Seamlessly switches between the focused step-by-step tab view and a continuous all-sections view.
  - **Smart Validation & Error Prevention:** Pre-validates each step before advancing. Automatically highlights and focuses any missing required fields with a clear alert banner.
  - **Accessibility & Lifecycle Optimizations:** Keyboard shortcuts (<kbd>Ctrl</kbd> + <kbd>Enter</kbd> to submit, <kbd>Esc</kbd> to dismiss), auto-sanitized plate inputs, and automated blob URL revocation to prevent browser memory leaks.
- **Slide-in Taxi Detail Drawer (Right Sidepanel):**
  - Prominent Registration Number Hero with **1-click Copy Registration** button.
  - Always-visible **Vehicle Photographs** gallery with interactive front and rear photo cards (zoom on click) and an empty-state fallback card (`"📷 No vehicle photographs uploaded yet"`) with direct `+ Add Photos` trigger.
  - **Custom Smooth Scroller:** 6px styled scrollbar track and thumb for smooth navigation through technical specifications, driver details, rates, and audit records.
  - Vehicle Specifications: Make, model, year, passenger capacity, fuel type, current odometer reading, and ownership status.
  - Assigned Driver profile with direct phone link.
  - Rates & Billing Policy: Daily rental rate or per-kilometer rate structure.
  - Branch location affiliation.
  - Compliance Documents list attached to the vehicle.
- **Modular Stylesheet Architecture:**
  - Extracted modal form styles into dedicated [`taxi-form.css`](file:///c:/xampp/htdocs/RideDesk_TaxiDriver_Module/taxi-rental-app/frontend-react/src/styles/taxi-form.css).
  - Reduced [`taxis.css`](file:///c:/xampp/htdocs/RideDesk_TaxiDriver_Module/taxi-rental-app/frontend-react/src/styles/taxis.css) from 1,878 lines down to 965 lines (~50% reduction).

---

## 6. Driver Fleet Management

Complete workforce management and driver lifecycle tracking.

- **Interactive Metric KPI Strip:** Summary counts for Total Fleet Drivers, Active & Ready, On Trip, On Leave, and Document Compliance Alerts.
- **Dual View Modes:**
  - **Driver Cards Grid View:** Profile cards featuring driver avatars (custom uploaded photo or colorful deterministic hash-based initials), status indicators, click-to-call phone links, assigned vehicle badges (`UP21 AB 1234 • Maruti Dzire` or `Unassigned`), base office location, license number, and compliance health badges.
  - **Data Table View:** Structured tabular layout for high-density workforce oversight.
- **Eager-Loaded Fleet Vehicle Assignment:** Instantly shows which taxi is assigned to each driver without redundant network calls.
- **Slide-in Driver Detail Drawer:**
  - Large Hero Avatar, Full Name, Duty Status badge, Join Date, and internal Driver ID.
  - **Quick Action Bar:** 1-click **📞 Call Driver**, **✉️ Email Driver**, and **🪪 Copy License Number**.
  - Technical sections: Assigned Fleet Vehicle specs, Licensing & Compliance Health countdowns, Contact Info, Residential Address, and Employment Notes.
- **Driver Form Modal with Custom File Picker:**
  - Custom-styled **"Choose File"** upload button (`.drv-file-btn`) replacing raw browser inputs.
  - Live photo thumbnail preview for newly selected and existing on-file photos.
  - File name display with ellipsis text protection and instant "✕" clear button.
  - Full tracking for license number, license expiry date, insurance expiry, general doc expiry, and mandatory clearance.
- **Refactored & Condensed Stylesheet Architecture (`drivers.css`):**
  - Restructured, modularized, and condensed CSS rules to optimize bundle size, eliminate redundant selectors, and maintain consistent design tokens across driver cards, sidepanel drawers, and form dialogs.

---

## 7. Compliance & Document Center

Centralized repository for persistent regulatory compliance records.

- **Supported Document Categories:**
  - **Vehicle Documents:** RC (Registration Certificate), Commercial Vehicle Insurance, Pollution Under Control (PUC), Fitness Certificate, State/National Route Permits.
  - **Driver Documents:** Commercial Driving License, Personal & Passenger Liability Insurance, Police Background Verification, Medical Fitness Certificate, Defensive Driving Training Badges.
- **Automated Health & Expiry Engine:**
  - `Expired` (Red Badge): Overdue compliance documents requiring immediate vehicle grounding or driver suspension.
  - `Expiring Soon` (Amber Badge): Documents expiring within the configured threshold (default 30 days) with countdown badges (e.g. `Expires in 12 days`).
  - `Compliant / Valid` (Green Badge): Active and verified records.
- **Security Validation:** Hardened file uploads enforcing strict MIME types (`pdf,jpg,jpeg,png,webp`) and 10MB constraints to prevent arbitrary file upload vulnerabilities.
- **Document Actions:** Direct browser file downloads and deletion with cascade cleanup.

---

## 8. Fleet Maintenance Desk

Full garage repair ledger and proactive maintenance scheduling.

- **Executive Fleet Health Header:** Dynamic KPI cards tracking:
  - Total Work Orders
  - Services Due in 30 Days
  - Overdue Service Checkups
  - Cumulative Maintenance Expenditures
- **Overdue Attention Alert Banner:** Prominent warning banner with **1-click vehicle filtering chips** to immediately isolate vehicles operating past their scheduled service interval.
- **Work Order Modal:**
  - Automatic vehicle odometer pre-fill based on latest trip mileage.
  - Quick service task chips (Oil Change, Brake Inspection, Tire Rotation, Battery Replacement, AC Service).
  - Quick date calculation helpers (`+3 months`, `+6 months`, `+1 year`).
  - Invoice bill attachment dropzone (PDF, JPG, PNG).
- **Service History Ledger:** Shows vehicle registration, service date, garage description, cost, next scheduled checkup date, and direct invoice download links.

---

## 9. Executive Operational Reports & Analytics

Decision-support reporting engine for executive management and financial oversight.

- **Executive Financial & P&L Statement:**
  - Realized Booking Revenue vs Maintenance Expenses vs Trip Operational Expenses = **Net Operating Margin** & **Profit Margin %**.
  - Pipeline analysis comparing realized completed revenue vs estimated unfinalized bookings.
- **Monthly Trajectory Dual-Bar Chart:** Visual dual-bar chart comparing month-by-month revenue inflow against maintenance upkeep costs.
- **Fleet Utilization Report:** Individual vehicle utilization rates with color-coded gauge progress bars:
  - 🟢 Green: High Utilization ($>70\%$)
  - 🟡 Yellow: Moderate Utilization ($30\% - 70\%$)
  - 🔴 Red: Underutilized Fleet ($<30\%$)
- **Driver Performance & Fulfillment Report:** Tracks completed trips, cancelled rides, fulfillment rate %, and total revenue generated per driver.
- **Maintenance Cost Analysis:** Breakdowns of garage expenses by vehicle, category, and date.
- **Exporting & Printing:**
  - Export filtered tables to clean CSV spreadsheets.
  - Browser print-optimized executive PDF styling for executive presentations.

---

## 10. Multi-Location Office Management & Branch Logistics (`Offices.jsx`, `offices.css`)

Enterprise branch logistics architecture for regional or multi-city taxi operations.

- **Real-Time Executive Summary Metrics:**
  - Dynamic KPI ribbon tracking **Total Locations**, **Active Branches**, **Inactive Branches**, **Total Assigned Fleet**, and **Total Branch Staff**.
- **Dual View Modes:**
  - **Interactive Office Cards Grid:** Visual branch cards displaying office manager badges, click-to-call phone buttons (`tel:`), direct email dispatch chips (`mailto:`), registered physical addresses, and real-time fleet vehicle and staff member counter pills.
  - **Structured Data Table View:** Tabular layout with sortable columns for high-density administrative oversight.
- **Interactive Quick-Action Communication Chips:**
  - 1-click direct dialing (`tel:`) and email triggering (`mailto:`) directly from office cards.
  - Complete physical street address cards with office code indicators.
- **Rebuilt Add / Edit Office Modal Dialog:**
  - Accessible modal dialog with focus management and keyboard shortcuts (<kbd>Esc</kbd> to dismiss).
  - Validated input fields: Office Name, Unique Office Code, Contact Phone, Manager Email, and Full Street Address.
  - Active/Inactive operational status toggle switch.
  - Responsive error alert banners displaying server-side and client-side validation feedback.
- **Branch Operational Scoping:**
  - Staff members are strictly scoped to their assigned office location, restricting booking creation, vehicle allocation, and driver dispatch to local resources.
  - Fleet administrators maintain complete global cross-office visibility with 1-click branch switching or aggregate "All Offices" views.
- **Dedicated Scoped Stylesheet (`offices.css`):**
  - Clean modular CSS adhering to command-center design tokens, card hover elevations, and responsive grid layouts.

---

## 11. Data Import & Historical Migration Engine

Safe bulk migration system for importing legacy spreadsheet records.

- **Downloadable Sample Templates:** Pre-formatted CSV templates for Customers, Taxis, Drivers, and Bookings.
- **Strict Dependency-Ordered Pipeline:** Executes imports sequentially (`Customers` $\rightarrow$ `Taxis` $\rightarrow$ `Drivers` $\rightarrow$ `Bookings`) to ensure valid relational foreign keys.
- **Pre-Validation Preview Screen:**
  - Parses uploaded spreadsheets in memory.
  - Audits required fields, date formats, duplicate identifiers, and relationship matching.
  - Displays preview breakdown: New Records, Existing Records to Update, Skipped Records, and Invalid Rows with row-level error tooltips.
- **Transactional Rollback:** Database writes are wrapped in transactional blocks, ensuring corrupt data is rejected cleanly without partial writes.
- **Import Audit History:** Complete audit ledger of all historical uploads with user, timestamp, row counts, and status.

---

## 12. User Management & Access Control (`Users.jsx`, `users.css`, `UserForm.jsx`)

Comprehensive role and credential administration hub for internal operators, dispatchers, and driver partners.

- **Real-Time Summary KPI Metrics:**
  - Dynamic counter pills dynamically fetched from the API tracking **Total Users**, **Administrators**, **Operations Staff**, and **Chauffeurs/Drivers**.
- **Multi-Filter Operations Toolbar:**
  - Live debounced search by user name and email address.
  - Role filter dropdown (`All Roles`, `Administrator`, `Operations Staff`, `Driver Partner`).
  - Office branch filter to inspect user accounts assigned to specific branch locations.
- **Paginated User Ledger & Navigation:**
  - High-performance paginated table with selectable page sizes (10, 25, 50 records per page).
  - Page indicator, previous/next controls, and dynamic record count indicators (`Showing 1 to 10 of 24 users`).
  - Clear empty-state feedback with 1-click filter reset.
- **Modern User Form Modal (`UserForm.jsx`, `users.css`):**
  - Accessible modal dialog with focus trapping and keyboard shortcuts (<kbd>Esc</kbd> to close).
  - Interactive role selection chips with distinct visual role badges (`👑 Administrator`, `💼 Operations Staff`, `🚗 Driver Partner`).
  - Branch office assignment dropdown for staff and driver operational scoping.
  - Password creation and update controls with strength verification and confirmation validation.
  - Inline error alert banners with API feedback and instant toast notifications upon save.
- **Security Hardening & Authorization:**
  - Admin-only access enforcement via `auth:sanctum` and role middleware.
  - Safeguards preventing administrators from accidentally deleting their own active accounts.
  - Protection against unauthorized role escalations.
- **Comprehensive Automated Test Coverage:**
  - Backed by dedicated PHPUnit test suite in `UserManagementTest.php` (8 feature tests passing) verifying user listing, pagination, filtering, creation, updating, role assignment, and self-deletion prevention.

---

## 13. Account Profile & Security Hub

Modern command-center profile modal accessible directly from the top-bar header (`👤 [User Name]`).

- **Hero Profile Header:**
  - Gradient avatar circle with uppercase user initials.
  - User name, email, and internal Account ID (`USR-#0001`).
  - Distinct role badges (`👑 Administrator`, `💼 Operations Staff`, `🚗 Driver Partner`) and branch location badge.
- **Personal Details Tab:**
  - Account summary cards: Role & permissions, Assigned Office, Member Since date, Account ID.
  - Editable form for **Full Name** and **Email Address** with live synchronization across the application header.
- **Security & Password Tab:**
  - Verified password update requiring current password validation.
  - Enforced 8+ character minimum and confirmation match verification.
  - Success and error feedback banners.
- **Login Activity Audit Tab:**
  - Audit log table displaying recent user sessions.
  - Captures formatted timestamp, client IP address (`127.0.0.1`), browser/client environment, and `🟢 Current Session` indicator.

---

## 14. Admin System Settings & Financial Compliance (`Settings.jsx`, `settings.css`)

Centralized configuration suite for global operational rules, financial tax parameters, and automated compliance thresholds.

- **Structured 5-Tab Configuration Workspace:**
  1. 🏢 **Company Profile:**
     - Company legal business name, customer support email, and operational phone number.
     - Registered office physical address.
     - **Company GST / Tax Identification Number (`company_gst_number`):** Indian GSTIN / tax registration number persisted via dedicated database migration for legal invoicing and tax compliance.
  2. ⚙️ **Operational Rules:**
     - Default initial booking status for newly created reservations (`pending` vs `confirmed`).
     - Document Expiry Warning Days (default 30 days before expiration).
     - Vehicle Maintenance Upcoming Warning Days (default 30 days before inspection).
  3. 💳 **Pricing & Currency:**
     - Dynamic Currency Symbol (e.g. `₹`, `$`, `€`).
     - ISO Currency Code (e.g. `INR`, `USD`, `EUR`).
     - Standard applicable Tax Percentage Rate.
  4. 🔔 **Notification Event Toggles:**
     - Granular toggles to enable or disable automated alerts for document expiries, maintenance checkups, and booking status updates.
  5. 🔒 **Security & Compliance Policies:**
     - Password strength enforcement, idle session timeout limits, and security audit log retention policies.
- **Rental Terms & Policy Editor:**
  - Custom policy terms and rental conditions automatically embedded into customer booking receipts and itineraries.
- **Instant Toast Feedback & Validation:**
  - Real-time save confirmation toast alerts and strict backend validation via `SettingController` and `Setting.php` model.
  - Backed by automated feature tests in `SettingsApiTest.php` (10 tests passing).

---

## 15. Ride & Trip Operational Expense Management

Comprehensive trip-level operational expense recording, driver reimbursement lifecycle, and real-time net ride profitability engine.

- **Expense Categories:**
  - ⛽ **Fuel & Energy:** Diesel, petrol, CNG, EV charging payments.
  - 🛣️ **Tolls & FASTag:** Highway and toll plaza deductions.
  - 🅿️ **Parking Charges:** Airport, railway station, municipal, and hotel parking fees.
  - 🍽️ **Driver Allowance (Bata / DA):** Daily food allowance and outstation stay allowances.
  - 🛂 **State Border & Interstate Permits:** Passenger entry taxes and interstate commercial permits.
  - 🧹 **Incidentals & Repairs:** Puncture fixes, wash, and minor en-route consumables.
- **Billing & Settlement Model:**
  - **Billable vs Company-Absorbed:** Toggle whether an expense is added to the customer invoice at actuals or absorbed by company operations.
  - **Payment Methods & Payer:** Driver Cash, Driver UPI, Corporate Card, FASTag, Customer Direct.
- **Driver Reimbursement Workflow:**
  - Statuses: `pending_approval` $\rightarrow$ `approved` $\rightarrow$ `reimbursed` / `rejected`.
  - Drivers can log expenses and attach bill slips directly from mobile view.
  - Staff and Admin review, approve, and reimburse claims.
- **Receipt Attachments:**
  - Strict upload validation (PDF, JPG, PNG up to 10MB) with secure local storage and private download endpoints.
- **Real-Time Trip P&L & Profitability Engine:**
  - Real-time calculation on bookings:
    $$\text{Gross Total} = \text{Base Fare} + \text{Billable Add-ons}$$
    $$\text{Total Expenses} = \sum \text{expenses (excluding rejected)}$$
    $$\text{Net Profit} = \text{Gross Total} - \text{Total Expenses}$$
    $$\text{Profit Margin \%} = \frac{\text{Net Profit}}{\text{Gross Total}} \times 100$$
- **Slide-in Command Drawer Integration:**
  - Dedicated **"💸 Expenses"** 5th tab in the slide-in booking drawer with live Trip P&L hero cards, filtering chips, receipt preview links, and approval action buttons.
- **Executive Reporting Synchronization:**
  - Reports workspace incorporates trip expenses alongside garage maintenance for true operational net margin calculations.

---

## 16. Security & Performance Hardening

Production-grade engineering optimizations implemented across the stack:

- **Strict File Upload Hardening:** Strict MIME type whitelisting (`pdf,jpg,jpeg,png,webp`) and size limits enforced across driver documents, vehicle RC certificates, taxi photographs, and expense receipt slips.
- **Browser Memory Leak Prevention:** Automatic revocation of generated blob preview URLs (`URL.revokeObjectURL()`) on file replacement and modal dismiss in photo uploaders.
- **Session Persistence:** Auth token stored in `localStorage` under `ridedesk_auth_token` with automatic session re-hydration upon page reload, eliminating accidental session drops.
- **Batched Dashboard Settings Query:** Single batch `whereIn` query in `DashboardController.php`, saving multiple database roundtrips on every page view.
- **Enhanced Multi-Field Search:** Search builder matches customer name, phone, pickup, drop-off, numeric Booking IDs, and vehicle plate numbers.
- **DRY Utility Centralization:** Consolidated currency, date/time, clipboard, and avatar helpers into [`format.js`](file:///c:/xampp/htdocs/RideDesk_TaxiDriver_Module/taxi-rental-app/frontend-react/src/utils/format.js), reducing bundle sizes across all page chunks.
- **Modular Stylesheet Architecture:** Separated modal form styles into [`taxi-form.css`](file:///c:/xampp/htdocs/RideDesk_TaxiDriver_Module/taxi-rental-app/frontend-react/src/styles/taxi-form.css), reducing [`taxis.css`](file:///c:/xampp/htdocs/RideDesk_TaxiDriver_Module/taxi-rental-app/frontend-react/src/styles/taxis.css) from 1,878 lines down to 965 lines (~50% reduction). Condensed and refactored [`drivers.css`](file:///c:/xampp/htdocs/RideDesk_TaxiDriver_Module/taxi-rental-app/frontend-react/src/styles/drivers.css), [`offices.css`](file:///c:/xampp/htdocs/RideDesk_TaxiDriver_Module/taxi-rental-app/frontend-react/src/styles/offices.css), and created scoped [`users.css`](file:///c:/xampp/htdocs/RideDesk_TaxiDriver_Module/taxi-rental-app/frontend-react/src/styles/users.css).
- **Comprehensive Automated Test Suite:** **77 PHPUnit feature tests passing** with 402 assertions (100% pass rate) covering authentication, user management, office management, fleet asset records, vehicle photography & ownership, driver compliance, rental bookings, operational trip expenses & P&L, system settings & GST, and data imports.
- **Optimized Frontend Production Bundling:** Vite 5 compiles clean production asset chunks into `frontend-react/dist/` in ~2.7s with zero linting or compilation errors.

---

## 17. Deployment & Release Packaging

Built for effortless deployment on cPanel shared hosting, Apache, Nginx, or VPS:

- **Single-Origin Deployment:** The React Vite production bundle (`frontend-react/dist/`) compiles directly into Laravel's public web root (`backend-laravel/public/`), allowing the entire app to run on a single domain/port without Node.js on the server.
- **Automated Packaging Pipelines:**
  - **Windows PowerShell:** `powershell.exe -ExecutionPolicy Bypass -File .\installation\package-release.ps1`
  - **Linux / macOS:** `./installation/package-release.sh`
  - *Automates testing, Vite compilation, asset copying, and creates a clean production-ready `.zip` release archive.*
- **Step-by-Step Guides:** Complete guides available in `installation/`:
  - `INSTALLATION_GUIDE.md`
  - `CPANEL_DEPLOYMENT_GUIDE.md`
  - `DATABASE_SETUP.md`
  - Production configurations: `env.production.example`, `nginx.conf.example`, `apache.htaccess.example`.
