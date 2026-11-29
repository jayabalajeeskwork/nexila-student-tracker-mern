
import { useEffect, useState } from 'react';
import api from '../api/http';
import Modal from './Modal';

export default function CrudPage({
  title,
  endpoint,
  fields,
  columns,
  readOnly = false,
  customActions,
  onRowClick
}) {
  const [rows, setRows] = useState([]);
  const [look, setLook] = useState({});
  const [busy, setBusy] = useState(true);
  const [err, setErr] = useState('');
  const [modal, setModal] = useState(false);
  const [edit, setEdit] = useState(null);
  const [form, setForm] = useState({});

  // Load table records
  async function load() {
    setBusy(true);

    try {
      const { data } = await api.get(endpoint);
      setRows(data);
    } catch (e) {
      setErr(e.response?.data?.message || 'Unable to load data');
    } finally {
      setBusy(false);
    }
  }

  // Load dropdown and multiselect lookup data
  useEffect(() => {
    load();

    Promise.all(
      ['domains', 'tutors', 'batches', 'programs'].map(k =>
        api.get('/' + k)
          .then(r => [k, r.data])
          .catch(() => [k, []])
      )
    ).then(a => setLook(Object.fromEntries(a)));
  }, []);

  // Open Add/Edit modal
  function start(x) {
    setEdit(x);

    const f = {};

    fields.forEach(z => {
      let v = x?.[z.name];

      // Handle populated MongoDB references
      if (Array.isArray(v)) {
        v = v.map(item =>
          typeof item === 'object' && item !== null
            ? item._id
            : item
        );
      } else if (v && typeof v === 'object' && v._id) {
        v = v._id;
      }

      // Multiselect fields must always have an array
      if (z.type === 'multiselect') {
        v = Array.isArray(v) ? v : [];
      }

      f[z.name] = v ?? z.default ?? '';
    });

    setForm(f);
    setErr('');
    setModal(true);
  }

  // Handle normal input changes
  function handleChange(name, value) {
    setForm(prev => ({
      ...prev,
      [name]: value
    }));
  }

  // Handle multiple checkbox selections
  function handleMultiSelect(name, value) {
    setForm(prev => {
      const current = prev[name] || [];

      const updated = current.includes(value)
        ? current.filter(item => item !== value)
        : [...current, value];

      return {
        ...prev,
        [name]: updated
      };
    });
  }

  // Save Add/Edit
  async function save(e) {
    e.preventDefault();
    setErr('');

    try {
      if (edit) {
        await api.put(`${endpoint}/${edit._id}`, form);
      } else {
        await api.post(endpoint, form);
      }

      setModal(false);
      load();
    } catch (e) {
      setErr(e.response?.data?.message || 'Save failed');
    }
  }

  // Delete record
  async function del(x) {
    if (!confirm('Delete this record?')) return;

    try {
      await api.delete(`${endpoint}/${x._id}`);
      load();
    } catch (e) {
      setErr(e.response?.data?.message || 'Delete failed');
    }
  }

  // Get lookup options
  function getOptions(f) {
    return f.options || look[f.lookup] || [];
  }

  return (
    <section>
      <div className="pagehead">
        <div>
          <h2>{title}</h2>
          <p className="muted">{rows.length} records</p>
        </div>

        {!readOnly && (
          <button onClick={() => start(null)}>
            + Add {title.replace(/s$/, '')}
          </button>
        )}
      </div>

      {err && <p className="error">{err}</p>}

      <div className="card table-scroll">
        {busy ? (
          'Loading…'
        ) : (
          <table>
            <thead>
              <tr>
                {columns.map(c => (
                  <th key={c.key}>{c.label}</th>
                ))}

                {!readOnly && <th>Actions</th>}
              </tr>
            </thead>

            <tbody>
              {rows.map(x => (
                <tr
                  key={x._id}
                  onClick={() => onRowClick?.(x)}
                  className={onRowClick ? 'crud-clickable-row' : ''}
                  style={{
                    cursor: onRowClick ? 'pointer' : 'default'
                  }}
                >
                  {columns.map(c => (
                    <td key={c.key}>
                      {c.render
                        ? c.render(x, look)
                        : String(x[c.key] ?? '—')}
                    </td>
                  ))}

                  {!readOnly && (
                    <td
                      className="actions"
                      onClick={e => e.stopPropagation()}
                    >
                      <button
                        className="secondary small"
                        onClick={() => start(x)}
                      >
                        Edit
                      </button>

                      <button
                        className="danger small"
                        onClick={() => del(x)}
                      >
                        Delete
                      </button>

                      {customActions?.(x, load)}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {!busy && !rows.length && (
          <p className="empty">No records found.</p>
        )}
      </div>

      {/* Add/Edit Modal */}
      {modal && (
        <Modal
          title={`${edit ? 'Edit' : 'Add'} ${title.replace(/s$/, '')}`}
          onClose={() => setModal(false)}
        >
          <form className="formgrid" onSubmit={save}>
            {fields.map(f => (
              <label className="field" key={f.name}>
                {f.label}

                {/* MULTISELECT CHECKBOX FIELD */}
                {f.type === 'multiselect' ? (
                  <div className="multiselect-list">
                    {getOptions(f).length === 0 ? (
                      <p className="muted">
                        No options available. Add domains first.
                      </p>
                    ) : (
                      getOptions(f).map(o => {
                        const value = String(o._id || o.value);
                        const selected = (
                          form[f.name] || []
                        ).map(String).includes(value);

                        return (
                          <label
                            className="multiselect-option"
                            key={value}
                          >
                            <input
                              type="checkbox"
                              checked={selected}
                              onChange={() =>
                                handleMultiSelect(f.name, value)
                              }
                            />

                            {o.label || o.name || o.code}
                          </label>
                        );
                      })
                    )}
                  </div>
                ) : f.type === 'select' ? (
                  <select
                    required={f.required !== false}
                    value={form[f.name] ?? ''}
                    onChange={e =>
                      handleChange(f.name, e.target.value)
                    }
                  >
                    <option value="">Select</option>

                    {getOptions(f).map(o => (
                      <option
                        key={o._id || o.value}
                        value={o._id || o.value}
                      >
                        {o.label || o.name || o.code}
                      </option>
                    ))}
                  </select>
                ) : f.type === 'textarea' ? (
                  <textarea
                    value={form[f.name] ?? ''}
                    onChange={e =>
                      handleChange(f.name, e.target.value)
                    }
                  />
                ) : (
                  <input
                    required={f.required !== false}
                    type={f.type || 'text'}
                    min={f.min}
                    value={form[f.name] ?? ''}
                    onChange={e =>
                      handleChange(
                        f.name,
                        f.type === 'number'
                          ? Number(e.target.value)
                          : e.target.value
                      )
                    }
                  />
                )}
              </label>
            ))}

            <div className="row">
              <button type="submit">Save</button>

              <button
                type="button"
                className="secondary"
                onClick={() => setModal(false)}
              >
                Cancel
              </button>
            </div>
          </form>
        </Modal>
      )}
    </section>
  );
}
