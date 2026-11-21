import { useState, useEffect, useRef } from 'react';
import { useParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  getCourses, getCourseStudents, enrollStudent,
  getAttendance, startAttendanceSession, signAttendanceSound, manualAttendance,
  downloadAttendanceCSV,
  getAssignments, createAssignment,
  getSubmissions, createSubmission, compareSubmissions,
  getPolls, createPoll, respondToPoll,
  getComments, createComment,
  getSummaries, generateSummary,
} from '../services/api';
import { playSoundToken, startListeningForSound } from '../services/soundAuth';
import {
  Typography, Box, Tabs, Tab, Grid, Card, Button, TextField, LinearProgress,
  Table, TableHead, TableRow, TableCell, TableBody, Dialog, DialogTitle, DialogContent,
  DialogActions, FormControl, InputLabel, Select, MenuItem, Switch, FormControlLabel,
  Divider, Link,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import VolumeUpIcon from '@mui/icons-material/VolumeUp';
import MicIcon from '@mui/icons-material/Mic';
import StopIcon from '@mui/icons-material/Stop';
import DownloadIcon from '@mui/icons-material/Download';
import { PageHeader, SectionTitle, EmptyState, Loading, Toast } from '../components/ui';
import { ScoreChip } from '../components/StatusChips';
import FeedbackText from '../components/FeedbackText';
import AttendanceTable from '../components/AttendanceTable';
import AssignmentCard from '../components/AssignmentCard';
import {
  SubmitSolutionDialog, ComparisonDialog, CreateAssignmentDialog,
} from '../components/AssignmentDialogs';
import PollCard, { CreatePollDialog } from '../components/PollCard';

const monoSx = { fontFamily: 'ui-monospace, Consolas, monospace' };

export default function CourseDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const isLecturer = user?.role === 'lecturer';

  const [course, setCourse] = useState(null);
  const [tab, setTab] = useState(0);
  const [msg, setMsg] = useState({ text: '', type: 'info' });

  // Attendance state
  const [attendance, setAttendance] = useState([]);
  const [session, setSession] = useState(null);
  const [soundToken, setSoundToken] = useState('');
  const [manualData, setManualData] = useState({ student_id: '', status: 'present' });
  const [students, setStudents] = useState([]);
  const [showManualBox, setShowManualBox] = useState(false);

  // Audio state
  const [isPlayingSound, setIsPlayingSound] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [audioStatus, setAudioStatus] = useState('');
  const [spectrumData, setSpectrumData] = useState({ freq: 0, energy: 0 });
  const audioListenerRef = useRef(null);

  // Assignments & submissions state
  const [assignments, setAssignments] = useState([]);
  const [newAssignment, setNewAssignment] = useState({ title: '', prompt_text: '', due_date: '' });
  const [openAssignDialog, setOpenAssignDialog] = useState(false);
  const [selectedAssignment, setSelectedAssignment] = useState(null);
  const [submissions, setSubmissions] = useState([]);
  const [submissionText, setSubmissionText] = useState('');
  const [comparison, setComparison] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [openSubmitModal, setOpenSubmitModal] = useState(false);
  const [openSubmissionsModal, setOpenSubmissionsModal] = useState(false);

  // Polls state
  const [polls, setPolls] = useState([]);
  const [newPoll, setNewPoll] = useState({ question: '', options: ['', ''] });
  const [openPollDialog, setOpenPollDialog] = useState(false);

  // Summaries state
  const [summaries, setSummaries] = useState([]);
  const [newSummary, setNewSummary] = useState({ topic: '', notes: '' });
  const [openSummaryDialog, setOpenSummaryDialog] = useState(false);
  const [isGeneratingSummary, setIsGeneratingSummary] = useState(false);

  // Comments state
  const [comments, setComments] = useState([]);
  const [newComment, setNewComment] = useState('');
  const [isAnonymous, setIsAnonymous] = useState(false);

  // Enroll state
  const [enrollUsername, setEnrollUsername] = useState('');

  useEffect(() => {
    getCourses().then((res) => {
      const c = res.data.find((item) => item.id === parseInt(id));
      setCourse(c);
    });
  }, [id]);

  useEffect(() => {
    if (!course) return;
    loadTabData(tab);
    return () => {
      if (audioListenerRef.current) {
        audioListenerRef.current.stop();
      }
    };
  }, [course, tab]);

  const loadTabData = (t) => {
    const courseId = parseInt(id);
    switch (t) {
      case 0: // Attendance
        getAttendance(courseId).then((r) => setAttendance(r.data));
        if (isLecturer) getCourseStudents(courseId).then((r) => setStudents(r.data));
        break;
      case 1: // Assignments
        getAssignments(courseId).then((r) => setAssignments(r.data));
        break;
      case 2: // Polls
        getPolls(courseId).then((r) => setPolls(r.data));
        break;
      case 3: // Lecture Summaries
        getSummaries(courseId).then((r) => setSummaries(r.data));
        break;
      case 4: // Discussion
        getComments(courseId).then((r) => setComments(r.data));
        break;
      case 5: // Students
        if (isLecturer) getCourseStudents(courseId).then((r) => setStudents(r.data));
        break;
      default:
        break;
    }
  };

  const showMsg = (text, type = 'info') => {
    setMsg({ text, type });
    setTimeout(() => setMsg({ text: '', type: 'info' }), 4000);
  };

  // ── Attendance Handlers ──
  const handleStartSession = async () => {
    try {
      const res = await startAttendanceSession(parseInt(id));
      setSession(res.data);
      setAudioStatus('');
      showMsg('Check-in started', 'success');
    } catch (err) {
      showMsg('Failed to start check-in', 'error');
    }
  };

  const handlePlaySound = async () => {
    if (!session?.sound_token) {
      showMsg('Start a check-in first', 'warning');
      return;
    }
    setIsPlayingSound(true);
    setAudioStatus('Playing sound…');
    try {
      await playSoundToken(session.sound_token, (prog) => {
        if (prog.completed) {
          setIsPlayingSound(false);
          setAudioStatus('Done. Play again if someone missed it.');
        } else {
          setAudioStatus(`Playing tone ${prog.index + 1} of ${prog.total}…`);
        }
      });
    } catch (err) {
      setIsPlayingSound(false);
      setAudioStatus('');
      showMsg('Could not play sound', 'error');
    }
  };

  const handleStartListening = async () => {
    setIsListening(true);
    setAudioStatus('Listening…');
    try {
      const listener = await startListeningForSound({
        onTokenDetected: async (detectedToken) => {
          setIsListening(false);
          setAudioStatus(`Code ${detectedToken} received. Checking you in…`);
          try {
            const res = await signAttendanceSound(detectedToken);
            setAudioStatus('');
            showMsg(res.data.message || 'You are checked in', 'success');
            getAttendance(parseInt(id)).then((r) => setAttendance(r.data));
          } catch (err) {
            // A code that was misheard looks to the server like a wrong code.
            setAudioStatus(`Heard "${detectedToken}", but it doesn't match the lecturer's code.`);
            setShowManualBox(true);
            showMsg(
              err.response?.status === 400
                ? "Didn't catch the code clearly. Listen again or type it in."
                : err.response?.data?.error || 'Check-in failed',
              'warning',
            );
          }
        },
        onSpectrumUpdate: (spec) => setSpectrumData(spec),
        onStatusChange: (statusText) => setAudioStatus(statusText),
      });
      audioListenerRef.current = listener;
    } catch (err) {
      setIsListening(false);
      setAudioStatus('');
      setShowManualBox(true);
      showMsg('Microphone not available. Enter the code instead.', 'error');
    }
  };

  const handleStopListening = () => {
    if (audioListenerRef.current) {
      audioListenerRef.current.stop();
      audioListenerRef.current = null;
    }
    setIsListening(false);
    setAudioStatus('');
  };

  const handleSoundSignManual = async () => {
    if (!soundToken.trim()) return;
    try {
      const res = await signAttendanceSound(soundToken.trim().toUpperCase());
      showMsg(res.data.message || 'You are checked in', 'success');
      setSoundToken('');
      getAttendance(parseInt(id)).then((r) => setAttendance(r.data));
    } catch (err) {
      showMsg(err.response?.data?.error || err.response?.data?.message || 'Check-in failed', 'error');
    }
  };

  const handleManualAttendance = async () => {
    if (!manualData.student_id) return;
    try {
      await manualAttendance({
        course_id: parseInt(id),
        student_id: manualData.student_id,
        status: manualData.status,
      });
      showMsg('Attendance saved', 'success');
      setShowManualBox(false);
      getAttendance(parseInt(id)).then((r) => setAttendance(r.data));
    } catch (err) {
      showMsg(err.response?.data?.error || 'Failed', 'error');
    }
  };

  // ── Assignment Handlers ──
  const handleCreateAssignment = async () => {
    try {
      await createAssignment({
        course: parseInt(id),
        title: newAssignment.title,
        prompt_text: newAssignment.prompt_text,
        due_date: newAssignment.due_date || null,
      });
      setOpenAssignDialog(false);
      setNewAssignment({ title: '', prompt_text: '', due_date: '' });
      loadTabData(1);
      showMsg('Assignment published', 'success');
    } catch (err) {
      showMsg('Failed to create assignment', 'error');
    }
  };

  const handleSubmitSolution = async () => {
    if (!submissionText.trim() || !selectedAssignment) return;
    setIsSubmitting(true);
    try {
      await createSubmission({
        assignment: selectedAssignment.id,
        code_content: submissionText,
      });
      showMsg('Submitted. Your feedback is ready in Submissions.', 'success');
      setOpenSubmitModal(false);
      setSubmissionText('');
      loadTabData(1);
    } catch (err) {
      showMsg(err.response?.data?.detail || err.response?.data?.error || 'Submission failed', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleInspectSubmissions = async (assign) => {
    setSelectedAssignment(assign);
    try {
      const res = await getSubmissions(assign.id);
      setSubmissions(res.data);
      setOpenSubmissionsModal(true);
    } catch (err) {
      console.error(err);
    }
  };

  const handleCompare = async (assignmentId) => {
    try {
      const res = await compareSubmissions(assignmentId);
      setComparison(res.data);
    } catch (err) {
      showMsg(err.response?.data?.error || 'Submit your code first to see the class comparison', 'warning');
    }
  };

  // ── Poll Handlers ──
  const handleCreatePoll = async () => {
    const cleanOpts = newPoll.options.filter((o) => o.trim());
    if (!newPoll.question.trim() || cleanOpts.length < 2) {
      showMsg('Provide a question and at least 2 options', 'warning');
      return;
    }
    try {
      await createPoll({
        course: parseInt(id),
        question: newPoll.question,
        options: cleanOpts,
      });
      setOpenPollDialog(false);
      setNewPoll({ question: '', options: ['', ''] });
      loadTabData(2);
      showMsg('Poll started', 'success');
    } catch (err) {
      showMsg('Failed to create poll', 'error');
    }
  };

  const handleVote = async (pollId, optIdx) => {
    try {
      await respondToPoll(pollId, optIdx);
      showMsg('Vote recorded', 'success');
      loadTabData(2);
    } catch (err) {
      showMsg(err.response?.data?.error || 'Vote failed', 'error');
    }
  };

  // ── Summary Handlers ──
  const handleGenerateSummary = async () => {
    if (!newSummary.notes.trim()) return;
    setIsGeneratingSummary(true);
    try {
      await generateSummary({
        course_id: parseInt(id),
        topic: newSummary.topic || 'Classroom Lecture',
        notes: newSummary.notes,
      });
      showMsg('Summary created', 'success');
      setOpenSummaryDialog(false);
      setNewSummary({ topic: '', notes: '' });
      loadTabData(3);
    } catch (err) {
      showMsg('Summary generation failed', 'error');
    } finally {
      setIsGeneratingSummary(false);
    }
  };

  // ── Comment Handlers ──
  const handleAddComment = async () => {
    if (!newComment.trim()) return;
    try {
      await createComment({
        course: parseInt(id),
        text: newComment,
        is_anonymous: isAnonymous,
      });
      setNewComment('');
      loadTabData(4);
      showMsg('Posted', 'success');
    } catch (err) {
      showMsg('Failed to post comment', 'error');
    }
  };

  // ── Enroll Student (Lecturer) ──
  const handleEnrollStudent = async () => {
    if (!enrollUsername.trim()) return;
    try {
      await enrollStudent(parseInt(id), { username: enrollUsername.trim() });
      showMsg(`${enrollUsername} added to the course`, 'success');
      setEnrollUsername('');
      getCourseStudents(parseInt(id)).then((r) => setStudents(r.data));
    } catch (err) {
      showMsg(err.response?.data?.error || 'Failed to enroll', 'error');
    }
  };

  if (!course) return <Loading />;

  const studentCount = students.length || course.student_count || 0;
  const expiresAt = session?.expires_at
    ? new Date(session.expires_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : null;

  return (
    <>
      <PageHeader
        backTo="/courses"
        backLabel="Courses"
        title={course.name}
        subtitle={`${course.code} · ${isLecturer ? `${studentCount} students` : course.lecturer_name}`}
        action={isLecturer && (
          <Button
            variant="outlined"
            startIcon={<DownloadIcon />}
            onClick={() => downloadAttendanceCSV(course.id, course.code)}
          >
            Export attendance
          </Button>
        )}
      />

      <Tabs
        value={tab}
        onChange={(e, v) => setTab(v)}
        variant="scrollable"
        scrollButtons="auto"
        allowScrollButtonsMobile
        sx={{ mb: 3, borderBottom: '1px solid', borderColor: 'divider' }}
      >
        <Tab label="Attendance" />
        <Tab label="Assignments" />
        <Tab label="Polls" />
        <Tab label="Summaries" />
        <Tab label="Discussion" />
        {isLecturer && <Tab label="Students" />}
      </Tabs>

      {/* ───────────── Attendance ───────────── */}
      {tab === 0 && (
        <>
          {isLecturer ? (
            <Card sx={{ p: 3, mb: 4 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 2, flexWrap: 'wrap' }}>
                <Box sx={{ maxWidth: 480 }}>
                  <Typography variant="h6">Sound check-in</Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                    Play a short sound in class. Students' phones hear it and check them in automatically.
                  </Typography>
                </Box>
                <Box sx={{ display: 'flex', gap: 1 }}>
                  <Button color="inherit" onClick={() => setShowManualBox(!showManualBox)} sx={{ color: 'text.secondary' }}>
                    {showManualBox ? 'Close' : 'Mark manually'}
                  </Button>
                  <Button variant={session ? 'outlined' : 'contained'} onClick={handleStartSession}>
                    {session ? 'New code' : 'Start check-in'}
                  </Button>
                </Box>
              </Box>

              {session && (
                <Box
                  sx={{
                    mt: 3,
                    p: 3,
                    bgcolor: 'background.default',
                    borderRadius: 2,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: 2,
                  }}
                >
                  <Box>
                    <Typography variant="overline" color="text.secondary">Check-in code</Typography>
                    <Typography sx={{ ...monoSx, fontSize: '2.25rem', fontWeight: 700, letterSpacing: 6, lineHeight: 1.2 }}>
                      {session.sound_token}
                    </Typography>
                    {expiresAt && (
                      <Typography variant="caption" color="text.secondary">Valid until {expiresAt}</Typography>
                    )}
                  </Box>
                  <Button
                    variant="contained"
                    size="large"
                    startIcon={<VolumeUpIcon />}
                    disabled={isPlayingSound}
                    onClick={handlePlaySound}
                  >
                    {isPlayingSound ? 'Playing…' : 'Play sound'}
                  </Button>
                </Box>
              )}

              {audioStatus && (
                <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5 }}>{audioStatus}</Typography>
              )}

              {showManualBox && (
                <Box sx={{ mt: 3, pt: 3, borderTop: '1px solid', borderColor: 'divider', display: 'flex', gap: 1.5, flexWrap: 'wrap' }}>
                  <FormControl sx={{ minWidth: 220 }}>
                    <InputLabel>Student</InputLabel>
                    <Select
                      value={manualData.student_id}
                      label="Student"
                      onChange={(e) => setManualData({ ...manualData, student_id: e.target.value })}
                    >
                      {students.map((s) => (
                        <MenuItem key={s.student} value={s.student}>{s.student_name}</MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                  <FormControl sx={{ minWidth: 140 }}>
                    <InputLabel>Status</InputLabel>
                    <Select
                      value={manualData.status}
                      label="Status"
                      onChange={(e) => setManualData({ ...manualData, status: e.target.value })}
                    >
                      <MenuItem value="present">Present</MenuItem>
                      <MenuItem value="late">Late</MenuItem>
                      <MenuItem value="absent">Absent</MenuItem>
                    </Select>
                  </FormControl>
                  <Button variant="contained" disabled={!manualData.student_id} onClick={handleManualAttendance}>
                    Save
                  </Button>
                </Box>
              )}
            </Card>
          ) : (
            <Card sx={{ p: { xs: 3, sm: 4 }, mb: 4, textAlign: 'center' }}>
              <Typography variant="h6">Check in</Typography>
              <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 420, mx: 'auto', mt: 0.5, mb: 3 }}>
                When your lecturer plays the sound, tap Listen and keep your phone nearby.
              </Typography>

              {!isListening ? (
                <Button variant="contained" size="large" startIcon={<MicIcon />} onClick={handleStartListening} sx={{ px: 4 }}>
                  Listen
                </Button>
              ) : (
                <Button variant="outlined" color="error" size="large" startIcon={<StopIcon />} onClick={handleStopListening} sx={{ px: 4 }}>
                  Stop
                </Button>
              )}

              {isListening && (
                <Box sx={{ maxWidth: 320, mx: 'auto', mt: 3 }}>
                  <LinearProgress
                    variant="determinate"
                    value={Math.min(100, (spectrumData.energy / 255) * 100)}
                    sx={{ height: 6, borderRadius: 3 }}
                  />
                  <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                    {audioStatus || 'Listening…'}
                  </Typography>
                </Box>
              )}

              {!isListening && audioStatus && (
                <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>{audioStatus}</Typography>
              )}

              <Box sx={{ mt: 3 }}>
                {!showManualBox ? (
                  <Link component="button" variant="body2" underline="hover" onClick={() => setShowManualBox(true)}>
                    Enter the code instead
                  </Link>
                ) : (
                  <Box sx={{ display: 'flex', gap: 1, justifyContent: 'center' }}>
                    <TextField
                      placeholder="Code"
                      value={soundToken}
                      onChange={(e) => setSoundToken(e.target.value.toUpperCase())}
                      inputProps={{ maxLength: 10, style: { ...monoSx, textAlign: 'center', fontWeight: 600, letterSpacing: 2 } }}
                      sx={{ width: 160 }}
                    />
                    <Button variant="outlined" disabled={!soundToken.trim()} onClick={handleSoundSignManual}>
                      Check in
                    </Button>
                  </Box>
                )}
              </Box>
            </Card>
          )}

          <SectionTitle>{isLecturer ? 'Attendance log' : 'Your attendance'}</SectionTitle>
          <AttendanceTable records={attendance} showStudent={isLecturer} />
        </>
      )}

      {/* ───────────── Assignments ───────────── */}
      {tab === 1 && (
        <>
          <SectionTitle
            action={isLecturer && (
              <Button variant="contained" size="small" startIcon={<AddIcon />} onClick={() => setOpenAssignDialog(true)}>
                New assignment
              </Button>
            )}
          >
            Assignments
          </SectionTitle>

          {assignments.length === 0 ? (
            <EmptyState title="No assignments yet" />
          ) : (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              {assignments.map((a) => (
                <AssignmentCard
                  key={a.id}
                  assignment={a}
                  isLecturer={isLecturer}
                  onSubmit={(assignment) => {
                    setSelectedAssignment(assignment);
                    setOpenSubmitModal(true);
                  }}
                  onInspect={handleInspectSubmissions}
                  onCompare={handleCompare}
                />
              ))}
            </Box>
          )}

          <SubmitSolutionDialog
            open={openSubmitModal}
            assignment={selectedAssignment}
            value={submissionText}
            onChange={setSubmissionText}
            onClose={() => setOpenSubmitModal(false)}
            onSubmit={handleSubmitSolution}
            submitting={isSubmitting}
          />

          {/* Lecturer: all submissions for one assignment */}
          <Dialog open={openSubmissionsModal} onClose={() => setOpenSubmissionsModal(false)} maxWidth="md">
            <DialogTitle>{selectedAssignment?.title}</DialogTitle>
            <DialogContent>
              {submissions.length === 0 ? (
                <Typography color="text.secondary">No submissions yet.</Typography>
              ) : (
                submissions.map((s, idx) => (
                  <Box key={s.id}>
                    {idx > 0 && <Divider sx={{ my: 3 }} />}
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
                      <Typography variant="subtitle1">{s.student_name}</Typography>
                      <ScoreChip score={s.score} />
                    </Box>
                    <Box
                      component="pre"
                      sx={{
                        ...monoSx,
                        m: 0,
                        mb: 2,
                        p: 2,
                        bgcolor: 'background.default',
                        border: '1px solid',
                        borderColor: 'divider',
                        borderRadius: 2,
                        fontSize: '0.8125rem',
                        overflow: 'auto',
                        maxHeight: 200,
                      }}
                    >
                      {s.code_content}
                    </Box>
                    <FeedbackText text={s.llm_feedback} />
                  </Box>
                ))
              )}
            </DialogContent>
            <DialogActions>
              <Button onClick={() => setOpenSubmissionsModal(false)}>Close</Button>
            </DialogActions>
          </Dialog>

          <ComparisonDialog comparison={comparison} onClose={() => setComparison(null)} />

          <CreateAssignmentDialog
            open={openAssignDialog}
            value={newAssignment}
            onChange={setNewAssignment}
            onClose={() => setOpenAssignDialog(false)}
            onSubmit={handleCreateAssignment}
          />
        </>
      )}

      {/* ───────────── Polls ───────────── */}
      {tab === 2 && (
        <>
          <SectionTitle
            action={isLecturer && (
              <Button variant="contained" size="small" startIcon={<AddIcon />} onClick={() => setOpenPollDialog(true)}>
                New poll
              </Button>
            )}
          >
            Polls
          </SectionTitle>

          {polls.length === 0 ? (
            <EmptyState title="No polls yet" />
          ) : (
            <Grid container spacing={2}>
              {polls.map((poll) => (
                <Grid key={poll.id} size={{ xs: 12, md: 6 }}>
                  <PollCard poll={poll} isLecturer={isLecturer} onVote={handleVote} />
                </Grid>
              ))}
            </Grid>
          )}

          <CreatePollDialog
            open={openPollDialog}
            value={newPoll}
            onChange={setNewPoll}
            onClose={() => setOpenPollDialog(false)}
            onSubmit={handleCreatePoll}
          />
        </>
      )}

      {/* ───────────── Lecture summaries ───────────── */}
      {tab === 3 && (
        <>
          <SectionTitle
            action={isLecturer && (
              <Button variant="contained" size="small" startIcon={<AddIcon />} onClick={() => setOpenSummaryDialog(true)}>
                New summary
              </Button>
            )}
          >
            Lecture summaries
          </SectionTitle>

          {summaries.length === 0 ? (
            <EmptyState
              title="No summaries yet"
              description={isLecturer ? 'Paste lecture notes or a transcript to create one.' : undefined}
            />
          ) : (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              {summaries.map((s) => (
                <Card key={s.id} sx={{ p: 3 }}>
                  <Typography variant="caption" color="text.secondary">
                    {new Date(s.date).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}
                  </Typography>
                  <Box sx={{ mt: 1 }}>
                    <FeedbackText text={s.ai_summary} />
                  </Box>
                </Card>
              ))}
            </Box>
          )}

          <Dialog open={openSummaryDialog} onClose={() => setOpenSummaryDialog(false)} maxWidth="md">
            <DialogTitle>New lecture summary</DialogTitle>
            <DialogContent>
              <TextField
                fullWidth
                label="Topic"
                margin="normal"
                value={newSummary.topic}
                onChange={(e) => setNewSummary({ ...newSummary, topic: e.target.value })}
              />
              <TextField
                fullWidth
                multiline
                minRows={8}
                label="Lecture notes or transcript"
                margin="normal"
                value={newSummary.notes}
                onChange={(e) => setNewSummary({ ...newSummary, notes: e.target.value })}
              />
            </DialogContent>
            <DialogActions>
              <Button onClick={() => setOpenSummaryDialog(false)} color="inherit">Cancel</Button>
              <Button
                variant="contained"
                disabled={isGeneratingSummary || !newSummary.notes.trim()}
                onClick={handleGenerateSummary}
              >
                {isGeneratingSummary ? 'Creating…' : 'Create summary'}
              </Button>
            </DialogActions>
          </Dialog>
        </>
      )}

      {/* ───────────── Discussion ───────────── */}
      {tab === 4 && (
        <>
          <Card sx={{ p: 2.5, mb: 3 }}>
            <TextField
              fullWidth
              multiline
              minRows={2}
              placeholder="Ask a question or share a thought with the class"
              value={newComment}
              onChange={(e) => setNewComment(e.target.value)}
            />
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mt: 1.5 }}>
              <FormControlLabel
                control={<Switch size="small" checked={isAnonymous} onChange={(e) => setIsAnonymous(e.target.checked)} />}
                label={<Typography variant="body2" color="text.secondary">Post anonymously</Typography>}
              />
              <Button variant="contained" disabled={!newComment.trim()} onClick={handleAddComment}>
                Post
              </Button>
            </Box>
          </Card>

          {comments.length === 0 ? (
            <EmptyState title="No messages yet" description="Start the conversation." />
          ) : (
            <Card>
              {comments.map((c, idx) => (
                <Box key={c.id}>
                  {idx > 0 && <Divider />}
                  <Box sx={{ px: 2.5, py: 2 }}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                      <Typography variant="subtitle2">{c.student_name}</Typography>
                      <Typography variant="caption" color="text.secondary">
                        {new Date(c.created_at).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                      </Typography>
                    </Box>
                    <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>{c.text}</Typography>
                  </Box>
                </Box>
              ))}
            </Card>
          )}
        </>
      )}

      {/* ───────────── Students (lecturer only) ───────────── */}
      {tab === 5 && isLecturer && (
        <>
          <SectionTitle>Students</SectionTitle>
          <Card>
            <Box
              component="form"
              onSubmit={(e) => {
                e.preventDefault();
                handleEnrollStudent();
              }}
              sx={{ p: 2.5, display: 'flex', gap: 1, borderBottom: '1px solid', borderColor: 'divider' }}
            >
              <TextField
                fullWidth
                placeholder="Add a student by username"
                value={enrollUsername}
                onChange={(e) => setEnrollUsername(e.target.value)}
              />
              <Button type="submit" variant="contained" disabled={!enrollUsername.trim()}>Add</Button>
            </Box>
            {students.length === 0 ? (
              <Typography variant="body2" color="text.secondary" sx={{ p: 3, textAlign: 'center' }}>
                No students enrolled yet.
              </Typography>
            ) : (
              <Table>
                <TableHead>
                  <TableRow>
                    <TableCell>Name</TableCell>
                    <TableCell align="right">Joined</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {students.map((s) => (
                    <TableRow key={s.id} hover>
                      <TableCell sx={{ fontWeight: 500 }}>{s.student_name}</TableCell>
                      <TableCell align="right" sx={{ color: 'text.secondary' }}>
                        {new Date(s.enrolled_at).toLocaleDateString()}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </Card>
        </>
      )}

      <Toast msg={msg} onClose={() => setMsg({ text: '', type: 'info' })} />
    </>
  );
}
