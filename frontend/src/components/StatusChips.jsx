import { Chip } from '@mui/material';

const ATTENDANCE = {
  present: { label: 'Present', color: 'success' },
  late: { label: 'Late', color: 'warning' },
  absent: { label: 'Absent', color: 'error' },
};

export function AttendanceStatusChip({ status }) {
  const s = ATTENDANCE[status] || { label: status, color: 'default' };
  return <Chip label={s.label} color={s.color} variant="outlined" />;
}

export function ScoreChip({ score }) {
  if (score === null || score === undefined) return <Chip label="Pending" variant="outlined" />;
  const color = score >= 80 ? 'success' : score >= 60 ? 'warning' : 'error';
  return <Chip label={`${score} / 100`} color={color} variant="outlined" />;
}
