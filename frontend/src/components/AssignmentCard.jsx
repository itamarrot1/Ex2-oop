import { Card, Box, Typography, Button } from '@mui/material';

function dueInfo(dueDate) {
  if (!dueDate) return null;
  const due = new Date(dueDate);
  const now = new Date();
  const label = due.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
  if (due < now) return { text: `Past due · ${label}`, color: 'error.main' };
  if (due < new Date(now.getTime() + 3 * 86400000)) return { text: `Due soon · ${label}`, color: 'warning.main' };
  return { text: `Due ${label}`, color: 'text.secondary' };
}

/**
 * One assignment as a compact row: meta line, title, short description, actions.
 * Lecturers get "View submissions", students get "Submit"; both can compare.
 */
export default function AssignmentCard({ assignment: a, isLecturer, showCourse, onSubmit, onInspect, onCompare }) {
  const due = dueInfo(a.due_date);
  const submissions = `${a.submission_count} submission${a.submission_count === 1 ? '' : 's'}`;

  return (
    <Card sx={{ p: 2.5 }}>
      <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap', mb: 0.5 }}>
        {showCourse && (
          <Typography variant="caption" color="primary" sx={{ fontWeight: 600 }}>
            {a.course_code}
          </Typography>
        )}
        {due && (
          <Typography variant="caption" sx={{ color: due.color, fontWeight: 500 }}>
            {due.text}
          </Typography>
        )}
        {isLecturer && (
          <Typography variant="caption" color="text.secondary">{submissions}</Typography>
        )}
      </Box>

      <Typography variant="subtitle1">{a.title}</Typography>

      {a.prompt_text && (
        <Typography
          variant="body2"
          color="text.secondary"
          sx={{
            mt: 0.5,
            display: '-webkit-box',
            WebkitLineClamp: 2,
            WebkitBoxOrient: 'vertical',
            overflow: 'hidden',
          }}
        >
          {a.prompt_text}
        </Typography>
      )}

      <Box sx={{ display: 'flex', gap: 1, mt: 2, flexWrap: 'wrap' }}>
        {isLecturer ? (
          <Button variant="outlined" size="small" onClick={() => onInspect(a)}>
            View submissions
          </Button>
        ) : (
          <Button variant="contained" size="small" onClick={() => onSubmit(a)}>
            Submit
          </Button>
        )}
        <Button size="small" color="inherit" onClick={() => onCompare(a.id)} sx={{ color: 'text.secondary' }}>
          Compare with class
        </Button>
      </Box>
    </Card>
  );
}
