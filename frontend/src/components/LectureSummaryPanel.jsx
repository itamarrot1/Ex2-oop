/**
 * The AI summary of one lecture.
 *
 * Lecturer: upload the lecture's audio recording → "Processing…" → summary.
 *           Can replace the recording (creates a new version) or delete a summary.
 * Student:  sees the summary once it's ready.
 *
 * While a summary is processing, the panel re-checks every few seconds,
 * so it appears on its own when Gemini finishes.
 */
import { useEffect, useRef, useState } from 'react';
import {
  Box, Button, Typography, LinearProgress, Alert, Dialog, DialogTitle, DialogContent,
  DialogActions, Link, Divider,
} from '@mui/material';
import UploadFileIcon from '@mui/icons-material/UploadFile';
import { getLecture, uploadLectureRecording, deleteSummary } from '../services/api';
import usePolling from '../hooks/usePolling';
import FeedbackText from './FeedbackText';

const ACCEPT = '.m4a,.mp3,.wav,.aac,.ogg,.flac,audio/*';

const formatWhen = (iso) => new Date(iso).toLocaleString([], {
  day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
});

export default function LectureSummaryPanel({ lecture, isLecturer, onChanged }) {
  const [summaries, setSummaries] = useState(lecture.summaries || []);
  const [uploadPct, setUploadPct] = useState(null); // null = not uploading
  const [error, setError] = useState('');
  const [toDelete, setToDelete] = useState(null);
  const [showOlder, setShowOlder] = useState(false);
  const fileInput = useRef(null);

  // Keep in sync when the parent reloads the lecture
  useEffect(() => { setSummaries(lecture.summaries || []); }, [lecture.summaries]);

  const current = summaries[0];
  const older = summaries.slice(1);

  const refresh = () => getLecture(lecture.id)
    .then((r) => {
      const fresh = r.data.summaries || [];
      const finished = current?.status === 'processing' && fresh[0]?.status !== 'processing';
      setSummaries(fresh);
      if (finished) onChanged?.();
    })
    .catch(() => {});
  usePolling(refresh, 5000, current?.status === 'processing');

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // allow choosing the same file again
    if (!file) return;
    setError('');
    setUploadPct(0);
    try {
      const res = await uploadLectureRecording(lecture.id, file, setUploadPct);
      setSummaries((prev) => [res.data, ...prev]);
      onChanged?.();
    } catch (err) {
      setError(err.response?.data?.error || 'Upload failed. Please try again.');
    } finally {
      setUploadPct(null);
    }
  };

  const handleDelete = async () => {
    const summary = toDelete;
    setToDelete(null);
    try {
      await deleteSummary(summary.id);
      setSummaries((prev) => prev.filter((s) => s.id !== summary.id));
      onChanged?.();
    } catch (err) {
      setError(err.response?.data?.detail || 'Could not delete the summary.');
    }
  };

  const uploadButton = (label, variant = 'outlined') => (
    <Button
      variant={variant}
      size="small"
      startIcon={<UploadFileIcon />}
      disabled={uploadPct !== null || current?.status === 'processing'}
      onClick={() => fileInput.current?.click()}
    >
      {label}
    </Button>
  );

  return (
    <Box>
      <input ref={fileInput} type="file" accept={ACCEPT} hidden onChange={handleFile} />

      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>{error}</Alert>}

      {/* Uploading */}
      {uploadPct !== null && (
        <Box sx={{ mb: 2 }}>
          <LinearProgress variant="determinate" value={uploadPct} sx={{ height: 6, borderRadius: 3 }} />
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>Uploading recording… {uploadPct}%</Typography>
        </Box>
      )}

      {/* Nothing yet */}
      {!current && uploadPct === null && (
        isLecturer ? (
          <Box>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2, maxWidth: 560 }}>
              Upload the lecture's audio recording (for example Zoom's "Audio only" download, .m4a or .mp3).
              AI listens to it and writes an English summary of the main topics.
            </Typography>
            {uploadButton('Upload recording', 'contained')}
          </Box>
        ) : (
          <Typography variant="body2" color="text.secondary">No summary for this lecture yet.</Typography>
        )
      )}

      {/* Processing */}
      {current?.status === 'processing' && (
        <Box>
          <LinearProgress sx={{ height: 6, borderRadius: 3 }} />
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
            Creating the summary from {current.source_name || 'the recording'}… A long lecture can take a few minutes.
            You can leave this page; it will be here when it's ready.
          </Typography>
        </Box>
      )}

      {/* Failed */}
      {current?.status === 'failed' && (
        <Box>
          <Alert severity="error" sx={{ mb: 2 }}>
            The summary couldn't be created. {current.error}
          </Alert>
          {isLecturer && (
            <Box sx={{ display: 'flex', gap: 1 }}>
              {uploadButton('Try again', 'contained')}
              <Button size="small" color="inherit" onClick={() => setToDelete(current)} sx={{ color: 'text.secondary' }}>
                Dismiss
              </Button>
            </Box>
          )}
        </Box>
      )}

      {/* Ready */}
      {current?.status === 'ready' && (
        <Box>
          <FeedbackText text={current.ai_summary} />
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1, mt: 2 }}>
            <Typography variant="caption" color="text.secondary">
              {current.source_name ? `From ${current.source_name} · ` : ''}{formatWhen(current.created_at)}
            </Typography>
            {isLecturer && (
              <Box sx={{ display: 'flex', gap: 1 }}>
                {uploadButton('Replace recording')}
                <Button size="small" color="error" onClick={() => setToDelete(current)}>Delete</Button>
              </Box>
            )}
          </Box>
        </Box>
      )}

      {/* Earlier versions */}
      {older.length > 0 && (
        <Box sx={{ mt: 2 }}>
          <Link component="button" variant="body2" underline="hover" onClick={() => setShowOlder((v) => !v)}>
            {showOlder ? 'Hide' : 'Show'} earlier versions ({older.length})
          </Link>
          {showOlder && older.map((s) => (
            <Box key={s.id} sx={{ mt: 2 }}>
              <Divider sx={{ mb: 2 }} />
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                <Typography variant="caption" color="text.secondary">
                  {formatWhen(s.created_at)}{s.status !== 'ready' ? ` · ${s.status}` : ''}
                </Typography>
                {isLecturer && (
                  <Button size="small" color="error" onClick={() => setToDelete(s)}>Delete</Button>
                )}
              </Box>
              {s.status === 'ready'
                ? <FeedbackText text={s.ai_summary} />
                : <Typography variant="body2" color="text.secondary">{s.error}</Typography>}
            </Box>
          ))}
        </Box>
      )}

      <Dialog open={Boolean(toDelete)} onClose={() => setToDelete(null)} maxWidth="xs">
        <DialogTitle>Delete this summary?</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary">
            The summary will be permanently deleted. Students will no longer see it.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setToDelete(null)} color="inherit">Cancel</Button>
          <Button variant="contained" color="error" onClick={handleDelete}>Delete</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
