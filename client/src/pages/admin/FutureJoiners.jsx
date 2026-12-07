
import { useState } from "react";
import Modal from "../../components/Modal.jsx";

const getProgramCode = (program) =>
  typeof program === "object" && program !== null
    ? program.code || program.value || program.name || ""
    : program || "";

export default function FutureJoiners({
  students = [],
  programs = [],
  batches = [],
  onSelectStudent,
  onBulkAssign,
  saving = false,
}) {
  const [selectedIds, setSelectedIds] = useState([]);
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [selectedProgram, setSelectedProgram] = useState("");
  const [selectedBatch, setSelectedBatch] = useState("");

  const availableBatches = batches.filter(
    (batch) => getProgramCode(batch.program) === selectedProgram,
  );

  function toggleStudent(studentId) {
    setSelectedIds((current) =>
      current.includes(studentId)
        ? current.filter((id) => id !== studentId)
        : [...current, studentId],
    );
  }

  function toggleAll() {
    if (selectedIds.length === students.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(students.map((student) => student._id));
    }
  }

  function openAssignModal() {
    setSelectedProgram("");
    setSelectedBatch("");
    setShowAssignModal(true);
  }

  async function handleBulkAssign(e) {
    e.preventDefault();

    if (!selectedProgram || !selectedBatch) {
      return;
    }

    const result = await onBulkAssign(
      selectedIds,
      selectedProgram,
      selectedBatch,
    );

    if (result?.successIds?.length) {
      const successfulIds = result.successIds;

      setSelectedIds((current) =>
        current.filter((id) => !successfulIds.includes(id)),
      );
    }

    if (result?.failedCount === 0) {
      setShowAssignModal(false);
      setSelectedIds([]);
      setSelectedProgram("");
      setSelectedBatch("");
    }
  }

  if (students.length === 0) {
    return (
      <div className="card empty">
        No future joiners found.
      </div>
    );
  }

  return (
    <>
      <div className="future-joiners-toolbar">
        <label className="future-select-all">
          <input
            type="checkbox"
            checked={
              students.length > 0 &&
              selectedIds.length === students.length
            }
            onChange={toggleAll}
          />
          Select all
        </label>

        {selectedIds.length > 0 && (
          <button type="button" onClick={openAssignModal}>
            Edit Selected ({selectedIds.length})
          </button>
        )}
      </div>

      <div className="student-list">
        {students.map((student) => (
          <div
            className="card student-row future-joiner-row"
            key={student._id}
          >
            <input
              type="checkbox"
              checked={selectedIds.includes(student._id)}
              onChange={() => toggleStudent(student._id)}
              aria-label={`Select ${student.name}`}
            />

            <button
              type="button"
              className="future-joiner-details"
              onClick={() => onSelectStudent(student)}
            >
              <div className="student-row-info">
                <h3>{student.name}</h3>

                <p>Program: Not assigned · Batch: Not assigned</p>

                <p>
                  <strong>Phone:</strong>{" "}
                  {student.phone || "Not provided"}
                </p>

                <p>
                  <strong>Parent:</strong>{" "}
                  {student.parentPhone || "Not provided"}
                </p>

                <span className="not-completed">
                  Future Joiner
                </span>
              </div>

              <span className="student-arrow">›</span>
            </button>
          </div>
        ))}
      </div>

      {showAssignModal && (
        <Modal
          title={`Assign ${selectedIds.length} Students`}
          onClose={() => {
            if (!saving) setShowAssignModal(false);
          }}
        >
          <form className="formgrid" onSubmit={handleBulkAssign}>
            <label className="field">
              Program
              <select
                required
                value={selectedProgram}
                onChange={(e) => {
                  setSelectedProgram(e.target.value);
                  setSelectedBatch("");
                }}
              >
                <option value="">Select program</option>

                {programs.map((program) => {
                  const code = getProgramCode(program);

                  return (
                    <option key={program._id || code} value={code}>
                      {program.name || program.label || code}
                    </option>
                  );
                })}
              </select>
            </label>

            <label className="field">
              Batch
              <select
                required
                disabled={!selectedProgram}
                value={selectedBatch}
                onChange={(e) => setSelectedBatch(e.target.value)}
              >
                <option value="">Select active batch</option>

                {availableBatches.map((batch) => (
                  <option key={batch._id} value={batch._id}>
                    {batch.name}
                  </option>
                ))}
              </select>

              {selectedProgram && availableBatches.length === 0 && (
                <small>
                  No active batches available for this program.
                </small>
              )}
            </label>

            <div className="row">
              <button
                type="submit"
                disabled={
                  saving ||
                  !selectedProgram ||
                  !selectedBatch ||
                  availableBatches.length === 0
                }
              >
                {saving ? "Assigning..." : "Assign to Selected"}
              </button>

              <button
                type="button"
                className="secondary"
                disabled={saving}
                onClick={() => setShowAssignModal(false)}
              >
                Cancel
              </button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
