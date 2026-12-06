
import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import api from '../../api/http';
import './AdminBatches.css';

const DAYS = [15, 30, 60, 90, 120, 150, 180];

const WEEKDAY_TIMINGS = [
  '09:30 – 10:30',
  '10:00 – 11:00',

  '10:30 – 11:30', 
  '11:00 – 12:00',

  '11:30 – 12:30', 
  '12:00 – 01:00',

  '12:30 – 01:30',
  '01:00 – 02:00',

  '02:00 – 03:00', 
  '03:00 – 04:00',
  '04:00 – 05:00', 
  '05:00 – 06:00', 
  '06:00 – 07:00',
  '07:00 – 08:00'
];

const WEEKEND_TIMINGS = [
  '09:30 – 12:30', '01:00 – 04:00', '04:30 – 07:30'
];

const EMPTY_FORM = {
  program: 'COR',
  suffix: '',
  monthYear: '',
  domain: '',
  tutor: '',
  scheduleType: 'weekday',
  timing: '',
  startDate: '',
  durationDays: ''
};

const getId = value => {
  if (!value) return '';
  return String(typeof value === 'object' ? value._id : value);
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
    'JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN',
    'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'
  ];

  return months[now.getMonth()] + String(now.getFullYear()).slice(-2);
};

const getBatchPrefix = (program, domain, monthYear) =>
  `${program}_${getDomainCode(domain)}_${monthYear}_`;

const getBatchName = (form, domains) => {
  const domain = domains.find(d => getId(d) === getId(form.domain));

  return getBatchPrefix(
    form.program,
    domain,
    form.monthYear || getMonthYear()
  ) + String(form.suffix).padStart(3, '0');
};

const parseBatchName = name => {
  const match = /^[A-Z0-9]{2,5}_[A-Z0-9]+_([A-Z]{3}\d{2})_(\d{1,3})$/.exec(name || '');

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

  return new Date(date + 'T00:00:00').toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
};

const getSchedule = batch =>
  `${batch.scheduleType === 'weekday' ? 'Mon–Fri' : 'Sat–Sun'} · ${batch.timing || 'No timing'}`;

export default function AdminBatches() {
  const [batches, setBatches] = useState([]);
  const [domains, setDomains] = useState([]);
  const [tutors, setTutors] = useState([]);
  const [students, setStudents] = useState([]);
  const [programs, setPrograms] = useState([]);

  // NEW: User accounts and tutor filter
  const [users, setUsers] = useState([]);
  const [selectedTutor, setSelectedTutor] = useState('all');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [statusFilter, setStatusFilter] = useState('active');
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState(false);

  const [selectedBatch, setSelectedBatch] = useState(null);

  const [form, setForm] = useState(EMPTY_FORM);

  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const programFilter = searchParams.get('program') || 'all';
  const batchFromUrl = searchParams.get('batch');

  async function loadData() {
    setLoading(true);
    setError('');

    try {
      const [
        batchRes,
        domainRes,
        tutorRes,
        studentRes,
        programRes,
        usersRes
      ] = await Promise.all([
        api.get('/batches'),
        api.get('/domains'),
        api.get('/tutors'),
        api.get('/students'),
        api.get('/programs'),
        api.get('/users')
      ]);

      setBatches(batchRes.data);
      setDomains(domainRes.data);
      setTutors(tutorRes.data);
      setStudents(studentRes.data);
      setPrograms(programRes.data);

      // Support either an array response or { users: [...] }
      const usersData = Array.isArray(usersRes.data)
        ? usersRes.data
        : usersRes.data?.users || [];

      setUsers(usersData);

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

  // Open the batch automatically when its ID exists in the URL.
  useEffect(() => {
    if (!batchFromUrl || batches.length === 0) return;

    const batch = batches.find(
      b => String(b._id) === String(batchFromUrl)
    );

    if (batch) {
      setSelectedBatch(batch);
    }
  }, [batchFromUrl, batches]);

  const findDomain = id =>
    domains.find(d => getId(d) === getId(id));

  const findTutor = id =>
    tutors.find(t => getId(t) === getId(id));

  const getDomainName = id =>
    findDomain(id)?.name || 'No domain';

  const getTutorName = id =>
    findTutor(id)?.name || 'No tutor';

  const getProgramName = code =>
    programs.find(p => p.code === code)?.name || code || 'Course';

  const availableTutors = useMemo(() => {
    if (!form.domain) return [];

    return tutors.filter(t =>
      (t.domains || []).some(
        d => getId(d) === getId(form.domain)
      )
    );
  }, [tutors, form.domain]);

  // NEW: Get only tutors with active user accounts
  const activeTutors = useMemo(() => {
    const activeTutorIds = users
      .filter(
        user =>
          user.role === 'tutor' &&
          user.isActive === true &&
          user.refId
      )
      .map(user => getId(user.refId));

    return tutors.filter(tutor =>
      activeTutorIds.includes(getId(tutor._id))
    );
  }, [users, tutors]);

  const getBatchStudents = batchId =>
    students.filter(s =>
      getId(s.batch) === getId(batchId) ||
      getId(s.batchId) === getId(batchId)
    );

  const filteredBatches = batches.filter(batch => {
    const statusMatch =
      statusFilter === 'all' ||
      (statusFilter === 'done'
        ? batch.status === 'completed'
        : batch.status === 'active');

    const programMatch =
      programFilter === 'all' ||
      (batch.program || 'COR') === programFilter;

    // NEW: Filter batches by selected tutor
    const tutorMatch =
      selectedTutor === 'all' ||
      getId(batch.tutor) === selectedTutor;

    return statusMatch && programMatch && tutorMatch;
  });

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

  function updateForm(name, value) {
    setForm(prev => ({ ...prev, [name]: value }));
  }

  async function saveBatch(e) {
    e.preventDefault();
    setError('');

    const wasEditing = editing;
    const currentBatch = selectedBatch;

    try {
      const payload = {
        name: getBatchName(form, domains),
        program: form.program,
        domain: form.domain,
        tutor: form.tutor || null,
        scheduleType: form.scheduleType,
        timing: form.timing,
        startDate: form.startDate,
        durationDays: Number(form.durationDays)
      };

      if (wasEditing && currentBatch) {
        await api.put(`/batches/${currentBatch._id}`, payload);
      } else {
        await api.post('/batches', payload);
      }

      closeForm();
      await loadData();

      if (wasEditing && currentBatch) {
        setSelectedBatch(prev => prev
          ? { ...prev, ...payload }
          : prev
        );
      }
    } catch (e) {
      setError(
        e.response?.data?.message ||
        'Unable to save batch. Check whether the batch name already exists.'
      );
    }
  }

  async function toggleStatus(batch) {
    const nextStatus =
      batch.status === 'active' ? 'completed' : 'active';

    if (!window.confirm(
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

      setSelectedBatch(prev =>
        prev ? { ...prev, status: nextStatus } : prev
      );
    } catch (e) {
      setError(
        e.response?.data?.message ||
        'Unable to update batch status'
      );
    }
  }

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

      setSelectedBatch(prev =>
        prev ? { ...prev, tutor: tutorId || null } : prev
      );
    } catch (e) {
      setError(
        e.response?.data?.message ||
        'Unable to change tutor'
      );
    }
  }

  // Open the SAME student profile used by Students.jsx.
  function openStudent(student) {
    const batchId =
      getId(student.batch) ||
      getId(selectedBatch);

    navigate(
      `/students?student=${student._id}&fromBatch=${batchId}`
    );
  }

  // BATCH DETAIL SCREEN
  if (selectedBatch) {
    const batch =
      batches.find(b => b._id === selectedBatch._id) ||
      selectedBatch;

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

            setSearchParams(
              programFilter === 'all'
                ? {}
                : { program: programFilter }
            );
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

            <p className="muted">
              {getSchedule(batch)} · Starts {formatDate(batch.startDate)} · Due{' '}
              {formatDate(addDays(batch.startDate, batch.durationDays))}
            </p>
          </div>

          <button onClick={() => openEdit(batch)}>
            Edit batch
          </button>
        </div>

        {error && <p className="error">{error}</p>}

        <div className="card">
          <div className="row between">
            <span className={
              batch.status === 'active'
                ? 'batch-active-text'
                : 'batch-done-text'
            }>
              {batch.status === 'active' ? 'Active' : 'Completed'}
            </span>

            <button
              className="secondary"
              onClick={() => toggleStatus(batch)}
            >
              {batch.status === 'active'
                ? 'Mark completed'
                : 'Reopen batch'}
            </button>
          </div>
        </div>

        <div className="batch-students-heading">
          <h3>Students ({batchStudents.length})</h3>
        </div>

        {batchStudents.length ? (
          <div className="batch-list">
            {batchStudents.map(student => {
              const domain = findDomain(batch.domain);

              const topicCount = (domain?.modules || []).reduce(
                (total, module) =>
                  total + (module.syllabus || []).length,
                0
              );

              return (
                <div
                  className="card batch-card"
                  key={student._id}
                  onClick={() => openStudent(student)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={e => {
                    if (e.key === 'Enter') {
                      openStudent(student);
                    }
                  }}
                >
                  <div className="batch-card-top">
                    <strong>{student.name}</strong>
                    <span className="muted">›</span>
                  </div>

                  <p className="muted">
                    {getProgramName(
                      student.program || batch.program
                    )} · {getDomainName(batch.domain)} · {batch.name}
                  </p>

                  <p className="muted">
                    {topicCount} syllabus topics ·{' '}
                    {student.isCompleted
                      ? 'Course completed'
                      : 'In progress'}
                  </p>
                </div>
              );
            })}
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

  // BATCH LIST SCREEN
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

          <h2>Batches ({filteredBatches.length})</h2>
        </div>

        <button onClick={openAdd}>
          + Add Batch
        </button>
      </div>

      {error && <p className="error">{error}</p>}

      {adding && (
        <BatchForm
          form={form}
          updateForm={updateForm}
          domains={domains}
          availableTutors={availableTutors}
          programs={programs}
          editing={false}
          onSave={saveBatch}
          onClose={closeForm}
          error={error}
        />
      )}

      <div className="batch-filters">
        <div className="batch-status-filter">
          {[
            ['active', 'Active'],
            ['done', 'Completed'],
            ['all', 'All']
          ].map(([value, label]) => (
            <button
              key={value}
              className={statusFilter === value ? 'selected' : ''}
              onClick={() => setStatusFilter(value)}
            >
              {label}
            </button>
          ))}
        </div>

        {/* NEW: Active Tutor Filter */}
        <select
          value={selectedTutor}
          onChange={e => setSelectedTutor(e.target.value)}
        >
          <option value="all">All Active Tutors</option>

          {activeTutors.map(tutor => (
            <option key={tutor._id} value={tutor._id}>
              {tutor.name}
            </option>
          ))}
        </select>

        {/* Existing Program Filter */}
        <select
          value={programFilter}
          onChange={e => {
            const value = e.target.value;

            setSearchParams(
              value === 'all'
                ? {}
                : { program: value }
            );
          }}
        >
          <option value="all">All program types</option>

          {programs.map(p => (
            <option key={p._id} value={p.code}>
              {p.name}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="card empty">
          Loading batches...
        </div>
      ) : filteredBatches.length ? (
        <div className="batch-list">
          {filteredBatches.map(batch => {
            const count = getBatchStudents(batch._id).length;

            return (
              <div
                className="card batch-card"
                key={batch._id}
                onClick={() => {
                  setSelectedBatch(batch);

                  setSearchParams({
                    ...(programFilter !== 'all'
                      ? { program: programFilter }
                      : {}),
                    batch: batch._id
                  });
                }}
                role="button"
                tabIndex={0}
                onKeyDown={e => {
                  if (e.key === 'Enter') {
                    setSelectedBatch(batch);

                    setSearchParams({
                      ...(programFilter !== 'all'
                        ? { program: programFilter }
                        : {}),
                      batch: batch._id
                    });
                  }
                }}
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
                  {getTutorName(batch.tutor)}
                </p>

                <p className="muted">
                  {getSchedule(batch)} · {count} students
                </p>

                <p className="muted">
                  {formatDate(batch.startDate)} - {formatDate(addDays(batch.startDate, batch.durationDays))}
                </p>

                <p className="muted">
                  Duration: {batch.durationDays} days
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

function BatchForm({
  form,
  updateForm,
  domains,
  availableTutors,
  programs = [],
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
    form.durationDays &&
    form.program;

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
            required
            value={form.program}
            onChange={e =>
              updateForm('program', e.target.value)
            }
          >
            <option value="">Choose program</option>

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
              required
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
            <option value="">No tutor assigned</option>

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
          <p className="error batch-form-error">
            {error}
          </p>
        )}

        <div className="batch-form-actions">
          <button type="submit" disabled={!valid}>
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
