import { useState } from 'react';
import {
  Card, Box, Typography, Button, IconButton, Menu, MenuItem, ListItemIcon, Chip,
  Dialog, DialogTitle, DialogContent, DialogActions,
} from '@mui/material';
import PictureAsPdfOutlinedIcon from '@mui/icons-material/PictureAsPdfOutlined';
import DescriptionOutlinedIcon from '@mui/icons-material/DescriptionOutlined';
import { downloadAssignmentFile } from '../services/api';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutlined';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import BarChartIcon from '@mui/icons-material/BarChart';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';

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
 * One assignment card. Layout, top to bottom:
 *   quiet meta line (course · due date · submissions)          [⋮ more]
 *   title
 *   short description (2 lines)
 *   status (student: submitted + score)
 *   one primary action
 *
 * Primary action: lecturer → "View submissions"; student → "Submit" (or nothing
 * once submitted). Everything secondary (edit, delete, compare, resubmit) lives
 * in the ⋮ menu or as a quiet text link.
 */
export default function AssignmentCard({
  assignment: a, isLecturer, showCourse, onSubmit, onInspect, onCompare, onEdit, onDelete,
}) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [menuAnchor, setMenuAnchor] = useState(null);
  const [fileError, setFileError] = useState('');
  const due = dueInfo(a.due_date);
  const mine = a.my_submission;
  const submittedOn = mine
    ? new Date(mine.submitted_at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
    : null;

  const runFromMenu = (fn) => () => {
    setMenuAnchor(null);
    fn();
  };

  // Menu items differ by role; students only get "Resubmit" once they've submitted
  const menuItems = isLecturer
    ? [
        onEdit && { label: 'Edit', icon: <EditOutlinedIcon fontSize="small" />, onClick: () => onEdit(a) },
        { label: 'Class stats', icon: <BarChartIcon fontSize="small" />, onClick: () => onCompare(a.id) },
        onDelete && { label: 'Delete', icon: <DeleteOutlineIcon fontSize="small" />, onClick: () => setConfirmDelete(true), danger: true },
      ].filter(Boolean)
    : mine
      ? [{ label: 'Resubmit', icon: <EditOutlinedIcon fontSize="small" />, onClick: () => onSubmit(a) }]
      : [];

  return (
    <Card sx={{ p: { xs: 2.5, sm: 3 } }}>
      {/* Meta line + more menu */}
      <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
        <Typography variant="caption" color="text.secondary" sx={{ flexGrow: 1, pt: 0.25 }}>
          {showCourse && (
            <Box component="span" sx={{ color: 'primary.main', fontWeight: 600 }}>{a.course_code} · </Box>
          )}
          <Box component="span" sx={{ color: due.color }}>{due.text}</Box>
          {isLecturer && ` · ${a.submission_count} submitted`}
        </Typography>
        {menuItems.length > 0 && (
          <IconButton size="small" onClick={(e) => setMenuAnchor(e.currentTarget)} aria-label="More actions" sx={{ mt: -0.75, mr: -0.75 }}>
            <MoreVertIcon fontSize="small" />
          </IconButton>
        )}
      </Box>

      {/* Main content */}
      <Typography variant="subtitle1" sx={{ mt: 0.5 }}>{a.title}</Typography>
      {a.prompt_text && (
        <Typography
          variant="body2"
          color="text.secondary"
          sx={{ mt: 0.5, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}
        >
          {a.prompt_text}
        </Typography>
      )}

      {/* The lecturer's instruction files — click to download */}
      {a.files?.length > 0 && (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mt: 1.5 }}>
          {a.files.map((f) => (
            <Chip
              key={f.id}
              size="small"
              variant="outlined"
              icon={f.name.toLowerCase().endsWith('.pdf')
                ? <PictureAsPdfOutlinedIcon fontSize="small" />
                : <DescriptionOutlinedIcon fontSize="small" />}
              label={f.name}
              onClick={() => downloadAssignmentFile(a.id, f).catch(() => setFileError(`Could not download "${f.name}"`))}
              sx={{ maxWidth: '100%' }}
            />
          ))}
        </Box>
      )}
      {fileError && <Typography variant="caption" color="error.main">{fileError}</Typography>}

      {/* Action area */}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mt: 2.5, flexWrap: 'wrap' }}>
        {isLecturer && (
          <Button variant="outlined" size="small" onClick={() => onInspect(a)}>View submissions</Button>
        )}

        {!isLecturer && !mine && (
          <Button variant="contained" size="small" onClick={() => onSubmit(a)}>Submit</Button>
        )}

        {!isLecturer && mine && (
          <>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, color: 'success.main' }}>
              <CheckCircleIcon sx={{ fontSize: 18 }} />
              <Typography variant="body2" sx={{ color: 'inherit', fontWeight: 500 }}>
                Submitted {submittedOn}
                {mine.review_status === 'ready' && mine.score !== null && (
                  <Box component="span" sx={{ color: 'text.primary' }}> · {mine.score}/100</Box>
                )}
              </Typography>
            </Box>
            {/* Comparing only makes sense after submitting */}
            <Button size="small" color="inherit" onClick={() => onCompare(a.id)} sx={{ color: 'text.secondary' }}>
              Compare with class
            </Button>
          </>
        )}
      </Box>

      <Menu
        anchorEl={menuAnchor}
        open={Boolean(menuAnchor)}
        onClose={() => setMenuAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
      >
        {menuItems.map((item) => (
          <MenuItem key={item.label} onClick={runFromMenu(item.onClick)} sx={item.danger ? { color: 'error.main' } : undefined}>
            <ListItemIcon sx={item.danger ? { color: 'error.main' } : undefined}>{item.icon}</ListItemIcon>
            {item.label}
          </MenuItem>
        ))}
      </Menu>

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
