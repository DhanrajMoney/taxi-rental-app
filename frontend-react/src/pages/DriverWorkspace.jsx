import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BookingAPI, DriverAPI } from "../api/client.js";
import BookingExpensesTab from "../components/BookingExpensesTab.jsx";
import useDebouncedValue from "../hooks/useDebouncedValue.js";
import { calculateTripDays, formatCurrency, formatDate, getInitials } from "../utils/format.js";
import "../styles/driver-workspace.css";

const STATUS_META = {
  pending: { label: "Pending", icon: "⏳", cls: "pending" },
  confirmed: { label: "Confirmed", icon: "✅", cls: "confirmed" },
  active: { label: "Active Trip", icon: "🚕", cls: "active" },
  completed: { label: "Completed", icon: "🏁", cls: "completed" },
  cancelled: { label: "Cancelled", icon: "✕", cls: "cancelled" },
};

export default function DriverWorkspace({ currentUser, onNavigate }) {
  const [bookings, setBookings] = useState([]);
  const [driverProfile, setDriverProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [statusFilter, setStatusFilter] = useState("all"); // all | active | upcoming | completed
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search);

  // Selected trip drawer
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [drawerTab, setDrawerTab] = useState("overview"); // overview | expenses
  const abortRef = useRef(null);

  const loadWorkspace = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError("");

    try {
      const bookingsPromise = BookingAPI.list({ per_page: 100 }, { signal: controller.signal });
      const driverPromise = currentUser?.driver_id
        ? DriverAPI.get(currentUser.driver_id, { signal: controller.signal }).catch(() => null)
        : DriverAPI.list({ per_page: 50 }, { signal: controller.signal })
            .then((res) => {
              const list = res?.data || res || [];
              return (
                list.find(
                  (d) =>
                    d.email?.toLowerCase() === currentUser?.email?.toLowerCase() ||
                    d.name?.toLowerCase() === currentUser?.name?.toLowerCase(),
                ) || null
              );
            })
            .catch(() => null);

      const [bookingsRes, driverRes] = await Promise.all([bookingsPromise, driverPromise]);
      if (controller.signal.aborted) return;

      const list = bookingsRes?.data || bookingsRes || [];
      setBookings(list);
      setDriverProfile(driverRes?.data || driverRes || null);
    } catch {
      if (controller.signal.aborted) return;
      setError("Could not load your assigned trips. Please check your connection.");
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, [currentUser]);

  useEffect(() => {
    loadWorkspace();
    return () => abortRef.current?.abort();
  }, [loadWorkspace]);

  // Close drawer on Escape
  useEffect(() => {
    if (!selectedBooking) return;
    function onKeyDown(e) {
      if (e.key === "Escape") setSelectedBooking(null);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedBooking]);

  const refreshSelectedBooking = useCallback(async (bookingId) => {
    try {
      const res = await BookingAPI.get(bookingId);
      const fresh = res?.data || res;
      if (fresh) {
        setSelectedBooking(fresh);
        setBookings((prev) => prev.map((b) => (b.id === fresh.id ? fresh : b)));
      }
    } catch {
      // Non-critical
    }
  }, []);

  // Single-pass summary & spotlight trip selection
  const { counts, spotlightTrip } = useMemo(() => {
    const c = { all: bookings.length, active: 0, upcoming: 0, completed: 0 };
    let activeTrip = null;
    let nextConfirmed = null;

    for (const b of bookings) {
      if (b.status === "active") {
        c.active++;
        if (!activeTrip) activeTrip = b;
      } else if (b.status === "confirmed" || b.status === "pending") {
        c.upcoming++;
        if (!nextConfirmed || String(b.pickup_date) < String(nextConfirmed.pickup_date)) {
          nextConfirmed = b;
        }
      } else if (b.status === "completed") {
        c.completed++;
      }
    }

    return {
      counts: c,
      spotlightTrip: activeTrip || nextConfirmed,
    };
  }, [bookings]);

  const filteredBookings = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    return bookings.filter((b) => {
      if (statusFilter === "active" && b.status !== "active") return false;
      if (statusFilter === "upcoming" && b.status !== "confirmed" && b.status !== "pending") return false;
      if (statusFilter === "completed" && b.status !== "completed") return false;

      if (q) {
        const ref = `#bk-${String(b.id).padStart(5, "0")}`;
        return (
          ref.includes(q) ||
          b.customer_name?.toLowerCase().includes(q) ||
          b.customer_phone?.toLowerCase().includes(q) ||
          b.pickup_location?.toLowerCase().includes(q) ||
          b.drop_location?.toLowerCase().includes(q) ||
          b.taxi?.reg_number?.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [bookings, statusFilter, debouncedSearch]);

  const openTripDrawer = (booking, tab = "overview") => {
    setSelectedBooking(booking);
    setDrawerTab(tab);
    refreshSelectedBooking(booking.id);
  };

  return (
    <div className="dw-workspace">
      {/* 1. Driver Shift & Identity Header */}
      <section className="dw-hero-banner" aria-label="Driver shift summary">
        <div className="dw-hero-identity">
          <div className="dw-avatar">{getInitials(driverProfile?.name || currentUser?.name || "DR")}</div>
          <div>
            <div className="dw-eyebrow">Driver Dispatch Portal</div>
            <h2>Welcome, {driverProfile?.name || currentUser?.name}</h2>
            <div className="dw-hero-pills">
              {driverProfile?.license_number && (
                <span className="dw-pill">🪪 {driverProfile.license_number}</span>
              )}
              {driverProfile?.taxi?.reg_number && (
                <span className="dw-pill">🚖 {driverProfile.taxi.reg_number} ({driverProfile.taxi.make_model})</span>
              )}
              <span className={`dw-pill status-${driverProfile?.status || "active"}`}>
                ● {(driverProfile?.status || "active").replace("_", " ").toUpperCase()}
              </span>
            </div>
          </div>
        </div>

        <div className="dw-hero-actions">
          <button
            type="button"
            className="dw-btn-secondary"
            onClick={() => onNavigate?.("documents")}
          >
            📄 My Documents
          </button>
          <button
            type="button"
            className="dw-btn-refresh"
            onClick={loadWorkspace}
            disabled={loading}
          >
            {loading ? "Refreshing…" : "↻ Sync Trips"}
          </button>
        </div>
      </section>

      {/* 2. Active / Next Trip Spotlight */}
      {spotlightTrip && (
        <section className="dw-spotlight-card" aria-label="Current or next trip">
          <div className="dw-spotlight-badge">
            {spotlightTrip.status === "active" ? "🚕 ACTIVE TRIP IN PROGRESS" : "⏭️ NEXT ASSIGNED TRIP"}
          </div>
          <div className="dw-spotlight-main">
            <div className="dw-spotlight-route">
              <div className="dw-route-stops">
                <strong>{spotlightTrip.pickup_location || "Pickup TBD"}</strong>
                <span className="dw-route-arrow" aria-hidden="true">→</span>
                <strong>{spotlightTrip.drop_location || "Drop TBD"}</strong>
              </div>
              <div className="dw-spotlight-meta">
                <span>📅 {formatDate(spotlightTrip.pickup_date)} – {formatDate(spotlightTrip.return_date)} ({calculateTripDays(spotlightTrip.pickup_date, spotlightTrip.return_date)}d)</span>
                <span>👤 {spotlightTrip.customer_name}</span>
                {spotlightTrip.customer_phone && (
                  <a href={`tel:${spotlightTrip.customer_phone}`} className="dw-phone-link">
                    📞 {spotlightTrip.customer_phone}
                  </a>
                )}
                {spotlightTrip.taxi?.reg_number && (
                  <span>🚖 {spotlightTrip.taxi.reg_number}</span>
                )}
              </div>
            </div>

            <div className="dw-spotlight-actions">
              <button
                type="button"
                className="dw-btn-primary"
                onClick={() => openTripDrawer(spotlightTrip, "expenses")}
              >
                + Log Ride Expense
              </button>
              <button
                type="button"
                className="dw-btn-outline"
                onClick={() => openTripDrawer(spotlightTrip, "overview")}
              >
                Trip Details
              </button>
            </div>
          </div>
        </section>
      )}

      {error && <div className="dw-alert-error" role="alert">⚠️ {error}</div>}

      {/* 3. Trip Filter Tabs & Search */}
      <div className="dw-controls-bar">
        <div className="dw-tabs" role="tablist">
          {[
            { id: "all", label: `All Trips (${counts.all})` },
            { id: "active", label: `Active (${counts.active})` },
            { id: "upcoming", label: `Upcoming (${counts.upcoming})` },
            { id: "completed", label: `Completed (${counts.completed})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={statusFilter === t.id}
              className={`dw-tab-btn ${statusFilter === t.id ? "active" : ""}`}
              onClick={() => setStatusFilter(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="dw-search-box">
          <span aria-hidden="true">🔍</span>
          <input
            type="search"
            placeholder="Search customer, route, or #BK ref…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {/* 4. Assigned Trips Grid */}
      {loading ? (
        <div className="dw-empty-state">
          <p>Loading your assigned trips…</p>
        </div>
      ) : filteredBookings.length === 0 ? (
        <div className="dw-empty-state">
          <span className="dw-empty-icon">🚕</span>
          <h3>No trips match this filter</h3>
          <p>
            {search || statusFilter !== "all"
              ? "Try switching tabs or clearing your search query."
              : "You don't have any assigned bookings yet."}
          </p>
        </div>
      ) : (
        <div className="dw-trips-grid">
          {filteredBookings.map((booking) => {
            const meta = STATUS_META[booking.status] || STATUS_META.pending;
            const days = calculateTripDays(booking.pickup_date, booking.return_date);
            const expenseTotal = Number(booking.total_expenses || 0);

            return (
              <article key={booking.id} className={`dw-trip-card status-${meta.cls}`}>
                <div className="dw-trip-card-header">
                  <span className="dw-ref-badge">#BK-{String(booking.id).padStart(5, "0")}</span>
                  <span className={`dw-status-pill pill-${meta.cls}`}>
                    {meta.icon} {meta.label}
                  </span>
                </div>

                <div className="dw-trip-route-box">
                  <div className="dw-stop">
                    <span className="dw-dot start" aria-hidden="true" />
                    <span>{booking.pickup_location || "Pickup TBD"}</span>
                  </div>
                  <div className="dw-stop">
                    <span className="dw-dot end" aria-hidden="true" />
                    <span>{booking.drop_location || "Drop TBD"}</span>
                  </div>
                </div>

                <div className="dw-trip-details">
                  <div>
                    <span>Schedule</span>
                    <strong>{formatDate(booking.pickup_date)} ({days}d)</strong>
                  </div>
                  <div>
                    <span>Passenger</span>
                    <strong>{booking.customer_name || "Customer"}</strong>
                  </div>
                  <div>
                    <span>Vehicle</span>
                    <strong>{booking.taxi?.reg_number || "Unassigned"}</strong>
                  </div>
                  <div>
                    <span>Expenses</span>
                    <strong>{expenseTotal > 0 ? formatCurrency(expenseTotal) : "None"}</strong>
                  </div>
                </div>

                <div className="dw-trip-actions">
                  {booking.customer_phone && (
                    <a href={`tel:${booking.customer_phone}`} className="dw-btn-call">
                      📞 Call
                    </a>
                  )}
                  <button
                    type="button"
                    className="dw-btn-outline"
                    onClick={() => openTripDrawer(booking, "overview")}
                  >
                    Details
                  </button>
                  <button
                    type="button"
                    className="dw-btn-primary"
                    onClick={() => openTripDrawer(booking, "expenses")}
                  >
                    + Expense
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* 5. Slide-over Trip & Expenses Drawer */}
      {selectedBooking && (
        <div className="dw-drawer-backdrop" onClick={() => setSelectedBooking(null)} role="presentation">
          <aside
            className="dw-drawer"
            role="dialog"
            aria-modal="true"
            aria-label={`Trip #BK-${String(selectedBooking.id).padStart(5, "0")}`}
            onClick={(e) => e.stopPropagation()}
          >
            <header className="dw-drawer-header">
              <div>
                <span className="dw-eyebrow">Trip #BK-{String(selectedBooking.id).padStart(5, "0")}</span>
                <h3>{selectedBooking.pickup_location} → {selectedBooking.drop_location}</h3>
              </div>
              <button
                type="button"
                className="dw-drawer-close"
                onClick={() => setSelectedBooking(null)}
                aria-label="Close trip drawer"
              >
                ✕
              </button>
            </header>

            <div className="dw-drawer-tabs" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={drawerTab === "overview"}
                className={drawerTab === "overview" ? "active" : ""}
                onClick={() => setDrawerTab("overview")}
              >
                🧭 Trip Overview
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={drawerTab === "expenses"}
                className={drawerTab === "expenses" ? "active" : ""}
                onClick={() => setDrawerTab("expenses")}
              >
                ⛽ Ride Expenses
              </button>
            </div>

            <div className="dw-drawer-body">
              {drawerTab === "overview" ? (
                <div className="dw-overview-sections">
                  <div className="dw-info-card">
                    <h4>Schedule &amp; Route</h4>
                    <dl className="dw-dl">
                      <div><dt>Status</dt><dd>{(STATUS_META[selectedBooking.status] || STATUS_META.pending).label}</dd></div>
                      <div><dt>Pickup</dt><dd>{formatDate(selectedBooking.pickup_date)} — {selectedBooking.pickup_location || "—"}</dd></div>
                      <div><dt>Return</dt><dd>{formatDate(selectedBooking.return_date)} — {selectedBooking.drop_location || "—"}</dd></div>
                      <div><dt>Duration</dt><dd>{calculateTripDays(selectedBooking.pickup_date, selectedBooking.return_date)} day(s)</dd></div>
                    </dl>
                  </div>

                  <div className="dw-info-card">
                    <h4>Passenger &amp; Vehicle</h4>
                    <dl className="dw-dl">
                      <div><dt>Passenger</dt><dd>{selectedBooking.customer_name || "—"}</dd></div>
                      <div>
                        <dt>Phone</dt>
                        <dd>
                          {selectedBooking.customer_phone ? (
                            <a href={`tel:${selectedBooking.customer_phone}`} className="dw-phone-link">
                              📞 {selectedBooking.customer_phone}
                            </a>
                          ) : "—"}
                        </dd>
                      </div>
                      <div><dt>Vehicle</dt><dd>{selectedBooking.taxi ? `${selectedBooking.taxi.reg_number} (${selectedBooking.taxi.make_model})` : "Unassigned"}</dd></div>
                      <div><dt>Branch</dt><dd>{selectedBooking.office?.name || "Main Office"}</dd></div>
                    </dl>
                  </div>

                  {selectedBooking.notes && (
                    <div className="dw-info-card">
                      <h4>Dispatch Notes</h4>
                      <p className="dw-notes-text">{selectedBooking.notes}</p>
                    </div>
                  )}
                </div>
              ) : (
                <BookingExpensesTab
                  booking={selectedBooking}
                  canManage={false}
                  onBookingUpdated={() => refreshSelectedBooking(selectedBooking.id)}
                />
              )}
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
