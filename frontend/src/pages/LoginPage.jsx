import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useNavigate, Link } from 'react-router-dom';
import {
  Container, Card, CardContent, TextField, Button, Typography,
  Box, Alert, FormControlLabel, Checkbox, Divider, Chip
} from '@mui/material';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import SchoolIcon from '@mui/icons-material/School';
import PersonIcon from '@mui/icons-material/Person';

export default function LoginPage() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!username.trim() || !password) return;
    setError('');
    setIsSubmitting(true);
    try {
      await login(username.trim(), password, rememberMe);
      navigate('/dashboard');
    } catch (err) {
      setError('Invalid username or password. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleQuickFill = (u, p) => {
    setUsername(u);
    setPassword(p);
    setError('');
  };

  return (
    <Container maxWidth="sm" sx={{ mt: 8, pb: 6 }}>
      <Card
        elevation={0}
        sx={{
          p: { xs: 2.5, sm: 4 },
          borderRadius: 3.5,
          border: '1px solid #E2E8F0',
          boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.05), 0 8px 10px -6px rgba(0, 0, 0, 0.04)',
        }}
      >
        {/* Brand Icon & Heading */}
        <Box sx={{ textAlign: 'center', mb: 3 }}>
          <Box
            sx={{
              width: 52,
              height: 52,
              borderRadius: 3,
              background: 'linear-gradient(135deg, #4F46E5 0%, #7C3AED 100%)',
              color: '#FFFFFF',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              mx: 'auto',
              mb: 1.5,
              boxShadow: '0 8px 16px rgba(79, 70, 229, 0.25)',
            }}
          >
            <LockOutlinedIcon sx={{ fontSize: 28 }} />
          </Box>
          <Typography variant="h4" sx={{ fontWeight: 800, color: '#0F172A', letterSpacing: -0.5 }}>
            Sign In to Classroom
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            Enter your credentials manually to access the classroom portal
          </Typography>
        </Box>

        {error && (
          <Alert severity="error" sx={{ mb: 2.5, borderRadius: 2 }}>
            {error}
          </Alert>
        )}

        {/* Login Form */}
        <Box component="form" onSubmit={handleSubmit}>
          <TextField
            fullWidth
            label="Username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            margin="normal"
            size="small"
            required
            autoComplete="username"
            placeholder="e.g. lecturer1 or student1"
          />

          <TextField
            fullWidth
            label="Password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            margin="normal"
            size="small"
            required
            autoComplete="current-password"
          />

          {/* Keep Me Signed In Checkbox */}
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mt: 1, mb: 2 }}>
            <FormControlLabel
              control={
                <Checkbox
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  color="primary"
                  size="small"
                />
              }
              label={
                <Typography variant="body2" sx={{ fontWeight: 500, color: '#475569' }}>
                  Keep me signed in on this device
                </Typography>
              }
            />
          </Box>

          <Button
            type="submit"
            fullWidth
            variant="contained"
            size="large"
            disabled={isSubmitting}
            sx={{
              py: 1.2,
              borderRadius: 2.5,
              fontWeight: 700,
              fontSize: '0.95rem',
              bgcolor: '#4F46E5',
              '&:hover': { bgcolor: '#4338CA' },
            }}
          >
            {isSubmitting ? 'Signing in...' : 'Sign In'}
          </Button>
        </Box>

        <Divider sx={{ my: 3 }}>
          <Typography variant="caption" color="text.secondary" sx={{ px: 1 }}>
            OR QUICK-FILL DEMO ACCOUNT
          </Typography>
        </Divider>

        {/* Quick Fill Buttons for manual testing */}
        <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap' }}>
          <Button
            fullWidth
            variant="outlined"
            size="small"
            startIcon={<SchoolIcon sx={{ color: '#D97706' }} />}
            onClick={() => handleQuickFill('lecturer1', 'password123')}
            sx={{
              py: 1,
              borderRadius: 2,
              borderColor: '#CBD5E1',
              color: '#334155',
              fontWeight: 600,
              textTransform: 'none',
              '&:hover': { borderColor: '#D97706', bgcolor: '#FFFBEB' },
            }}
          >
            Fill: Lecturer (lecturer1)
          </Button>

          <Button
            fullWidth
            variant="outlined"
            size="small"
            startIcon={<PersonIcon sx={{ color: '#4F46E5' }} />}
            onClick={() => handleQuickFill('student1', 'password123')}
            sx={{
              py: 1,
              borderRadius: 2,
              borderColor: '#CBD5E1',
              color: '#334155',
              fontWeight: 600,
              textTransform: 'none',
              '&:hover': { borderColor: '#4F46E5', bgcolor: '#EEF2FF' },
            }}
          >
            Fill: Student (student1 / Itamar)
          </Button>
        </Box>

        <Typography align="center" variant="body2" sx={{ mt: 3, color: 'text.secondary' }}>
          Need a new account?{' '}
          <Link to="/register" style={{ color: '#4F46E5', fontWeight: 600, textDecoration: 'none' }}>
            Register here
          </Link>
        </Typography>
      </Card>
    </Container>
  );
}
