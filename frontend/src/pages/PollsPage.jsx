import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { getPolls, createPoll, respondToPoll, getCourses } from '../services/api';
import { useNavigate } from 'react-router-dom';
import {
  Container, Typography, Box, Card, CardContent, Button,
  Chip, Grid, Alert, CircularProgress, LinearProgress,
  Dialog, DialogTitle, DialogContent, DialogActions,
  TextField, FormControl, InputLabel, Select, MenuItem
} from '@mui/material';
import PollIcon from '@mui/icons-material/Poll';
import HowToVoteIcon from '@mui/icons-material/HowToVote';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';

export default function PollsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const isLecturer = user?.role === 'lecturer';

  const [polls, setPolls] = useState([]);
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState({ text: '', type: 'info' });

  // Create poll modal
  const [openCreateDialog, setOpenCreateDialog] = useState(false);
  const [newPoll, setNewPoll] = useState({
    course: '', question: '', options: ['', '']
  });

  const fetchData = async () => {
    try {
      const [pollsRes, courseRes] = await Promise.all([
        getPolls(),
        getCourses()
      ]);
      setPolls(pollsRes.data);
      setCourses(courseRes.data);
      if (courseRes.data.length > 0 && !newPoll.course) {
        setNewPoll(prev => ({ ...prev, course: courseRes.data[0].id }));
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

  const handleVote = async (pollId, optionIdx) => {
    try {
      await respondToPoll(pollId, optionIdx);
      showMsg('🎉 Your vote has been recorded!', 'success');
      fetchData();
    } catch (err) {
      showMsg(err.response?.data?.error || 'Failed to submit vote', 'error');
    }
  };

  const handleCreatePoll = async () => {
    if (!newPoll.question.trim() || !newPoll.course) {
      showMsg('Please provide a course and question', 'warning');
      return;
    }
    const cleanOptions = newPoll.options.filter(o => o.trim());
    if (cleanOptions.length < 2) {
      showMsg('Please provide at least 2 options', 'warning');
      return;
    }
    try {
      await createPoll({
        course: newPoll.course,
        question: newPoll.question,
        options: cleanOptions,
      });
      showMsg('Instant poll launched!', 'success');
      setOpenCreateDialog(false);
      setNewPoll({ course: courses[0]?.id || '', question: '', options: ['', ''] });
      fetchData();
    } catch (err) {
      showMsg('Failed to create poll', 'error');
    }
  };

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', mt: 8 }}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Container maxWidth="lg" sx={{ mt: 4, pb: 8 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3, flexWrap: 'wrap', gap: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <Button
            variant="text"
            startIcon={<ArrowBackIcon />}
            onClick={() => navigate('/dashboard')}
            sx={{ color: 'text.secondary' }}
          >
            Dashboard
          </Button>
          <Box>
            <Typography variant="h4" sx={{ fontWeight: 700, color: '#0F172A' }}>
              📊 In-Class Live Polls
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {isLecturer
                ? 'Check student comprehension on the spot with quick-fire polls'
                : 'Vote in live classroom polls and see class opinions in real time'}
            </Typography>
          </Box>
        </Box>

        {isLecturer && (
          <Button
            variant="contained"
            color="primary"
            startIcon={<HowToVoteIcon />}
            onClick={() => setOpenCreateDialog(true)}
            sx={{ borderRadius: 2 }}
          >
            + Launch Quick Poll
          </Button>
        )}
      </Box>

      {msg.text && (
        <Alert severity={msg.type} sx={{ mb: 3, borderRadius: 2 }}>
          {msg.text}
        </Alert>
      )}

      {polls.length === 0 ? (
        <Card sx={{ p: 6, textAlign: 'center', borderRadius: 3, bgcolor: '#F8FAFC' }}>
          <PollIcon sx={{ fontSize: 50, color: '#94A3B8', mb: 1.5 }} />
          <Typography variant="h6" color="text.secondary">
            No polls launched yet.
          </Typography>
        </Card>
      ) : (
        <Grid container spacing={3}>
          {polls.map((poll) => (
            <Grid item xs={12} md={6} key={poll.id}>
              <Card
                elevation={0}
                sx={{
                  borderRadius: 3,
                  border: '1px solid #E2E8F0',
                  height: '100%',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  p: 3,
                }}
              >
                <Box>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
                    <Chip
                      label={poll.course_code || 'Course'}
                      size="small"
                      sx={{ fontWeight: 700, bgcolor: '#EEF2FF', color: '#4F46E5' }}
                    />
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <Chip
                        label={poll.is_active ? 'Active' : 'Closed'}
                        color={poll.is_active ? 'success' : 'default'}
                        size="small"
                        sx={{ fontWeight: 700, fontSize: '0.75rem' }}
                      />
                      <Typography variant="caption" color="text.secondary">
                        {poll.response_count} Vote{poll.response_count === 1 ? '' : 's'}
                      </Typography>
                    </Box>
                  </Box>

                  <Typography variant="h6" sx={{ fontWeight: 700, color: '#1E293B', mb: 2 }}>
                    {poll.question}
                  </Typography>

                  {/* Student Voting Options */}
                  {!isLecturer && poll.is_active ? (
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                      {poll.options.map((opt, idx) => (
                        <Button
                          key={idx}
                          variant="outlined"
                          onClick={() => handleVote(poll.id, idx)}
                          sx={{
                            justifyContent: 'flex-start',
                            py: 1.2,
                            px: 2,
                            borderRadius: 2,
                            borderColor: '#CBD5E1',
                            color: '#334155',
                            fontWeight: 600,
                            textAlign: 'left',
                            '&:hover': {
                              borderColor: '#4F46E5',
                              bgcolor: '#EEF2FF',
                            },
                          }}
                        >
                          {opt}
                        </Button>
                      ))}
                    </Box>
                  ) : (
                    /* Results Breakdown */
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                      {poll.results?.map((r, idx) => {
                        const pct = poll.response_count > 0 ? Math.round((r.count / poll.response_count) * 100) : 0;
                        return (
                          <Box key={idx}>
                            <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                              <Typography variant="body2" sx={{ fontWeight: 600, color: '#1E293B' }}>
                                {r.option}
                              </Typography>
                              <Typography variant="caption" sx={{ fontWeight: 700, color: '#4F46E5' }}>
                                {r.count} ({pct}%)
                              </Typography>
                            </Box>
                            <LinearProgress
                              variant="determinate"
                              value={pct}
                              sx={{
                                height: 8,
                                borderRadius: 1.5,
                                bgcolor: '#F1F5F9',
                                '& .MuiLinearProgress-bar': {
                                  bgcolor: '#4F46E5',
                                  borderRadius: 1.5,
                                },
                              }}
                            />
                          </Box>
                        );
                      })}
                    </Box>
                  )}
                </Box>
              </Card>
            </Grid>
          ))}
        </Grid>
      )}

      {/* Create Poll Dialog */}
      <Dialog
        open={openCreateDialog}
        onClose={() => setOpenCreateDialog(false)}
        maxWidth="sm"
        fullWidth
        PaperProps={{ sx: { borderRadius: 3 } }}
      >
        <DialogTitle sx={{ fontWeight: 700 }}>Launch In-Class Poll</DialogTitle>
        <DialogContent>
          <FormControl fullWidth margin="normal" size="small">
            <InputLabel>Select Course</InputLabel>
            <Select
              value={newPoll.course}
              label="Select Course"
              onChange={(e) => setNewPoll({ ...newPoll, course: e.target.value })}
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
            label="Question to Ask"
            margin="normal"
            size="small"
            value={newPoll.question}
            onChange={(e) => setNewPoll({ ...newPoll, question: e.target.value })}
            placeholder="e.g. Which design pattern best decouples algorithm from context?"
          />

          <Typography variant="subtitle2" sx={{ mt: 2, mb: 1, fontWeight: 600 }}>
            Answer Options:
          </Typography>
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

          <Button
            size="small"
            onClick={() => setNewPoll({ ...newPoll, options: [...newPoll.options, ''] })}
            sx={{ mt: 1 }}
          >
            + Add Another Option
          </Button>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setOpenCreateDialog(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleCreatePoll}>
            Launch Poll
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
}
