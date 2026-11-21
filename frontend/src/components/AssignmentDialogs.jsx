/**
 * Dialogs shared by the Assignments page and the course page.
 */
import {
  Dialog, DialogTitle, DialogContent, DialogActions, Button, TextField,
  Typography, Box, Table, TableHead, TableRow, TableCell, TableBody,
  FormControl, InputLabel, Select, MenuItem,
} from '@mui/material';
import { ScoreChip } from './StatusChips';

export function SubmitSolutionDialog({ assignment, open, value, onChange, onClose, onSubmit, submitting }) {
  return (
    <Dialog open={open} onClose={onClose} maxWidth="md">
      <DialogTitle>Submit: {assignment?.title}</DialogTitle>
      <DialogContent>
        {assignment?.prompt_text && (
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2, whiteSpace: 'pre-wrap' }}>
            {assignment.prompt_text}
          </Typography>
        )}
        <TextField
          fullWidth
          multiline
          minRows={10}
          placeholder="Paste your code here"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          sx={{ '& textarea': { fontFamily: 'ui-monospace, Consolas, monospace', fontSize: '0.875rem' } }}
        />
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
          Your code is reviewed automatically and you'll get a score with feedback.
        </Typography>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} color="inherit">Cancel</Button>
        <Button variant="contained" disabled={submitting || !value.trim()} onClick={onSubmit}>
          {submitting ? 'Reviewing…' : 'Submit'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export function ComparisonDialog({ comparison, onClose }) {
  const stats = comparison?.statistics;
  const fmt = (n) => (n === null || n === undefined ? '—' : Number(n).toFixed(1).replace(/\.0$/, ''));

  return (
    <Dialog open={Boolean(comparison)} onClose={onClose} maxWidth="sm">
      <DialogTitle>Class comparison</DialogTitle>
      <DialogContent>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          Scores are anonymous. Names are never shown.
        </Typography>
        {stats && (
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 1, mb: 3, textAlign: 'center' }}>
            {[
              ['Average', fmt(stats.average_score)],
              ['Highest', fmt(stats.max_score)],
              ['Lowest', fmt(stats.min_score)],
              ['Submissions', stats.total_submissions],
            ].map(([label, value]) => (
              <Box key={label} sx={{ py: 1.5, bgcolor: 'background.default', borderRadius: 2 }}>
                <Typography variant="h6">{value}</Typography>
                <Typography variant="caption" color="text.secondary">{label}</Typography>
              </Box>
            ))}
          </Box>
        )}
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Student</TableCell>
              <TableCell>Score</TableCell>
              <TableCell align="right">Submitted</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {comparison?.submissions?.map((s, idx) => (
              <TableRow key={s.id}>
                <TableCell>Student {idx + 1}</TableCell>
                <TableCell><ScoreChip score={s.score} /></TableCell>
                <TableCell align="right">{new Date(s.submitted_at).toLocaleDateString()}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Close</Button>
      </DialogActions>
    </Dialog>
  );
}

/** Create-assignment form. Pass `courses` to show a course picker. */
export function CreateAssignmentDialog({ open, value, onChange, onClose, onSubmit, courses }) {
  const set = (field) => (e) => onChange({ ...value, [field]: e.target.value });
  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm">
      <DialogTitle>New assignment</DialogTitle>
      <DialogContent>
        {courses && (
          <FormControl fullWidth margin="normal">
            <InputLabel>Course</InputLabel>
            <Select value={value.course} label="Course" onChange={set('course')}>
              {courses.map((c) => (
                <MenuItem key={c.id} value={c.id}>{c.code} — {c.name}</MenuItem>
              ))}
            </Select>
          </FormControl>
        )}
        <TextField fullWidth label="Title" margin="normal" value={value.title} onChange={set('title')} />
        <TextField
          fullWidth
          label="Instructions"
          margin="normal"
          multiline
          minRows={4}
          value={value.prompt_text}
          onChange={set('prompt_text')}
        />
        <TextField
          fullWidth
          label="Due date"
          type="datetime-local"
          margin="normal"
          InputLabelProps={{ shrink: true }}
          value={value.due_date}
          onChange={set('due_date')}
        />
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} color="inherit">Cancel</Button>
        <Button variant="contained" onClick={onSubmit}>Publish</Button>
      </DialogActions>
    </Dialog>
  );
}
