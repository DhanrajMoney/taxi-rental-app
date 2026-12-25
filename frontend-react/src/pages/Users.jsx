import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DriverAPI, OfficeAPI, UserAPI } from "../api/client.js";
import UserForm from "../components/UserForm.jsx";
import useDebouncedValue from "../hooks/useDebouncedValue.js";
import { getInitials } from "../utils/format.js";
import { formatDate } from "../utils/formatDate.js";
import "../styles/users.css";

export default function Users({ canManage = false, currentUser = null }) {
  const [users, setUsers] = useState([]);
  const [drivers, setDrivers] = useState([]);
  const [offices, setOffices] = useState([]);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search);
  const [role, setRole] = useState("");
  const [officeId, setOfficeId] = useState("");
  const [viewMode, setViewMode] = useState("table"); // "table" | "cards"
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ current_page: 1, last_page: 1, total: 0, per_page: 15 });
  const [meta, setMeta] = useState({ total_users: 0, admin_count: 0, staff_count: 0, driver_count: 0 });
  const [editing, setEditing] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);

  // Slide-in user detail drawer
  const [selectedUser, setSelectedUser] = useState(null);
  const drawerCloseRef = useRef(null);
  const lastFocusedRef = useRef(null);

  // Auto-dismiss success message
  useEffect(() => {
    if (!success) return;
    const timer = setTimeout(() => setSuccess(""), 4500);
    return () => clearTimeout(timer);
  }, [success]);

  // Set of driver IDs that already have a user account
  const assignedDriverIds = useMemo(() => {
    return new Set(users.map((u) => u.driver_id).filter(Boolean));
  }, [users]);

  // Fetch reference lists (drivers & offices) once on mount instead of every filter/page change
  useEffect(() => {
    if (!canManage) return;
    const controller = new AbortController();
    Promise.all([
      DriverAPI.list({ per_page: 100 }, { signal: controller.signal }).catch(() => ({ data: [] })),
      OfficeAPI.list(undefined, { signal: controller.signal }).catch(() => []),
    ]).then(([driverResult, officeResult]) => {
      if (controller.signal.aborted) return;
      setDrivers(driverResult?.data ?? driverResult ?? []);
      setOffices(Array.isArray(officeResult) ? officeResult : (officeResult?.data || []));
    });
    return () => controller.abort();
  }, [canManage]);

  const loadAbortRef = useRef(null);

  const load = useCallback(async () => {
    if (!canManage) return;
    loadAbortRef.current?.abort();
    const controller = new AbortController();
    loadAbortRef.current = controller;

    setLoading(true);
    setError("");

    try {
      const userResult = await UserAPI.list(
        {
          search: debouncedSearch,
          role: role || undefined,
          office_id: officeId || undefined,
          page,
          per_page: 15,
        },
        { signal: controller.signal },
      );
      if (controller.signal.aborted) return;

      const nextUsers = userResult?.data ?? [];
      setUsers(nextUsers);
      setPagination({
        current_page: userResult?.current_page || 1,
        last_page: userResult?.last_page || 1,
        total: userResult?.total || 0,
        per_page: userResult?.per_page || 15,
      });

      if (userResult?.meta) {
        setMeta(userResult.meta);
      } else {
        setMeta((prev) => ({
          ...prev,
          total_users: userResult?.total || nextUsers.length,
        }));
      }
    } catch (err) {
      if (controller.signal.aborted) return;
      setError("Couldn't load users. Check the Laravel backend and admin permissions.");
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, [canManage, debouncedSearch, role, officeId, page]);

  useEffect(() => {
    if (!canManage) return;
    load();
    return () => loadAbortRef.current?.abort();
  }, [load, canManage]);

  const closeDetail = useCallback(() => {
    setSelectedUser(null);
    const prev = lastFocusedRef.current;
    lastFocusedRef.current = null;
    if (prev && typeof prev.focus === "function") {
      requestAnimationFrame(() => prev.focus());
    }
  }, []);

  function openDetail(targetUser) {
    if (!selectedUser && typeof document !== "undefined") {
      lastFocusedRef.current = document.activeElement;
    }
    setSelectedUser(targetUser);
  }

  useEffect(() => {
    if (!selectedUser) return;
    const frame = requestAnimationFrame(() => {
      drawerCloseRef.current?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [selectedUser?.id]);

  useEffect(() => {
    if (!selectedUser || editing) return;
    function handleKeyDown(e) {
      if (e.key === "Escape") {
        closeDetail();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [selectedUser, editing, closeDetail]);

  if (!canManage) {
    return (
      <div className="usr-empty-state">
        <div className="usr-empty-icon" aria-hidden="true">🔒</div>
        <h3>Access Restricted</h3>
        <p>User management requires administrator permissions.</p>
      </div>
    );
  }

  async function handleSubmit(formPayload) {
    setSubmitting(true);
    setFormError("");

    try {
      if (editing && editing.id) {
        const res = await UserAPI.update(editing.id, formPayload);
        const updated = res?.data || res;
        if (selectedUser && selectedUser.id === editing.id && updated?.id) {
          setSelectedUser(updated);
        }
        setSuccess(`User "${formPayload.name}" updated successfully.`);
      } else {
        await UserAPI.create(formPayload);
        setSuccess(`User "${formPayload.name}" created successfully.`);
      }

      setEditing(null);
      load();
    } catch (err) {
      const validationErrors = err?.response?.data?.errors;
      let msg = err?.response?.data?.message || "Save failed. Please check the user details.";
      if (validationErrors) {
        const firstKey = Object.keys(validationErrors)[0];
        msg = validationErrors[firstKey][0];
      }
      setFormError(msg);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(targetUser) {
    if (currentUser && targetUser.id === currentUser.id) {
      setError("You cannot delete your own account.");
      return;
    }

    if (!window.confirm(`Are you sure you want to remove user "${targetUser.name}"?`)) return;

    try {
      await UserAPI.remove(targetUser.id);
      if (selectedUser?.id === targetUser.id) {
        closeDetail();
      }
      setSuccess(`User "${targetUser.name}" removed successfully.`);
      load();
    } catch (err) {
      setError(err?.response?.data?.message || "Delete failed.");
    }
  }

  function resetFilters() {
    setSearch("");
    setRole("");
    setOfficeId("");
    setPage(1);
  }

  const startRecord = users.length ? (pagination.current_page - 1) * pagination.per_page + 1 : 0;
  const endRecord = (pagination.current_page - 1) * pagination.per_page + users.length;
  const hasActiveFilters = Boolean(search.trim() || role || officeId);

  return (
    <div className="users-workspace">
      {/* 1. Interactive KPI / Summary Strip */}
      <section className="usr-summary-strip" aria-label="User summary metrics">
        <button
          type="button"
          className={`usr-summary-card${role === "" ? " active" : ""}`}
          onClick={() => { setRole(""); setPage(1); }}
          title="Show all users"
        >
          <div className="usr-summary-icon" aria-hidden="true">👥</div>
          <div className="usr-summary-info">
            <span className="usr-summary-label">Total Users</span>
            <strong className="usr-summary-val">{meta.total_users || pagination.total}</strong>
            <span className="usr-summary-note">registered accounts</span>
          </div>
        </button>

        <button
          type="button"
          className={`usr-summary-card usr-summary-good${role === "admin" ? " active" : ""}`}
          onClick={() => { setRole((r) => (r === "admin" ? "" : "admin")); setPage(1); }}
          title="Filter Admin users"
        >
          <div className="usr-summary-icon" aria-hidden="true">👑</div>
          <div className="usr-summary-info">
            <span className="usr-summary-label">Admins</span>
            <strong className="usr-summary-val">{meta.admin_count}</strong>
            <span className="usr-summary-note">system owners</span>
          </div>
        </button>

        <button
          type="button"
          className={`usr-summary-card usr-summary-info-tone${role === "staff" ? " active" : ""}`}
          onClick={() => { setRole((r) => (r === "staff" ? "" : "staff")); setPage(1); }}
          title="Filter Staff users"
        >
          <div className="usr-summary-icon" aria-hidden="true">🏢</div>
          <div className="usr-summary-info">
            <span className="usr-summary-label">Staff</span>
            <strong className="usr-summary-val">{meta.staff_count}</strong>
            <span className="usr-summary-note">desk operators</span>
          </div>
        </button>

        <button
          type="button"
          className={`usr-summary-card usr-summary-alert${role === "driver" ? " active" : ""}`}
          onClick={() => { setRole((r) => (r === "driver" ? "" : "driver")); setPage(1); }}
          title="Filter Driver users"
        >
          <div className="usr-summary-icon" aria-hidden="true">🚗</div>
          <div className="usr-summary-info">
            <span className="usr-summary-label">Drivers</span>
            <strong className="usr-summary-val">{meta.driver_count}</strong>
            <span className="usr-summary-note">mobile logins</span>
          </div>
        </button>
      </section>

      {/* 2. Search, Role, Office & View Controls Toolbar */}
      <div className="usr-toolbar">
        <div className="usr-search-wrap">
          <span className="usr-search-icon" aria-hidden="true">🔍</span>
          <input
            type="search"
            className="usr-search-input"
            placeholder="Search by name or email…"
            aria-label="Search users"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
          {search && (
            <button
              type="button"
              className="usr-search-clear"
              onClick={() => { setSearch(""); setPage(1); }}
              aria-label="Clear search"
              title="Clear search"
            >
              ✕
            </button>
          )}
        </div>

        <select
          className="usr-filter-select"
          aria-label="Filter by role"
          value={role}
          onChange={(e) => {
            setRole(e.target.value);
            setPage(1);
          }}
        >
          <option value="">All Roles</option>
          <option value="admin">Admin</option>
          <option value="staff">Staff</option>
          <option value="driver">Driver</option>
        </select>

        <select
          className="usr-filter-select"
          aria-label="Filter by office"
          value={officeId}
          onChange={(e) => {
            setOfficeId(e.target.value);
            setPage(1);
          }}
        >
          <option value="">All Offices</option>
          {offices.map((off) => (
            <option key={off.id} value={off.id}>
              {off.name}
            </option>
          ))}
        </select>

        <div className="usr-view-toggle" role="group" aria-label="View mode">
          <button
            type="button"
            className={viewMode === "table" ? "active" : ""}
            aria-pressed={viewMode === "table"}
            onClick={() => setViewMode("table")}
          >
            📊 Table
          </button>
          <button
            type="button"
            className={viewMode === "cards" ? "active" : ""}
            aria-pressed={viewMode === "cards"}
            onClick={() => setViewMode("cards")}
          >
            📇 Cards
          </button>
        </div>

        <button
          type="button"
          className="usr-btn-secondary"
          onClick={load}
          disabled={loading}
          title="Refresh user list"
        >
          {loading ? "Refreshing…" : "Refresh"}
        </button>

        <button
          type="button"
          className="usr-btn-new"
          onClick={() => {
            setFormError("");
            setEditing("new");
          }}
        >
          + Add User
        </button>
      </div>

      {/* Notifications */}
      {success && (
        <div className="usr-alert-banner success" role="status">
          <span>✓ {success}</span>
          <button type="button" className="usr-alert-close" onClick={() => setSuccess("")} aria-label="Dismiss notification">
            ✕
          </button>
        </div>
      )}

      {error && !editing && (
        <div className="usr-alert-banner error" role="alert">
          <span>⚠️ {error}</span>
          <div className="usr-alert-actions">
            <button type="button" className="usr-retry-btn" onClick={load}>
              Retry
            </button>
            <button type="button" className="usr-alert-close" onClick={() => setError("")} aria-label="Dismiss error">
              ✕
            </button>
          </div>
        </div>
      )}

      {/* 3. Main Content: Loading / Empty / Cards / Table */}
      {loading && users.length === 0 ? (
        <div className="usr-loading-state" role="status">
          <span className="usr-spinner" aria-hidden="true" />
          <span>Loading user accounts…</span>
        </div>
      ) : users.length === 0 ? (
        <div className="usr-empty-state">
          <div className="usr-empty-icon" aria-hidden="true">👥</div>
          <h3>{hasActiveFilters ? "No users match this filter" : "No user accounts yet"}</h3>
          <p>
            {hasActiveFilters
              ? "Try clearing your search, role, or office filter to see more accounts."
              : "Create admin, operations staff, or driver accounts to manage access."}
          </p>
          <div className="usr-empty-actions">
            {hasActiveFilters && (
              <button type="button" className="usr-btn-secondary" onClick={resetFilters}>
                Reset Filters
              </button>
            )}
            <button
              type="button"
              className="usr-btn-new"
              onClick={() => {
                setFormError("");
                setEditing("new");
              }}
            >
              + Add User
            </button>
          </div>
        </div>
      ) : viewMode === "cards" ? (
        <>
          <div className="usr-grid">
            {users.map((user) => {
              const isSelf = Boolean(currentUser && user.id === currentUser.id);
              const isSelected = selectedUser?.id === user.id;
              return (
                <article
                  key={user.id}
                  className={`usr-card${isSelected ? " selected" : ""}`}
                  onClick={() => openDetail(user)}
                >
                  <div>
                    <div className="usr-card-header">
                      <div className="usr-card-title">
                        <span className={`usr-avatar role-${user.role}`} aria-hidden="true">
                          {getInitials(user.name)}
                        </span>
                        <div className="usr-card-name-wrap">
                          <h3>
                            {user.name}
                            {isSelf && <span className="badge-you">You</span>}
                          </h3>
                          <a
                            href={`mailto:${user.email}`}
                            className="usr-email-link"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {user.email}
                          </a>
                        </div>
                      </div>
                      <span className={`badge ${user.role}`}>{user.role}</span>
                    </div>

                    <div className="usr-card-body">
                      <div className="usr-meta-item">
                        <span aria-hidden="true">🏢</span>
                        <span>{user.office?.name || (user.role === "admin" ? "All Locations" : "Unassigned Office")}</span>
                      </div>
                      {user.driver && (
                        <div className="usr-meta-item usr-driver-chip">
                          <span aria-hidden="true">🪪</span>
                          <span>{user.driver.name} ({user.driver.license_number || "Driver"})</span>
                        </div>
                      )}
                      <div className="usr-meta-item">
                        <span aria-hidden="true">📅</span>
                        <span>Joined {formatDate(user.created_at)}</span>
                      </div>
                    </div>
                  </div>

                  <div className="usr-card-footer" onClick={(e) => e.stopPropagation()}>
                    <button type="button" className="secondary" onClick={() => openDetail(user)}>
                      View Details
                    </button>
                    <button
                      type="button"
                      className="secondary"
                      onClick={() => {
                        setFormError("");
                        setEditing(user);
                      }}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="danger"
                      disabled={isSelf}
                      title={isSelf ? "You cannot delete your own account" : `Remove ${user.name}`}
                      onClick={() => handleDelete(user)}
                    >
                      Delete
                    </button>
                  </div>
                </article>
              );
            })}
          </div>

          {pagination.last_page > 1 && (
            <div className="user-pagination-footer usr-pagination-standalone">
              <span className="usr-page-range">
                Showing {startRecord} to {endRecord} of {pagination.total} users
              </span>
              <div className="usr-page-controls">
                <button
                  type="button"
                  className="usr-page-btn"
                  disabled={loading || pagination.current_page <= 1}
                  onClick={() => setPage((c) => Math.max(1, c - 1))}
                >
                  Previous
                </button>
                <span className="usr-page-indicator">
                  Page {pagination.current_page} of {pagination.last_page}
                </span>
                <button
                  type="button"
                  className="usr-page-btn"
                  disabled={loading || pagination.current_page >= pagination.last_page}
                  onClick={() => setPage((c) => Math.min(pagination.last_page, c + 1))}
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </>
      ) : (
        <div className="usr-table-card">
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>User</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Branch &amp; Profile</th>
                  <th>Created</th>
                  <th style={{ textAlign: "right" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((user) => {
                  const isSelf = Boolean(currentUser && user.id === currentUser.id);
                  const isSelected = selectedUser?.id === user.id;

                  return (
                    <tr
                      key={user.id}
                      className={isSelected ? "usr-row-selected" : isSelf ? "usr-row-self" : undefined}
                      onClick={() => openDetail(user)}
                      style={{ cursor: "pointer" }}
                    >
                      <td>
                        <div className="usr-table-name-cell">
                          <span className={`usr-avatar sm role-${user.role}`} aria-hidden="true">
                            {getInitials(user.name)}
                          </span>
                          <div>
                            <strong>{user.name}</strong>
                            {isSelf && <span className="badge-you">You</span>}
                          </div>
                        </div>
                      </td>
                      <td>
                        <a
                          href={`mailto:${user.email}`}
                          className="usr-email-link"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {user.email}
                        </a>
                      </td>
                      <td>
                        <span className={`badge ${user.role}`}>{user.role}</span>
                      </td>
                      <td>
                        <div>{user.office?.name || (user.role === "admin" ? "All Locations" : "—")}</div>
                        {user.driver && (
                          <div className="usr-table-driver">
                            🪪 {user.driver.name} ({user.driver.license_number || "Driver"})
                          </div>
                        )}
                      </td>
                      <td>{formatDate(user.created_at)}</td>
                      <td className="usr-table-actions" onClick={(e) => e.stopPropagation()}>
                        <button type="button" className="secondary" onClick={() => openDetail(user)}>
                          Details
                        </button>
                        <button
                          type="button"
                          className="secondary"
                          onClick={() => {
                            setFormError("");
                            setEditing(user);
                          }}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="danger"
                          disabled={isSelf}
                          title={isSelf ? "You cannot delete your own account" : `Remove ${user.name}`}
                          onClick={() => handleDelete(user)}
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {pagination.last_page > 1 && (
            <div className="user-pagination-footer">
              <span className="usr-page-range">
                Showing {startRecord} to {endRecord} of {pagination.total} users
              </span>
              <div className="usr-page-controls">
                <button
                  type="button"
                  className="usr-page-btn"
                  disabled={loading || pagination.current_page <= 1}
                  onClick={() => setPage((c) => Math.max(1, c - 1))}
                >
                  Previous
                </button>
                <span className="usr-page-indicator">
                  Page {pagination.current_page} of {pagination.last_page}
                </span>
                <button
                  type="button"
                  className="usr-page-btn"
                  disabled={loading || pagination.current_page >= pagination.last_page}
                  onClick={() => setPage((c) => Math.min(pagination.last_page, c + 1))}
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 4. Slide-in User Detail Drawer */}
      {selectedUser && (
        <div className="usr-panel-overlay" onClick={closeDetail} aria-hidden="true" />
      )}

      <aside
        className={`usr-detail-panel${selectedUser ? " open" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="usr-drawer-title"
      >
        {selectedUser && (
          <>
            <div className="usr-panel-header">
              <div className="usr-panel-header-top">
                <span className={`badge ${selectedUser.role}`}>{selectedUser.role}</span>
                {currentUser && selectedUser.id === currentUser.id && (
                  <span className="badge-you">Your Account</span>
                )}
                <button
                  ref={drawerCloseRef}
                  type="button"
                  className="usr-panel-close"
                  onClick={closeDetail}
                  aria-label="Close drawer"
                  title="Close drawer"
                >
                  ✕
                </button>
              </div>

              <div className="usr-drawer-hero">
                <span className={`usr-avatar lg role-${selectedUser.role}`} aria-hidden="true">
                  {getInitials(selectedUser.name)}
                </span>
                <div className="usr-drawer-hero-text">
                  <h3 id="usr-drawer-title" className="usr-drawer-title">{selectedUser.name}</h3>
                  <a href={`mailto:${selectedUser.email}`} className="usr-email-link">
                    {selectedUser.email}
                  </a>
                </div>
              </div>
            </div>

            <div className="usr-panel-body">
              <div className="usr-detail-section">
                <div className="usr-section-header">
                  <span aria-hidden="true">👤</span>
                  <span>Account &amp; Access</span>
                </div>
                <div className="usr-section-body">
                  <div className="usr-detail-row">
                    <span className="usr-detail-label">Account ID</span>
                    <span className="usr-detail-val">#{selectedUser.id}</span>
                  </div>
                  <div className="usr-detail-row">
                    <span className="usr-detail-label">Role</span>
                    <span className="usr-detail-val" style={{ textTransform: "capitalize" }}>{selectedUser.role}</span>
                  </div>
                  <div className="usr-detail-row">
                    <span className="usr-detail-label">Office Branch</span>
                    <span className="usr-detail-val">
                      {selectedUser.office?.name || (selectedUser.role === "admin" ? "All Locations" : "Unassigned")}
                    </span>
                  </div>
                </div>
              </div>

              {selectedUser.driver && (
                <div className="usr-detail-section">
                  <div className="usr-section-header">
                    <span aria-hidden="true">🪪</span>
                    <span>Linked Driver Profile</span>
                  </div>
                  <div className="usr-section-body">
                    <div className="usr-detail-row">
                      <span className="usr-detail-label">Driver Name</span>
                      <span className="usr-detail-val">{selectedUser.driver.name}</span>
                    </div>
                    {selectedUser.driver.phone && (
                      <div className="usr-detail-row">
                        <span className="usr-detail-label">Phone</span>
                        <span className="usr-detail-val">
                          <a href={`tel:${selectedUser.driver.phone}`} className="usr-email-link">
                            {selectedUser.driver.phone}
                          </a>
                        </span>
                      </div>
                    )}
                    {selectedUser.driver.license_number && (
                      <div className="usr-detail-row">
                        <span className="usr-detail-label">License</span>
                        <span className="usr-detail-val">{selectedUser.driver.license_number}</span>
                      </div>
                    )}
                  </div>
                </div>
              )}

              <div className="usr-detail-section">
                <div className="usr-section-header">
                  <span aria-hidden="true">🕐</span>
                  <span>Audit Records</span>
                </div>
                <div className="usr-section-body">
                  <div className="usr-detail-row">
                    <span className="usr-detail-label">Created</span>
                    <span className="usr-detail-val">{formatDate(selectedUser.created_at)}</span>
                  </div>
                  {selectedUser.updated_at && (
                    <div className="usr-detail-row">
                      <span className="usr-detail-label">Last Updated</span>
                      <span className="usr-detail-val">{formatDate(selectedUser.updated_at)}</span>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="usr-panel-footer">
              <button
                type="button"
                className="usr-panel-btn-edit"
                onClick={() => {
                  setFormError("");
                  setEditing(selectedUser);
                }}
              >
                Edit User
              </button>
              <button
                type="button"
                className="usr-panel-btn-delete"
                disabled={Boolean(currentUser && selectedUser.id === currentUser.id)}
                title={currentUser && selectedUser.id === currentUser.id ? "You cannot delete your own account" : `Remove ${selectedUser.name}`}
                onClick={() => handleDelete(selectedUser)}
              >
                Delete User
              </button>
            </div>
          </>
        )}
      </aside>

      {/* 5. Edit / Create Form Modal Overlay */}
      {canManage && editing && (
        <UserForm
          initial={editing === "new" ? null : editing}
          currentUser={currentUser}
          drivers={drivers}
          offices={offices}
          assignedDriverIds={assignedDriverIds}
          submitting={submitting}
          error={formError}
          onSubmit={handleSubmit}
          onCancel={() => {
            setEditing(null);
            setFormError("");
          }}
        />
      )}
    </div>
  );
}
