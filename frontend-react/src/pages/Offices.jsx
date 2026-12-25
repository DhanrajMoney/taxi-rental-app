import React, { useCallback, useEffect, useRef, useState } from "react";
import { OfficeAPI } from "../api/client.js";
import useDebouncedValue from "../hooks/useDebouncedValue.js";
import { formatDateTime } from "../utils/format.js";
import "../styles/offices.css";

const EMPTY_FORM = { name: "", address: "", phone: "", email: "", status: "active" };

export default function Offices({ userRole }) {
  const [offices, setOffices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, 300);
  const [statusFilter, setStatusFilter] = useState(""); // "" | "active" | "inactive"
  const [viewMode, setViewMode] = useState("cards"); // "cards" | "table"

  // Add / Edit modal state
  const [form, setForm] = useState(null);
  const [isEditing, setIsEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  // Slide-in detail drawer state
  const [selectedOffice, setSelectedOffice] = useState(null);
  const drawerCloseRef = useRef(null);
  const lastFocusedRef = useRef(null);

  const canManage = userRole === "admin";

  const loadOffices = useCallback(() => {
    setLoading(true);
    setError("");
    OfficeAPI.list({ search: debouncedSearch || undefined })
      .then((res) => {
        const list = Array.isArray(res) ? res : (res?.data || []);
        setOffices(list);
      })
      .catch((err) => {
        setError(err?.response?.data?.message || "Failed to load office locations.");
      })
      .finally(() => setLoading(false));
  }, [debouncedSearch]);

  useEffect(() => {
    loadOffices();
  }, [loadOffices]);

  const closeDetail = useCallback(() => {
    setSelectedOffice(null);
    const prev = lastFocusedRef.current;
    lastFocusedRef.current = null;
    if (prev && typeof prev.focus === "function") {
      requestAnimationFrame(() => prev.focus());
    }
  }, []);

  function openDetail(office) {
    if (!selectedOffice && typeof document !== "undefined") {
      lastFocusedRef.current = document.activeElement;
    }
    setSelectedOffice(office);
  }

  // Move focus into drawer when opened
  useEffect(() => {
    if (!selectedOffice) return;
    const frame = requestAnimationFrame(() => {
      drawerCloseRef.current?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [selectedOffice?.id]);

  // Escape key closes modal first, otherwise detail drawer
  useEffect(() => {
    function handleKeyDown(e) {
      if (e.key !== "Escape") return;
      if (form && !saving) {
        setForm(null);
        return;
      }
      if (selectedOffice && !form) {
        closeDetail();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [form, saving, selectedOffice, closeDetail]);

  function openCreateModal() {
    setForm(EMPTY_FORM);
    setIsEditing(false);
    setFormError("");
  }

  function openEditModal(office) {
    setForm({ ...EMPTY_FORM, ...office });
    setIsEditing(true);
    setFormError("");
  }

  function handleSave(e) {
    e.preventDefault();
    setFormError("");
    setSaving(true);
    const request = isEditing
      ? OfficeAPI.update(form.id, form)
      : OfficeAPI.create(form);

    request
      .then((res) => {
        const updated = res?.data || res;
        if (selectedOffice && isEditing && updated?.id === selectedOffice.id) {
          setSelectedOffice(updated);
        }
        setForm(null);
        setFormError("");
        loadOffices();
      })
      .catch((err) => {
        setFormError(err?.response?.data?.message || `Failed to ${isEditing ? "update" : "create"} office.`);
      })
      .finally(() => setSaving(false));
  }

  function handleDelete(office) {
    const label = office?.name || "this office location";
    if (!window.confirm(`Are you sure you want to deactivate/delete "${label}"?`)) return;
    OfficeAPI.remove(office.id)
      .then(() => {
        if (selectedOffice?.id === office.id) {
          closeDetail();
        }
        loadOffices();
      })
      .catch((err) => {
        setError(err?.response?.data?.message || "Failed to delete office.");
      });
  }

  const activeCount = offices.filter((o) => o.status === "active").length;
  const inactiveCount = offices.filter((o) => o.status === "inactive").length;
  const totalTaxis = offices.reduce((sum, o) => sum + (Number(o.taxis_count) || 0), 0);
  const totalDrivers = offices.reduce((sum, o) => sum + (Number(o.drivers_count) || 0), 0);

  const visibleOffices = statusFilter
    ? offices.filter((o) => o.status === statusFilter)
    : offices;

  const hasActiveFilters = Boolean(search.trim() || statusFilter);

  return (
    <div className="offices-workspace">
      {/* 1. KPI / Summary Strip */}
      <div className="of-summary-strip" role="region" aria-label="Office summary metrics">
        <button
          type="button"
          className={`of-summary-card${statusFilter === "" ? " active" : ""}`}
          onClick={() => setStatusFilter("")}
          title="Show all branches"
        >
          <div className="of-summary-icon" aria-hidden="true">🏛️</div>
          <div className="of-summary-info">
            <span className="of-summary-label">Total Locations</span>
            <strong className="of-summary-val">{offices.length}</strong>
          </div>
        </button>

        <button
          type="button"
          className={`of-summary-card of-summary-good${statusFilter === "active" ? " active" : ""}`}
          onClick={() => setStatusFilter((prev) => (prev === "active" ? "" : "active"))}
          title="Filter active branches"
        >
          <div className="of-summary-icon" aria-hidden="true">✅</div>
          <div className="of-summary-info">
            <span className="of-summary-label">Active Branches</span>
            <strong className="of-summary-val">{activeCount}</strong>
          </div>
        </button>

        <button
          type="button"
          className={`of-summary-card of-summary-alert${statusFilter === "inactive" ? " active" : ""}`}
          onClick={() => setStatusFilter((prev) => (prev === "inactive" ? "" : "inactive"))}
          title="Filter inactive branches"
        >
          <div className="of-summary-icon" aria-hidden="true">⏸️</div>
          <div className="of-summary-info">
            <span className="of-summary-label">Inactive Branches</span>
            <strong className="of-summary-val">{inactiveCount}</strong>
          </div>
        </button>

        <div className="of-summary-card of-summary-info-card">
          <div className="of-summary-icon" aria-hidden="true">🚕</div>
          <div className="of-summary-info">
            <span className="of-summary-label">Branch Fleet &amp; Team</span>
            <strong className="of-summary-val">{totalTaxis} / {totalDrivers}</strong>
          </div>
        </div>
      </div>

      {/* 2. Search, Filter & View Controls Toolbar */}
      <div className="of-toolbar">
        <div className="of-search-wrap">
          <span className="of-search-icon" aria-hidden="true">🔍</span>
          <input
            type="search"
            className="of-search-input"
            placeholder="Search by branch name, address, phone, or email..."
            aria-label="Search office locations"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {search && (
            <button
              type="button"
              className="of-search-clear"
              onClick={() => setSearch("")}
              aria-label="Clear search"
              title="Clear search"
            >
              ✕
            </button>
          )}
        </div>

        <select
          className="of-filter-select"
          aria-label="Filter by branch status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="">All Statuses</option>
          <option value="active">Active Only</option>
          <option value="inactive">Inactive Only</option>
        </select>

        <div className="of-view-toggle" role="group" aria-label="View mode">
          <button
            type="button"
            className={viewMode === "cards" ? "active" : ""}
            aria-pressed={viewMode === "cards"}
            onClick={() => setViewMode("cards")}
          >
            📇 Cards
          </button>
          <button
            type="button"
            className={viewMode === "table" ? "active" : ""}
            aria-pressed={viewMode === "table"}
            onClick={() => setViewMode("table")}
          >
            📊 Table
          </button>
        </div>

        {canManage && (
          <button type="button" className="of-btn-new" onClick={openCreateModal}>
            + Add Branch
          </button>
        )}
      </div>

      {/* Error Banner */}
      {error && (
        <div className="of-error-banner" role="alert">
          <span>⚠️ {error}</span>
          <button type="button" className="of-retry-btn" onClick={loadOffices}>
            Retry
          </button>
        </div>
      )}

      {/* 3. Main Content: Loading / Empty / Cards / Table */}
      {loading ? (
        <div className="of-loading-state" role="status">
          <span className="of-spinner" aria-hidden="true" />
          <span>Loading office locations…</span>
        </div>
      ) : visibleOffices.length === 0 ? (
        <div className="of-empty-state">
          <div className="of-empty-icon" aria-hidden="true">🏛️</div>
          <h3>{hasActiveFilters ? "No matching branches" : "No office locations yet"}</h3>
          <p>
            {hasActiveFilters
              ? "Try adjusting your search query or status filter."
              : "Add your first branch depot to organize fleet vehicles, drivers, and bookings."}
          </p>
          <div className="of-empty-actions">
            {hasActiveFilters && (
              <button
                type="button"
                className="of-btn-secondary"
                onClick={() => { setSearch(""); setStatusFilter(""); }}
              >
                Reset Filters
              </button>
            )}
            {canManage && (
              <button type="button" className="of-btn-new" onClick={openCreateModal}>
                + Add Branch Location
              </button>
            )}
          </div>
        </div>
      ) : viewMode === "cards" ? (
        <div className="office-grid">
          {visibleOffices.map((office) => {
            const isSelected = selectedOffice?.id === office.id;
            const isActive = office.status === "active";
            return (
              <article
                key={office.id}
                className={`office-card${isSelected ? " selected" : ""}`}
                onClick={() => openDetail(office)}
              >
                <div>
                  <div className="office-card-header">
                    <div className="office-card-title">
                      <span className="office-card-icon" aria-hidden="true">🏛️</span>
                      <div>
                        <h3>{office.name}</h3>
                        <span className="office-card-id">Branch #{office.id}</span>
                      </div>
                    </div>
                    <span className={`badge ${isActive ? "confirmed" : "cancelled"}`}>
                      {office.status}
                    </span>
                  </div>

                  <div className="office-card-body">
                    <div className="office-meta-item">
                      <span aria-hidden="true">📞</span>
                      {office.phone ? (
                        <a
                          href={`tel:${office.phone}`}
                          className="of-contact-link"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {office.phone}
                        </a>
                      ) : (
                        <span className="of-muted">No phone listed</span>
                      )}
                    </div>

                    <div className="office-meta-item">
                      <span aria-hidden="true">✉️</span>
                      {office.email ? (
                        <a
                          href={`mailto:${office.email}`}
                          className="of-contact-link"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {office.email}
                        </a>
                      ) : (
                        <span className="of-muted">No email listed</span>
                      )}
                    </div>

                    <div className="office-meta-item">
                      <span aria-hidden="true">📍</span>
                      <span className="of-address-text">{office.address || "No address listed"}</span>
                    </div>
                  </div>

                  <div className="office-stats-row">
                    <div className="office-stat-pill">
                      <span className="office-stat-val">{office.taxis_count ?? 0}</span>
                      <span className="office-stat-lbl">Taxis</span>
                    </div>
                    <div className="office-stat-pill">
                      <span className="office-stat-val">{office.drivers_count ?? 0}</span>
                      <span className="office-stat-lbl">Drivers</span>
                    </div>
                    <div className="office-stat-pill">
                      <span className="office-stat-val">{office.bookings_count ?? 0}</span>
                      <span className="office-stat-lbl">Bookings</span>
                    </div>
                  </div>
                </div>

                <div className="office-card-footer" onClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    className="secondary"
                    onClick={() => openDetail(office)}
                  >
                    View Details
                  </button>
                  {canManage && (
                    <>
                      <button
                        type="button"
                        className="secondary"
                        onClick={() => openEditModal(office)}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="danger"
                        onClick={() => handleDelete(office)}
                      >
                        Delete
                      </button>
                    </>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="of-table-card">
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Branch Name</th>
                  <th>Phone</th>
                  <th>Email</th>
                  <th>Address</th>
                  <th>Fleet &amp; Ops</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {visibleOffices.map((office) => {
                  const isSelected = selectedOffice?.id === office.id;
                  return (
                    <tr
                      key={office.id}
                      className={isSelected ? "of-row-selected" : ""}
                      onClick={() => openDetail(office)}
                      style={{ cursor: "pointer" }}
                    >
                      <td><strong>{office.name}</strong></td>
                      <td>
                        {office.phone ? (
                          <a
                            href={`tel:${office.phone}`}
                            className="of-contact-link"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {office.phone}
                          </a>
                        ) : "—"}
                      </td>
                      <td>
                        {office.email ? (
                          <a
                            href={`mailto:${office.email}`}
                            className="of-contact-link"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {office.email}
                          </a>
                        ) : "—"}
                      </td>
                      <td className="of-table-address">{office.address || "—"}</td>
                      <td className="of-table-counts">
                        🚖 {office.taxis_count ?? 0} &nbsp;·&nbsp; 🧑‍✈️ {office.drivers_count ?? 0} &nbsp;·&nbsp; 📅 {office.bookings_count ?? 0}
                      </td>
                      <td>
                        <span className={`badge ${office.status === "active" ? "confirmed" : "cancelled"}`}>
                          {office.status}
                        </span>
                      </td>
                      <td className="of-table-actions" onClick={(e) => e.stopPropagation()}>
                        <button type="button" className="secondary" onClick={() => openDetail(office)}>
                          Details
                        </button>
                        {canManage && (
                          <>
                            <button type="button" className="secondary" onClick={() => openEditModal(office)}>
                              Edit
                            </button>
                            <button type="button" className="danger" onClick={() => handleDelete(office)}>
                              Delete
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 4. Slide-in Office Detail Drawer */}
      {selectedOffice && (
        <div className="of-panel-overlay" onClick={closeDetail} aria-hidden="true" />
      )}

      <aside
        className={`of-detail-panel${selectedOffice ? " open" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="of-drawer-title"
      >
        {selectedOffice && (
          <>
            <div className={`of-panel-header ${selectedOffice.status === "active" ? "is-active" : "is-inactive"}`}>
              <div className="of-panel-header-top">
                <span className={`of-status-pill ${selectedOffice.status === "active" ? "active" : "inactive"}`}>
                  {selectedOffice.status === "active" ? "✅ Active Branch" : "⏸️ Inactive Branch"}
                </span>
                <button
                  ref={drawerCloseRef}
                  type="button"
                  className="of-panel-close"
                  onClick={closeDetail}
                  aria-label="Close drawer"
                  title="Close drawer"
                >
                  ✕
                </button>
              </div>
              <h3 id="of-drawer-title" className="of-drawer-title">{selectedOffice.name}</h3>
              <span className="of-drawer-subtitle">Branch ID #{selectedOffice.id}</span>
            </div>

            <div className="of-panel-body">
              {/* Operational Metrics */}
              <div className="of-drawer-stats">
                <div className="of-drawer-stat-box">
                  <span className="of-drawer-stat-num">{selectedOffice.taxis_count ?? 0}</span>
                  <span className="of-drawer-stat-lbl">Taxis</span>
                </div>
                <div className="of-drawer-stat-box">
                  <span className="of-drawer-stat-num">{selectedOffice.drivers_count ?? 0}</span>
                  <span className="of-drawer-stat-lbl">Drivers</span>
                </div>
                <div className="of-drawer-stat-box">
                  <span className="of-drawer-stat-num">{selectedOffice.bookings_count ?? 0}</span>
                  <span className="of-drawer-stat-lbl">Bookings</span>
                </div>
              </div>

              {/* Contact & Location Section */}
              <div className="of-detail-section">
                <div className="of-section-header">
                  <span aria-hidden="true">📍</span>
                  <span>Contact &amp; Dispatch Location</span>
                </div>
                <div className="of-section-body">
                  <div className="of-detail-row">
                    <span className="of-detail-label">Phone</span>
                    <span className="of-detail-val">
                      {selectedOffice.phone ? (
                        <a href={`tel:${selectedOffice.phone}`} className="of-contact-link">
                          {selectedOffice.phone}
                        </a>
                      ) : "Not provided"}
                    </span>
                  </div>
                  <div className="of-detail-row">
                    <span className="of-detail-label">Email</span>
                    <span className="of-detail-val">
                      {selectedOffice.email ? (
                        <a href={`mailto:${selectedOffice.email}`} className="of-contact-link">
                          {selectedOffice.email}
                        </a>
                      ) : "Not provided"}
                    </span>
                  </div>
                  <div className="of-detail-row">
                    <span className="of-detail-label">Address</span>
                    <span className="of-detail-val">{selectedOffice.address || "Not provided"}</span>
                  </div>
                </div>
              </div>

              {/* Audit Timestamps */}
              {(selectedOffice.created_at || selectedOffice.updated_at) && (
                <div className="of-detail-section">
                  <div className="of-section-header">
                    <span aria-hidden="true">🕐</span>
                    <span>Audit Records</span>
                  </div>
                  <div className="of-section-body">
                    {selectedOffice.created_at && (
                      <div className="of-detail-row">
                        <span className="of-detail-label">Created</span>
                        <span className="of-detail-val">{formatDateTime(selectedOffice.created_at)}</span>
                      </div>
                    )}
                    {selectedOffice.updated_at && (
                      <div className="of-detail-row">
                        <span className="of-detail-label">Last Updated</span>
                        <span className="of-detail-val">{formatDateTime(selectedOffice.updated_at)}</span>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {canManage && (
              <div className="of-panel-footer">
                <button
                  type="button"
                  className="of-panel-btn-edit"
                  onClick={() => openEditModal(selectedOffice)}
                >
                  Edit Branch
                </button>
                <button
                  type="button"
                  className="of-panel-btn-delete"
                  onClick={() => handleDelete(selectedOffice)}
                >
                  Delete Branch
                </button>
              </div>
            )}
          </>
        )}
      </aside>

      {/* 5. Add / Edit Office Modal Overlay */}
      {form && canManage && (
        <div className="branch-modal-overlay" onClick={() => !saving && setForm(null)}>
          <div
            className="branch-modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="branch-modal-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="branch-modal-header">
              <div className="branch-modal-header-title">
                <span className="branch-modal-header-icon" aria-hidden="true">🏛️</span>
                <div>
                  <h3 id="branch-modal-title">
                    {isEditing ? "Edit Office Branch" : "Add New Office Branch"}
                  </h3>
                  <p>Configure branch details, contact info, and booking availability.</p>
                </div>
              </div>
              <button
                type="button"
                className="branch-modal-close"
                onClick={() => setForm(null)}
                aria-label="Close modal"
                title="Close"
                disabled={saving}
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSave} className="branch-modal-form">
              <div className="branch-modal-body">
                {formError && (
                  <div className="branch-form-error" role="alert">
                    <span aria-hidden="true">⚠️</span>
                    <span>{formError}</span>
                  </div>
                )}

                <div className="branch-form-grid">
                  <div className="branch-field-group">
                    <label className="branch-label" htmlFor="branch-name-input">
                      <span>Branch Name</span>
                      <span className="required-indicator">*</span>
                    </label>
                    <div className="branch-input-wrapper">
                      <span className="branch-input-icon" aria-hidden="true">🏢</span>
                      <input
                        id="branch-name-input"
                        required
                        className="branch-input"
                        value={form.name}
                        onChange={(e) => setForm({ ...form, name: e.target.value })}
                        placeholder="e.g. Downtown Central"
                        disabled={saving}
                      />
                    </div>
                    <span className="branch-field-hint">Primary name used across dispatches and fleet reports.</span>
                  </div>

                  <div className="branch-field-group">
                    <label className="branch-label" htmlFor="branch-status-select">
                      <span>Operational Status</span>
                      <span className="required-indicator">*</span>
                    </label>
                    <div className="branch-input-wrapper">
                      <span className="branch-input-icon" aria-hidden="true">⚡</span>
                      <select
                        id="branch-status-select"
                        className="branch-select"
                        value={form.status || "active"}
                        onChange={(e) => setForm({ ...form, status: e.target.value })}
                        disabled={saving}
                      >
                        <option value="active">Active (Operational)</option>
                        <option value="inactive">Inactive (Deactivated)</option>
                      </select>
                    </div>
                    <span className="branch-field-hint">
                      {form.status === "inactive"
                        ? "⚠️ Inactive branches cannot be assigned to new bookings."
                        : "Ready for trip dispatching and vehicle allocations."}
                    </span>
                  </div>

                  <div className="branch-field-group">
                    <label className="branch-label" htmlFor="branch-phone-input">
                      <span>Phone Number</span>
                    </label>
                    <div className="branch-input-wrapper">
                      <span className="branch-input-icon" aria-hidden="true">📞</span>
                      <input
                        id="branch-phone-input"
                        type="tel"
                        className="branch-input"
                        value={form.phone || ""}
                        onChange={(e) => setForm({ ...form, phone: e.target.value })}
                        placeholder="+91 98765 00000"
                        disabled={saving}
                      />
                    </div>
                    <span className="branch-field-hint">Direct branch contact line for operations.</span>
                  </div>

                  <div className="branch-field-group">
                    <label className="branch-label" htmlFor="branch-email-input">
                      <span>Email Address</span>
                    </label>
                    <div className="branch-input-wrapper">
                      <span className="branch-input-icon" aria-hidden="true">✉️</span>
                      <input
                        id="branch-email-input"
                        type="email"
                        className="branch-input"
                        value={form.email || ""}
                        onChange={(e) => setForm({ ...form, email: e.target.value })}
                        placeholder="branch@ridedesk.test"
                        disabled={saving}
                      />
                    </div>
                    <span className="branch-field-hint">Official branch email for dispatch notices.</span>
                  </div>

                  <div className="branch-field-group full-width">
                    <label className="branch-label" htmlFor="branch-address-input">
                      <span>Full Location Address</span>
                    </label>
                    <div className="branch-input-wrapper">
                      <textarea
                        id="branch-address-input"
                        rows="3"
                        className="branch-textarea"
                        value={form.address || ""}
                        onChange={(e) => setForm({ ...form, address: e.target.value })}
                        placeholder="Enter street, city, landmark, and postal code..."
                        disabled={saving}
                      />
                    </div>
                    <span className="branch-field-hint">Physical dispatch lot address and pickup depot.</span>
                  </div>
                </div>
              </div>

              <div className="branch-modal-footer">
                <button
                  type="button"
                  className="branch-btn branch-btn-secondary"
                  onClick={() => setForm(null)}
                  disabled={saving}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="branch-btn branch-btn-primary"
                  disabled={saving}
                >
                  {saving ? "⏳ Saving..." : isEditing ? "Save Branch Changes" : "Create Office Branch"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
