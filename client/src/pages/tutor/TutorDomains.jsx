
import { useEffect, useState } from "react";
import api from "../../api/http";
import { useAuth } from "../../context/AuthContext";
import "./TutorDomains.css";

const uid = () =>
  Date.now().toString() + Math.random().toString(36).slice(2, 7);

const emptyForm = {
  name: "",
  code: "",
  topic: "",
  classes: "",
};

export default function TutorDomains() {
  const { user } = useAuth();

  const isAdmin = ["superadmin", "admin"].includes(user?.role);
  const isTutor = user?.role === "tutor";
  const canEdit = isAdmin || isTutor;

  const [domains, setDomains] = useState([]);
  const [tutorDomains, setTutorDomains] = useState([]);
  const [batches, setBatches] = useState([]);
  const [students, setStudents] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [domainId, setDomainId] = useState(null);
  const [moduleId, setModuleId] = useState(null);

  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);

  const [form, setForm] = useState(emptyForm);

  // Tutor sees only domains linked to their Tutor profile.
  // Admin and Superadmin see all domains.
  const visibleDomains = isTutor
    ? domains.filter((domain) =>
        tutorDomains.some(
          (tutorDomain) =>
            String(tutorDomain?._id || tutorDomain) ===
            String(domain._id)
        )
      )
    : domains;

  const selectedDomain = visibleDomains.find(
    (d) => String(d._id) === String(domainId)
  );

  const selectedModule = selectedDomain?.modules?.find(
    (m) => String(m._id || m.id) === String(moduleId)
  );

  async function loadData() {
    setLoading(true);
    setError("");

    try {
      const requests = [
        api.get("/domains"),
        api.get("/batches"),
        api.get("/students"),
      ];

      // Load tutor profiles to identify the logged-in tutor's domains.
      if (isTutor) {
        requests.push(api.get("/tutors"));
      }

      const results = await Promise.all(requests);

      const domainRes = results[0];
      const batchRes = results[1];
      const studentRes = results[2];

      setDomains(domainRes.data || []);
      setBatches(batchRes.data || []);
      setStudents(studentRes.data || []);

      if (isTutor) {
        const tutors = results[3].data || [];

        const myTutor = tutors.find(
          (tutor) =>
            String(tutor._id) === String(user?.refId)
        );

        setTutorDomains(myTutor?.domains || []);
      } else {
        setTutorDomains([]);
      }
    } catch (e) {
      setError(
        e.response?.data?.message || "Unable to load domains"
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, [user?.role, user?.refId]);

  function resetForm() {
    setForm(emptyForm);
    setEditing(null);
    setShowForm(false);
  }

  function openAdd(type) {
    // Only Admin and Superadmin can create domains.
    if (type === "domain" && !isAdmin) return;

    setEditing({ type });
    setForm(emptyForm);
    setShowForm(true);
    setError("");
  }

  function openEdit(type, item) {
    setEditing({
      type,
      id: item._id || item.id,
    });

    setForm({
      name: item.name || "",
      code: item.code || "",
      topic: item.topic || item.name || "",
      classes: String(item.classesRequired || 1),
    });

    setShowForm(true);
    setError("");
  }

  async function save(e) {
    e.preventDefault();
    setError("");

    try {
      const type = editing?.type;

      // CREATE OR EDIT DOMAIN
      if (type === "domain") {
        if (editing.id) {
          await api.put(`/domains/${domainId}`, {
            name: form.name,
            code: form.code,
          });
        } else {
          if (!isAdmin) return;

          await api.post("/domains", {
            name: form.name,
            code: form.code,
            modules: [],
          });
        }
      } else {
        const updated = visibleDomains.find(
          (d) => String(d._id) === String(domainId)
        );

        if (!updated) {
          throw new Error("Domain not found");
        }

        const next = structuredClone(updated);

        if (!next.modules) {
          next.modules = [];
        }

        // MODULE
        if (type === "module") {
          if (editing.id) {
            const module = next.modules.find(
              (m) =>
                String(m._id || m.id) === String(editing.id)
            );

            if (module) {
              module.name = form.name;
            }
          } else {
            next.modules.push({
              id: uid(),
              name: form.name,
              syllabus: [],
            });
          }
        }

        // SYLLABUS TOPIC
        if (type === "topic") {
          const module = next.modules.find(
            (m) =>
              String(m._id || m.id) === String(moduleId)
          );

          if (!module) {
            throw new Error("Module not found");
          }

          if (!module.syllabus) {
            module.syllabus = [];
          }

          if (editing.id) {
            const topic = module.syllabus.find(
              (s) =>
                String(s._id || s.id) === String(editing.id)
            );

            if (topic) {
              topic.topic = form.topic;
              topic.classesRequired = Number(form.classes);
            }
          } else {
            module.syllabus.push({
              topic: form.topic,
              classesRequired: Number(form.classes),
            });
          }
        }

        await api.put(`/domains/${domainId}`, {
          modules: next.modules,
        });
      }

      resetForm();
      await loadData();
    } catch (e) {
      setError(
        e.response?.data?.message || "Unable to save"
      );
    }
  }

  async function deleteTopic(topic) {
    if (!window.confirm("Delete this syllabus topic?")) return;

    try {
      const next = structuredClone(selectedDomain);

      const module = next.modules.find(
        (m) => String(m._id || m.id) === String(moduleId)
      );

      if (!module) return;

      module.syllabus = (module.syllabus || []).filter(
        (s) =>
          String(s._id || s.id) !==
          String(topic._id || topic.id)
      );

      await api.put(`/domains/${domainId}`, {
        modules: next.modules,
      });

      await loadData();
    } catch (e) {
      setError(
        e.response?.data?.message ||
          "Unable to delete topic"
      );
    }
  }

  function goBack() {
    if (moduleId) {
      setModuleId(null);
    } else if (domainId) {
      setDomainId(null);
    }

    resetForm();
    setError("");
  }

  function getModuleClasses(module) {
    return (module.syllabus || []).reduce(
      (total, topic) =>
        total + Number(topic.classesRequired || 0),
      0
    );
  }

  function getDomainClasses(domain) {
    return (domain.modules || []).reduce(
      (total, module) =>
        total + getModuleClasses(module),
      0
    );
  }

  function getDomainStats(domain) {
    const domainBatches = batches.filter(
      (b) =>
        String(b.domain?._id || b.domain) ===
        String(domain._id)
    );

    const activeBatches = domainBatches.filter(
      (b) => b.status === "active"
    );

    const completedBatches = domainBatches.filter(
      (b) => b.status === "completed"
    );

    const countStudents = (batchList) =>
      students.filter((s) =>
        batchList.some(
          (b) =>
            String(b._id) ===
            String(s.batch?._id || s.batch)
        )
      ).length;

    return {
      activeBatches: activeBatches.length,
      completedBatches: completedBatches.length,
      activeStudents: countStudents(activeBatches),
      completedStudents: countStudents(completedBatches),
    };
  }

  if (loading) {
    return <div className="card">Loading domains...</div>;
  }

  return (
    <section className="domains-page">

      {/* DOMAIN LIST */}
      {!domainId && (
        <>
          <div className="row between domains-heading">
            <h2>Domains ({visibleDomains.length})</h2>

            {isAdmin && (
              <button onClick={() => openAdd("domain")}>
                + Add Domain
              </button>
            )}
          </div>

          {error && <p className="error">{error}</p>}

          {visibleDomains.length === 0 && (
            <div className="empty">
              {isTutor
                ? "No domains linked to your tutor profile."
                : "No domains yet."}
            </div>
          )}

          {visibleDomains.map((domain) => {
            const stats = getDomainStats(domain);

            return (
              <div
                className="card domain-card"
                key={domain._id}
                onClick={() => setDomainId(domain._id)}
              >
                <div className="row between">
                  <strong>{domain.name}</strong>

                  <span className="muted">
                    {(domain.modules || []).length} modules ·{" "}
                    {getDomainClasses(domain)} classes
                  </span>
                </div>

                <div className="domain-stats">
                  <span>
                    Active batches: <b>{stats.activeBatches}</b>
                  </span>

                  <span>
                    Completed batches: <b>{stats.completedBatches}</b>
                  </span>

                  <span>
                    Active students: <b>{stats.activeStudents}</b>
                  </span>

                  <span>
                    Completed students: <b>{stats.completedStudents}</b>
                  </span>
                </div>
              </div>
            );
          })}
        </>
      )}

      {/* MODULE LIST */}
      {domainId && !moduleId && selectedDomain && (
        <>
          <button
            className="secondary small domains-back"
            onClick={goBack}
          >
            ‹ All domains
          </button>

          <div className="row between domains-heading">
            <h2>{selectedDomain.name}</h2>

            <div className="row">
              {canEdit && (
                <>
                  <button
                    className="secondary"
                    onClick={() =>
                      openEdit("domain", selectedDomain)
                    }
                  >
                    Edit
                  </button>

                  <button onClick={() => openAdd("module")}>
                    + Add
                  </button>
                </>
              )}
            </div>
          </div>

          <p className="muted">
            {getDomainClasses(selectedDomain)} classes in total
          </p>

          {(selectedDomain.modules || []).length === 0 && (
            <div className="empty">No modules yet.</div>
          )}

          {(selectedDomain.modules || []).map((module) => (
            <div
              className="card module-card"
              key={module._id || module.id}
              onClick={() =>
                setModuleId(module._id || module.id)
              }
            >
              <div className="row between">
                <strong>{module.name}</strong>

                <span className="muted">
                  {getModuleClasses(module)} classes
                </span>
              </div>

              <p className="muted">
                {(module.syllabus || []).length} syllabus topics
              </p>
            </div>
          ))}
        </>
      )}

      {/* TOPIC LIST */}
      {domainId && moduleId && selectedDomain && selectedModule && (
        <>
          <button
            className="secondary small domains-back"
            onClick={goBack}
          >
            ‹ {selectedDomain.name}
          </button>

          <div className="row between domains-heading">
            <h2>{selectedModule.name}</h2>

            {canEdit && (
              <div className="row">
                <button
                  className="secondary"
                  onClick={() =>
                    openEdit("module", selectedModule)
                  }
                >
                  Edit
                </button>

                <button onClick={() => openAdd("topic")}>
                  + Add
                </button>
              </div>
            )}
          </div>

          <p className="muted">
            {getModuleClasses(selectedModule)} classes in this module
          </p>

          {(selectedModule.syllabus || []).length === 0 && (
            <div className="empty">
              No syllabus topics yet.
            </div>
          )}

          {(selectedModule.syllabus || []).map((topic) => (
            <div
              className="card topic-card"
              key={topic._id || topic.id}
            >
              <div className="row between">
                <strong>{topic.topic || topic.name}</strong>

                <div className="row">
                  <span className="muted">
                    {topic.classesRequired || 0} classes
                  </span>

                  {canEdit && (
                    <>
                      <button
                        className="secondary small"
                        onClick={() =>
                          openEdit("topic", topic)
                        }
                      >
                        Edit
                      </button>

                      {/* <button
                        className="danger small"
                        onClick={() => deleteTopic(topic)}
                      >
                        Delete
                      </button> */}
                    </>
                  )}
                </div>
              </div>
            </div>
          ))}
        </>
      )}

      {/* ADD / EDIT FORM */}
      {showForm && (
        <div className="domains-form-backdrop">
          <form
            className="card domains-form"
            onSubmit={save}
          >
            <h3>
              {editing?.id ? "Edit" : "Add"}{" "}
              {editing.type === "domain"
                ? "Domain"
                : editing.type === "module"
                  ? "Module"
                  : "Syllabus topic"}
            </h3>

            {editing.type === "domain" && (
              <>
                <label className="field">
                  Domain name

                  <input
                    value={form.name}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        name: e.target.value,
                      })
                    }
                    required
                  />
                </label>

                <label className="field">
                  Short code

                  <input
                    maxLength={5}
                    value={form.code}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        code: e.target.value
                          .replace(/[^a-zA-Z0-9]/g, "")
                          .toUpperCase(),
                      })
                    }
                  />
                </label>
              </>
            )}

            {editing.type === "module" && (
              <label className="field">
                Module name

                <input
                  value={form.name}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      name: e.target.value,
                    })
                  }
                  required
                />
              </label>
            )}

            {editing.type === "topic" && (
              <>
                <label className="field">
                  Syllabus topic

                  <input
                    value={form.topic}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        topic: e.target.value,
                      })
                    }
                    required
                  />
                </label>

                <label className="field">
                  Number of classes

                  <input
                    type="number"
                    min="1"
                    value={form.classes}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        classes: e.target.value,
                      })
                    }
                    required
                  />
                </label>
              </>
            )}

            {error && <p className="error">{error}</p>}

            <div className="row">
              <button type="submit">Save</button>

              <button
                type="button"
                className="secondary"
                onClick={resetForm}
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

    </section>
  );
}
