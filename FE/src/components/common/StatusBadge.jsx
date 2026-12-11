const STATUS_MAP = {
  active: { label: 'Active', badgeClass: 'badge-active' },
  available: { label: 'Available', badgeClass: 'badge-available' },
  occupied: { label: 'Occupied', badgeClass: 'badge-occupied' },
  reserved: { label: 'Reserved', badgeClass: 'badge-reserved' },
  completed: { label: 'Completed', badgeClass: 'badge-completed' },
  cancelled: { label: 'Cancelled', badgeClass: 'badge-cancelled' },
  draft: { label: 'Draft', badgeClass: 'badge-draft' },
  closed: { label: 'Closed', badgeClass: 'badge-closed' },
  archived: { label: 'Archived', badgeClass: 'badge-archived' },
  maintenance: { label: 'Maintenance', badgeClass: 'badge-maintenance' },
  enabled: { label: 'Enabled', badgeClass: 'badge-enabled' },
};

function StatusBadge({ status, label, className = '' }) {
  const normalizedKey = String(status || '').trim().toLowerCase();
  const entry = STATUS_MAP[normalizedKey] || {
    label: normalizedKey || 'Unknown',
    badgeClass: 'badge-draft',
  };

  const displayLabel = label || entry.label;
  const classes = ['badge', entry.badgeClass, className].filter(Boolean).join(' ');

  return <span className={classes}>{displayLabel}</span>;
}

export default StatusBadge;
