
import { useNavigate } from 'react-router-dom';
import CrudPage from '../components/CrudPage';

export default function Programs() {
  const navigate = useNavigate();

  return (
    <CrudPage
      title="Program types"
      endpoint="/programs"

      fields={[
        { name: 'code', label: 'Code' },
        { name: 'name', label: 'Program name' },
      ]}

      columns={[
        { key: 'code', label: 'Code' },
        { key: 'name', label: 'Program name' },
        {
          key: 'isActive',
          label: 'Active',
          render: x => x.isActive ? 'Yes' : 'No'
        }
      ]}

      onRowClick={(program) => {
        navigate(`/batches?program=${encodeURIComponent(program.code)}`);
      }}
    />
  );
}
