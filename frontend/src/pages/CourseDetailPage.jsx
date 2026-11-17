import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  getCourses, getCourseStudents, enrollStudent,
  getAttendance, startAttendanceSession, signAttendanceSound, manualAttendance,
  downloadAttendanceCSV,
  getAssignments, createAssignment,
  getSubmissions, createSubmission, triggerSubmissionReview, compareSubmissions,
  getPolls, createPoll, respondToPoll,
  getComments, createComment,
  getSummaries, generateSummary
} from '../services/api';
import { playSoundToken, startListeningForSound } from '../services/soundAuth';
import {
  Container, Typography, Box, Tabs, Tab, Grid, Card, CardContent,
  Button, TextField, Chip, Alert, Table, TableHead, TableRow,
  TableCell, TableBody, Dialog, DialogTitle, DialogContent,
  DialogActions, LinearProgress, FormControl, InputLabel,
  Select, MenuItem, Switch, FormControlLabel, Avatar,
  IconButton, Tooltip, Paper, Divider
} from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import VolumeUpIcon from '@mui/icons-material/VolumeUp';
import MicIcon from '@mui/icons-material/Mic';
import StopIcon from '@mui/icons-material/Stop';
import DownloadIcon from '@mui/icons-material/Download';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import AssessmentIcon from '@mui/icons-material/Assessment';
import HowToVoteIcon from '@mui/icons-material/HowToVote';
import ChatIcon from '@mui/icons-material/Chat';
import AssignmentIcon from '@mui/icons-material/Assignment';
import MenuBookIcon from '@mui/icons-material/MenuBook';
import PersonAddIcon from '@mui/icons-material/PersonAdd';
import SendIcon from '@mui/icons-material/Send';

export default function CourseDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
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
      showMsg(`Acoustic session active! Token: ${res.data.sound_token}`, 'success');
    } catch (err) {
      showMsg('Failed to start session', 'error');
    }
  };

  const handlePlaySound = async () => {
    if (!session?.sound_token) {
      showMsg('Please start a session first', 'warning');
      return;
    }
    setIsPlayingSound(true);
    setAudioStatus('Broadcasting acoustic frequency tones in class...');
    try {
      await playSoundToken(session.sound_token, (prog) => {
        if (prog.completed) {
          setIsPlayingSound(false);
          setAudioStatus('Broadcast complete!');
        } else {
          setAudioStatus(`Transmitting acoustic tone ${prog.index + 1}/${prog.total}...`);
        }
      });
    } catch (err) {
      setIsPlayingSound(false);
      setAudioStatus('Audio playback error.');
      showMsg('Audio playback failed', 'error');
    }
  };

  const handleStartListening = async () => {
    setIsListening(true);
    setAudioStatus('Listening for teacher sound broadcast...');
    try {
      const listener = await startListeningForSound({
        onTokenDetected: async (detectedToken) => {
          setIsListening(false);
          setAudioStatus(`Detected token: ${detectedToken}! Registering...`);
          try {
            const res = await signAttendanceSound(detectedToken);
            showMsg(`🎉 ${res.data.message || 'Attendance signed successfully!'}`, 'success');
            getAttendance(parseInt(id)).then((r) => setAttendance(r.data));
          } catch (err) {
            showMsg(err.response?.data?.error || err.response?.data?.message || 'Verification failed', 'warning');
          }
        },
        onSpectrumUpdate: (spec) => setSpectrumData(spec),
        onStatusChange: (statusText) => setAudioStatus(statusText),
      });
      audioListenerRef.current = listener;
    } catch (err) {
      setIsListening(false);
      showMsg('Could not access microphone. Use manual token backup.', 'error');
    }
  };

  const handleStopListening = () => {
    if (audioListenerRef.current) {
      audioListenerRef.current.stop();
      audioListenerRef.current = null;
    }
    setIsListening(false);
    setAudioStatus('Listening stopped.');
  };

  const handleSoundSignManual = async () => {
    if (!soundToken.trim()) return;
    try {
      const res = await signAttendanceSound(soundToken.trim().toUpperCase());
      showMsg(`🎉 ${res.data.message || 'Attendance signed!'}`, 'success');
      setSoundToken('');
      getAttendance(parseInt(id)).then((r) => setAttendance(r.data));
    } catch (err) {
      showMsg(err.response?.data?.error || err.response?.data?.message || 'Failed to sign', 'error');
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
      showMsg('Manual attendance recorded!', 'success');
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
      showMsg('Assignment published!', 'success');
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
      showMsg('Homework submitted! Instant AI deep review generated.', 'success');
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
      showMsg(err.response?.data?.error || 'Submit your code first to see anonymous comparison!', 'warning');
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
      showMsg('Live poll launched!', 'success');
    } catch (err) {
      showMsg('Failed to create poll', 'error');
    }
  };

  const handleVote = async (pollId, optIdx) => {
    try {
      await respondToPoll(pollId, optIdx);
      showMsg('Vote submitted!', 'success');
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
      showMsg('AI Lecture Summary generated!', 'success');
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
      showMsg('Comment posted!', 'success');
    } catch (err) {
      showMsg('Failed to post comment', 'error');
    }
  };

  // ── Enroll Student (Lecturer) ──
  const handleEnrollStudent = async () => {
    if (!enrollUsername.trim()) return;
    try {
      await enrollStudent(parseInt(id), { username: enrollUsername.trim() });
      showMsg(`Enrolled student ${enrollUsername}!`, 'success');
      setEnrollUsername('');
      getCourseStudents(parseInt(id)).then((r) => setStudents(r.data));
    } catch (err) {
      showMsg(err.response?.data?.error || 'Failed to enroll', 'error');
    }
  };

  if (!course) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', mt: 10 }}>
        <LinearProgress sx={{ width: '40%' }} />
      </Box>
    );
  }

  return (
    <Container maxWidth="lg" sx={{ mt: 3, pb: 8 }}>
      {/* Sleek Hero Header */}
      <Box
        sx={{
          mb: 3,
          p: 3,
          borderRadius: 3.5,
          background: 'linear-gradient(135deg, #1E1B4B 0%, #312E81 100%)',
          color: '#FFFFFF',
          boxShadow: '0 8px 20px -4px rgba(49, 46, 129, 0.25)',
        }}
      >
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <Button
              variant="text"
              startIcon={<ArrowBackIcon />}
              onClick={() => navigate('/dashboard')}
              sx={{ color: 'rgba(255,255,255,0.8)', minWidth: 'auto', p: 1 }}
            >
              Back
            </Button>
            <Box>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                <Chip
                  label={course.code}
                  sx={{
                    bgcolor: 'rgba(255,255,255,0.2)',
                    color: '#FFFFFF',
                    fontWeight: 800,
                    fontSize: '0.8rem',
                    backdropFilter: 'blur(8px)',
                  }}
                />
                <Typography variant="h5" sx={{ fontWeight: 800 }}>
                  {course.name}
                </Typography>
              </Box>
              <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.75)', mt: 0.5 }}>
                {isLecturer ? `Instructor: Dr. Sarah Cohen · ${students.length || course.student_count || 0} Students` : `Instructor: ${course.lecturer_name}`}
              </Typography>
            </Box>
          </Box>

          {isLecturer && (
            <Button
              variant="outlined"
              size="small"
              startIcon={<DownloadIcon />}
              onClick={() => downloadAttendanceCSV(course.id, course.code)}
              sx={{
                color: '#FFFFFF',
                borderColor: 'rgba(255,255,255,0.3)',
                borderRadius: 2,
                '&:hover': { borderColor: '#FFFFFF', bgcolor: 'rgba(255,255,255,0.1)' },
              }}
            >
              Export Roster (.csv)
            </Button>
          )}
        </Box>
      </Box>

      {msg.text && (
        <Alert severity={msg.type} sx={{ mb: 2.5, borderRadius: 2 }}>
          {msg.text}
        </Alert>
      )}

      {/* Segmented Modern Tab Bar */}
      <Paper
        elevation={0}
        sx={{
          mb: 3,
          borderRadius: 2.5,
          border: '1px solid #E2E8F0',
          bgcolor: '#FFFFFF',
          p: 0.5,
        }}
      >
        <Tabs
          value={tab}
          onChange={(e, v) => setTab(v)}
          variant="scrollable"
          scrollButtons="auto"
          sx={{
            '& .MuiTab-root': {
              minHeight: 44,
              borderRadius: 2,
              fontWeight: 600,
              fontSize: '0.88rem',
              color: '#64748B',
              '&.Mui-selected': {
                color: '#4F46E5',
                bgcolor: '#EEF2FF',
              },
            },
            '& .MuiTabs-indicator': { display: 'none' },
          }}
        >
          <Tab icon={<VolumeUpIcon sx={{ fontSize: 18 }} />} iconPosition="start" label="Acoustic Attendance" />
          <Tab icon={<AssignmentIcon sx={{ fontSize: 18 }} />} iconPosition="start" label="Assignments & AI" />
          <Tab icon={<HowToVoteIcon sx={{ fontSize: 18 }} />} iconPosition="start" label="Live Polls" />
          <Tab icon={<MenuBookIcon sx={{ fontSize: 18 }} />} iconPosition="start" label="AI Summaries" />
          <Tab icon={<ChatIcon sx={{ fontSize: 18 }} />} iconPosition="start" label="Discussion" />
          {isLecturer && <Tab icon={<PersonAddIcon sx={{ fontSize: 18 }} />} iconPosition="start" label="Students" />}
        </Tabs>
      </Paper>

      {/* ═══════════════════════════════════════════════════
          TAB 0: AESTHETIC ACOUSTIC ATTENDANCE
      ═══════════════════════════════════════════════════ */}
      {tab === 0 && (
        <Grid container spacing={3}>
          {isLecturer ? (
            /* LECTURER CONTROLS: Clean Acoustic Beacon Card */
            <Grid item xs={12}>
              <Card elevation={0} sx={{ p: 3, borderRadius: 3, border: '1px solid #E2E8F0', bgcolor: '#FFFFFF' }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 2, mb: 2 }}>
                  <Box>
                    <Typography variant="h6" sx={{ fontWeight: 700, color: '#0F172A', display: 'flex', alignItems: 'center', gap: 1 }}>
                      <VolumeUpIcon sx={{ color: '#4F46E5' }} /> Acoustic Attendance Beacon
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      Broadcast frequency tones through device speakers. Students in class detect the sound to sign in.
                    </Typography>
                  </Box>

                  <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap' }}>
                    <Button
                      variant="outlined"
                      size="small"
                      onClick={() => setShowManualBox(!showManualBox)}
                      sx={{ borderRadius: 2 }}
                    >
                      {showManualBox ? 'Hide Manual Backup' : 'Manual Roster Backup'}
                    </Button>
                    <Button
                      variant="contained"
                      onClick={handleStartSession}
                      sx={{ borderRadius: 2, bgcolor: '#4F46E5' }}
                    >
                      {session ? 'Regenerate Code' : 'Generate Acoustic Token'}
                    </Button>
                  </Box>
                </Box>

                {session && (
                  <Box
                    sx={{
                      p: 2.5,
                      borderRadius: 2.5,
                      bgcolor: '#F8FAFC',
                      border: '1px solid #E2E8F0',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: 2,
                      mb: 2,
                    }}
                  >
                    <Box>
                      <Typography variant="caption" sx={{ fontWeight: 700, color: '#64748B', textTransform: 'uppercase' }}>
                        Active Token:
                      </Typography>
                      <Typography variant="h3" sx={{ fontFamily: 'monospace', fontWeight: 800, color: '#4F46E5', letterSpacing: 4 }}>
                        {session.sound_token}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        Tones: 1400Hz ➔ {session.sound_token.split('').join(' · ')} ➔ 3300Hz (Valid for 15 min)
                      </Typography>
                    </Box>

                    <Button
                      variant="contained"
                      color="secondary"
                      size="large"
                      startIcon={<VolumeUpIcon />}
                      disabled={isPlayingSound}
                      onClick={handlePlaySound}
                      sx={{
                        borderRadius: 2.5,
                        px: 3,
                        py: 1.5,
                        fontWeight: 700,
                        bgcolor: '#7C3AED',
                        '&:hover': { bgcolor: '#6D28D9' },
                      }}
                    >
                      {isPlayingSound ? 'Broadcasting Tones...' : '🔊 Play Sound Broadcast'}
                    </Button>
                  </Box>
                )}

                {audioStatus && (
                  <Alert severity={isPlayingSound ? 'info' : 'success'} sx={{ borderRadius: 2, mb: 1 }}>
                    {audioStatus}
                  </Alert>
                )}

                {/* Collapsible Manual Backup for Lecturer */}
                {showManualBox && (
                  <Box sx={{ mt: 2, p: 2.5, borderRadius: 2.5, bgcolor: '#FAFAFA', border: '1px dashed #CBD5E1' }}>
                    <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1.5 }}>
                      Manual Check-In Backup:
                    </Typography>
                    <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', alignItems: 'center' }}>
                      <FormControl size="small" sx={{ minWidth: 220 }}>
                        <InputLabel>Select Student</InputLabel>
                        <Select
                          value={manualData.student_id}
                          label="Select Student"
                          onChange={(e) => setManualData({ ...manualData, student_id: e.target.value })}
                        >
                          {students.map((s) => (
                            <MenuItem key={s.student} value={s.student}>
                              {s.student_name} ({s.student})
                            </MenuItem>
                          ))}
                        </Select>
                      </FormControl>

                      <FormControl size="small" sx={{ minWidth: 140 }}>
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

                      <Button
                        variant="contained"
                        size="small"
                        disabled={!manualData.student_id}
                        onClick={handleManualAttendance}
                        sx={{ borderRadius: 2, py: 1 }}
                      >
                        Save Record
                      </Button>
                    </Box>
                  </Box>
                )}
              </Card>
            </Grid>
          ) : (
            /* STUDENT CONTROLS: Clean Check-In Widget */
            <Grid item xs={12}>
              <Card elevation={0} sx={{ p: 4, borderRadius: 3, border: '1px solid #E2E8F0', bgcolor: '#FFFFFF', textAlign: 'center' }}>
                <Typography variant="h5" sx={{ fontWeight: 800, color: '#0F172A', mb: 1 }}>
                  🎧 In-Class Acoustic Check-In
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 480, mx: 'auto', mb: 3 }}>
                  When your instructor plays the audio broadcast, tap below to listen. Your microphone will capture the tones and mark you Present!
                </Typography>

                <Box sx={{ display: 'flex', justifyContent: 'center', mb: 2 }}>
                  {!isListening ? (
                    <Button
                      variant="contained"
                      size="large"
                      startIcon={<MicIcon />}
                      onClick={handleStartListening}
                      sx={{
                        borderRadius: 3,
                        px: 4,
                        py: 1.5,
                        fontSize: '1rem',
                        fontWeight: 700,
                        bgcolor: '#10B981',
                        '&:hover': { bgcolor: '#059669' },
                      }}
                    >
                      Start Listening for Sound
                    </Button>
                  ) : (
                    <Button
                      variant="contained"
                      color="error"
                      size="large"
                      startIcon={<StopIcon />}
                      onClick={handleStopListening}
                      sx={{ borderRadius: 3, px: 4, py: 1.5 }}
                    >
                      Stop Listening
                    </Button>
                  )}
                </Box>

                {isListening && (
                  <Box sx={{ maxWidth: 400, mx: 'auto', p: 2, bgcolor: '#F8FAFC', borderRadius: 2, border: '1px solid #E2E8F0', mb: 2 }}>
                    <Typography variant="body2" sx={{ fontWeight: 700, mb: 1 }}>
                      {audioStatus || 'Analyzing acoustic signal...'}
                    </Typography>
                    <LinearProgress
                      variant="determinate"
                      value={Math.min(100, (spectrumData.energy / 255) * 100)}
                      sx={{ height: 8, borderRadius: 1.5, bgcolor: '#E2E8F0' }}
                    />
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
                      Peak: {spectrumData.freq} Hz · Energy: {spectrumData.energy}
                    </Typography>
                  </Box>
                )}

                {!isListening && audioStatus && (
                  <Alert severity="info" sx={{ maxWidth: 400, mx: 'auto', borderRadius: 2, mb: 2 }}>
                    {audioStatus}
                  </Alert>
                )}

                {/* Subtle manual token fallback */}
                <Box sx={{ mt: 2, pt: 2, borderTop: '1px solid #F1F5F9', maxWidth: 360, mx: 'auto' }}>
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1 }}>
                    Microphone unavailable? Enter token manually:
                  </Typography>
                  <Box sx={{ display: 'flex', gap: 1 }}>
                    <TextField
                      size="small"
                      placeholder="6-char code"
                      value={soundToken}
                      onChange={(e) => setSoundToken(e.target.value.toUpperCase())}
                      inputProps={{ maxLength: 10, style: { textAlign: 'center', fontFamily: 'monospace', fontWeight: 'bold' } }}
                    />
                    <Button
                      variant="outlined"
                      size="small"
                      disabled={!soundToken.trim()}
                      onClick={handleSoundSignManual}
                    >
                      Submit
                    </Button>
                  </Box>
                </Box>
              </Card>
            </Grid>
          )}

          {/* Roster / Attendance History Table */}
          <Grid item xs={12}>
            <Card elevation={0} sx={{ borderRadius: 3, border: '1px solid #E2E8F0' }}>
              <Box sx={{ p: 2.5, bgcolor: '#FAFAFA', borderBottom: '1px solid #E2E8F0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Typography variant="subtitle1" sx={{ fontWeight: 700, color: '#1E293B' }}>
                  {isLecturer ? `Class Session Log (${attendance.length} Total Records)` : 'My Attendance History'}
                </Typography>
              </Box>

              {attendance.length === 0 ? (
                <Box sx={{ p: 5, textAlign: 'center' }}>
                  <Typography color="text.secondary">No attendance recorded yet for this class.</Typography>
                </Box>
              ) : (
                <Table size="small">
                  <TableHead>
                    <TableRow sx={{ bgcolor: '#F8FAFC' }}>
                      {isLecturer && <TableCell sx={{ fontWeight: 700 }}>Student</TableCell>}
                      <TableCell sx={{ fontWeight: 700 }}>Date</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>Status</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>Method</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>Time</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {attendance.map((a) => (
                      <TableRow key={a.id} hover>
                        {isLecturer && (
                          <TableCell sx={{ fontWeight: 600 }}>
                            {a.student_name}
                          </TableCell>
                        )}
                        <TableCell>{a.date}</TableCell>
                        <TableCell>
                          <Chip
                            label={a.status.toUpperCase()}
                            size="small"
                            color={a.status === 'present' ? 'success' : a.status === 'late' ? 'warning' : 'error'}
                            sx={{ fontWeight: 700 }}
                          />
                        </TableCell>
                        <TableCell>
                          <Chip
                            label={a.signed_via === 'sound' ? 'Acoustic Sound' : 'Manual'}
                            size="small"
                            variant="outlined"
                          />
                        </TableCell>
                        <TableCell color="text.secondary">
                          {new Date(a.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </Card>
          </Grid>
        </Grid>
      )}

      {/* ═══════════════════════════════════════════════════
          TAB 1: DE-CLUTTERED ASSIGNMENTS & AI
      ═══════════════════════════════════════════════════ */}
      {tab === 1 && (
        <Box>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
            <Typography variant="h6" sx={{ fontWeight: 700 }}>
              Course Assignments ({assignments.length})
            </Typography>
            {isLecturer && (
              <Button
                variant="contained"
                startIcon={<AssignmentIcon />}
                onClick={() => setOpenAssignDialog(true)}
                sx={{ borderRadius: 2 }}
              >
                + New Assignment
              </Button>
            )}
          </Box>

          <Grid container spacing={3}>
            {assignments.map((a) => (
              <Grid item xs={12} md={6} key={a.id}>
                <Card
                  elevation={0}
                  sx={{
                    borderRadius: 3,
                    border: '1px solid #E2E8F0',
                    p: 3,
                    height: '100%',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                  }}
                >
                  <Box>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1.5 }}>
                      <Chip label={`Submissions: ${a.submission_count}`} size="small" sx={{ fontWeight: 600 }} />
                      {a.due_date && (
                        <Chip
                          label={`Due: ${new Date(a.due_date).toLocaleDateString()}`}
                          size="small"
                          color="warning"
                          variant="outlined"
                          sx={{ fontWeight: 600 }}
                        />
                      )}
                    </Box>

                    <Typography variant="h6" sx={{ fontWeight: 700, mb: 1, color: '#1E293B' }}>
                      {a.title}
                    </Typography>

                    <Typography
                      variant="body2"
                      color="text.secondary"
                      sx={{
                        display: '-webkit-box',
                        WebkitLineClamp: 3,
                        WebkitBoxOrient: 'vertical',
                        overflow: 'hidden',
                        mb: 2,
                        lineHeight: 1.6,
                      }}
                    >
                      {a.prompt_text}
                    </Typography>
                  </Box>

                  <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', pt: 1, borderTop: '1px solid #F1F5F9' }}>
                    {!isLecturer ? (
                      <Button
                        variant="contained"
                        size="small"
                        startIcon={<AutoAwesomeIcon />}
                        onClick={() => {
                          setSelectedAssignment(a);
                          setOpenSubmitModal(true);
                        }}
                        sx={{ borderRadius: 2 }}
                      >
                        Submit Solution
                      </Button>
                    ) : (
                      <Button
                        variant="contained"
                        size="small"
                        onClick={() => handleInspectSubmissions(a)}
                        sx={{ borderRadius: 2 }}
                      >
                        Inspect Submissions
                      </Button>
                    )}

                    <Button
                      variant="outlined"
                      size="small"
                      startIcon={<AssessmentIcon />}
                      onClick={() => handleCompare(a.id)}
                      sx={{ borderRadius: 2 }}
                    >
                      Anonymous Compare
                    </Button>
                  </Box>
                </Card>
              </Grid>
            ))}
          </Grid>

          {/* Submit Modal (De-cluttering Course Page!) */}
          <Dialog
            open={openSubmitModal}
            onClose={() => setOpenSubmitModal(false)}
            maxWidth="md"
            fullWidth
            PaperProps={{ sx: { borderRadius: 3 } }}
          >
            <DialogTitle sx={{ fontWeight: 700 }}>
              🚀 Submit: {selectedAssignment?.title}
            </DialogTitle>
            <DialogContent>
              <Box sx={{ mb: 2, p: 2, bgcolor: '#F8FAFC', borderRadius: 2, border: '1px solid #E2E8F0' }}>
                <Typography variant="body2">{selectedAssignment?.prompt_text}</Typography>
              </Box>

              <TextField
                fullWidth
                multiline
                rows={8}
                placeholder="// Paste code solution here..."
                value={submissionText}
                onChange={(e) => setSubmissionText(e.target.value)}
                sx={{ fontFamily: 'monospace' }}
              />
            </DialogContent>
            <DialogActions sx={{ p: 2 }}>
              <Button onClick={() => setOpenSubmitModal(false)}>Cancel</Button>
              <Button
                variant="contained"
                disabled={isSubmitting || !submissionText.trim()}
                onClick={handleSubmitSolution}
              >
                {isSubmitting ? 'Evaluating...' : 'Submit & Review'}
              </Button>
            </DialogActions>
          </Dialog>

          {/* Submissions Inspection Modal (Lecturer) */}
          <Dialog
            open={openSubmissionsModal}
            onClose={() => setOpenSubmissionsModal(false)}
            maxWidth="md"
            fullWidth
            PaperProps={{ sx: { borderRadius: 3 } }}
          >
            <DialogTitle sx={{ fontWeight: 700 }}>
              Submissions: {selectedAssignment?.title}
            </DialogTitle>
            <DialogContent>
              {submissions.length === 0 ? (
                <Typography color="text.secondary">No submissions yet.</Typography>
              ) : (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 1 }}>
                  {submissions.map((s) => (
                    <Card key={s.id} sx={{ p: 2, border: '1px solid #E2E8F0', borderRadius: 2 }}>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                        <Typography sx={{ fontWeight: 700 }}>{s.student_name}</Typography>
                        <Chip
                          label={`Score: ${s.score}/100`}
                          color={s.score >= 80 ? 'success' : 'default'}
                          size="small"
                          sx={{ fontWeight: 700 }}
                        />
                      </Box>
                      <Box component="pre" sx={{ bgcolor: '#0F172A', color: '#F8FAFC', p: 1.5, borderRadius: 1.5, fontSize: '0.8rem', overflowX: 'auto', maxHeight: 150 }}>
                        {s.code_content}
                      </Box>
                      <Box sx={{ mt: 1, p: 1.5, bgcolor: '#F8FAFC', borderRadius: 1.5, fontSize: '0.85rem', whiteSpace: 'pre-wrap' }}>
                        {s.llm_feedback}
                      </Box>
                    </Card>
                  ))}
                </Box>
              )}
            </DialogContent>
            <DialogActions sx={{ p: 2 }}>
              <Button onClick={() => setOpenSubmissionsModal(false)}>Close</Button>
            </DialogActions>
          </Dialog>

          {/* Comparison Modal */}
          <Dialog
            open={Boolean(comparison)}
            onClose={() => setComparison(null)}
            maxWidth="md"
            fullWidth
            PaperProps={{ sx: { borderRadius: 3 } }}
          >
            <DialogTitle sx={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 1 }}>
              <AssessmentIcon color="primary" /> Anonymous Class Performance
            </DialogTitle>
            <DialogContent>
              {comparison?.statistics && (
                <Box sx={{ display: 'flex', gap: 2, mb: 2, flexWrap: 'wrap' }}>
                  <Chip label={`Average: ${comparison.statistics.average_score?.toFixed(1)}`} color="primary" />
                  <Chip label={`High: ${comparison.statistics.max_score}`} color="success" />
                  <Chip label={`Low: ${comparison.statistics.min_score}`} color="warning" />
                  <Chip label={`Total: ${comparison.statistics.total_submissions}`} />
                </Box>
              )}
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell sx={{ fontWeight: 700 }}>Peer ID</TableCell>
                    <TableCell sx={{ fontWeight: 700 }}>Score</TableCell>
                    <TableCell sx={{ fontWeight: 700 }}>Feedback Excerpt</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {comparison?.submissions?.map((s, idx) => (
                    <TableRow key={s.id}>
                      <TableCell sx={{ fontWeight: 600 }}>Student #{idx + 1}</TableCell>
                      <TableCell><Chip label={`${s.score}`} size="small" /></TableCell>
                      <TableCell sx={{ maxWidth: 300, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {s.llm_feedback?.substring(0, 70)}...
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </DialogContent>
            <DialogActions sx={{ p: 2 }}>
              <Button onClick={() => setComparison(null)}>Close</Button>
            </DialogActions>
          </Dialog>

          {/* Create Assignment Dialog */}
          <Dialog
            open={openAssignDialog}
            onClose={() => setOpenAssignDialog(false)}
            maxWidth="sm"
            fullWidth
            PaperProps={{ sx: { borderRadius: 3 } }}
          >
            <DialogTitle sx={{ fontWeight: 700 }}>Publish Assignment</DialogTitle>
            <DialogContent>
              <TextField
                fullWidth
                label="Assignment Title"
                margin="normal"
                size="small"
                value={newAssignment.title}
                onChange={(e) => setNewAssignment({ ...newAssignment, title: e.target.value })}
              />
              <TextField
                fullWidth
                label="Instructions / Prompt"
                margin="normal"
                multiline
                rows={4}
                value={newAssignment.prompt_text}
                onChange={(e) => setNewAssignment({ ...newAssignment, prompt_text: e.target.value })}
              />
              <TextField
                fullWidth
                label="Due Date"
                type="datetime-local"
                margin="normal"
                size="small"
                InputLabelProps={{ shrink: true }}
                value={newAssignment.due_date}
                onChange={(e) => setNewAssignment({ ...newAssignment, due_date: e.target.value })}
              />
            </DialogContent>
            <DialogActions sx={{ p: 2 }}>
              <Button onClick={() => setOpenAssignDialog(false)}>Cancel</Button>
              <Button variant="contained" onClick={handleCreateAssignment}>Publish</Button>
            </DialogActions>
          </Dialog>
        </Box>
      )}

      {/* ═══════════════════════════════════════════════════
          TAB 2: CLEAN LIVE POLLS
      ═══════════════════════════════════════════════════ */}
      {tab === 2 && (
        <Box>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
            <Typography variant="h6" sx={{ fontWeight: 700 }}>
              In-Class Polls ({polls.length})
            </Typography>
            {isLecturer && (
              <Button
                variant="contained"
                startIcon={<HowToVoteIcon />}
                onClick={() => setOpenPollDialog(true)}
                sx={{ borderRadius: 2 }}
              >
                + New Poll
              </Button>
            )}
          </Box>

          <Grid container spacing={3}>
            {polls.map((poll) => (
              <Grid item xs={12} md={6} key={poll.id}>
                <Card elevation={0} sx={{ p: 3, borderRadius: 3, border: '1px solid #E2E8F0', height: '100%' }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1.5 }}>
                    <Chip label={poll.is_active ? 'Active' : 'Closed'} size="small" color={poll.is_active ? 'success' : 'default'} sx={{ fontWeight: 700 }} />
                    <Typography variant="caption" color="text.secondary">{poll.response_count} responses</Typography>
                  </Box>

                  <Typography variant="h6" sx={{ fontWeight: 700, mb: 2, color: '#1E293B' }}>
                    {poll.question}
                  </Typography>

                  {!isLecturer && poll.is_active ? (
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                      {poll.options.map((opt, idx) => (
                        <Button
                          key={idx}
                          variant="outlined"
                          onClick={() => handleVote(poll.id, idx)}
                          sx={{ justifyContent: 'flex-start', py: 1, borderRadius: 2, textTransform: 'none', fontWeight: 600 }}
                        >
                          {opt}
                        </Button>
                      ))}
                    </Box>
                  ) : (
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                      {poll.results?.map((r, idx) => {
                        const pct = poll.response_count > 0 ? Math.round((r.count / poll.response_count) * 100) : 0;
                        return (
                          <Box key={idx}>
                            <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                              <Typography variant="body2" sx={{ fontWeight: 600 }}>{r.option}</Typography>
                              <Typography variant="caption" sx={{ fontWeight: 700 }}>{r.count} ({pct}%)</Typography>
                            </Box>
                            <LinearProgress variant="determinate" value={pct} sx={{ height: 8, borderRadius: 1.5 }} />
                          </Box>
                        );
                      })}
                    </Box>
                  )}
                </Card>
              </Grid>
            ))}
          </Grid>

          {/* Create Poll Dialog */}
          <Dialog open={openPollDialog} onClose={() => setOpenPollDialog(false)} maxWidth="sm" fullWidth PaperProps={{ sx: { borderRadius: 3 } }}>
            <DialogTitle sx={{ fontWeight: 700 }}>Launch Quick Poll</DialogTitle>
            <DialogContent>
              <TextField
                fullWidth
                label="Question"
                size="small"
                margin="normal"
                value={newPoll.question}
                onChange={(e) => setNewPoll({ ...newPoll, question: e.target.value })}
              />
              <Typography variant="subtitle2" sx={{ mt: 1.5, mb: 1, fontWeight: 600 }}>Options:</Typography>
              {newPoll.options.map((opt, idx) => (
                <TextField
                  key={idx}
                  fullWidth
                  size="small"
                  margin="dense"
                  label={`Option ${idx + 1}`}
                  value={opt}
                  onChange={(e) => {
                    const updated = [...newPoll.options];
                    updated[idx] = e.target.value;
                    setNewPoll({ ...newPoll, options: updated });
                  }}
                />
              ))}
              <Button size="small" onClick={() => setNewPoll({ ...newPoll, options: [...newPoll.options, ''] })} sx={{ mt: 1 }}>
                + Add Option
              </Button>
            </DialogContent>
            <DialogActions sx={{ p: 2 }}>
              <Button onClick={() => setOpenPollDialog(false)}>Cancel</Button>
              <Button variant="contained" onClick={handleCreatePoll}>Launch</Button>
            </DialogActions>
          </Dialog>
        </Box>
      )}

      {/* ═══════════════════════════════════════════════════
          TAB 3: AI LECTURE SUMMARIES
      ═══════════════════════════════════════════════════ */}
      {tab === 3 && (
        <Box>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
            <Typography variant="h6" sx={{ fontWeight: 700 }}>
              AI Lecture Summaries ({summaries.length})
            </Typography>
            {isLecturer && (
              <Button
                variant="contained"
                startIcon={<AutoAwesomeIcon />}
                onClick={() => setOpenSummaryDialog(true)}
                sx={{ borderRadius: 2 }}
              >
                + Generate Summary
              </Button>
            )}
          </Box>

          {summaries.length === 0 ? (
            <Card sx={{ p: 5, textAlign: 'center', borderRadius: 3, bgcolor: '#F8FAFC' }}>
              <Typography color="text.secondary">No summaries generated yet for this class.</Typography>
            </Card>
          ) : (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
              {summaries.map((s) => (
                <Card key={s.id} elevation={0} sx={{ p: 3, borderRadius: 3, border: '1px solid #E2E8F0' }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1.5 }}>
                    <Chip label={`Lecture Date: ${s.date}`} size="small" color="primary" variant="outlined" sx={{ fontWeight: 700 }} />
                    <Typography variant="caption" color="text.secondary">
                      {new Date(s.created_at).toLocaleDateString()}
                    </Typography>
                  </Box>
                  <Box sx={{ whiteSpace: 'pre-wrap', bgcolor: '#F8FAFC', p: 2.5, borderRadius: 2, fontSize: '0.9rem', lineHeight: 1.6 }}>
                    {s.ai_summary}
                  </Box>
                </Card>
              ))}
            </Box>
          )}

          {/* Generate Summary Modal */}
          <Dialog
            open={openSummaryDialog}
            onClose={() => setOpenSummaryDialog(false)}
            maxWidth="md"
            fullWidth
            PaperProps={{ sx: { borderRadius: 3 } }}
          >
            <DialogTitle sx={{ fontWeight: 700 }}>Generate AI Lecture Summary</DialogTitle>
            <DialogContent>
              <TextField
                fullWidth
                label="Lecture Topic"
                size="small"
                margin="normal"
                value={newSummary.topic}
                onChange={(e) => setNewSummary({ ...newSummary, topic: e.target.value })}
              />
              <TextField
                fullWidth
                multiline
                rows={6}
                label="Video Transcript / Meeting Notes (Zoom / Google Meet)"
                margin="normal"
                value={newSummary.notes}
                onChange={(e) => setNewSummary({ ...newSummary, notes: e.target.value })}
              />
            </DialogContent>
            <DialogActions sx={{ p: 2 }}>
              <Button onClick={() => setOpenSummaryDialog(false)}>Cancel</Button>
              <Button
                variant="contained"
                disabled={isGeneratingSummary || !newSummary.notes.trim()}
                onClick={handleGenerateSummary}
              >
                {isGeneratingSummary ? 'Analyzing...' : 'Generate'}
              </Button>
            </DialogActions>
          </Dialog>
        </Box>
      )}

      {/* ═══════════════════════════════════════════════════
          TAB 4: CLEAN CHAT & DISCUSSION
      ═══════════════════════════════════════════════════ */}
      {tab === 4 && (
        <Box>
          {/* Comment composer */}
          <Card elevation={0} sx={{ p: 2.5, borderRadius: 3, border: '1px solid #E2E8F0', mb: 3 }}>
            <Box sx={{ display: 'flex', gap: 2, alignItems: 'flex-start' }}>
              <Avatar sx={{ bgcolor: '#4F46E5', width: 36, height: 36, fontSize: '0.9rem' }}>
                {user?.username?.charAt(0).toUpperCase()}
              </Avatar>
              <Box sx={{ flexGrow: 1 }}>
                <TextField
                  fullWidth
                  multiline
                  rows={2}
                  size="small"
                  placeholder="Share a question or suggestion with the class..."
                  value={newComment}
                  onChange={(e) => setNewComment(e.target.value)}
                  sx={{ mb: 1.5 }}
                />
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <FormControlLabel
                    control={
                      <Switch
                        size="small"
                        checked={isAnonymous}
                        onChange={(e) => setIsAnonymous(e.target.checked)}
                      />
                    }
                    label={<Typography variant="caption">Post Anonymously</Typography>}
                  />
                  <Button
                    variant="contained"
                    size="small"
                    endIcon={<SendIcon />}
                    disabled={!newComment.trim()}
                    onClick={handleAddComment}
                    sx={{ borderRadius: 2 }}
                  >
                    Post
                  </Button>
                </Box>
              </Box>
            </Box>
          </Card>

          {/* Comment List */}
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            {comments.map((c) => (
              <Card key={c.id} elevation={0} sx={{ p: 2, borderRadius: 2.5, border: '1px solid #F1F5F9', bgcolor: '#FFFFFF' }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.5 }}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#1E293B' }}>
                    {c.student_name}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {new Date(c.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </Typography>
                </Box>
                <Typography variant="body2" color="#334155" sx={{ lineHeight: 1.6 }}>
                  {c.text}
                </Typography>
              </Card>
            ))}
          </Box>
        </Box>
      )}

      {/* ═══════════════════════════════════════════════════
          TAB 5: STUDENTS ROSTER (LECTURER ONLY)
      ═══════════════════════════════════════════════════ */}
      {tab === 5 && isLecturer && (
        <Grid container spacing={3}>
          <Grid item xs={12} md={5}>
            <Card elevation={0} sx={{ p: 3, borderRadius: 3, border: '1px solid #E2E8F0' }}>
              <Typography variant="h6" sx={{ fontWeight: 700, mb: 1 }}>
                Enroll New Student
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                Enter the username of a student to enroll them into this course.
              </Typography>
              <Box sx={{ display: 'flex', gap: 1 }}>
                <TextField
                  fullWidth
                  size="small"
                  placeholder="e.g. student4"
                  value={enrollUsername}
                  onChange={(e) => setEnrollUsername(e.target.value)}
                />
                <Button variant="contained" onClick={handleEnrollStudent} sx={{ borderRadius: 2 }}>
                  Enroll
                </Button>
              </Box>
            </Card>
          </Grid>

          <Grid item xs={12} md={7}>
            <Card elevation={0} sx={{ borderRadius: 3, border: '1px solid #E2E8F0', overflow: 'hidden' }}>
              <Box sx={{ p: 2, bgcolor: '#FAFAFA', borderBottom: '1px solid #E2E8F0' }}>
                <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                  Enrolled Students ({students.length})
                </Typography>
              </Box>
              <Table size="small">
                <TableHead>
                  <TableRow sx={{ bgcolor: '#F8FAFC' }}>
                    <TableCell sx={{ fontWeight: 700 }}>Student Name</TableCell>
                    <TableCell sx={{ fontWeight: 700 }}>Enrolled Date</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {students.map((s) => (
                    <TableRow key={s.id} hover>
                      <TableCell sx={{ fontWeight: 600 }}>{s.student_name}</TableCell>
                      <TableCell>{new Date(s.enrolled_at).toLocaleDateString()}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Card>
          </Grid>
        </Grid>
      )}
    </Container>
  );
}
