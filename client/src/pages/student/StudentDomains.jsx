
import { useEffect, useState } from "react";
import api from "../../api/http";
import { useAuth } from "../../context/AuthContext";
import "./StudentDomains.css";

export default function StudentDomains() {
  const { user } = useAuth();

  const [domains, setDomains] = useState([]);
  const [myBatch, setMyBatch] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [domainId, setDomainId] = useState(null);
  const [moduleId, setModuleId] = useState(null);

  // Only show the domain connected to the student's batch.
  const visibleDomains = domains.filter((domain) => {
    const batchDomain = myBatch?.domain?._id || myBatch?.domain;

    return (
      batchDomain &&
      String(batchDomain) === String(domain._id)
    );
  });

  const selectedDomain = visibleDomains.find(
    (domain) => String(domain._id) === String(domainId)
  );

  const selectedModule = selectedDomain?.modules?.find(
    (module) =>
      String(module._id || module.id) === String(moduleId)
  );

  async function loadData() {
    try {
      setLoading(true);
      setError("");

      const [domainRes, studentRes] = await Promise.all([
        api.get("/domains"),
        api.get("/students"),
      ]);

      const students = studentRes.data || [];

      // Backend returns only the logged-in student's profile.
      const myStudent = students.find(
        (student) =>
          String(student._id) === String(user?.refId)
      );

      if (!myStudent) {
        setMyBatch(null);
        setDomains(domainRes.data || []);
        return;
      }

      setMyBatch(myStudent.batch || null);
      setDomains(domainRes.data || []);
    } catch (e) {
      setError(
        e.response?.data?.message ||
          "Unable to load your domains"
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, [user?.refId]);

  function goBack() {
    if (moduleId) {
      setModuleId(null);
    } else if (domainId) {
      setDomainId(null);
    }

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

  if (loading) {
    return <div className="card">Loading domains...</div>;
  }

  return (
    <section className="domains-page">

      {error && <p className="error">{error}</p>}

      {/* DOMAIN LIST */}
      {!domainId && (
        <>
          <div className="row between domains-heading">
            <h2>My Domain ({visibleDomains.length})</h2>
          </div>

          {!myBatch && (
            <div className="empty">
              No batch is linked to your student profile.
            </div>
          )}

          {myBatch && visibleDomains.length === 0 && (
            <div className="empty">
              No domain is linked to your batch.
            </div>
          )}

          {visibleDomains.map((domain) => (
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

              <p className="muted">
                Batch: {myBatch?.name || "My Batch"}
              </p>
            </div>
          ))}
        </>
      )}

      {/* MODULE LIST */}
      {domainId && !moduleId && selectedDomain && (
        <>
          <button
            className="secondary small domains-back"
            onClick={goBack}
          >
            ‹ My Domain
          </button>

          <div className="row between domains-heading">
            <h2>{selectedDomain.name}</h2>
          </div>

          <p className="muted">
            {getDomainClasses(selectedDomain)} classes in total
          </p>

          {(selectedDomain.modules || []).length === 0 && (
            <div className="empty">No modules available.</div>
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

      {/* SYLLABUS TOPICS */}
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
          </div>

          <p className="muted">
            {getModuleClasses(selectedModule)} classes in this module
          </p>

          {(selectedModule.syllabus || []).length === 0 && (
            <div className="empty">
              No syllabus topics available.
            </div>
          )}

          {(selectedModule.syllabus || []).map((topic) => (
            <div
              className="card topic-card"
              key={topic._id || topic.id}
            >
              <div className="row between">
                <strong>{topic.topic || topic.name}</strong>

                <span className="muted">
                  {topic.classesRequired || 0} classes
                </span>
              </div>
            </div>
          ))}
        </>
      )}

      {/* Invalid selection fallback */}
      {domainId && !selectedDomain && (
        <div className="empty">
          Domain not found.
          <button
            className="secondary small"
            onClick={() => setDomainId(null)}
          >
            Back
          </button>
        </div>
      )}

    </section>
  );
}
