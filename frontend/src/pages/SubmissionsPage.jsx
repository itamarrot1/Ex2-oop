import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { getSubmissions, triggerSubmissionReview } from '../services/api';
import { useNavigate } from 'react-router-dom';
import {
  Container, Typography, Box, Card, CardContent, Button,
  Chip, Grid, Alert, CircularProgress, Accordion,
  AccordionSummary, AccordionDetails
} from '@mui/material';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';

export default function SubmissionsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const isLecturer = user?.role === 'lecturer';

  const [submissions, setSubmissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState({ text: '', type: 'info' });

  const fetchData = async () => {
    try {
      const res = await getSubmissions();
      setSubmissions(res.data);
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
      showMsg('AI re-evaluation completed!', 'success');
      fetchData();
    } catch (err) {
      showMsg('Re-evaluation failed', 'error');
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
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 3 }}>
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
            {isLecturer ? '📑 Class Submissions & Grading' : '🎯 My Submissions & Grades'}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {isLecturer
              ? 'Review all submitted homework, student code, and automated AI assessments'
              : 'Track your submitted assignments, scores, and constructive AI feedback'}
          </Typography>
        </Box>
      </Box>

      {msg.text && (
        <Alert severity={msg.type} sx={{ mb: 3, borderRadius: 2 }}>
          {msg.text}
        </Alert>
      )}

      {submissions.length === 0 ? (
        <Card sx={{ p: 6, textAlign: 'center', borderRadius: 3, bgcolor: '#F8FAFC' }}>
          <CheckCircleIcon sx={{ fontSize: 50, color: '#94A3B8', mb: 1.5 }} />
          <Typography variant="h6" color="text.secondary">
            No submissions recorded yet.
          </Typography>
          {!isLecturer && (
            <Button
              variant="contained"
              sx={{ mt: 2 }}
              onClick={() => navigate('/assignments')}
            >
              Browse Open Assignments
            </Button>
          )}
        </Card>
      ) : (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {submissions.map((s) => (
            <Accordion
              key={s.id}
              elevation={0}
              sx={{
                borderRadius: '12px !important',
                border: '1px solid #E2E8F0',
                '&:before': { display: 'none' },
                overflow: 'hidden',
              }}
            >
              <AccordionSummary expandIcon={<ExpandMoreIcon />} sx={{ px: 3, py: 1 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', pr: 2, flexWrap: 'wrap', gap: 1 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                    <Chip
                      label={s.course_code || 'Course'}
                      size="small"
                      sx={{ fontWeight: 700, bgcolor: '#EEF2FF', color: '#4F46E5' }}
                    />
                    <Typography sx={{ fontWeight: 700, color: '#1E293B' }}>
                      {s.assignment_title || `Assignment #${s.assignment}`}
                    </Typography>
                    {isLecturer && (
                      <Typography variant="body2" color="text.secondary">
                        by <strong>{s.student_name}</strong>
                      </Typography>
                    )}
                  </Box>

                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                    <Chip
                      label={s.score !== null ? `Score: ${s.score}/100` : 'Pending'}
                      color={s.score >= 80 ? 'success' : s.score >= 60 ? 'warning' : 'default'}
                      size="small"
                      sx={{ fontWeight: 700 }}
                    />
                    <Typography variant="caption" color="text.secondary">
                      {new Date(s.submitted_at).toLocaleDateString()}
                    </Typography>
                  </Box>
                </Box>
              </AccordionSummary>

              <AccordionDetails sx={{ px: 3, pb: 3, pt: 1, bgcolor: '#FAFAFA', borderTop: '1px solid #F1F5F9' }}>
                <Grid container spacing={3}>
                  <Grid item xs={12} md={6}>
                    <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1, color: '#475569' }}>
                      💻 Submitted Code:
                    </Typography>
                    <Box
                      component="pre"
                      sx={{
                        bgcolor: '#0F172A',
                        color: '#F8FAFC',
                        p: 2,
                        borderRadius: 2,
                        overflowX: 'auto',
                        fontSize: '0.85rem',
                        fontFamily: 'monospace',
                        maxHeight: 320,
                      }}
                    >
                      {s.code_content}
                    </Box>
                  </Grid>

                  <Grid item xs={12} md={6}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                      <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#475569' }}>
                        🤖 AI Review & Assessment:
                      </Typography>
                      <Button
                        size="small"
                        startIcon={<AutoAwesomeIcon />}
                        onClick={() => handleReRunReview(s.id)}
                        sx={{ fontSize: '0.75rem' }}
                      >
                        Re-evaluate
                      </Button>
                    </Box>

                    <Box
                      sx={{
                        bgcolor: '#FFFFFF',
                        border: '1px solid #E2E8F0',
                        p: 2,
                        borderRadius: 2,
                        whiteSpace: 'pre-wrap',
                        fontSize: '0.88rem',
                        lineHeight: 1.6,
                        maxHeight: 320,
                        overflowY: 'auto',
                      }}
                    >
                      {s.llm_feedback || 'Analysis in progress...'}
                    </Box>
                  </Grid>
                </Grid>
              </AccordionDetails>
            </Accordion>
          ))}
        </Box>
      )}
    </Container>
  );
}
