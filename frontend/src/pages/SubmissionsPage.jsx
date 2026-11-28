import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { getSubmissions, triggerSubmissionReview, getCourses } from '../services/api';
import { useNavigate } from 'react-router-dom';
import {
  Box, Button, Typography, Grid, Accordion, AccordionSummary, AccordionDetails,
  FormControl, InputLabel, Select, MenuItem, LinearProgress, Alert,
} from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import { PageHeader, EmptyState, Loading, Toast, ACCENTS } from '../components/ui';
import TaskAltIcon from '@mui/icons-material/TaskAlt';
import { ScoreChip } from '../components/StatusChips';
import FeedbackText from '../components/FeedbackText';
import { AttachedFiles, GradeEditor } from '../components/AssignmentDialogs';

export default function SubmissionsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const isLecturer = user?.role === 'lecturer';

  const [submissions, setSubmissions] = useState([]);
  const [courses, setCourses] = useState([]);
  const [courseFilter, setCourseFilter] = useState('all'); // course code, or 'all'
  const [loading, setLoading] = useState(true);
  const [reviewingId, setReviewingId] = useState(null); // submission currently being re-reviewed
  const [editingId, setEditingId] = useState(null); // lecturer: submission whose grade is being edited
  const [msg, setMsg] = useState({ text: '', type: 'info' });

  const fetchData = async () => {
    try {
      const [res, courseRes] = await Promise.all([getSubmissions(), getCourses()]);
      setSubmissions(res.data);
      setCourses(courseRes.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const showMsg = (text, type = 'info') => {
    setMsg({ text, type });
    setTimeout(() => setMsg({ text: '', type: 'info' }), 4000);
  };

  const handleReRunReview = async (id) => {
    setReviewingId(id);
    try {
      const res = await triggerSubmissionReview(id);
      setSubmissions((prev) => prev.map((s) => (s.id === id ? res.data : s)));
      if (res.data.review_status === 'ready') showMsg(`Reviewed. Score: ${res.data.score}/100`, 'success');
      else showMsg('The AI review isn\'t available right now. Try again in a minute.', 'warning');
    } catch (err) {
      showMsg('Review failed', 'error');
    } finally {
      setReviewingId(null);
    }
  };

  if (loading) return <Loading />;

  const visible = courseFilter === 'all'
    ? submissions
    : submissions.filter((s) => s.course_code === courseFilter);

  return (
    <>
      <PageHeader
        title="Submissions"
        icon={TaskAltIcon}
        iconColor={ACCENTS.violet}
        subtitle={isLecturer ? 'Everything your students have submitted.' : 'Your submitted work, scores and feedback.'}
        action={courses.length > 1 && (
          <FormControl sx={{ minWidth: 220 }}>
            <InputLabel>Course</InputLabel>
            <Select value={courseFilter} label="Course" onChange={(e) => setCourseFilter(e.target.value)}>
              <MenuItem value="all">All courses</MenuItem>
              {courses.map((c) => (
                <MenuItem key={c.id} value={c.code}>{c.code} — {c.name}</MenuItem>
              ))}
            </Select>
          </FormControl>
        )}
      />

      {submissions.length === 0 ? (
        <EmptyState
          icon={TaskAltIcon}
          title="No submissions yet"
          action={!isLecturer && (
            <Button variant="contained" onClick={() => navigate('/assignments')}>Go to assignments</Button>
          )}
        />
      ) : visible.length === 0 ? (
        <EmptyState
          title="No submissions in this course"
          action={<Button onClick={() => setCourseFilter('all')}>Show all courses</Button>}
        />
      ) : (
        <Box>
          {visible.map((s) => (
            <Accordion
              key={s.id}
              disableGutters
              elevation={0}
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
                      {s.assignment_title || `Assignment #${s.assignment}`}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {s.course_code}
                      {isLecturer && ` · ${s.student_name}`}
                      {` · ${new Date(s.submitted_at).toLocaleDateString()}`}
                      {s.edited_by_lecturer && (isLecturer ? ' · Edited by you' : ' · Graded by your lecturer')}
                    </Typography>
                  </Box>
                  <ScoreChip score={s.review_status === 'ready' ? s.score : null} />
                </Box>
              </AccordionSummary>

              <AccordionDetails sx={{ px: 2.5, pb: 2.5, borderTop: '1px solid', borderColor: 'divider' }}>
                <Grid container spacing={3} sx={{ pt: 1 }}>
                  <Grid size={{ xs: 12, md: 6 }}>
                    <AttachedFiles submissionId={s.id} files={s.files} />
                    {s.code_content && (
                      <>
                        <Typography variant="overline" color="text.secondary">Answer</Typography>
                        <Box
                          component="pre"
                          sx={{
                            m: 0,
                            p: 2,
                            bgcolor: 'background.default',
                            border: '1px solid',
                            borderColor: 'divider',
                            borderRadius: 2,
                            overflow: 'auto',
                            whiteSpace: 'pre-wrap', // keeps code indentation, wraps long text lines
                            fontSize: '0.875rem',
                            fontFamily: 'inherit',
                            maxHeight: 360,
                          }}
                        >
                          {s.code_content}
                        </Box>
                      </>
                    )}
                  </Grid>

                  <Grid size={{ xs: 12, md: 6 }}>
                    {isLecturer && editingId === s.id ? (
                      <GradeEditor
                        submission={s}
                        onSaved={(updated) => {
                          setSubmissions((prev) => prev.map((x) => (x.id === updated.id ? updated : x)));
                          setEditingId(null);
                          showMsg(`Grade saved for ${updated.student_name}`, 'success');
                        }}
                        onCancel={() => setEditingId(null)}
                      />
                    ) : (
                      <>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1 }}>
                          <Typography variant="overline" color="text.secondary">
                            {s.edited_by_lecturer ? (isLecturer ? 'Feedback (edited by you)' : 'Feedback from your lecturer') : 'Feedback'}
                          </Typography>
                          <Box sx={{ display: 'flex', gap: 0.5 }}>
                            {isLecturer && (
                              <Button size="small" onClick={() => setEditingId(s.id)}>Edit grade</Button>
                            )}
                            {/* A student can't re-run the AI on a grade the lecturer set */}
                            {(isLecturer || !s.edited_by_lecturer) && (
                              <Button
                                size="small"
                                color="inherit"
                                sx={{ color: 'text.secondary' }}
                                disabled={reviewingId === s.id}
                                onClick={() => handleReRunReview(s.id)}
                              >
                                {reviewingId === s.id ? 'Reviewing…' : 'Review again'}
                              </Button>
                            )}
                          </Box>
                        </Box>
                        {reviewingId === s.id && <LinearProgress sx={{ mb: 1.5, borderRadius: 3 }} />}
                        {s.review_status === 'ready' && <FeedbackText text={s.llm_feedback} />}
                        {s.review_status === 'failed' && (
                          <Alert severity="warning">
                            The AI review isn't available right now. The submission is saved; click "Review again" later.
                            <Typography variant="caption" component="div" sx={{ mt: 0.5, opacity: 0.8 }}>{s.review_error}</Typography>
                          </Alert>
                        )}
                        {s.review_status === 'pending' && (
                          <Typography variant="body2" color="text.secondary">Review pending…</Typography>
                        )}
                      </>
                    )}
                  </Grid>
                </Grid>
              </AccordionDetails>
            </Accordion>
          ))}
        </Box>
      )}

      <Toast msg={msg} onClose={() => setMsg({ text: '', type: 'info' })} />
    </>
  );
}
