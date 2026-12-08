import { formatPaiseToRupees, getVehicleTypeLabel } from '../../utils/formatters';
import StatusBadge from '../common/StatusBadge';

function AdminSlotsTable({
  slots = [],
  onEdit,
  onToggleMaintenance,
  onArchive,
}) {
  return (
    <div className="table-responsive w-full overflow-x-auto">
      <table className="admin-table min-w-[680px]" aria-label="Slots for selected location">
        <thead>
          <tr>
            <th scope="col">Code</th>
            <th scope="col">Zone &amp; Floor</th>
            <th scope="col">Vehicle Type</th>
            <th scope="col">Price / Hr</th>
            <th scope="col">Operational Status</th>
            <th scope="col">Occupancy</th>
            <th scope="col">Actions</th>
          </tr>
        </thead>
        <tbody>
          {slots.map((slot) => {
            const serviceStatus = slot.serviceStatus || 'enabled';
            const isArchived = serviceStatus === 'archived';
            const isOccupied = Boolean(slot.activeBooking);

            return (
              <tr key={slot.id}>
                <td>
                  <strong>{slot.code}</strong>
                </td>
                <td>
                  Zone {slot.zone || '—'} · Floor {slot.floor ?? 0}
                </td>
                <td>{getVehicleTypeLabel(slot.vehicleType)}</td>
                <td>{formatPaiseToRupees(slot.pricePerHourPaise)}</td>
                <td>
                  <StatusBadge status={serviceStatus} />
                </td>
                <td>
                  <StatusBadge status={isOccupied ? 'occupied' : 'available'} />
                </td>
                <td>
                  {isArchived ? (
                    <span className="field-help">Archived</span>
                  ) : (
                    <div className="td-actions">
                      {onEdit && (
                        <button
                          type="button"
                          className="btn btn-outline btn-xs"
                          onClick={() => onEdit(slot)}
                        >
                          Edit
                        </button>
                      )}

                      {isOccupied ? (
                        serviceStatus === 'enabled' && onToggleMaintenance ? (
                          <button
                            type="button"
                            className="btn btn-outline btn-xs"
                            onClick={() => onToggleMaintenance(slot)}
                          >
                            Maintenance
                          </button>
                        ) : (
                          <span className="field-help">In Maintenance</span>
                        )
                      ) : (
                        <>
                          {onToggleMaintenance && (
                            <button
                              type="button"
                              className="btn btn-outline btn-xs"
                              onClick={() => onToggleMaintenance(slot)}
                            >
                              {serviceStatus === 'maintenance'
                                ? 'Enable'
                                : 'Maintenance'}
                            </button>
                          )}
                          {onArchive && (
                            <button
                              type="button"
                              className="btn btn-danger btn-xs"
                              onClick={() => onArchive(slot)}
                            >
                              Archive
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export default AdminSlotsTable;
