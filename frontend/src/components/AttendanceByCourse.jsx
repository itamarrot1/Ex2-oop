/**
 * Student dashboard: "Attendance" — a compact, vertical card that sits beside the stat tiles.
 *
 * Top: a small ring with the overall rate and a one-line message.
 * Below: one row per course, each in the course's own color (the same color as its
 * course card), with a mini ring and a status pill. Every rate is also written as a
 * number and every status has an icon + label, so nothing relies on color alone.
 */
import { Box, Card, Typography, Tooltip, ButtonBase, CircularProgress, Divider } from '@mui/material';
import { alpha } from '@mui/material/styles';
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import WarningAmberRoundedIcon from '@mui/icons-material/WarningAmberRounded';
import TrendingUpRoundedIcon from '@mui/icons-material/TrendingUpRounded';
import { courseColor, ACCENTS } from './ui';

const GOOD = 85;
const LOW = 70;

function statusOf(rate) {
  if (rate === null) return null;
  if (rate >= GOOD) return { label: 'On track', color: 'success', icon: CheckCircleRoundedIcon };
  if (rate >= LOW) return { label: 'Keep going', color: 'info', icon: TrendingUpRoundedIcon };
  return { label: 'At risk', color: 'warning', icon: WarningAmberRoundedIcon };
}

function heroMessage(rate) {
  if (rate === null) return 'Shows up after your first lecture.';
  if (rate >= 95) return 'Perfect attendance 🎉';
  if (rate >= GOOD) return 'Great job, keep it up 💪';
  if (rate >= LOW) return 'Almost there';
  return "Let's get back on track";
}

/** A ring with a soft track and a rounded progress arc; children go in the middle. */
function Ring({ value, color, size, thickness = 4, children }) {
  return (
    <Box sx={{ position: 'relative', width: size, height: size, flexShrink: 0 }}>
      <CircularProgress
        variant="determinate"
        value={100}
        size={size}
        thickness={thickness}
        sx={{ position: 'absolute', inset: 0, color: alpha(color, 0.15) }}
      />
      <CircularProgress
        variant="determinate"
        value={value ?? 0}
        size={size}
        thickness={thickness}
        sx={{ position: 'absolute', inset: 0, color, '& .MuiCircularProgress-circle': { strokeLinecap: 'round' } }}
      />
      <Box sx={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column' }}>
        {children}
      </Box>
    </Box>
  );
}

function StatusPill({ rate }) {
  const s = statusOf(rate);
  if (!s) return null;
  const Icon = s.icon;
  return (
    <Box
      sx={(theme) => ({
        display: 'inline-flex', alignItems: 'center', gap: 0.4,
        px: 0.75, py: 0.1, borderRadius: 10,
        bgcolor: alpha(theme.palette[s.color].main, 0.12), color: `${s.color}.main`,
      })}
    >
      <Icon sx={{ fontSize: 12 }} />
      <Typography variant="caption" sx={{ color: 'inherit', fontWeight: 600, fontSize: '0.6875rem' }}>{s.label}</Typography>
    </Box>
  );
}

function CourseRow({ row, onOpen }) {
  const color = courseColor(row.code);
  const detail = row.total
    ? `${row.attended} of ${row.total} lectures attended${row.late ? ` · ${row.late} late` : ''}`
    : 'No lectures yet';

  return (
    <Tooltip title={detail} placement="left" arrow>
      <ButtonBase
        onClick={() => onOpen(row.course_id)}
        sx={{
          display: 'flex', alignItems: 'center', gap: 1.5, width: '100%',
          px: 1, py: 1, borderRadius: 2, textAlign: 'left',
          transition: 'background-color .15s',
          '&:hover': { bgcolor: alpha(color, 0.08) },
        }}
      >
        <Ring value={row.rate} color={color} size={40} thickness={4.5}>
          <Typography sx={{ fontSize: '0.6875rem', fontWeight: 700 }}>
            {row.rate === null ? '—' : `${row.rate}%`}
          </Typography>
        </Ring>
        <Box sx={{ minWidth: 0, flexGrow: 1 }}>
          <Typography variant="caption" sx={{ display: 'block', fontWeight: 700, color, lineHeight: 1.3 }}>
            {row.code}
          </Typography>
          <Typography variant="body2" noWrap sx={{ lineHeight: 1.3 }}>{row.name}</Typography>
        </Box>
        <Box sx={{ flexShrink: 0 }}>
          {row.total > 0
            ? <StatusPill rate={row.rate} />
            : <Typography variant="caption" color="text.secondary">No lectures</Typography>}
        </Box>
      </ButtonBase>
    </Tooltip>
  );
}

export default function AttendanceByCourse({ rows, onOpen, sx }) {
  const counted = rows.filter((r) => r.total > 0);
  const totalLectures = counted.reduce((sum, r) => sum + r.total, 0);
  const totalAttended = counted.reduce((sum, r) => sum + r.attended, 0);
  const overall = totalLectures ? Math.round((totalAttended * 100) / totalLectures) : null;

  return (
    <Card sx={{ p: 2, ...sx }}>
      {/* Overall */}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, px: 1, pt: 0.5 }}>
        <Ring value={overall} color={ACCENTS.teal} size={64} thickness={5}>
          <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
            {overall === null ? '—' : `${overall}%`}
          </Typography>
        </Ring>
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="subtitle1">Attendance</Typography>
          <Typography variant="body2" color="text.secondary">{heroMessage(overall)}</Typography>
          {totalLectures > 0 && (
            <Typography variant="caption" color="text.secondary">
              {totalAttended} of {totalLectures} lectures
            </Typography>
          )}
        </Box>
      </Box>

      <Divider sx={{ my: 1.5 }} />

      {/* Per course */}
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
        {rows.map((r) => <CourseRow key={r.course_id} row={r} onOpen={onOpen} />)}
      </Box>
    </Card>
  );
}
