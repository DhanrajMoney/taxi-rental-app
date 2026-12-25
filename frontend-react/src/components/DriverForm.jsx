import React, { useEffect, useId, useRef, useState } from "react";

const EMPTY_DRIVER = {
  name: "",
  phone: "",
  emergency_number: "",
  email: "",
  gender: "",
  license_number: "",
  license_expiry: "",
  insurance_expiry: "",
  document_expiry: "",
  required_document_expiry: "",
  office_id: "",
  address: "",
  joining_date: new Date().toISOString().slice(0, 10),
  status: "active",
  notes: "",
};

const DRIVER_TABS = [
  { id: "identity", label: "Identity & Photo", icon: "👤", num: "1" },
  { id: "license", label: "License & Duty", icon: "🪪", num: "2" },
  { id: "notes", label: "Address & Notes", icon: "📝", num: "3" },
];

const DUTY_STATUSES = [
  { id: "active", label: "Active", icon: "🟢", sub: "Available" },
  { id: "on_trip", label: "On Trip", icon: "🚕", sub: "In transit" },
  { id: "on_leave", label: "On Leave", icon: "🏖️", sub: "Time off" },
  { id: "inactive", label: "Inactive", icon: "⚪", sub: "Disabled" },
];

export default function DriverForm({
  initial,
  offices = [],
  onSubmit,
  onCancel,
}) {
  const isEdit = Boolean(initial && initial.id);
  const [form, setForm] = useState(() => {
    if (!initial) return EMPTY_DRIVER;
    return {
      name: initial.name || "",
      phone: initial.phone || "",
      emergency_number: initial.emergency_number || "",
      email: initial.email || "",
      gender: initial.gender || "",
      license_number: initial.license_number || "",
      license_expiry: initial.license_expiry ? initial.license_expiry.slice(0, 10) : "",
      insurance_expiry: initial.insurance_expiry ? initial.insurance_expiry.slice(0, 10) : "",
      document_expiry: initial.document_expiry ? initial.document_expiry.slice(0, 10) : "",
      required_document_expiry: initial.required_document_expiry ? initial.required_document_expiry.slice(0, 10) : "",
      office_id: initial.office_id || "",
      address: initial.address || "",
      joining_date: initial.joining_date ? initial.joining_date.slice(0, 10) : new Date().toISOString().slice(0, 10),
      status: initial.status || "active",
      notes: initial.notes || "",
    };
  });

  const [photo, setPhoto] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(
    initial?.photo_path ? `/storage/${initial.photo_path.replace(/^\/+/, "")}` : null
  );
  const [activeTab, setActiveTab] = useState("identity");
  const [viewMode, setViewMode] = useState("stepped"); // 'stepped' | 'all'
  const [submitting, setSubmitting] = useState(false);
  const [validationError, setValidationError] = useState("");
  const modalTitleId = useId();
  const submitRef = useRef(null);

  // Handle ESC to dismiss and Ctrl/Cmd+Enter to submit
  useEffect(() => {
    function handleKeyDown(e) {
      if (e.key === "Escape" && !submitting) {
        onCancel();
      } else if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        submitRef.current?.();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onCancel, submitting]);

  // Prevent memory leaks by revoking object URL when component unmounts or previewUrl changes
  useEffect(() => {
    return () => {
      if (previewUrl && previewUrl.startsWith("blob:")) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  function handleChange(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  function handlePhotoChange(e) {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 2 * 1024 * 1024) {
        setValidationError("Photo size exceeds 2MB limit. Please choose a smaller image.");
        return;
      }
      if (previewUrl && previewUrl.startsWith("blob:")) {
        URL.revokeObjectURL(previewUrl);
      }
      setPhoto(file);
      setPreviewUrl(URL.createObjectURL(file));
      setValidationError("");
    }
  }

  function setLicenseExpiryYears(years) {
    const d = new Date();
    d.setFullYear(d.getFullYear() + years);
    handleChange("license_expiry", d.toISOString().slice(0, 10));
  }

  async function submitForm() {
    setValidationError("");

    const cleanName = form.name.trim();
    const cleanPhone = form.phone.trim();
    const cleanEmergency = (form.emergency_number || "").trim();
    const cleanEmail = (form.email || "").trim();
    const cleanLicense = form.license_number.trim().toUpperCase();

    if (!cleanName) {
      setActiveTab("identity");
      setValidationError("Driver full name is required.");
      return;
    }
    if (!cleanPhone) {
      setActiveTab("identity");
      setValidationError("Contact phone number is required.");
      return;
    }
    const phoneDigits = cleanPhone.replace(/\D/g, "");
    if (phoneDigits.length < 7) {
      setActiveTab("identity");
      setValidationError("Please enter a valid contact phone number (at least 7 digits).");
      return;
    }
    if (cleanEmergency) {
      const emergencyDigits = cleanEmergency.replace(/\D/g, "");
      if (emergencyDigits.length < 7) {
        setActiveTab("identity");
        setValidationError("Please enter a valid emergency phone number (at least 7 digits).");
        return;
      }
      if (cleanEmergency === cleanPhone || (phoneDigits.length >= 7 && phoneDigits === emergencyDigits)) {
        setActiveTab("identity");
        setValidationError("Emergency number must be different from the driver's primary phone.");
        return;
      }
    }
    if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setActiveTab("identity");
      setValidationError("Please enter a valid email address.");
      return;
    }
    if (!cleanLicense) {
      setActiveTab("license");
      setValidationError("Driving license number is required.");
      return;
    }
    if (!form.license_expiry) {
      setActiveTab("license");
      setValidationError("License expiry date is required.");
      return;
    }
    if (!form.joining_date) {
      setActiveTab("license");
      setValidationError("Joining date is required.");
      return;
    }

    const sanitizedForm = {
      ...form,
      name: cleanName,
      phone: cleanPhone,
      emergency_number: cleanEmergency,
      email: cleanEmail,
      license_number: cleanLicense,
      address: (form.address || "").trim(),
      notes: (form.notes || "").trim(),
    };

    try {
      setSubmitting(true);
      await onSubmit(sanitizedForm, photo);
    } catch (err) {
      setValidationError(err?.response?.data?.message || err.message || "Failed to save driver.");
    } finally {
      setSubmitting(false);
    }
  }

  submitRef.current = submitForm;

  function handleSubmit(e) {
    e.preventDefault();
    submitForm();
  }

  const hasName = Boolean(form.name.trim());
  const hasPhone = Boolean(form.phone.trim());
  const hasLicense = Boolean(form.license_number.trim());
  const hasLicenseExp = Boolean(form.license_expiry);
  const identityComplete = hasName && hasPhone;
  const licenseComplete = hasLicense && hasLicenseExp && Boolean(form.joining_date);
  const currentTabIndex = DRIVER_TABS.findIndex((t) => t.id === activeTab);

  return (
    <div
      className="drv-modal-overlay"
      onClick={() => !submitting && onCancel()}
      role="presentation"
    >
      <div
        className="drv-modal-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={modalTitleId}
        onClick={(e) => e.stopPropagation()}
      >
        {/* 1. Gradient Header */}
        <div className="drv-modal-header">
          <div className="drv-modal-header-main">
            <div className="drv-modal-icon-badge" aria-hidden="true">
              {isEdit ? "✏️" : "🪪"}
            </div>
            <div>
              <div className="drv-modal-eyebrow">Driver Roster &amp; Onboarding</div>
              <h2 id={modalTitleId} className="drv-modal-title">
                {isEdit ? `Edit Driver: ${initial.name}` : "Register New Driver"}
              </h2>
              <p className="drv-modal-subtitle">
                {isEdit
                  ? "Update driver contact details, license validity, and branch assignment"
                  : "Onboard a fleet driver with contact info, license credentials, and duty status"}
              </p>
            </div>
          </div>
          <button
            type="button"
            className="drv-modal-close-btn"
            onClick={onCancel}
            disabled={submitting}
            title="Close (Esc)"
            aria-label="Close modal"
          >
            ✕
          </button>
        </div>

        {/* 2. Live Checklist Summary Bar */}
        <div className="drv-modal-summary-bar">
          <span className="drv-summary-bar-label">Checklist:</span>
          <button
            type="button"
            className={`drv-summary-chip ${hasName ? "is-set" : "is-missing"}`}
            onClick={() => { setActiveTab("identity"); setViewMode("stepped"); }}
          >
            👤 Name: {hasName ? form.name.trim() : "Required *"}
          </button>
          <button
            type="button"
            className={`drv-summary-chip ${hasPhone ? "is-set" : "is-missing"}`}
            onClick={() => { setActiveTab("identity"); setViewMode("stepped"); }}
          >
            📞 Phone: {hasPhone ? form.phone.trim() : "Required *"}
          </button>
          <button
            type="button"
            className={`drv-summary-chip ${hasLicense ? "is-set" : "is-missing"}`}
            onClick={() => { setActiveTab("license"); setViewMode("stepped"); }}
          >
            🪪 License: {hasLicense ? form.license_number.trim().toUpperCase() : "Required *"}
          </button>
          <button
            type="button"
            className={`drv-summary-chip ${hasLicenseExp ? "is-set" : "is-missing"}`}
            onClick={() => { setActiveTab("license"); setViewMode("stepped"); }}
          >
            📅 Expiry: {hasLicenseExp ? form.license_expiry : "Required *"}
          </button>
          <button
            type="button"
            className={`drv-summary-chip ${previewUrl ? "is-set" : "is-neutral"}`}
            onClick={() => { setActiveTab("identity"); setViewMode("stepped"); }}
          >
            📷 Photo: {previewUrl ? "Attached ✓" : "Optional"}
          </button>
        </div>

        {/* 3. Navigation Tabs & View Switcher */}
        <div className="drv-tabs-bar">
          <div className="drv-nav-tabs" role="tablist">
            {DRIVER_TABS.map((tab) => {
              const isActive = viewMode === "stepped" && activeTab === tab.id;
              const badge =
                tab.id === "identity"
                  ? identityComplete ? "✓" : "*"
                  : tab.id === "license"
                    ? licenseComplete ? "✓" : "*"
                    : form.address || form.notes ? "✓" : "";

              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  className={`drv-nav-tab ${isActive ? "active" : ""}`}
                  onClick={() => {
                    setActiveTab(tab.id);
                    setViewMode("stepped");
                  }}
                >
                  <span>{tab.icon}</span>
                  <span>{tab.num}. {tab.label}</span>
                  {badge && <span className="drv-nav-tab-badge">{badge}</span>}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            className="drv-view-toggle"
            onClick={() => setViewMode((m) => (m === "stepped" ? "all" : "stepped"))}
          >
            {viewMode === "stepped" ? "📜 Show All Sections" : "⚡ Stepped Tabs"}
          </button>
        </div>

        <form onSubmit={handleSubmit} className="drv-modal-form">
          <div className="drv-modal-body">
            {validationError && (
              <div className="drv-form-alert" role="alert">
                ⚠️ {validationError}
              </div>
            )}

            {/* SECTION 1: IDENTITY & PHOTO */}
            {(viewMode === "all" || activeTab === "identity") && (
              <div className="drv-form-section">
                <div className="drv-section-heading">
                  <span>👤 1. Identity &amp; Contact Information</span>
                  <small>Profile photo &amp; primary contact</small>
                </div>

                <div className="drv-form-grid">
                  {/* Photo Upload with Live Thumbnail */}
                  <div className="drv-form-group full-width">
                    <label className="drv-form-label">Driver Photograph</label>
                    <div className="drv-photo-uploader">
                      {previewUrl ? (
                        <img
                          src={previewUrl}
                          alt="Driver avatar preview"
                          className="drv-preview-avatar"
                          onError={(e) => {
                            e.target.onerror = null;
                            e.target.src = "";
                            setPreviewUrl(null);
                          }}
                        />
                      ) : (
                        <div className="drv-preview-avatar">👤</div>
                      )}
                      <div className="drv-photo-controls">
                        <div className="drv-file-upload-row">
                          <label htmlFor="drv-photo-input" className="drv-file-btn">
                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                              <polyline points="17 8 12 3 7 8" />
                              <line x1="12" y1="3" x2="12" y2="15" />
                            </svg>
                            <span>{photo ? "Change Photo" : isEdit && initial?.photo_path ? "Replace Photo" : "Choose File"}</span>
                          </label>
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            onChange={handlePhotoChange}
                            id="drv-photo-input"
                            className="drv-photo-input-hidden"
                          />
                          <span className="drv-file-name-text" title={photo ? photo.name : isEdit && initial?.photo_path ? "Existing photo active" : "No file chosen"}>
                            {photo ? photo.name : isEdit && initial?.photo_path ? "Existing photo active" : "No file chosen"}
                          </span>
                          {photo && (
                            <button
                              type="button"
                              className="drv-photo-clear-btn"
                              onClick={() => {
                                setPhoto(null);
                                setPreviewUrl(initial?.photo_path ? `/storage/${initial.photo_path.replace(/^\/+/, "")}` : null);
                              }}
                              title="Clear selected file"
                            >
                              ✕
                            </button>
                          )}
                        </div>
                        <div className="drv-photo-hint">
                          JPG, PNG, or WebP up to 2MB. {isEdit && "Choose a new file to update."}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="drv-form-group">
                    <label className="drv-form-label">
                      Full Name <span className="req">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      className="drv-form-input"
                      placeholder="e.g. Ramesh Kumar"
                      value={form.name}
                      onChange={(e) => handleChange("name", e.target.value)}
                    />
                  </div>

                  <div className="drv-form-group">
                    <label className="drv-form-label">
                      Contact Phone <span className="req">*</span>
                    </label>
                    <input
                      type="tel"
                      required
                      className="drv-form-input"
                      placeholder="e.g. +91 98765 43210"
                      value={form.phone}
                      onChange={(e) => handleChange("phone", e.target.value)}
                    />
                  </div>

                  <div className="drv-form-group">
                    <label className="drv-form-label">Emergency Number</label>
                    <input
                      type="tel"
                      className="drv-form-input"
                      placeholder="e.g. +91 98765 43211"
                      value={form.emergency_number}
                      onChange={(e) => handleChange("emergency_number", e.target.value)}
                    />
                  </div>

                  <div className="drv-form-group">
                    <label className="drv-form-label">Email Address (Optional)</label>
                    <input
                      type="email"
                      className="drv-form-input"
                      placeholder="driver@example.com"
                      value={form.email}
                      onChange={(e) => handleChange("email", e.target.value)}
                    />
                  </div>

                  <div className="drv-form-group">
                    <label className="drv-form-label">Gender</label>
                    <select
                      className="drv-form-select"
                      value={form.gender}
                      onChange={(e) => handleChange("gender", e.target.value)}
                    >
                      <option value="">Select gender</option>
                      <option value="male">Male</option>
                      <option value="female">Female</option>
                      <option value="other">Other</option>
                      <option value="prefer_not_to_say">Prefer not to say</option>
                    </select>
                  </div>
                </div>
              </div>
            )}

            {/* SECTION 2: LICENSE & DUTY */}
            {(viewMode === "all" || activeTab === "license") && (
              <div className="drv-form-section">
                <div className="drv-section-heading">
                  <span>🪪 2. License Credentials &amp; Duty Assignment</span>
                  <small>Compliance &amp; branch allocation</small>
                </div>

                <div className="drv-form-grid">
                  <div className="drv-form-group">
                    <label className="drv-form-label">
                      Driving License No. <span className="req">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      className="drv-form-input"
                      style={{ fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace", fontWeight: 700 }}
                      placeholder="e.g. DL-0420110012345"
                      value={form.license_number}
                      onChange={(e) => handleChange("license_number", e.target.value.toUpperCase())}
                    />
                  </div>

                  <div className="drv-form-group">
                    <label className="drv-form-label">
                      License Expiry Date <span className="req">*</span>
                    </label>
                    <input
                      type="date"
                      required
                      className="drv-form-input"
                      value={form.license_expiry}
                      onChange={(e) => handleChange("license_expiry", e.target.value)}
                    />
                    <div className="drv-quick-presets">
                      <span>Quick set:</span>
                      {[1, 3, 5].map((yr) => (
                        <button
                          key={yr}
                          type="button"
                          className="drv-preset-chip"
                          onClick={() => setLicenseExpiryYears(yr)}
                        >
                          +{yr}Y
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="drv-form-group full-width">
                    <label className="drv-form-label">
                      Duty Status <span className="req">*</span>
                    </label>
                    <div className="drv-status-cards">
                      {DUTY_STATUSES.map((st) => {
                        const selected = form.status === st.id;
                        return (
                          <button
                            key={st.id}
                            type="button"
                            aria-pressed={selected}
                            className={`drv-status-card ${selected ? "selected" : ""}`}
                            onClick={() => handleChange("status", st.id)}
                          >
                            <span className="drv-status-card-icon">{st.icon}</span>
                            <span className="drv-status-card-label">{st.label}</span>
                            <span className="drv-status-card-sub">{st.sub}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="drv-form-group">
                    <label className="drv-form-label">Base Office Location</label>
                    <select
                      className="drv-form-select"
                      value={form.office_id}
                      onChange={(e) => handleChange("office_id", e.target.value)}
                    >
                      <option value="">Primary / Head Office</option>
                      {offices.map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.name} {o.city ? `(${o.city})` : ""}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="drv-form-group">
                    <label className="drv-form-label">
                      Date of Joining <span className="req">*</span>
                    </label>
                    <input
                      type="date"
                      required
                      className="drv-form-input"
                      value={form.joining_date}
                      onChange={(e) => handleChange("joining_date", e.target.value)}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* SECTION 3: ADDRESS & NOTES */}
            {(viewMode === "all" || activeTab === "notes") && (
              <div className="drv-form-section">
                <div className="drv-section-heading">
                  <span>📝 3. Address &amp; Internal Remarks</span>
                  <small>Optional dossier details</small>
                </div>

                <div className="drv-form-grid">
                  <div className="drv-form-group full-width">
                    <label className="drv-form-label">Residential Address</label>
                    <textarea
                      className="drv-form-textarea"
                      placeholder="Street address, city, state, postal code..."
                      value={form.address}
                      onChange={(e) => handleChange("address", e.target.value)}
                    />
                  </div>

                  <div className="drv-form-group full-width">
                    <label className="drv-form-label">Internal Notes / Remarks</label>
                    <textarea
                      className="drv-form-textarea"
                      placeholder="Badge details, shift preferences, emergency contacts..."
                      value={form.notes}
                      onChange={(e) => handleChange("notes", e.target.value)}
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="drv-modal-footer">
            <div className="drv-footer-left">
              {viewMode === "stepped" ? (
                <span>
                  Section {currentTabIndex + 1} of {DRIVER_TABS.length}: <strong>{DRIVER_TABS[currentTabIndex].label}</strong>
                </span>
              ) : (
                <span>All 3 sections displayed</span>
              )}
            </div>
            <div className="drv-footer-right">
              <button
                type="button"
                className="drv-btn-refresh"
                onClick={onCancel}
                disabled={submitting}
              >
                Cancel
              </button>
              {viewMode === "stepped" && currentTabIndex > 0 && (
                <button
                  type="button"
                  className="drv-btn-refresh"
                  onClick={() => setActiveTab(DRIVER_TABS[currentTabIndex - 1].id)}
                >
                  ← Previous
                </button>
              )}
              {viewMode === "stepped" && currentTabIndex < DRIVER_TABS.length - 1 && (
                <button
                  type="button"
                  className="drv-btn-refresh"
                  onClick={() => setActiveTab(DRIVER_TABS[currentTabIndex + 1].id)}
                >
                  Next: {DRIVER_TABS[currentTabIndex + 1].label} →
                </button>
              )}
              <button
                type="submit"
                className="drv-btn-primary"
                disabled={submitting}
                title="Save driver (Ctrl+Enter)"
              >
                {submitting ? "Saving..." : isEdit ? "Update Driver" : "Register Driver"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
