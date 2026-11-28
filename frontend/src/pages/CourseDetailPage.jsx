import { useState, useEffect, useRef } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  getCourses, getCourseStudents, enrollStudent, markDiscussionSeen,
  getLectures, signAttendanceSound,
  downloadAttendanceCSV,
  getAssignments, createAssignment, updateAssignment, deleteAssignment, deleteAssignmentFile,
  getSubmissions, createSubmission, compareSubmissions,
  getPolls, createPoll, respondToPoll, setPollOpen, deletePoll,
  getComments, createComment,
} from '../services/api';
import { startListeningForSound } from '../services/soundAuth';
import usePolling from '../hooks/usePolling';
import {
  Typography, Box, Tabs, Tab, Grid, Card, Button, TextField, LinearProgress,
  Table, TableHead, TableRow, TableCell, TableBody, Switch, FormControlLabel, Divider, Link,
  Accordion, AccordionSummary, AccordionDetails,
} from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import LectureSummaryPanel from '../components/LectureSummaryPanel';
import AddIcon from '@mui/icons-material/Add';
import MicIcon from '@mui/icons-material/Mic';
import StopIcon from '@mui/icons-material/Stop';
import DownloadIcon from '@mui/icons-material/Download';
import { PageHeader, SectionTitle, EmptyState, Loading, Toast, courseColor } from '../components/ui';
import MenuBookOutlinedIcon from '@mui/icons-material/MenuBookOutlined';
import EventAvailableOutlinedIcon from '@mui/icons-material/EventAvailableOutlined';
import AssignmentOutlinedIcon from '@mui/icons-material/AssignmentOutlined';
import HowToVoteOutlinedIcon from '@mui/icons-material/HowToVoteOutlined';
import AutoAwesomeOutlinedIcon from '@mui/icons-material/AutoAwesomeOutlined';
import ForumOutlinedIcon from '@mui/icons-material/ForumOutlined';
import GroupsOutlinedIcon from '@mui/icons-material/GroupsOutlined';
import { AttendanceStatusChip } from '../components/StatusChips';
import LecturerAttendance, { formatLectureDate } from '../components/LecturerAttendance';
import AssignmentCard from '../components/AssignmentCard';
import {
  SubmitSolutionDialog, ComparisonDialog, CreateAssignmentDialog, SubmissionsDialog, toDateTimeInput,
} from '../components/AssignmentDialogs';
import PollCard, { CreatePollDialog } from '../components/PollCard';

const monoSx = { fontFamily: 'ui-monospace, Consolas, monospace' };

export default function CourseDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const isLecturer = user?.role === 'lecturer';

  const [course, setCourse] = useState(null);
  // The open tab lives in the URL (?tab=polls), so links can open a specific tab
  // and the browser's back button works between tabs.
  const TAB_KEYS = ['attendance', 'assignments', 'polls', 'summaries', 'discussion', 'students'];
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedTab = TAB_KEYS.indexOf(searchParams.get('tab'));
  const tab = requestedTab === -1 || (requestedTab === 5 && !isLecturer) ? 0 : requestedTab;
  const setTab = (index) => setSearchParams({ tab: TAB_KEYS[index] });
  const [msg, setMsg] = useState({ text: '', type: 'info' });

  // Attendance state (the lecturer's side lives in <LecturerAttendance />)
  const [myLectures, setMyLectures] = useState([]); // student: lectures with my_status
  const [soundToken, setSoundToken] = useState('');
  const [students, setStudents] = useState([]);
  const [showManualBox, setShowManualBox] = useState(false);

  // Audio state (student listening)
  const [isListening, setIsListening] = useState(false);
  const [audioStatus, setAudioStatus] = useState('');
  const [spectrumData, setSpectrumData] = useState({ freq: 0, energy: 0 });
  const audioListenerRef = useRef(null);

  // Assignments & submissions state
  const [assignments, setAssignments] = useState([]);
  const [newAssignment, setNewAssignment] = useState({ title: '', prompt_text: '', due_date: '' });
  const [openAssignDialog, setOpenAssignDialog] = useState(false);
  const [editingAssignment, setEditingAssignment] = useState(null); // { id, title, prompt_text, due_date }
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

  // Summaries tab: the course's lectures, each with its summaries
  const [summaryLectures, setSummaryLectures] = useState([]);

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
        if (isLecturer) getCourseStudents(courseId).then((r) => setStudents(r.data));
        else loadMyLectures();
        break;
      case 1: // Assignments
        getAssignments(courseId).then((r) => setAssignments(r.data));
        break;
      case 2: // Polls
        getPolls(courseId).then((r) => setPolls(r.data));
        break;
      case 3: // Lecture summaries (one section per lecture)
        getLectures(courseId).then((r) => setSummaryLectures(r.data));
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

  // Opening the Discussion tab marks its messages as read (and again when leaving it,
  // so messages that arrived while it was open aren't counted as new on the dashboard)
  useEffect(() => {
    if (!course || tab !== 4) return undefined;
    const markSeen = () => markDiscussionSeen(course.id).catch(() => {});
    markSeen();
    return markSeen;
  }, [course, tab]);

  // Live updates: while the Polls or Discussion tab is open, re-fetch it every
  // 3 seconds so new votes and messages from others appear without a reload.
  const LIVE_TABS = [2, 4];
  usePolling(() => loadTabData(tab), 3000, Boolean(course) && LIVE_TABS.includes(tab));

  const showMsg = (text, type = 'info') => {
    setMsg({ text, type });
    setTimeout(() => setMsg({ text: '', type: 'info' }), 4000);
  };

  // ── Attendance Handlers (student) ──
  function loadMyLectures() {
    getLectures(parseInt(id)).then((r) => setMyLectures(r.data));
  }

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
            loadMyLectures();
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
      loadMyLectures();
    } catch (err) {
      showMsg(
        err.response?.status === 400 ? "That code isn't valid. Check it and try again." : err.response?.data?.error || 'Check-in failed',
        'error',
      );
    }
  };

  // ── Assignment Handlers ──
  const handleCreateAssignment = async (files = []) => {
    try {
      await createAssignment({
        course: parseInt(id),
        title: newAssignment.title,
        prompt_text: newAssignment.prompt_text,
        due_date: newAssignment.due_date || null,
      }, files);
      setOpenAssignDialog(false);
      setNewAssignment({ title: '', prompt_text: '', due_date: '' });
      loadTabData(1);
      showMsg('Assignment published', 'success');
    } catch (err) {
      showMsg(err.response?.data?.detail || 'Failed to create assignment', 'error');
    }
  };

  const handleSaveAssignmentEdit = async (files = []) => {
    const { id: assignmentId, title, prompt_text, due_date } = editingAssignment;
    try {
      await updateAssignment(assignmentId, { title, prompt_text, due_date: due_date || null }, files);
      showMsg('Assignment updated', 'success');
      setEditingAssignment(null);
      loadTabData(1);
    } catch (err) {
      showMsg(err.response?.data?.detail || 'Could not update the assignment', 'error');
    }
  };

  // Removing an already-saved instructions file happens right away (not on Save)
  const handleRemoveAssignmentFile = async (file) => {
    try {
      await deleteAssignmentFile(editingAssignment.id, file.id);
      setEditingAssignment((prev) => ({ ...prev, files: prev.files.filter((f) => f.id !== file.id) }));
      loadTabData(1);
    } catch (err) {
      showMsg('Could not remove the file', 'error');
    }
  };

  const handleDeleteAssignment = async (assignment) => {
    try {
      await deleteAssignment(assignment.id);
      setAssignments((prev) => prev.filter((a) => a.id !== assignment.id));
      showMsg('Assignment deleted', 'success');
    } catch (err) {
      showMsg(err.response?.data?.detail || 'Could not delete the assignment', 'error');
    }
  };

  const handleSubmitSolution = async (files = []) => {
    if ((!submissionText.trim() && !files.length) || !selectedAssignment) return;
    setIsSubmitting(true);
    try {
      const res = await createSubmission({
        assignment: selectedAssignment.id,
        code_content: submissionText,
      }, files);
      if (res.data.review_status === 'ready') {
        showMsg(`Submitted. Score: ${res.data.score}/100. See the feedback in Submissions.`, 'success');
      } else {
        showMsg('Submitted. The AI review isn\'t available right now; use "Review again" in Submissions.', 'warning');
      }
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
      // Show the choice in green right away, before the next refresh
      setPolls((prev) => prev.map((p) => (p.id === pollId ? { ...p, my_vote: optIdx } : p)));
      showMsg('Your vote was recorded', 'success');
      loadTabData(2);
    } catch (err) {
      showMsg(err.response?.data?.error || 'Vote failed', 'error');
    }
  };

  const handleTogglePollOpen = async (poll) => {
    try {
      await setPollOpen(poll.id, !poll.is_active);
      showMsg(poll.is_active ? 'Poll closed. No more answers are accepted.' : 'Poll reopened', 'success');
      loadTabData(2);
    } catch (err) {
      showMsg(err.response?.data?.detail || 'Could not update poll', 'error');
    }
  };

  const handleDeletePoll = async (poll) => {
    try {
      await deletePoll(poll.id);
      setPolls((prev) => prev.filter((p) => p.id !== poll.id));
      showMsg('Poll deleted', 'success');
    } catch (err) {
      showMsg(err.response?.data?.detail || 'Could not delete poll', 'error');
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

  return (
    <>
      <PageHeader
        backTo="/courses"
        backLabel="Courses"
        title={course.name}
        icon={MenuBookOutlinedIcon}
        iconColor={courseColor(course.code)}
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
        <Tab icon={<EventAvailableOutlinedIcon fontSize="small" />} iconPosition="start" label="Attendance" />
        <Tab icon={<AssignmentOutlinedIcon fontSize="small" />} iconPosition="start" label="Assignments" />
        <Tab icon={<HowToVoteOutlinedIcon fontSize="small" />} iconPosition="start" label="Polls" />
        <Tab icon={<AutoAwesomeOutlinedIcon fontSize="small" />} iconPosition="start" label="Summaries" />
        <Tab icon={<ForumOutlinedIcon fontSize="small" />} iconPosition="start" label="Discussion" />
        {isLecturer && <Tab icon={<GroupsOutlinedIcon fontSize="small" />} iconPosition="start" label="Students" />}
      </Tabs>

      {/* ───────────── Attendance ───────────── */}
      {tab === 0 && isLecturer && <LecturerAttendance course={course} showMsg={showMsg} />}

      {tab === 0 && !isLecturer && (
        <>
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

          <SectionTitle
            action={(() => {
              // Same rule as the lecturer's overview: lectures up to today, late counts as attended
              const today = new Date().toLocaleDateString('en-CA');
              const past = myLectures.filter((l) => l.date <= today);
              if (past.length === 0) return null;
              const attended = past.filter((l) => l.my_status === 'present' || l.my_status === 'late').length;
              const rate = Math.round((attended * 100) / past.length);
              const color = rate < 70 ? 'error.main' : rate < 85 ? 'warning.main' : 'success.main';
              return (
                <Typography variant="body2" color="text.secondary">
                  {attended} of {past.length} lectures ·{' '}
                  <Box component="span" sx={{ color, fontWeight: 600 }}>{rate}%</Box>
                </Typography>
              );
            })()}
          >
            Your attendance
          </SectionTitle>
          {myLectures.length === 0 ? (
            <EmptyState title="No lectures yet" description="Lectures will appear here once your lecturer creates them." />
          ) : (
            <Card>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableCell>Lecture</TableCell>
                    <TableCell>Date</TableCell>
                    <TableCell align="right">Status</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {myLectures.map((l) => (
                    <TableRow key={l.id}>
                      <TableCell>
                        <Typography variant="body2" sx={{ fontWeight: 500 }}>Lecture {l.number}</Typography>
                        {l.topic && <Typography variant="caption" color="text.secondary">{l.topic}</Typography>}
                      </TableCell>
                      <TableCell sx={{ color: 'text.secondary' }}>
                        {formatLectureDate(l.date, { day: 'numeric', month: 'short' })}
                      </TableCell>
                      <TableCell align="right"><AttendanceStatusChip status={l.my_status} /></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Card>
          )}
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
                  onEdit={(assignment) => setEditingAssignment({
                    id: assignment.id,
                    title: assignment.title,
                    prompt_text: assignment.prompt_text,
                    due_date: toDateTimeInput(assignment.due_date),
                    files: assignment.files || [],
                  })}
                  onDelete={handleDeleteAssignment}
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
          <SubmissionsDialog
            open={openSubmissionsModal}
            assignment={selectedAssignment}
            submissions={submissions}
            onClose={() => setOpenSubmissionsModal(false)}
            onGraded={(updated) => {
              setSubmissions((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
              showMsg(`Grade saved for ${updated.student_name}`, 'success');
            }}
          />

          <ComparisonDialog comparison={comparison} onClose={() => setComparison(null)} />

          {editingAssignment && (
            <CreateAssignmentDialog
              open
              editing
              value={editingAssignment}
              onChange={setEditingAssignment}
              onClose={() => setEditingAssignment(null)}
              onSubmit={handleSaveAssignmentEdit}
              existingFiles={editingAssignment.files}
              onRemoveExistingFile={handleRemoveAssignmentFile}
            />
          )}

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
                  <PollCard
                    poll={poll}
                    isLecturer={isLecturer}
                    onVote={handleVote}
                    onToggleOpen={handleTogglePollOpen}
                    onDelete={handleDeletePoll}
                  />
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
          <SectionTitle>Lecture summaries</SectionTitle>

          {summaryLectures.length === 0 ? (
            <EmptyState
              title="No lectures yet"
              description={isLecturer
                ? 'Create a lecture in the Attendance tab, then upload its recording here.'
                : 'Summaries will appear here, one per lecture.'}
            />
          ) : (
            <Box>
              {summaryLectures.map((l, idx) => {
                const latest = l.summaries?.[0];
                const state = !latest ? { text: 'No summary', color: 'text.secondary' }
                  : latest.status === 'ready' ? { text: 'Summary ready', color: 'success.main' }
                  : latest.status === 'processing' ? { text: 'Processing…', color: 'warning.main' }
                  : { text: 'Failed', color: 'error.main' };
                return (
                  <Accordion
                    key={l.id}
                    disableGutters
                    elevation={0}
                    defaultExpanded={idx === 0 && Boolean(latest)}
                    sx={{
                      border: '1px solid',
                      borderColor: 'divider',
                      '&:not(:last-of-type)': { borderBottom: 0 },
                      '&:first-of-type': { borderTopLeftRadius: 12, borderTopRightRadius: 12 },
                      '&:last-of-type': { borderBottomLeftRadius: 12, borderBottomRightRadius: 12 },
                      '&:before': { display: 'none' },
                    }}
                  >
                    <AccordionSummary expandIcon={<ExpandMoreIcon />} sx={{ px: 2.5 }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, width: '100%', pr: 1 }}>
                        <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                          <Typography variant="subtitle2" noWrap>
                            Lecture {l.number}{l.topic && ` · ${l.topic}`}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">{formatLectureDate(l.date)}</Typography>
                        </Box>
                        <Typography variant="caption" sx={{ color: state.color, fontWeight: 500, flexShrink: 0 }}>
                          {state.text}
                        </Typography>
                      </Box>
                    </AccordionSummary>
                    <AccordionDetails sx={{ px: 2.5, pb: 2.5, pt: 2, borderTop: '1px solid', borderColor: 'divider' }}>
                      <LectureSummaryPanel lecture={l} isLecturer={isLecturer} onChanged={() => loadTabData(3)} />
                    </AccordionDetails>
                  </Accordion>
                );
              })}
            </Box>
          )}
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
