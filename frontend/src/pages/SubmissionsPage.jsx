import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { getSubmissions, triggerSubmissionReview, getCourses } from '../services/api';
import { useNavigate } from 'react-router-dom';
import {
  Box, Button, Typography, Grid, Accordion, AccordionSummary, AccordionDetails,
  FormControl, InputLabel, Select, MenuItem,
} from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import { PageHeader, EmptyState, Loading, Toast } from '../components/ui';
import { ScoreChip } from '../components/StatusChips';
import FeedbackText from '../components/FeedbackText';

export default function SubmissionsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const isLecturer = user?.role === 'lecturer';

  const [submissions, setSubmissions] = useState([]);
  const [courses, setCourses] = useState([]);
  const [courseFilter, setCourseFilter] = useState('all'); // course code, or 'all'
  const [loading, setLoading] = useState(true);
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
    try {
      await triggerSubmissionReview(id);
      showMsg('Review updated', 'success');
      fetchData();
    } catch (err) {
      showMsg('Re-evaluation failed', 'error');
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
                    </Typography>
                  </Box>
                  <ScoreChip score={s.score} />
                </Box>
              </AccordionSummary>

              <AccordionDetails sx={{ px: 2.5, pb: 2.5, borderTop: '1px solid', borderColor: 'divider' }}>
                <Grid container spacing={3} sx={{ pt: 1 }}>
                  <Grid size={{ xs: 12, md: 6 }}>
                    <Typography variant="overline" color="text.secondary">Code</Typography>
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
                        fontSize: '0.8125rem',
                        fontFamily: 'ui-monospace, Consolas, monospace',
                        maxHeight: 360,
                      }}
                    >
                      {s.code_content}
                    </Box>
                  </Grid>

                  <Grid size={{ xs: 12, md: 6 }}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Typography variant="overline" color="text.secondary">Feedback</Typography>
                      <Button size="small" onClick={() => handleReRunReview(s.id)}>Review again</Button>
                    </Box>
                    {s.llm_feedback
                      ? <FeedbackText text={s.llm_feedback} />
                      : <Typography variant="body2" color="text.secondary">Review in progress…</Typography>}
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
