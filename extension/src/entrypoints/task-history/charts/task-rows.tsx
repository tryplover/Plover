export interface TaskRow {
  key: string;
  title: string;
  name: string;
  value: string;
}

export function TaskRows({
  rows,
  ordered = false,
}: {
  rows: TaskRow[];
  ordered?: boolean;
}) {
  const items = rows.map((row) => (
    <li key={row.key}>
      <span className="by-task-title" title={row.title}>
        {row.name}
      </span>
      {ordered ? (
        <strong className="by-task-value">{row.value}</strong>
      ) : (
        <span className="by-task-value">{row.value}</span>
      )}
    </li>
  ));
  return ordered ? (
    <ol className="by-task">{items}</ol>
  ) : (
    <ul className="by-task">{items}</ul>
  );
}
