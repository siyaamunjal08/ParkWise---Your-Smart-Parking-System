import StatusBadge from '../common/StatusBadge';

function AdminLocationsTable({
  locations = [],
  onEdit,
  onManageSlots,
  onPublish,
  onCloseLocation,
  onReopen,
  onArchive,
}) {
  return (
    <div className="table-responsive w-full overflow-x-auto">
      <table className="admin-table min-w-[680px]" aria-label="Parking locations list">
        <thead>
          <tr>
            <th scope="col">Name &amp; Category</th>
            <th scope="col">City &amp; Area</th>
            <th scope="col">Status</th>
            <th scope="col">Slots (Total / Enabled / Avail)</th>
            <th scope="col">Actions</th>
          </tr>
        </thead>
        <tbody>
          {locations.map((loc) => {
            const locId = loc.id;
            const status = loc.status || 'draft';
            const isArchived = status === 'archived';
            const locationText =
              [loc.city, loc.area].filter(Boolean).join(', ') || '—';

            return (
              <tr key={locId}>
                <td>
                  <strong>{loc.name}</strong>
                  {loc.category && (
                    <div className="field-help">{loc.category}</div>
                  )}
                </td>
                <td>{locationText}</td>
                <td>
                  <StatusBadge status={status} />
                </td>
                <td>
                  {loc.totalSlots ?? 0} / {loc.enabledSlots ?? 0} /{' '}
                  {loc.availableSlots ?? 0}
                </td>
                <td>
                  <div className="td-actions">
                    {!isArchived && onEdit && (
                      <button
                        type="button"
                        className="btn btn-outline btn-xs"
                        onClick={() => onEdit(loc)}
                      >
                        Edit
                      </button>
                    )}

                    {onManageSlots && (
                      <button
                        type="button"
                        className="btn btn-outline btn-xs"
                        onClick={() => onManageSlots(loc)}
                      >
                        Manage Slots
                      </button>
                    )}

                    {status === 'draft' && onPublish && (
                      <button
                        type="button"
                        className="btn btn-primary btn-xs"
                        onClick={() => onPublish(loc)}
                      >
                        Publish
                      </button>
                    )}

                    {status === 'active' && onCloseLocation && (
                      <button
                        type="button"
                        className="btn btn-outline btn-xs"
                        onClick={() => onCloseLocation(loc)}
                      >
                        Close
                      </button>
                    )}

                    {status === 'closed' && onReopen && (
                      <button
                        type="button"
                        className="btn btn-primary btn-xs"
                        onClick={() => onReopen(loc)}
                      >
                        Reopen
                      </button>
                    )}

                    {(status === 'active' || status === 'closed') && onArchive && (
                      <button
                        type="button"
                        className="btn btn-danger btn-xs"
                        onClick={() => onArchive(loc)}
                      >
                        Archive
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export default AdminLocationsTable;
