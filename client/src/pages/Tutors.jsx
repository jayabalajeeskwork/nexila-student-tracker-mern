import CrudPage from '../components/CrudPage';
import './Tutors.css';

export default function Tutors() {
  return (
    <CrudPage
      title="Tutors"
      endpoint="/tutors"
      fields={[
        { name: 'name', label: 'Tutor name' },
        { name: 'phone', label: 'Phone (10 digits)' },
        {
          name: 'domains',
          label: 'Assigned domains',
          type: 'multiselect',
          lookup: 'domains',
          required: false
        }
      ]}
      columns={[
        { key: 'name', label: 'Name' },
        { key: 'phone', label: 'Phone' },
        {
          key: 'domains',
          label: 'Domains',
          render: x =>
            (x.domains || []).map(d => d.name).join(', ')
        }
      ]}
    />
  );
}