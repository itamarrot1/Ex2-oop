/**
 * Lecturer attendance, organised by lecture:
 *   list of lectures → open a lecture → run a sound check-in and see every
 *   enrolled student's status (Present / Late / Absent) for that lecture.
 */
import { useState, useEffect, useCallback } from 'react';
import {
  Box, Card, CardActionArea, Typography, Button, TextField, Dialog, DialogTitle,
  DialogContent, DialogActions, Table, TableHead, TableRow, TableCell, TableBody,
  Select, MenuItem, Link, LinearProgress, ToggleButtonGroup, ToggleButton,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import VolumeUpIcon from '@mui/icons-material/VolumeUp';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import {
  getLectures, createLecture, updateLecture, getLectureRoster,
  startAttendanceSession, manualAttendance, getAttendanceSummary,
} from '../services/api';
import { playSoundToken } from '../services/soundAuth';
import { SectionTitle, EmptyState, Loading } from './ui';
import usePolling from '../hooks/usePolling';
import LectureSummaryPanel from './LectureSummaryPanel';

const monoSx = { fontFamily: 'ui-monospace, Consolas, monospace' };
const STATUS_COLORS = { present: 'success.main', late: 'warning.main', absent: 'error.main' };

/** "2026-11-23" → "Mon, 23 Nov 2026" (parsed as a local date, not UTC). */
export function formatLectureDate(isoDate, options = { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, options);
}

const todayIso = () => new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD in local time

function apiError(err, fallback) {
  const data = err.response?.data;
  return data?.non_field_errors?.[0] || data?.number?.[0] || data?.date?.[0] || data?.error || fallback;
}

// ───────────────────────── Create / edit dialog ─────────────────────────

function LectureDialog({ open, mode, initial, onClose, onSave }) {
  const [values, setValues] = useState(initial);
  useEffect(() => { if (open) setValues(initial); }, [open, initial]);

  const set = (field) => (e) => setValues({ ...values, [field]: e.target.value });
  const valid = Number(values.number) > 0 && values.date;

  return (
    <Dialog open={open} onClose={onClose} maxWidth="xs">
      <DialogTitle>{mode === 'create' ? 'New lecture' : `Edit lecture ${initial.number}`}</DialogTitle>
      <DialogContent>
        <Box sx={{ display: 'flex', gap: 1.5 }}>
          <TextField
            label="Number"
            type="number"
            margin="normal"
            required
            value={values.number}
            onChange={set('number')}
            inputProps={{ min: 1 }}
            sx={{ width: 120 }}
          />
          <TextField
            label="Date"
            type="date"
            margin="normal"
            required
            fullWidth
            InputLabelProps={{ shrink: true }}
            value={values.date}
            onChange={set('date')}
          />
        </Box>
        <TextField
          label="Topic (optional)"
          margin="normal"
          fullWidth
          value={values.topic}
          onChange={set('topic')}
          placeholder="e.g. Design patterns"
        />
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} color="inherit">Cancel</Button>
        <Button variant="contained" disabled={!valid} onClick={() => onSave(values)}>
          {mode === 'create' ? 'Create lecture' : 'Save'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

// ───────────────────────── One lecture ─────────────────────────

function LectureDetail({ lecture, onBack, onEdit, onChanged, showMsg }) {
  const [roster, setRoster] = useState(null);
  const [session, setSession] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [audioStatus, setAudioStatus] = useState('');

  const loadRoster = useCallback(() => getLectureRoster(lecture.id).then((r) => {
    setRoster(r.data);
    setSession(r.data.active_session);
  }), [lecture.id]);

  useEffect(() => { loadRoster(); }, [loadRoster]);

  // While a check-in is open, refresh every few seconds so students appear as they check in.
  usePolling(loadRoster, 3000, Boolean(session));

  const handleStartCheckIn = async () => {
    try {
      const res = await startAttendanceSession(lecture.id);
      setSession(res.data);
      setAudioStatus('');
    } catch (err) {
      showMsg(apiError(err, 'Failed to start check-in'), 'error');
    }
  };

  const handlePlaySound = async () => {
    if (!session) return;
    setIsPlaying(true);
    setAudioStatus('Playing sound…');
    try {
      await playSoundToken(session.sound_token, (prog) => {
        if (prog.completed) {
          setIsPlaying(false);
          setAudioStatus('Done. Play again if someone missed it.');
        } else {
          setAudioStatus(`Playing tone ${prog.index + 1} of ${prog.total}…`);
        }
      });
    } catch {
      setIsPlaying(false);
      setAudioStatus('');
      showMsg('Could not play sound', 'error');
    }
  };

  const handleStatusChange = async (studentId, status) => {
    try {
      await manualAttendance({ lecture_id: lecture.id, student_id: studentId, status });
      loadRoster();
    } catch (err) {
      showMsg(apiError(err, 'Could not update attendance'), 'error');
    }
  };

  if (!roster) return <Loading />;

  const students = roster.students;
  const count = (s) => students.filter((st) => (st.status || 'absent') === s).length;
  const expiresAt = session?.expires_at
    ? new Date(session.expires_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : null;

  return (
    <>
      <Link
        component="button"
        variant="body2"
        underline="hover"
        color="text.secondary"
        onClick={onBack}
        sx={{ display: 'inline-flex', alignItems: 'center', mb: 1 }}
      >
        <ChevronLeftIcon fontSize="small" sx={{ ml: -0.5 }} />
        All lectures
      </Link>

      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 2, mb: 3 }}>
        <Box>
          <Typography variant="h5" component="h2">
            Lecture {lecture.number}{lecture.topic && ` · ${lecture.topic}`}
          </Typography>
          <Typography variant="body2" color="text.secondary">{formatLectureDate(lecture.date)}</Typography>
        </Box>
        <Button size="small" color="inherit" onClick={onEdit} sx={{ color: 'text.secondary' }}>Edit</Button>
      </Box>

      {/* Check-in */}
      <Card sx={{ p: 3, mb: 4 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
          <Box sx={{ maxWidth: 480 }}>
            <Typography variant="h6">Sound check-in</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
              Play a short sound in class. Students' phones hear it and check them in to this lecture.
            </Typography>
          </Box>
          <Button variant={session ? 'outlined' : 'contained'} onClick={handleStartCheckIn}>
            {session ? 'New code' : 'Start check-in'}
          </Button>
        </Box>

        {session && (
          <Box
            sx={{
              mt: 3, p: 3, bgcolor: 'background.default', borderRadius: 2,
              display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 2,
            }}
          >
            <Box>
              <Typography variant="overline" color="text.secondary">Check-in code</Typography>
              <Typography sx={{ ...monoSx, fontSize: '2.25rem', fontWeight: 700, letterSpacing: 6, lineHeight: 1.2 }}>
                {session.sound_token}
              </Typography>
              {expiresAt && <Typography variant="caption" color="text.secondary">Valid until {expiresAt}</Typography>}
            </Box>
            <Button variant="contained" size="large" startIcon={<VolumeUpIcon />} disabled={isPlaying} onClick={handlePlaySound}>
              {isPlaying ? 'Playing…' : 'Play sound'}
            </Button>
          </Box>
        )}

        {audioStatus && (
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5 }}>{audioStatus}</Typography>
        )}
      </Card>

      {/* Roster */}
      <SectionTitle
        action={
          <Typography variant="body2" color="text.secondary">
            {count('present')} present · {count('late')} late · {count('absent')} absent
          </Typography>
        }
      >
        Students
      </SectionTitle>

      {students.length === 0 ? (
        <EmptyState title="No students in this course yet" description="Add students from the Students tab." />
      ) : (
        <Card>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>Name</TableCell>
                <TableCell>Status</TableCell>
                <TableCell align="right">Checked in</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {students.map((s) => {
                const status = s.status || 'absent';
                return (
                  <TableRow key={s.student_id} hover>
                    <TableCell sx={{ fontWeight: 500 }}>{s.student_name}</TableCell>
                    <TableCell>
                      <Select
                        size="small"
                        variant="standard"
                        disableUnderline
                        value={status}
                        onChange={(e) => handleStatusChange(s.student_id, e.target.value)}
                        sx={{ color: STATUS_COLORS[status], fontWeight: 500, fontSize: '0.875rem' }}
                      >
                        <MenuItem value="present">Present</MenuItem>
                        <MenuItem value="late">Late</MenuItem>
                        <MenuItem value="absent">Absent</MenuItem>
                      </Select>
                    </TableCell>
                    <TableCell align="right" sx={{ color: 'text.secondary' }}>
                      {s.checked_in_at && s.status !== 'absent'
                        ? `${new Date(s.checked_in_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} · ${s.signed_via === 'sound' ? 'Sound' : 'Manual'}`
                        : '—'}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </Card>
      )}

      {/* Summary */}
      <Box sx={{ mt: 5 }}>
        <SectionTitle>Lecture summary</SectionTitle>
        <Card sx={{ p: 3 }}>
          <LectureSummaryPanel lecture={lecture} isLecturer onChanged={onChanged} />
        </Card>
      </Box>
    </>
  );
}

// ───────────────────────── Semester overview (per student) ─────────────────────────

const rateColor = (rate) => (rate === null ? 'text.secondary' : rate < 70 ? 'error.main' : rate < 85 ? 'warning.main' : 'success.main');

function AttendanceOverview({ courseId }) {
  const [data, setData] = useState(null);

  useEffect(() => {
    getAttendanceSummary(courseId).then((r) => setData(r.data)).catch(() => setData({ students: [], lecture_count: 0 }));
  }, [courseId]);

  if (!data) return <Loading />;

  if (data.lecture_count === 0) {
    return <EmptyState title="No lectures yet" description="The overview fills in once lectures have taken place." />;
  }

  return (
    <>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        {data.lecture_count} lecture{data.lecture_count === 1 ? '' : 's'} so far
        {data.average_rate !== null && <> · class average <strong>{data.average_rate}%</strong></>}
        {' · '}Late counts as attended. Lowest attendance first.
      </Typography>

      {data.students.length === 0 ? (
        <EmptyState title="No students in this course yet" />
      ) : (
        <Card>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>Student</TableCell>
                <TableCell>Attendance</TableCell>
                <TableCell>Attended</TableCell>
                <TableCell>Late</TableCell>
                <TableCell>Missed lectures</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {data.students.map((s) => (
                <TableRow key={s.student_id} hover>
                  <TableCell sx={{ fontWeight: 500 }}>{s.student_name}</TableCell>
                  <TableCell sx={{ minWidth: 140 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <LinearProgress
                        variant="determinate"
                        value={s.rate ?? 0}
                        sx={{
                          flexGrow: 1, height: 6, borderRadius: 3, bgcolor: 'background.default',
                          '& .MuiLinearProgress-bar': { bgcolor: rateColor(s.rate) },
                        }}
                      />
                      <Typography variant="body2" sx={{ color: rateColor(s.rate), fontWeight: 600, minWidth: 40 }}>
                        {s.rate}%
                      </Typography>
                    </Box>
                  </TableCell>
                  <TableCell>{s.attended} / {data.lecture_count}</TableCell>
                  <TableCell sx={{ color: 'text.secondary' }}>{s.late || '—'}</TableCell>
                  <TableCell sx={{ color: 'text.secondary' }}>
                    {s.missed.length ? s.missed.join(', ') : '—'}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
    </>
  );
}

// ───────────────────────── Lecture list ─────────────────────────

export default function LecturerAttendance({ course, showMsg }) {
  const [lectures, setLectures] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  const [view, setView] = useState('lectures'); // 'lectures' | 'students'
  const [dialog, setDialog] = useState({ open: false, mode: 'create', initial: { number: 1, date: '', topic: '' } });

  const loadLectures = useCallback(
    () => getLectures(course.id).then((r) => setLectures(r.data)),
    [course.id],
  );
  useEffect(() => { loadLectures(); }, [loadLectures]);

  if (!lectures) return <Loading />;

  const selected = lectures.find((l) => l.id === selectedId);
  const nextNumber = lectures.reduce((max, l) => Math.max(max, l.number), 0) + 1;

  const openCreate = () => setDialog({
    open: true, mode: 'create', initial: { number: nextNumber, date: todayIso(), topic: '' },
  });
  const openEdit = (lecture) => setDialog({
    open: true, mode: 'edit', initial: { id: lecture.id, number: lecture.number, date: lecture.date, topic: lecture.topic },
  });
  const closeDialog = () => setDialog((d) => ({ ...d, open: false }));

  const handleSave = async (values) => {
    const payload = { number: Number(values.number), date: values.date, topic: values.topic.trim() };
    try {
      if (dialog.mode === 'create') {
        const res = await createLecture({ ...payload, course: course.id });
        showMsg(`Lecture ${res.data.number} created`, 'success');
        setSelectedId(res.data.id); // go straight to the new lecture
      } else {
        await updateLecture(dialog.initial.id, payload);
        showMsg('Lecture updated', 'success');
      }
      closeDialog();
      loadLectures();
    } catch (err) {
      showMsg(apiError(err, 'Could not save lecture'), 'error');
    }
  };

  const dialogEl = (
    <LectureDialog
      open={dialog.open}
      mode={dialog.mode}
      initial={dialog.initial}
      onClose={closeDialog}
      onSave={handleSave}
    />
  );

  if (selected) {
    return (
      <>
        <LectureDetail
          key={selected.id}
          lecture={selected}
          onBack={() => { setSelectedId(null); loadLectures(); }}
          onEdit={() => openEdit(selected)}
          onChanged={loadLectures}
          showMsg={showMsg}
        />
        {dialogEl}
      </>
    );
  }

  const viewToggle = (
    <ToggleButtonGroup
      value={view}
      exclusive
      size="small"
      onChange={(e, v) => v && setView(v)}
      sx={{ mb: 3 }}
    >
      <ToggleButton value="lectures" sx={{ px: 2, textTransform: 'none' }}>Lectures</ToggleButton>
      <ToggleButton value="students" sx={{ px: 2, textTransform: 'none' }}>Students overview</ToggleButton>
    </ToggleButtonGroup>
  );

  if (view === 'students') {
    return (
      <>
        {viewToggle}
        <AttendanceOverview courseId={course.id} />
      </>
    );
  }

  return (
    <>
      {viewToggle}
      <SectionTitle
        action={
          <Button variant="contained" size="small" startIcon={<AddIcon />} onClick={openCreate}>
            New lecture
          </Button>
        }
      >
        Lectures
      </SectionTitle>

      {lectures.length === 0 ? (
        <EmptyState
          title="No lectures yet"
          description="Create a lecture first, then take attendance for it."
          action={<Button variant="contained" onClick={openCreate}>Create first lecture</Button>}
        />
      ) : (
        <Card>
          {lectures.map((l, idx) => (
            <CardActionArea
              key={l.id}
              onClick={() => setSelectedId(l.id)}
              sx={{
                px: 2.5,
                py: 2,
                display: 'flex',
                justifyContent: 'space-between',
                gap: 2,
                borderTop: idx > 0 ? '1px solid' : 'none',
                borderColor: 'divider',
              }}
            >
              <Box sx={{ minWidth: 0 }}>
                <Typography variant="subtitle1" noWrap>
                  Lecture {l.number}{l.topic && ` · ${l.topic}`}
                </Typography>
                <Typography variant="body2" color="text.secondary">{formatLectureDate(l.date)}</Typography>
              </Box>
              <Typography variant="body2" color="text.secondary" sx={{ flexShrink: 0 }}>
                {l.attended_count} / {l.student_count} attended
              </Typography>
            </CardActionArea>
          ))}
        </Card>
      )}

      {dialogEl}
    </>
  );
}
