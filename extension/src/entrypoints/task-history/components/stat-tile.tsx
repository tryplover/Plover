export function StatTile({
  value,
  label,
  detail,
}: {
  value: string | number;
  label: string;
  detail?: string;
}) {
  return (
    <div className="stat-tile">
      <p className="stat-value">{value}</p>
      <p className="history-meta">{label}</p>
      {detail && <p className="history-meta">{detail}</p>}
    </div>
  );
}
