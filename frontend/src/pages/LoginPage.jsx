import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useNavigate, Link as RouterLink } from 'react-router-dom';
import {
  Box, Card, TextField, Button, Typography, Alert, FormControlLabel, Checkbox, Link,
} from '@mui/material';
import ColorModeToggle from '../components/ColorModeToggle';

/** Centered card layout shared by the sign-in and register pages. */
export function AuthLayout({ title, subtitle, children }) {
  return (
    <Box sx={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', p: 2 }}>
      <ColorModeToggle sx={{ position: 'fixed', top: 12, right: 12 }} />
      <Box sx={{ width: '100%', maxWidth: 400 }}>
        <Typography variant="subtitle1" align="center" sx={{ fontWeight: 700, mb: 3 }}>
          Smart Classroom
        </Typography>
        <Card sx={{ p: { xs: 3, sm: 4 } }}>
          <Typography variant="h5" component="h1">{title}</Typography>
          {subtitle && (
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, mb: 1 }}>{subtitle}</Typography>
          )}
          {children}
        </Card>
      </Box>
    </Box>
  );
}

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
      setError('Incorrect username or password.');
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
    <AuthLayout title="Sign in" subtitle="Welcome back.">
      {error && <Alert severity="error" sx={{ mt: 2 }}>{error}</Alert>}

      <Box component="form" onSubmit={handleSubmit} sx={{ mt: 1 }}>
        <TextField
          fullWidth
          label="Username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          margin="normal"
          required
          autoComplete="username"
          autoFocus
        />
        <TextField
          fullWidth
          label="Password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          margin="normal"
          required
          autoComplete="current-password"
        />
        <FormControlLabel
          control={<Checkbox checked={rememberMe} onChange={(e) => setRememberMe(e.target.checked)} size="small" />}
          label={<Typography variant="body2">Keep me signed in</Typography>}
          sx={{ mt: 0.5 }}
        />
        <Button type="submit" fullWidth variant="contained" size="large" disabled={isSubmitting} sx={{ mt: 2 }}>
          {isSubmitting ? 'Signing in…' : 'Sign in'}
        </Button>
      </Box>

      <Typography variant="body2" color="text.secondary" align="center" sx={{ mt: 3 }}>
        No account?{' '}
        <Link component={RouterLink} to="/register" underline="hover">Create one</Link>
      </Typography>

      {/* Demo shortcuts for presentations */}
      <Box sx={{ mt: 3, pt: 2, borderTop: '1px solid', borderColor: 'divider', textAlign: 'center' }}>
        <Typography variant="caption" color="text.secondary">Demo accounts:</Typography>
        <Box sx={{ display: 'flex', justifyContent: 'center', gap: 1 }}>
          <Button size="small" onClick={() => handleQuickFill('lecturer1', 'password123')}>Lecturer</Button>
          <Button size="small" onClick={() => handleQuickFill('student1', 'password123')}>Student</Button>
        </Box>
      </Box>
    </AuthLayout>
  );
}
