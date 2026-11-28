/**
 * Dialogs shared by the Assignments page and the course page.
 */
import { useEffect, useRef, useState } from 'react';
import {
  Dialog, DialogTitle, DialogContent, DialogActions, Button, TextField,
  Typography, Box, Table, TableHead, TableRow, TableCell, TableBody,
  FormControl, InputLabel, Select, MenuItem, Alert, Chip,
  Accordion, AccordionSummary, AccordionDetails,
} from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import AttachFileIcon from '@mui/icons-material/AttachFile';
import PictureAsPdfOutlinedIcon from '@mui/icons-material/PictureAsPdfOutlined';
import DescriptionOutlinedIcon from '@mui/icons-material/DescriptionOutlined';
import { ScoreChip } from './StatusChips';
import { dueInfo } from './AssignmentCard';
import FeedbackText from './FeedbackText';
import { gradeSubmission, downloadSubmissionFile, downloadAssignmentFile } from '../services/api';

const MAX_FILES = 10;
const MAX_FILE_MB = 20;
const ACCEPTED = '.pdf,.docx';

const fileIcon = (name) => (name.toLowerCase().endsWith('.pdf')
  ? <PictureAsPdfOutlinedIcon fontSize="small" />
  : <DescriptionOutlinedIcon fontSize="small" />);

const formatSize = (bytes) => (bytes < 1024 * 1024
  ? `${Math.max(1, Math.round(bytes / 1024))} KB`
  : `${(bytes / (1024 * 1024)).toFixed(1)} MB`);

/**
 * Files already saved on the server, as chips that download the file on click.
 * Pass `submissionId` (submission files) or `onDownload(file)` (any other files).
 * With `onRemove(file)` each chip gets an ✕.
 */
export function AttachedFiles({ submissionId, files, onDownload, onRemove, title = 'Attached files' }) {
  const [error, setError] = useState('');
  if (!files?.length) return null;
  const download = onDownload || ((f) => downloadSubmissionFile(submissionId, f));
  return (
    <Box sx={{ mb: 2 }}>
      {title && <Typography variant="overline" color="text.secondary">{title}</Typography>}
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mt: 0.5 }}>
        {files.map((f) => (
          <Chip
            key={f.id}
            icon={fileIcon(f.name)}
            label={`${f.name} · ${formatSize(f.size)}`}
            variant="outlined"
            onClick={() => Promise.resolve(download(f)).catch(() => setError('Could not download the file'))}
            onDelete={onRemove ? () => onRemove(f) : undefined}
            sx={{ maxWidth: '100%' }}
          />
        ))}
      </Box>
      {error && <Typography variant="caption" color="error.main">{error}</Typography>}
    </Box>
  );
}

/**
 * "Attach files" button + chips for files picked on this computer (not uploaded yet).
 * PDF / Word only, up to `max` files in total (`existing` = files already saved).
 */
export function FilePicker({ files, onChange, disabled, existing = 0, max = MAX_FILES }) {
  const [error, setError] = useState('');
  const input = useRef(null);
  const room = max - existing;

  const add = (e) => {
    const picked = Array.from(e.target.files || []);
    e.target.value = ''; // allow picking the same file again later
    setError('');
    const ok = [];
    for (const f of picked) {
      if (!/\.(pdf|docx)$/i.test(f.name)) setError(`"${f.name}" isn't a PDF or Word (.docx) file.`);
      else if (f.size > MAX_FILE_MB * 1024 * 1024) setError(`"${f.name}" is larger than ${MAX_FILE_MB} MB.`);
      else if (!files.some((x) => x.name === f.name && x.size === f.size)) ok.push(f);
    }
    const next = [...files, ...ok];
    if (next.length > room) setError(`You can attach up to ${max} files.`);
    onChange(next.slice(0, room));
  };

  return (
    <Box>
      <input ref={input} type="file" accept={ACCEPTED} multiple hidden onChange={add} />
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap' }}>
        <Button
          size="small"
          variant="outlined"
          startIcon={<AttachFileIcon />}
          onClick={() => input.current?.click()}
          disabled={disabled || files.length >= room}
        >
          Attach files
        </Button>
        <Typography variant="caption" color="text.secondary">
          PDF or Word (.docx), up to {max} files, {MAX_FILE_MB} MB each
        </Typography>
      </Box>
      {files.length > 0 && (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mt: 1.5 }}>
          {files.map((f) => (
            <Chip
              key={`${f.name}-${f.size}`}
              icon={fileIcon(f.name)}
              label={`${f.name} · ${formatSize(f.size)}`}
              onDelete={disabled ? undefined : () => onChange(files.filter((x) => x !== f))}
              sx={{ maxWidth: '100%' }}
            />
          ))}
        </Box>
      )}
      {error && <Typography variant="caption" color="error.main" sx={{ display: 'block', mt: 1 }}>{error}</Typography>}
      {files.some((f) => /\.docx$/i.test(f.name)) && (
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
          For Word files the AI reads the text only. Save as PDF if images or diagrams matter.
        </Typography>
      )}
    </Box>
  );
}

// ───────────────────────── Lecturer: submissions of one assignment ─────────────────────────

/**
 * Lecturer form to set the final score and edit the feedback of one submission.
 * Starts with the current values; calls onSaved(updatedSubmission) after saving.
 */
export function GradeEditor({ submission: s, onSaved, onCancel }) {
  const [score, setScore] = useState(s.score ?? '');
  const [feedback, setFeedback] = useState(s.llm_feedback || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const scoreValid = score !== '' && Number(score) >= 0 && Number(score) <= 100;

  const save = async () => {
    setSaving(true);
    setError('');
    try {
      const res = await gradeSubmission(s.id, { score, llm_feedback: feedback });
      onSaved(res.data);
    } catch (err) {
      setError(err.response?.data?.error || 'Could not save the grade');
    } finally {
      setSaving(false);
    }
  };

  return (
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
        <Button color="inherit" onClick={onCancel}>Cancel</Button>
      </Box>
    </Box>
  );
}

function SubmissionRow({ submission: s, onGraded }) {
  const [editing, setEditing] = useState(false);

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
              {s.files?.length > 0 && ` · ${s.files.length} file${s.files.length === 1 ? '' : 's'}`}
              {s.edited_by_lecturer && ' · Edited by you'}
            </Typography>
          </Box>
          <ScoreChip score={s.review_status === 'ready' ? s.score : null} />
        </Box>
      </AccordionSummary>

      <AccordionDetails sx={{ borderTop: '1px solid', borderColor: 'divider', pt: 2 }}>
        <AttachedFiles submissionId={s.id} files={s.files} />
        {s.code_content && (
          <>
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
          </>
        )}

        {!editing ? (
          <>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Typography variant="overline" color="text.secondary">
                {s.edited_by_lecturer ? 'Feedback (edited by you)' : 'AI feedback'}
              </Typography>
              <Button size="small" onClick={() => setEditing(true)}>Edit grade</Button>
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
          <GradeEditor
            submission={s}
            onSaved={(updated) => {
              onGraded(updated);
              setEditing(false);
            }}
            onCancel={() => setEditing(false)}
          />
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

/**
 * Submit an answer: type it in the box (as before), attach PDF/Word files, or both.
 * The chosen files are passed to onSubmit(files).
 */
export function SubmitSolutionDialog({ assignment, open, value, onChange, onClose, onSubmit, submitting }) {
  const [files, setFiles] = useState([]);

  // Start with no files every time the dialog opens
  useEffect(() => {
    if (open) setFiles([]);
  }, [open]);

  const canSubmit = !submitting && (value.trim() || files.length > 0);

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md">
      <DialogTitle>Submit: {assignment?.title}</DialogTitle>
      <DialogContent>
        {assignment?.prompt_text && (
          <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5, whiteSpace: 'pre-wrap' }}>
            {assignment.prompt_text}
          </Typography>
        )}
        {assignment?.files?.length > 0 && (
          <AttachedFiles
            title="Assignment files"
            files={assignment.files}
            onDownload={(f) => downloadAssignmentFile(assignment.id, f)}
          />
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
          minRows={8}
          placeholder="Write your answer or paste your code here"
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />

        {/* Attach files (optional) */}
        <Box sx={{ mt: 1.5 }}>
          <FilePicker files={files} onChange={setFiles} disabled={submitting} />
        </Box>

        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 2 }}>
          Your answer is reviewed by AI against the assignment instructions. You'll get a score and feedback
          (a few seconds; a bit longer with files).
        </Typography>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} color="inherit">Cancel</Button>
        <Button variant="contained" disabled={!canSubmit} onClick={() => onSubmit(files)}>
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
export function CreateAssignmentDialog({
  open, value, onChange, onClose, onSubmit, courses, editing = false, existingFiles = [], onRemoveExistingFile,
}) {
  const set = (field) => (e) => onChange({ ...value, [field]: e.target.value });
  const [files, setFiles] = useState([]); // new files picked on this computer

  // Start with no new files every time the dialog opens
  useEffect(() => {
    if (open) setFiles([]);
  }, [open]);

  const hasInstructions = value.prompt_text?.trim() || files.length > 0 || existingFiles.length > 0;
  const canSave = value.title?.trim() && hasInstructions;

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
          helperText="Write the instructions, attach them as a file, or both."
        />

        {/* Instruction files */}
        <Box sx={{ mt: 1 }}>
          <AttachedFiles
            title="Attached files"
            files={existingFiles}
            onDownload={(f) => downloadAssignmentFile(value.id, f)}
            onRemove={onRemoveExistingFile}
          />
          <FilePicker files={files} onChange={setFiles} existing={existingFiles.length} />
        </Box>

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
        <Button variant="contained" disabled={!canSave} onClick={() => onSubmit(files)}>
          {editing ? 'Save changes' : 'Publish'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
