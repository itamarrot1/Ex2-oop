import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  getAssignments, createAssignment, createSubmission,
  compareSubmissions, getCourses
} from '../services/api';
import { useNavigate } from 'react-router-dom';
import {
  Container, Typography, Box, Grid, Card, CardContent, CardActions,
  Button, Chip, TextField, Dialog, DialogTitle, DialogContent,
  DialogActions, Alert, CircularProgress, FormControl, InputLabel,
  Select, MenuItem, Table, TableHead, TableRow, TableCell, TableBody,
  Tabs, Tab
} from '@mui/material';
import AssignmentIcon from '@mui/icons-material/Assignment';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import AssessmentIcon from '@mui/icons-material/Assessment';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';

export default function AssignmentsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const isLecturer = user?.role === 'lecturer';

  const [assignments, setAssignments] = useState([]);
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [msg, setMsg] = useState({ text: '', type: 'info' });

  // Submit modal
  const [selectedAssignment, setSelectedAssignment] = useState(null);
  const [submissionText, setSubmissionText] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [openSubmitDialog, setOpenSubmitDialog] = useState(false);

  // Compare modal
  const [comparison, setComparison] = useState(null);

  // Create assignment modal (lecturer)
  const [openCreateDialog, setOpenCreateDialog] = useState(false);
  const [newAssignment, setNewAssignment] = useState({
    course: '', title: '', prompt_text: '', due_date: ''
  });

  const fetchData = async () => {
    try {
      const [assignRes, courseRes] = await Promise.all([
        getAssignments(),
        getCourses()
      ]);
      setAssignments(assignRes.data);
      setCourses(courseRes.data);
      if (courseRes.data.length > 0 && !newAssignment.course) {
        setNewAssignment(prev => ({ ...prev, course: courseRes.data[0].id }));
      }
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

  const handleSubmitCode = async () => {
    if (!submissionText.trim() || !selectedAssignment) return;
    setIsSubmitting(true);
    try {
      await createSubmission({
        assignment: selectedAssignment.id,
        code_content: submissionText,
      });
      showMsg('🎉 Homework submitted! Instant AI deep review generated.', 'success');
      setOpenSubmitDialog(false);
      setSubmissionText('');
      fetchData();
    } catch (err) {
      showMsg(err.response?.data?.detail || err.response?.data?.error || 'Submission failed', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOpenCompare = async (assignmentId) => {
    try {
      const res = await compareSubmissions(assignmentId);
      setComparison(res.data);
    } catch (err) {
      showMsg(err.response?.data?.error || 'Submit your solution first to see peer comparison!', 'warning');
    }
  };

  const handleCreateAssignment = async () => {
    if (!newAssignment.title.trim() || !newAssignment.course) {
      showMsg('Please fill in course and title', 'warning');
      return;
    }
    try {
      await createAssignment(newAssignment);
      showMsg('Assignment published to class!', 'success');
      setOpenCreateDialog(false);
      setNewAssignment({ course: courses[0]?.id || '', title: '', prompt_text: '', due_date: '' });
      fetchData();
    } catch (err) {
      showMsg('Failed to create assignment', 'error');
    }
  };

  const filteredAssignments = assignments.filter((a) => {
    if (filter === 'all') return true;
    if (filter === 'upcoming') {
      if (!a.due_date) return true;
      return new Date(a.due_date) > new Date();
    }
    return true;
  });

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', mt: 8 }}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Container maxWidth="lg" sx={{ mt: 4, pb: 8 }}>
      {/* Header */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3, flexWrap: 'wrap', gap: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <Button
            variant="text"
            startIcon={<ArrowBackIcon />}
            onClick={() => navigate('/dashboard')}
            sx={{ color: 'text.secondary', mr: 1 }}
          >
            Dashboard
          </Button>
          <Box>
            <Typography variant="h4" sx={{ fontWeight: 700, color: '#0F172A' }}>
              📝 Assignments Hub
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {isLecturer
                ? 'Create, manage, and inspect assignments across your taught courses'
                : 'Browse homework, submit solutions, and review AI feedback'}
            </Typography>
          </Box>
        </Box>

        {isLecturer && (
          <Button
            variant="contained"
            color="primary"
            startIcon={<AssignmentIcon />}
            onClick={() => setOpenCreateDialog(true)}
            sx={{ borderRadius: 2, px: 3, py: 1 }}
          >
            + Create Assignment
          </Button>
        )}
      </Box>

      {msg.text && (
        <Alert severity={msg.type} sx={{ mb: 3, borderRadius: 2 }}>
          {msg.text}
        </Alert>
      )}

      {/* Filter Tabs */}
      <Box sx={{ mb: 3, borderBottom: 1, borderColor: 'divider' }}>
        <Tabs value={filter} onChange={(e, v) => setFilter(v)}>
          <Tab value="all" label={`All Assignments (${assignments.length})`} />
          <Tab value="upcoming" label="Active / Upcoming" />
        </Tabs>
      </Box>

      {filteredAssignments.length === 0 ? (
        <Card sx={{ p: 6, textAlign: 'center', borderRadius: 3, bgcolor: '#F8FAFC' }}>
          <AssignmentIcon sx={{ fontSize: 50, color: '#94A3B8', mb: 1.5 }} />
          <Typography variant="h6" color="text.secondary">
            No assignments found.
          </Typography>
        </Card>
      ) : (
        <Grid container spacing={3}>
          {filteredAssignments.map((a) => {
            const isDueSoon = a.due_date && new Date(a.due_date) < new Date(Date.now() + 86400000 * 3);
            const isPastDue = a.due_date && new Date(a.due_date) < new Date();

            return (
              <Grid item xs={12} md={6} key={a.id}>
                <Card
                  elevation={0}
                  sx={{
                    borderRadius: 3,
                    border: '1px solid #E2E8F0',
                    transition: 'all 0.2s ease',
                    '&:hover': {
                      boxShadow: '0 10px 25px -5px rgba(0,0,0,0.08)',
                      borderColor: '#CBD5E1',
                    },
                    height: '100%',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                  }}
                >
                  <CardContent sx={{ p: 3 }}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
                      <Chip
                        label={a.course_code || `Course #${a.course}`}
                        size="small"
                        sx={{
                          fontWeight: 700,
                          bgcolor: '#EEF2FF',
                          color: '#4F46E5',
                          borderRadius: 1.5,
                        }}
                      />
                      {a.due_date && (
                        <Chip
                          icon={<AccessTimeIcon sx={{ fontSize: '1rem !important' }} />}
                          label={
                            isPastDue
                              ? 'Expired'
                              : `Due ${new Date(a.due_date).toLocaleDateString()}`
                          }
                          size="small"
                          color={isPastDue ? 'error' : isDueSoon ? 'warning' : 'default'}
                          sx={{ fontWeight: 600, fontSize: '0.75rem' }}
                        />
                      )}
                    </Box>

                    <Typography variant="h6" sx={{ fontWeight: 700, color: '#1E293B', mb: 1 }}>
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

                    <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 500 }}>
                      📊 {a.submission_count} student submission{a.submission_count === 1 ? '' : 's'}
                    </Typography>
                  </CardContent>

                  <CardActions sx={{ px: 3, pb: 3, pt: 0, gap: 1, flexWrap: 'wrap' }}>
                    {!isLecturer ? (
                      <Button
                        variant="contained"
                        size="small"
                        startIcon={<AutoAwesomeIcon />}
                        onClick={() => {
                          setSelectedAssignment(a);
                          setOpenSubmitDialog(true);
                        }}
                        sx={{
                          borderRadius: 2,
                          bgcolor: '#4F46E5',
                          '&:hover': { bgcolor: '#4338CA' },
                        }}
                      >
                        Submit & AI Review
                      </Button>
                    ) : (
                      <Button
                        variant="outlined"
                        size="small"
                        onClick={() => navigate(`/courses/${a.course}`)}
                        sx={{ borderRadius: 2 }}
                      >
                        Inspect Submissions
                      </Button>
                    )}

                    <Button
                      variant="outlined"
                      size="small"
                      startIcon={<AssessmentIcon />}
                      onClick={() => handleOpenCompare(a.id)}
                      sx={{ borderRadius: 2, color: '#475569', borderColor: '#CBD5E1' }}
                    >
                      Anonymous Peer Compare
                    </Button>
                  </CardActions>
                </Card>
              </Grid>
            );
          })}
        </Grid>
      )}

      {/* Submission Modal */}
      <Dialog
        open={openSubmitDialog}
        onClose={() => setOpenSubmitDialog(false)}
        maxWidth="md"
        fullWidth
        PaperProps={{ sx: { borderRadius: 3 } }}
      >
        <DialogTitle sx={{ fontWeight: 700, pb: 1 }}>
          🚀 Submit Solution: {selectedAssignment?.title}
        </DialogTitle>
        <DialogContent>
          <Box sx={{ mb: 2, p: 2, bgcolor: '#F8FAFC', borderRadius: 2, border: '1px solid #E2E8F0' }}>
            <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700, textTransform: 'uppercase' }}>
              Assignment Prompt:
            </Typography>
            <Typography variant="body2" sx={{ mt: 0.5 }}>
              {selectedAssignment?.prompt_text}
            </Typography>
          </Box>

          <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 1 }}>
            Your Code / Solution:
          </Typography>
          <TextField
            fullWidth
            multiline
            rows={8}
            placeholder="// Paste your OOP implementation here (Python, Java, C++, JS)..."
            value={submissionText}
            onChange={(e) => setSubmissionText(e.target.value)}
            sx={{
              fontFamily: 'monospace',
              '& .MuiInputBase-input': { fontFamily: 'monospace', fontSize: '0.9rem' },
            }}
          />
        </DialogContent>
        <DialogActions sx={{ p: 2.5, pt: 0 }}>
          <Button onClick={() => setOpenSubmitDialog(false)} sx={{ borderRadius: 2 }}>
            Cancel
          </Button>
          <Button
            variant="contained"
            color="primary"
            startIcon={<AutoAwesomeIcon />}
            disabled={isSubmitting || !submissionText.trim()}
            onClick={handleSubmitCode}
            sx={{ borderRadius: 2, px: 3 }}
          >
            {isSubmitting ? 'Evaluating with AI...' : 'Submit & Review'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Peer Comparison Modal */}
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
            <Grid container spacing={2} sx={{ mb: 3 }}>
              <Grid item xs={3}>
                <Card sx={{ p: 1.5, textAlign: 'center', bgcolor: '#F8FAFC' }}>
                  <Typography variant="caption" color="text.secondary">Class Avg</Typography>
                  <Typography variant="h5" sx={{ fontWeight: 700, color: '#4F46E5' }}>
                    {comparison.statistics.average_score?.toFixed(1) || 'N/A'}
                  </Typography>
                </Card>
              </Grid>
              <Grid item xs={3}>
                <Card sx={{ p: 1.5, textAlign: 'center', bgcolor: '#F8FAFC' }}>
                  <Typography variant="caption" color="text.secondary">Highest</Typography>
                  <Typography variant="h5" sx={{ fontWeight: 700, color: '#10B981' }}>
                    {comparison.statistics.max_score || 'N/A'}
                  </Typography>
                </Card>
              </Grid>
              <Grid item xs={3}>
                <Card sx={{ p: 1.5, textAlign: 'center', bgcolor: '#F8FAFC' }}>
                  <Typography variant="caption" color="text.secondary">Lowest</Typography>
                  <Typography variant="h5" sx={{ fontWeight: 700, color: '#F59E0B' }}>
                    {comparison.statistics.min_score || 'N/A'}
                  </Typography>
                </Card>
              </Grid>
              <Grid item xs={3}>
                <Card sx={{ p: 1.5, textAlign: 'center', bgcolor: '#F8FAFC' }}>
                  <Typography variant="caption" color="text.secondary">Submissions</Typography>
                  <Typography variant="h5" sx={{ fontWeight: 700, color: '#64748B' }}>
                    {comparison.statistics.total_submissions}
                  </Typography>
                </Card>
              </Grid>
            </Grid>
          )}

          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell sx={{ fontWeight: 700 }}>Anonymous Peer</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Score</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>AI Feedback Summary</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Date</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {comparison?.submissions?.map((s, idx) => (
                <TableRow key={s.id}>
                  <TableCell sx={{ fontWeight: 600 }}>Student #{idx + 1}</TableCell>
                  <TableCell>
                    <Chip
                      label={`${s.score}/100`}
                      size="small"
                      color={s.score >= 80 ? 'success' : s.score >= 60 ? 'warning' : 'default'}
                      sx={{ fontWeight: 700 }}
                    />
                  </TableCell>
                  <TableCell sx={{ maxWidth: 300, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {s.llm_feedback?.substring(0, 80)}...
                  </TableCell>
                  <TableCell>{new Date(s.submitted_at).toLocaleDateString()}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setComparison(null)}>Close</Button>
        </DialogActions>
      </Dialog>

      {/* Create Assignment Modal (Lecturer) */}
      <Dialog
        open={openCreateDialog}
        onClose={() => setOpenCreateDialog(false)}
        maxWidth="sm"
        fullWidth
        PaperProps={{ sx: { borderRadius: 3 } }}
      >
        <DialogTitle sx={{ fontWeight: 700 }}>Create New Assignment</DialogTitle>
        <DialogContent>
          <FormControl fullWidth margin="normal" size="small">
            <InputLabel>Target Course</InputLabel>
            <Select
              value={newAssignment.course}
              label="Target Course"
              onChange={(e) => setNewAssignment({ ...newAssignment, course: e.target.value })}
            >
              {courses.map((c) => (
                <MenuItem key={c.id} value={c.id}>
                  {c.code} — {c.name}
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          <TextField
            fullWidth
            label="Assignment Title"
            margin="normal"
            size="small"
            value={newAssignment.title}
            onChange={(e) => setNewAssignment({ ...newAssignment, title: e.target.value })}
            placeholder="e.g. Ex3: Factory Pattern Implementation"
          />

          <TextField
            fullWidth
            label="Instructions & Requirements"
            margin="normal"
            multiline
            rows={4}
            value={newAssignment.prompt_text}
            onChange={(e) => setNewAssignment({ ...newAssignment, prompt_text: e.target.value })}
          />

          <TextField
            fullWidth
            label="Due Date & Time"
            type="datetime-local"
            margin="normal"
            size="small"
            InputLabelProps={{ shrink: true }}
            value={newAssignment.due_date}
            onChange={(e) => setNewAssignment({ ...newAssignment, due_date: e.target.value })}
          />
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setOpenCreateDialog(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleCreateAssignment}>
            Publish
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
}
