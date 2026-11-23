/**
 * Dialogs shared by the Assignments page and the course page.
 */
import { useState } from 'react';
import {
  Dialog, DialogTitle, DialogContent, DialogActions, Button, TextField,
  Typography, Box, Table, TableHead, TableRow, TableCell, TableBody,
  FormControl, InputLabel, Select, MenuItem, Alert,
  Accordion, AccordionSummary, AccordionDetails,
} from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import { ScoreChip } from './StatusChips';
import { dueInfo } from './AssignmentCard';
import FeedbackText from './FeedbackText';
import { gradeSubmission } from '../services/api';

// ───────────────────────── Lecturer: submissions of one assignment ─────────────────────────

function SubmissionRow({ submission: s, onGraded }) {
  const [editing, setEditing] = useState(false);
  const [score, setScore] = useState('');
  const [feedback, setFeedback] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const startEdit = () => {
    setScore(s.score ?? '');
    setFeedback(s.llm_feedback || '');
    setError('');
    setEditing(true);
  };

  const save = async () => {
    setSaving(true);
    setError('');
    try {
      const res = await gradeSubmission(s.id, { score, llm_feedback: feedback });
      onGraded(res.data);
      setEditing(false);
    } catch (err) {
      setError(err.response?.data?.error || 'Could not save the grade');
    } finally {
      setSaving(false);
    }
  };

  const scoreValid = score !== '' && Number(score) >= 0 && Number(score) <= 100;

  return (
    <Accordion
      disableGutters
      elevation={0}
      sx={{
        border: '1px solid',
        borderColor: 'divider',
        '&:not(:last-of-type)': { borderBottom: 0 },
        '&:first-of-type': { borderTopLeftRadius: 10, borderTopRightRadius: 10 },
        '&:last-of-type': { borderBottomLeftRadius: 10, borderBottomRightRadius: 10 },
        '&:before': { display: 'none' },
      }}
    >
      <AccordionSummary expandIcon={<ExpandMoreIcon />}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, width: '100%', pr: 1 }}>
          <Box sx={{ flexGrow: 1, minWidth: 0 }}>
            <Typography variant="subtitle2" noWrap>{s.student_name}</Typography>
            <Typography variant="caption" color="text.secondary">
              Submitted {new Date(s.submitted_at).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
              {s.edited_by_lecturer && ' · Edited by you'}
            </Typography>
          </Box>
          <ScoreChip score={s.review_status === 'ready' ? s.score : null} />
        </Box>
      </AccordionSummary>

      <AccordionDetails sx={{ borderTop: '1px solid', borderColor: 'divider', pt: 2 }}>
        <Typography variant="overline" color="text.secondary">Answer</Typography>
        <Box
          component="pre"
          sx={{
            m: 0, mb: 2, p: 2, bgcolor: 'background.default', border: '1px solid', borderColor: 'divider',
            borderRadius: 2, fontFamily: 'inherit', fontSize: '0.875rem', whiteSpace: 'pre-wrap',
            overflow: 'auto', maxHeight: 240,
          }}
        >
          {s.code_content}
        </Box>

        {!editing ? (
          <>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Typography variant="overline" color="text.secondary">
                {s.edited_by_lecturer ? 'Feedback (edited by you)' : 'AI feedback'}
              </Typography>
              <Button size="small" onClick={startEdit}>Edit grade</Button>
            </Box>
            {s.review_status === 'ready' && s.llm_feedback
              ? <FeedbackText text={s.llm_feedback} />
              : (
                <Typography variant="body2" color="text.secondary">
                  {s.review_status === 'failed'
                    ? `AI review not available: ${s.review_error}`
                    : 'No feedback yet.'}
                </Typography>
              )}
          </>
        ) : (
          <Box>
            <Typography variant="overline" color="text.secondary">Edit grade</Typography>
            {error && <Alert severity="error" sx={{ my: 1 }}>{error}</Alert>}
            <TextField
              label="Final score"
              type="number"
              value={score}
              onChange={(e) => setScore(e.target.value)}
              inputProps={{ min: 0, max: 100, step: 1 }}
              helperText="0–100"
              error={score !== '' && !scoreValid}
              sx={{ width: 160, mt: 1 }}
            />
            <TextField
              label="Feedback"
              fullWidth
              multiline
              minRows={8}
              margin="normal"
              value={feedback}
              onChange={(e) => setFeedback(e.target.value)}
              helperText='Students see this. Formatting: "### Heading", "- bullet", **bold**.'
            />
            <Box sx={{ display: 'flex', gap: 1 }}>
              <Button variant="contained" disabled={!scoreValid || saving} onClick={save}>
                {saving ? 'Saving…' : 'Save'}
              </Button>
              <Button color="inherit" onClick={() => setEditing(false)}>Cancel</Button>
            </Box>
          </Box>
        )}
      </AccordionDetails>
    </Accordion>
  );
}

export function SubmissionsDialog({ open, assignment, submissions, onClose, onGraded }) {
  const graded = submissions.filter((s) => s.review_status === 'ready' && s.score !== null);
  const average = graded.length
    ? (graded.reduce((sum, s) => sum + s.score, 0) / graded.length).toFixed(1).replace(/\.0$/, '')
    : null;

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md">
      <DialogTitle>
        {assignment?.title}
        <Typography variant="body2" color="text.secondary">
          {submissions.length} submission{submissions.length === 1 ? '' : 's'}
          {average !== null && ` · average ${average}`}
          {assignment && ` · ${dueInfo(assignment.due_date).text}`}
        </Typography>
      </DialogTitle>
      <DialogContent>
        {submissions.length === 0 ? (
          <Typography color="text.secondary">No submissions yet.</Typography>
        ) : (
          <Box>
            {submissions.map((s) => <SubmissionRow key={s.id} submission={s} onGraded={onGraded} />)}
          </Box>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Close</Button>
      </DialogActions>
    </Dialog>
  );
}

export function SubmitSolutionDialog({ assignment, open, value, onChange, onClose, onSubmit, submitting }) {
  return (
    <Dialog open={open} onClose={onClose} maxWidth="md">
      <DialogTitle>Submit: {assignment?.title}</DialogTitle>
      <DialogContent>
        {assignment?.prompt_text && (
          <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5, whiteSpace: 'pre-wrap' }}>
            {assignment.prompt_text}
          </Typography>
        )}
        {assignment && (
          <Typography variant="body2" sx={{ mb: 2, fontWeight: 500, color: dueInfo(assignment.due_date).color }}>
            {dueInfo(assignment.due_date).text}
          </Typography>
        )}
        {assignment?.my_submission && (
          <Alert severity="info" sx={{ mb: 2 }}>
            You already submitted this assignment. Submitting again replaces your previous answer and its score.
          </Alert>
        )}
        <TextField
          fullWidth
          multiline
          minRows={10}
          placeholder="Write your answer or paste your code here"
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
          Your answer is reviewed by AI against the assignment instructions. You'll get a score and feedback (takes a few seconds).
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

/** ISO date from the server → the "YYYY-MM-DDTHH:mm" local value a datetime-local input expects. */
export function toDateTimeInput(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/**
 * Assignment form, for creating or editing (`editing` = true).
 * Pass `courses` to show a course picker (only when creating).
 */
export function CreateAssignmentDialog({ open, value, onChange, onClose, onSubmit, courses, editing = false }) {
  const set = (field) => (e) => onChange({ ...value, [field]: e.target.value });
  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm">
      <DialogTitle>{editing ? 'Edit assignment' : 'New assignment'}</DialogTitle>
      <DialogContent>
        {courses && !editing && (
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
          helperText={editing ? 'Leave empty for no due date' : undefined}
        />
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} color="inherit">Cancel</Button>
        <Button variant="contained" disabled={!value.title?.trim()} onClick={onSubmit}>
          {editing ? 'Save changes' : 'Publish'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
