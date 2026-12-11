import Spinner from './Spinner'
import EmptyState from './EmptyState'

export default function Table({
  columns,
  data = [],
  rowKey = '_id',
  loading = false,
  empty,
}) {
  if (loading) return <Spinner className="py-12" />

  if (data.length === 0) {
    return (
      empty || (
        <EmptyState
          title="Nothing to show yet"
          description="Records will appear here once they are added."
        />
      )
    )
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white">
      <table className="min-w-full divide-y divide-gray-200 text-sm">
        <thead className="bg-gray-50">
          <tr>
            {columns.map((col) => (
              <th
                key={col.key}
                scope="col"
                className="whitespace-nowrap px-4 py-3 text-left font-medium text-gray-600"
              >
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {data.map((row) => (
            <tr key={row[rowKey]} className="hover:bg-gray-50">
              {columns.map((col) => (
                <td key={col.key} className="whitespace-nowrap px-4 py-3 text-gray-900">
                  {col.render ? col.render(row) : row[col.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
