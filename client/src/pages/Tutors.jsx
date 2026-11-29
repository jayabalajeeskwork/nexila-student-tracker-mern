
import { useEffect, useState } from "react";
import api from "../api/http";
import "./Tutors.css";

export default function Tutors() {
  const [tutors, setTutors] = useState([]);
  const [domains, setDomains] = useState([]);
  const [batches, setBatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [openId, setOpenId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);

  const emptyForm = {
    name: "",
    phone: "",
    domains: [],
  };

  const [form, setForm] = useState(emptyForm);

  async function loadData() {
    setLoading(true);
    setError("");

    try {
      const [tutorRes, domainRes, batchRes] = await Promise.all([
        api.get("/tutors"),
        api.get("/domains"),
        api.get("/batches"),
      ]);

      setTutors(tutorRes.data || []);
      setDomains(domainRes.data || []);
      setBatches(batchRes.data || []);
    } catch (e) {
      setError(e.response?.data?.message || "Unable to load tutors");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  function getDomainNames(tutor) {
    return (tutor.domains || [])
      .map((item) => {
        const id = item?._id || item;
        const domain = domains.find(
          (d) => String(d._id) === String(id)
        );
        return item?.name || domain?.name;
      })
      .filter(Boolean)
      .join(", ") || "No domains assigned";
  }

  function getTutorBatches(tutor) {
    return batches.filter(
      (batch) =>
        String(batch.tutor?._id || batch.tutor || "") ===
        String(tutor._id)
    );
  }

  function toggleDomain(id) {
    setForm((prev) => ({
      ...prev,
      domains: prev.domains.includes(id)
        ? prev.domains.filter((x) => x !== id)
        : [...prev.domains, id],
    }));
  }

  function openAdd() {
    setEditingId(null);
    setForm(emptyForm);
    setShowForm(true);
    setError("");
  }

  function openEdit(tutor) {
    setEditingId(tutor._id);

    setForm({
      name: tutor.name || "",
      phone: tutor.phone || "",
      domains: (tutor.domains || []).map(
        (d) => String(d._id || d)
      ),
    });

    setShowForm(true);
    setError("");
  }

  async function saveTutor(e) {
    e.preventDefault();
    setError("");

    try {
      if (editingId) {
        await api.put(`/tutors/${editingId}`, form);
      } else {
        const res = await api.post("/tutors", form);

        if (res.data.credentials) {
          alert(
            `Tutor account created!\n\nUsername: ${res.data.credentials.username}\nPassword: ${res.data.credentials.initialPassword}`
          );
        }
      }

      setShowForm(false);
      setEditingId(null);
      setForm(emptyForm);

      await loadData();
    } catch (e) {
      setError(e.response?.data?.message || "Unable to save tutor");
    }
  }

  async function removeTutor(tutor) {
    if (!window.confirm(`Remove tutor ${tutor.name}?`)) return;

    try {
      await api.delete(`/tutors/${tutor._id}`);

      if (openId === tutor._id) setOpenId(null);

      await loadData();
    } catch (e) {
      setError(e.response?.data?.message || "Unable to remove tutor");
    }
  }

  if (loading) {
    return <div className="card">Loading tutors...</div>;
  }

  return (
    <section className="tutors-page">

      <div className="row between tutors-heading">
        <h2>Tutors ({tutors.length})</h2>

        <button onClick={openAdd}>+ Add</button>
      </div>

      {error && <p className="error">{error}</p>}

      {showForm && (
        <div className="card tutor-form">
          <h3>{editingId ? "Edit Tutor" : "Add Tutor"}</h3>

          <form onSubmit={saveTutor}>
            <div className="formgrid">
              <label className="field">
                Tutor name
                <input
                  value={form.name}
                  onChange={(e) =>
                    setForm({ ...form, name: e.target.value })
                  }
                  required
                />
              </label>

              <label className="field">
                Phone (10 digits)
                <input
                  type="tel"
                  maxLength={10}
                  value={form.phone}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      phone: e.target.value.replace(/\D/g, ""),
                    })
                  }
                  required
                />
              </label>
            </div>

            <div className="field tutor-domain-field">
              Assigned domains
            </div>

            <div className="tutor-domain-options">
              {domains.map((domain) => (
                <label key={domain._id} className="tutor-domain-option">
                  <input
                    type="checkbox"
                    checked={form.domains.includes(String(domain._id))}
                    onChange={() => toggleDomain(String(domain._id))}
                  />
                  {domain.name}
                </label>
              ))}
            </div>

            <div className="row">
              <button
                type="submit"
                disabled={
                  !form.name.trim() ||
                  form.phone.length !== 10
                }
              >
                Save Tutor
              </button>

              <button
                type="button"
                className="secondary"
                onClick={() => {
                  setShowForm(false);
                  setEditingId(null);
                  setForm(emptyForm);
                }}
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {tutors.length === 0 ? (
        <div className="empty">No tutors yet.</div>
      ) : (
        tutors.map((tutor) => {
          const tutorBatches = getTutorBatches(tutor);
          const isOpen = openId === tutor._id;

          return (
            <div className="card tutor-card" key={tutor._id}>

              {/* Always visible */}
              <div
                className="tutor-summary"
                onClick={() =>
                  setOpenId(isOpen ? null : tutor._id)
                }
              >
                <div className="tutor-summary-info">
                  <strong>{tutor.name}</strong>

                  <span className="muted">
                    {getDomainNames(tutor)}
                  </span>
                </div>

                <div className="tutor-summary-right">
                  <span className="muted">
                    {tutorBatches.length} batches
                  </span>

                  <span className="tutor-arrow">
                    {isOpen ? "▲" : "▼"}
                  </span>
                </div>
              </div>

              {/* Expandable details */}
              {isOpen && (
                <div className="tutor-details">
                  <p>
                    <b>Phone:</b> {tutor.phone}
                  </p>

                  <p>
                    <b>Batches:</b>{" "}
                    {tutorBatches.length > 0
                      ? tutorBatches.map((b) => b.name).join(", ")
                      : "None"}
                  </p>

                  <div className="row tutor-actions">
                    <a
                      className="tutor-call"
                      href={`tel:${tutor.phone}`}
                    >
                      Call
                    </a>

                    <button
                      className="secondary"
                      onClick={() => openEdit(tutor)}
                    >
                      Edit
                    </button>

                    <button
                      className="danger"
                      onClick={() => removeTutor(tutor)}
                    >
                      Remove
                    </button>
                  </div>
                </div>
              )}

            </div>
          );
        })
      )}

    </section>
  );
}
