import { useState } from 'react';
import {
  Card, Box, Typography, Button, LinearProgress, Dialog, DialogTitle, DialogContent,
  DialogActions, TextField, FormControl, InputLabel, Select, MenuItem,
} from '@mui/material';
import CheckIcon from '@mui/icons-material/Check';

/** Create-poll form. Pass `courses` to show a course picker. */
export function CreatePollDialog({ open, value, onChange, onClose, onSubmit, courses }) {
  const setOption = (idx, text) => {
    const options = [...value.options];
    options[idx] = text;
    onChange({ ...value, options });
  };
  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm">
      <DialogTitle>New poll</DialogTitle>
      <DialogContent>
        {courses && (
          <FormControl fullWidth margin="normal">
            <InputLabel>Course</InputLabel>
            <Select value={value.course} label="Course" onChange={(e) => onChange({ ...value, course: e.target.value })}>
              {courses.map((c) => (
                <MenuItem key={c.id} value={c.id}>{c.code} — {c.name}</MenuItem>
              ))}
            </Select>
          </FormControl>
        )}
        <TextField
          fullWidth
          label="Question"
          margin="normal"
          value={value.question}
          onChange={(e) => onChange({ ...value, question: e.target.value })}
        />
        {value.options.map((opt, idx) => (
          <TextField
            key={idx}
            fullWidth
            margin="dense"
            label={`Option ${idx + 1}`}
            value={opt}
            onChange={(e) => setOption(idx, e.target.value)}
          />
        ))}
        <Button size="small" onClick={() => onChange({ ...value, options: [...value.options, ''] })} sx={{ mt: 1 }}>
          Add option
        </Button>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} color="inherit">Cancel</Button>
        <Button variant="contained" onClick={onSubmit}>Start poll</Button>
      </DialogActions>
    </Dialog>
  );
}

/**
 * Students see the options as buttons while a poll is active — the option they
 * voted for is green (they can still change it). Lecturers (and students on
 * closed polls) see the results.
 */
export default function PollCard({ poll, isLecturer, showCourse, onVote, onToggleOpen, onDelete }) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const canVote = !isLecturer && poll.is_active;
  const hasVoted = poll.my_vote !== null && poll.my_vote !== undefined;
  const votes = `${poll.response_count} vote${poll.response_count === 1 ? '' : 's'}`;

  return (
    <Card sx={{ p: 2.5, height: '100%' }}>
      <Box sx={{ display: 'flex', gap: 1.5, mb: 0.5 }}>
        {showCourse && (
          <Typography variant="caption" color="primary" sx={{ fontWeight: 600 }}>{poll.course_code}</Typography>
        )}
        <Typography variant="caption" color={poll.is_active ? 'success.main' : 'text.secondary'} sx={{ fontWeight: 500 }}>
          {poll.is_active ? 'Open' : 'Closed'}
        </Typography>
        <Typography variant="caption" color="text.secondary">{votes}</Typography>
      </Box>

      <Typography variant="subtitle1" sx={{ mb: 2 }}>{poll.question}</Typography>

      {canVote ? (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          {poll.options.map((opt, idx) => {
            const chosen = poll.my_vote === idx;
            return (
              <Button
                key={idx}
                variant={chosen ? 'contained' : 'outlined'}
                color={chosen ? 'success' : 'inherit'}
                startIcon={chosen ? <CheckIcon /> : null}
                onClick={() => !chosen && onVote(poll.id, idx)}
                sx={{
                  justifyContent: 'flex-start',
                  fontWeight: 500,
                  ...(chosen ? {} : { borderColor: 'divider' }),
                }}
              >
                {opt}
              </Button>
            );
          })}
          {hasVoted && (
            <Typography variant="caption" color="success.main" sx={{ mt: 0.5 }}>
              You voted. Tap another option to change your answer.
            </Typography>
          )}
        </Box>
      ) : (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          {poll.results?.map((r, idx) => {
            const pct = poll.response_count > 0 ? Math.round((r.count / poll.response_count) * 100) : 0;
            return (
              <Box key={idx}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                  <Typography variant="body2">{r.option}</Typography>
                  <Typography variant="body2" color="text.secondary">{pct}%</Typography>
                </Box>
                <LinearProgress
                  variant="determinate"
                  value={pct}
                  sx={{ height: 6, borderRadius: 3, bgcolor: 'background.default' }}
                />
              </Box>
            );
          })}
        </Box>
      )}

      {/* Lecturer controls */}
      {isLecturer && (onToggleOpen || onDelete) && (
        <Box sx={{ display: 'flex', gap: 1, mt: 2, pt: 1.5, borderTop: '1px solid', borderColor: 'divider' }}>
          {onToggleOpen && (
            <Button size="small" onClick={() => onToggleOpen(poll)}>
              {poll.is_active ? 'Close poll' : 'Reopen'}
            </Button>
          )}
          {onDelete && (
            <Button size="small" color="error" onClick={() => setConfirmDelete(true)}>Delete</Button>
          )}
        </Box>
      )}

      <Dialog open={confirmDelete} onClose={() => setConfirmDelete(false)} maxWidth="xs">
        <DialogTitle>Delete this poll?</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary">
            "{poll.question}" and all {poll.response_count} of its votes will be permanently deleted.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmDelete(false)} color="inherit">Cancel</Button>
          <Button
            variant="contained"
            color="error"
            onClick={() => {
              setConfirmDelete(false);
              onDelete(poll);
            }}
          >
            Delete
          </Button>
        </DialogActions>
      </Dialog>
    </Card>
  );
}
