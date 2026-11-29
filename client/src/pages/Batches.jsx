import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import api from '../api/http';
import './Batches.css';



const DAYS = [15, 30, 60, 90, 120, 150, 180];

const WEEKDAY_TIMINGS = [
  '09:30 – 10:30',
  '10:30 – 11:30',
  '11:30 – 12:30',
  '12:30 – 01:30',
  '02:00 – 03:00',
  '03:00 – 04:00',
  '04:00 – 05:00',
  '05:00 – 06:00',
  '06:00 – 07:00',
  '07:00 – 08:00'
];

const WEEKEND_TIMINGS = [
  '09:30 – 12:30',
  '01:00 – 04:00',
  '04:30 – 07:30'
];

const EMPTY_FORM = {
  program: 'COR',
  suffix: '',
  domain: '',
  tutor: '',
  scheduleType: 'weekday',
  timing: '',
  startDate: '',
  durationDays: ''
};

const getId = value => {
  if (!value) return '';
  return String(
    typeof value === 'object' ? value._id : value
  );
};

const getDomainCode = domain => {
  if (!domain) return 'XXX';

  const name = domain.name || '';

  return (
    domain.code ||
    (/\s/.test(name.trim())
      ? name.trim().split(/\s+/).map(w => w[0]).join('')
      : name.trim())
  )
    .slice(0, 5)
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
};

const getMonthYear = () => {
  const now = new Date();

  const months = [
    'JAN', 'FEB', 'MAR', 'APR',
    'MAY', 'JUN', 'JUL', 'AUG',
    'SEP', 'OCT', 'NOV', 'DEC'
  ];

  return months[now.getMonth()] +
    String(now.getFullYear()).slice(-2);
};

const getBatchPrefix = (program, domain, monthYear) => {
  return `${program}_${getDomainCode(domain)}_${monthYear}_`;
};

const getBatchName = (form, domains) => {
  const domain = domains.find(
    d => getId(d) === getId(form.domain)
  );

  const prefix = getBatchPrefix(
    form.program,
    domain,
    form.monthYear || getMonthYear()
  );

  return prefix + String(form.suffix).padStart(3, '0');
};

const parseBatchName = name => {
  const match = /^[A-Z0-9]{2,5}_[A-Z0-9]+_([A-Z]{3}\d{2})_(\d{1,3})$/.exec(
    name || ''
  );

  return match
    ? { monthYear: match[1], suffix: match[2] }
    : { monthYear: getMonthYear(), suffix: '' };
};

const addDays = (date, days) => {
  if (!date || !days) return '';

  const result = new Date(date + 'T00:00:00');
  result.setDate(result.getDate() + Number(days));

  return [
    result.getFullYear(),
    String(result.getMonth() + 1).padStart(2, '0'),
    String(result.getDate()).padStart(2, '0')
  ].join('-');
};

const formatDate = date => {
  if (!date) return '—';

  return new Date(date + 'T00:00:00').toLocaleDateString(
    'en-IN',
    {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    }
  );
};

const getSchedule = batch => {
  return (
    (batch.scheduleType === 'weekday'
      ? 'Mon–Fri'
      : 'Sat–Sun') +
    ' · ' +
    (batch.timing || 'No timing')
  );
};



export default function Batches() {
  const [batches, setBatches] = useState([]);
  const [domains, setDomains] = useState([]);
  const [tutors, setTutors] = useState([]);
  const [students, setStudents] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [statusFilter, setStatusFilter] = useState('active');


  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState(false);
  const [selectedBatch, setSelectedBatch] = useState(null);

  const [form, setForm] = useState(EMPTY_FORM);

  const [programs, setPrograms] = useState([]);

const [searchParams, setSearchParams] = useSearchParams();
const navigate = useNavigate();
const programFilter = searchParams.get('program') || 'all';

  // Load all required data
  async function loadData() {
    setLoading(true);
    setError('');

    try {
 const [
  batchRes,
  domainRes,
  tutorRes,
  studentRes,
  programRes
] = await Promise.all([
  api.get('/batches'),
  api.get('/domains'),
  api.get('/tutors'),
  api.get('/students'),
  api.get('/programs')
]);

setBatches(batchRes.data);
setDomains(domainRes.data);
setTutors(tutorRes.data);
setStudents(studentRes.data);
setPrograms(programRes.data);
    } catch (e) {
      setError(
        e.response?.data?.message ||
        'Unable to load batch information'
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  // Lookup helpers
  const findDomain = id =>
    domains.find(d => getId(d) === getId(id));

  const findTutor = id =>
    tutors.find(t => getId(t) === getId(id));

  const getDomainName = id =>
    findDomain(id)?.name || 'No domain';

  const getTutorName = id =>
    findTutor(id)?.name || 'No tutor';

  const getProgramName = code => {
  return programs.find(p => p.code === code)?.name || code || 'Course';
};

  // Only tutors assigned to the selected domain
  const availableTutors = useMemo(() => {
    if (!form.domain) return [];

    return tutors.filter(t =>
      (t.domains || []).some(
        d => getId(d) === getId(form.domain)
      )
    );
  }, [tutors, form.domain]);

  // Students belonging to a batch
  const getBatchStudents = batchId => {
    return students.filter(s =>
      getId(s.batch) === getId(batchId) ||
      getId(s.batchId) === getId(batchId)
    );
  };

  // Filter batches
  const filteredBatches = batches.filter(batch => {
    const statusMatch =
      statusFilter === 'all' ||
      (statusFilter === 'done'
        ? batch.status === 'completed'
        : batch.status === 'active');

    const programMatch =
      programFilter === 'all' ||
      (batch.program || 'COR') === programFilter;

    return statusMatch && programMatch;
  });

  // Open add form
 function openAdd() {
  setForm({
    ...EMPTY_FORM,
    program: programFilter !== 'all'
      ? programFilter
      : programs[0]?.code || 'COR',
    startDate: new Date().toLocaleDateString('en-CA')
  });

  setSelectedBatch(null);
  setEditing(false);
  setAdding(true);
  setError('');
}

  // Open edit form
  function openEdit(batch) {
    const parsed = parseBatchName(batch.name);

    setForm({
      program: batch.program || 'COR',
      suffix: parsed.suffix,
      monthYear: parsed.monthYear,
      domain: getId(batch.domain),
      tutor: getId(batch.tutor),
      scheduleType: batch.scheduleType,
      timing: batch.timing,
      startDate: batch.startDate,
      durationDays: String(batch.durationDays)
    });

    setSelectedBatch(batch);
    setEditing(true);
    setAdding(false);
    setError('');
  }

  function closeForm() {
    setAdding(false);
    setEditing(false);
    setError('');
  }

  // Update form values
  function updateForm(name, value) {
    setForm(prev => ({
      ...prev,
      [name]: value
    }));
  }

  // Save new or edited batch
  async function saveBatch(e) {
    e.preventDefault();
    setError('');

    try {
      const name = getBatchName(form, domains);

      const payload = {
        name,
        program: form.program,
        domain: form.domain,
        tutor: form.tutor || null,
        scheduleType: form.scheduleType,
        timing: form.timing,
        startDate: form.startDate,
        durationDays: Number(form.durationDays)
      };

      if (editing && selectedBatch) {
        await api.put(
          `/batches/${selectedBatch._id}`,
          payload
        );
      } else {
        await api.post('/batches', payload);
      }

      closeForm();
      await loadData();
    } catch (e) {
      setError(
        e.response?.data?.message ||
        'Unable to save batch. Check whether the batch name already exists.'
      );
    }
  }

  // Change batch status
  async function toggleStatus(batch) {
    const nextStatus =
      batch.status === 'active' ? 'completed' : 'active';

    if (!confirm(
      nextStatus === 'completed'
        ? 'Mark this batch as completed?'
        : 'Reopen this batch?'
    )) return;

    try {
      await api.put(`/batches/${batch._id}`, {
        name: batch.name,
        program: batch.program || 'COR',
        domain: getId(batch.domain),
        tutor: getId(batch.tutor) || null,
        scheduleType: batch.scheduleType,
        timing: batch.timing,
        startDate: batch.startDate,
        durationDays: batch.durationDays,
        status: nextStatus
      });

      await loadData();

      if (selectedBatch?._id === batch._id) {
        setSelectedBatch(prev => ({
          ...prev,
          status: nextStatus
        }));
      }
    } catch (e) {
      setError(
        e.response?.data?.message ||
        'Unable to update batch status'
      );
    }
  }

  // Change tutor from batch details
  async function changeTutor(batch, tutorId) {
    try {
      await api.put(`/batches/${batch._id}`, {
        name: batch.name,
        program: batch.program || 'COR',
        domain: getId(batch.domain),
        tutor: tutorId || null,
        scheduleType: batch.scheduleType,
        timing: batch.timing,
        startDate: batch.startDate,
        durationDays: batch.durationDays,
        status: batch.status
      });

      await loadData();

      setSelectedBatch(prev => ({
        ...prev,
        tutor: tutorId || null
      }));
    } catch (e) {
      setError(
        e.response?.data?.message ||
        'Unable to change tutor'
      );
    }
  }

  // Selected batch detail view
  if (selectedBatch) {
    const batch = batches.find(
      b => b._id === selectedBatch._id
    ) || selectedBatch;

    const batchStudents = getBatchStudents(batch._id);

    const matchingTutors = tutors.filter(t =>
      (t.domains || []).some(
        d => getId(d) === getId(batch.domain)
      )
    );

    return (
      <section className="batches-page">
        <button
          className="batch-back"
          onClick={() => {
            setSelectedBatch(null);
            setError('');
          }}
        >
          ‹ All batches
        </button>

        <div className="batch-detail-head">
          <div>
            <h2>{batch.name}</h2>
            <p className="muted">
              {getProgramName(batch.program)} ·{' '}
              {getDomainName(batch.domain)} ·{' '}
              {getTutorName(batch.tutor)}
            </p>
          </div>

          <button
            onClick={() => openEdit(batch)}
          >
            Edit batch
          </button>
        </div>

        {error && <p className="error">{error}</p>}

        <div className="card batch-info">
          <div>
            <span className="muted">Schedule</span>
            <strong>{getSchedule(batch)}</strong>
          </div>

          <div>
            <span className="muted">Start date</span>
            <strong>{formatDate(batch.startDate)}</strong>
          </div>

          <div>
            <span className="muted">Duration</span>
            <strong>{batch.durationDays} days</strong>
          </div>

          <div>
            <span className="muted">Due date</span>
            <strong>
              {formatDate(
                addDays(batch.startDate, batch.durationDays)
              )}
            </strong>
          </div>

          <div>
            <span className="muted">Status</span>
            <strong className={
              batch.status === 'active'
                ? 'batch-active-text'
                : 'batch-done-text'
            }>
              {batch.status === 'active'
                ? 'Active'
                : 'Completed'}
            </strong>
          </div>
        </div>

        <div className="batch-detail-actions">
          <button
            className="secondary"
            onClick={() => toggleStatus(batch)}
          >
            {batch.status === 'active'
              ? 'Mark completed'
              : 'Reopen batch'}
          </button>
        </div>

        <div className="card">
          <h3>Assigned tutor</h3>

          <select
            value={getId(batch.tutor)}
            onChange={e =>
              changeTutor(batch, e.target.value)
            }
          >
            <option value="">No tutor assigned</option>

            {matchingTutors.map(t => (
              <option key={t._id} value={t._id}>
                {t.name}
              </option>
            ))}
          </select>
        </div>

        <div className="batch-students-heading">
          <h3>Students ({batchStudents.length})</h3>
        </div>

        {batchStudents.length ? (
          <div className="card table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Student name</th>
                  <th>Phone</th>
                  <th>Parent phone</th>
                  <th>Total fee</th>
                </tr>
              </thead>

              <tbody>
                {batchStudents.map(s => (
                  <tr key={s._id}>
                    <td>{s.name}</td>
                    <td>{s.phone || '—'}</td>
                    <td>{s.parentPhone || s.parent || '—'}</td>
                    <td>
                      ₹{Number(
                        s.totalFee ?? s.fee ?? 0
                      ).toLocaleString('en-IN')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="card empty">
            No students in this batch yet.
          </div>
        )}

        {editing && (
          <BatchForm
            form={form}
            updateForm={updateForm}
            domains={domains}
            availableTutors={availableTutors}
            programs={programs}
            editing={editing}
            onSave={saveBatch}
            onClose={closeForm}
            error={error}
          />
        )}
      </section>
    );
  }

  return (
    <section className="batches-page">

     <div className="pagehead batches-header">
  <div className="batches-heading">
    <button
      type="button"
      className="back-link"
      onClick={() => navigate('/programs')}
    >
      ← Back to Programs
    </button>

    <h2>Batches</h2>
  </div>

  <button onClick={openAdd}>
    + Add Batch
  </button>
</div>

      {error && <p className="error">{error}</p>}

      {/* Add batch form */}
      {adding && (
        <BatchForm
          form={form}
          updateForm={updateForm}
          domains={domains}
          availableTutors={availableTutors}
          editing={false}
          onSave={saveBatch}
          onClose={closeForm}
          error={error}
        />
      )}

      {/* Filters */}
      <div className="batch-filters">
        <div className="batch-status-filter">
          {[
            ['active', 'Active'],
            ['done', 'Completed'],
            ['all', 'All']
          ].map(([value, label]) => (
            <button
              key={value}
              className={
                statusFilter === value ? 'selected' : ''
              }
              onClick={() => setStatusFilter(value)}
            >
              {label}
            </button>
          ))}
        </div>

        <select
  value={programFilter}
  onChange={e => {
    const value = e.target.value;

    if (value === 'all') {
      setSearchParams({});
    } else {
      setSearchParams({ program: value });
    }
  }}
>
  <option value="all">All programs</option>

  {programs.map(p => (
    <option key={p._id} value={p.code}>
      {p.name}
    </option>
  ))}
</select>
      </div>

      {/* Batch cards */}
      {loading ? (
        <div className="card empty">Loading batches...</div>
      ) : filteredBatches.length ? (
        <div className="batch-list">
          {filteredBatches.map(batch => {
            const count = getBatchStudents(batch._id).length;

            return (
              <div
                className="card batch-card"
                key={batch._id}
                onClick={() => setSelectedBatch(batch)}
              >
                <div className="batch-card-top">
                  <strong>{batch.name}</strong>

                  <span className={
                    batch.status === 'active'
                      ? 'batch-status active'
                      : 'batch-status completed'
                  }>
                    {batch.status === 'active'
                      ? 'Active'
                      : 'Completed'}
                  </span>
                </div>

                <p className="muted">
                  {getProgramName(batch.program)} ·{' '}
                  {getDomainName(batch.domain)} ·{' '}
                  {getTutorName(batch.tutor)}
                </p>

                <p className="muted">
                  {getSchedule(batch)} · {count} students
                </p>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="card empty">
          No batches to show.
        </div>
      )}
    </section>
  );
}

// Batch add/edit form
function BatchForm({
  form,
  updateForm,
  domains,
  availableTutors,
  programs,
  editing,
  onSave,
  onClose,
  error
}) {
  const selectedDomain = domains.find(
    d => getId(d) === getId(form.domain)
  );

  const prefix = getBatchPrefix(
    form.program,
    selectedDomain,
    form.monthYear || getMonthYear()
  );

  const timings =
    form.scheduleType === 'weekday'
      ? WEEKDAY_TIMINGS
      : WEEKEND_TIMINGS;

  const valid =
    form.suffix &&
    form.domain &&
    form.startDate &&
    form.timing &&
    form.durationDays;

  return (
    <div className="card batch-form-card">
      <div className="batch-form-heading">
        <h3>{editing ? 'Edit batch' : 'Create new batch'}</h3>

        <button
          type="button"
          className="ghost"
          onClick={onClose}
        >
          ×
        </button>
      </div>

      <form onSubmit={onSave} className="batch-form">

      <label className="field">
  Program

  <select
    value={form.program}
    onChange={e =>
      updateForm('program', e.target.value)
    }
  >
    {programs.map(p => (
      <option key={p._id} value={p.code}>
        {p.name}
      </option>
    ))}
  </select>
</label>

        <label className="field batch-name-field">
          Batch name

          <span className="muted">
            Prefix is automatic. Enter the last digits.
          </span>

          <div className="batch-name-input">
            <span>{prefix}</span>

            <input
              type="text"
              inputMode="numeric"
              maxLength={3}
              placeholder="001"
              value={form.suffix}
              onChange={e =>
                updateForm(
                  'suffix',
                  e.target.value.replace(/\D/g, '').slice(0, 3)
                )
              }
            />
          </div>
        </label>

        <label className="field">
          Domain

          <select
            required
            value={form.domain}
            onChange={e => {
              updateForm('domain', e.target.value);
              updateForm('tutor', '');
            }}
          >
            <option value="">Choose domain</option>

            {domains.map(d => (
              <option key={d._id} value={d._id}>
                {d.name}
              </option>
            ))}
          </select>
        </label>

        <label className="field">
          Tutor (optional)

          <select
            value={form.tutor}
            onChange={e =>
              updateForm('tutor', e.target.value)
            }
          >
            <option value="">Choose tutor</option>

            {availableTutors.map(t => (
              <option key={t._id} value={t._id}>
                {t.name}
              </option>
            ))}
          </select>
        </label>

        <label className="field">
          Start date

          <input
            required
            type="date"
            value={form.startDate}
            onChange={e =>
              updateForm('startDate', e.target.value)
            }
          />
        </label>

        <label className="field">
          Days to complete the course

          <select
            required
            value={form.durationDays}
            onChange={e =>
              updateForm('durationDays', e.target.value)
            }
          >
            <option value="">Choose duration</option>

            {DAYS.map(day => (
              <option key={day} value={day}>
                {day} days
              </option>
            ))}
          </select>
        </label>

        <div className="field batch-schedule-field">
          Schedule

          <div className="batch-schedule-options">
            <button
              type="button"
              className={
                form.scheduleType === 'weekday'
                  ? 'selected'
                  : ''
              }
              onClick={() => {
                updateForm('scheduleType', 'weekday');
                updateForm('timing', '');
              }}
            >
              Weekdays (Mon–Fri)
            </button>

            <button
              type="button"
              className={
                form.scheduleType === 'weekend'
                  ? 'selected'
                  : ''
              }
              onClick={() => {
                updateForm('scheduleType', 'weekend');
                updateForm('timing', '');
              }}
            >
              Weekend (Sat–Sun)
            </button>
          </div>
        </div>

        <label className="field">
          Timing

          <select
            required
            value={form.timing}
            onChange={e =>
              updateForm('timing', e.target.value)
            }
          >
            <option value="">Choose timing</option>

            {timings.map(t => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </label>

        {error && (
          <p className="error batch-form-error">{error}</p>
        )}

        <div className="batch-form-actions">
          <button disabled={!valid}>
            {editing ? 'Save changes' : 'Save batch'}
          </button>

          <button
            type="button"
            className="secondary"
            onClick={onClose}
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}
