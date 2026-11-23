import { useState } from 'react';
import {
  Card, Box, Typography, Button, Chip, Dialog, DialogTitle, DialogContent, DialogActions,
} from '@mui/material';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutlined';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import EventIcon from '@mui/icons-material/Event';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import { ScoreChip } from './StatusChips';

/** "Sun, 30 Nov 2026, 23:59" */
export function formatDueDate(dueDate) {
  return new Date(dueDate).toLocaleString(undefined, {
    weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  });
}

/** Text + color for the due date: past due (red), due within 3 days (orange), otherwise normal. */
export function dueInfo(dueDate) {
  if (!dueDate) return { text: 'No due date', color: 'text.secondary' };
  const due = new Date(dueDate);
  const now = new Date();
  const when = formatDueDate(dueDate);
  if (due < now) return { text: `Was due ${when}`, color: 'error.main' };
  if (due < new Date(now.getTime() + 3 * 86400000)) return { text: `Due ${when}`, color: 'warning.main' };
  return { text: `Due ${when}`, color: 'text.secondary' };
}

/**
 * One assignment: meta line, title, short description, due date, actions.
 * Students see "Submit", or a "Submitted" status (with their score) once they've handed it in.
 * Lecturers get "View submissions"; both can compare with the class.
 */
export default function AssignmentCard({
  assignment: a, isLecturer, showCourse, onSubmit, onInspect, onCompare, onEdit, onDelete,
}) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const due = dueInfo(a.due_date);
  const mine = a.my_submission;
  const submissions = `${a.submission_count} submission${a.submission_count === 1 ? '' : 's'}`;

  return (
    <Card sx={{ p: 2.5 }}>
      <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap', mb: 0.5 }}>
        {showCourse && (
          <Typography variant="caption" color="primary" sx={{ fontWeight: 600 }}>
            {a.course_code}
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

      {/* Due date */}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mt: 1.5, color: due.color }}>
        <EventIcon sx={{ fontSize: 16 }} />
        <Typography variant="body2" sx={{ color: 'inherit', fontWeight: 500 }}>{due.text}</Typography>
      </Box>

      <Box sx={{ display: 'flex', gap: 1, mt: 2, flexWrap: 'wrap', alignItems: 'center' }}>
        {isLecturer && (
          <Button variant="outlined" size="small" onClick={() => onInspect(a)}>
            View submissions
          </Button>
        )}
        {isLecturer && onEdit && (
          <Button size="small" startIcon={<EditOutlinedIcon />} onClick={() => onEdit(a)}>
            Edit
          </Button>
        )}
        {isLecturer && onDelete && (
          <Button size="small" color="error" startIcon={<DeleteOutlineIcon />} onClick={() => setConfirmDelete(true)}>
            Delete
          </Button>
        )}

        {!isLecturer && !mine && (
          <Button variant="contained" size="small" onClick={() => onSubmit(a)}>
            Submit
          </Button>
        )}

        {!isLecturer && mine && (
          <>
            <Chip
              icon={<CheckCircleIcon />}
              label={`Submitted ${new Date(mine.submitted_at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}`}
              color="success"
              variant="outlined"
            />
            {mine.review_status === 'ready' && <ScoreChip score={mine.score} />}
            <Button size="small" onClick={() => onSubmit(a)}>Resubmit</Button>
          </>
        )}

        <Button size="small" color="inherit" onClick={() => onCompare(a.id)} sx={{ color: 'text.secondary' }}>
          Compare with class
        </Button>
      </Box>

      <Dialog open={confirmDelete} onClose={() => setConfirmDelete(false)} maxWidth="xs">
        <DialogTitle>Delete this assignment?</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary">
            "{a.title}" will be permanently deleted
            {a.submission_count > 0
              ? `, together with ${a.submission_count} student submission${a.submission_count === 1 ? '' : 's'} and their grades.`
              : '.'}
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmDelete(false)} color="inherit">Cancel</Button>
          <Button
            variant="contained"
            color="error"
            onClick={() => {
              setConfirmDelete(false);
              onDelete(a);
            }}
          >
            Delete
          </Button>
        </DialogActions>
      </Dialog>
    </Card>
  );
}
