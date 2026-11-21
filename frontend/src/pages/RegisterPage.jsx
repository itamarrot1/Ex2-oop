import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useNavigate, Link as RouterLink } from 'react-router-dom';
import {
  Box, TextField, Button, Typography, Alert, ToggleButtonGroup, ToggleButton, Link,
} from '@mui/material';
import { AuthLayout } from './LoginPage';

export default function RegisterPage() {
  const [form, setForm] = useState({
    username: '', email: '', password: '',
    first_name: '', last_name: '', role: 'student',
  });
  const [error, setError] = useState('');
  const { register } = useAuth();
  const navigate = useNavigate();

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await register(form);
      navigate('/dashboard');
    } catch (err) {
      setError(err.response?.data?.username?.[0] || 'Registration failed');
    }
  };

  return (
    <AuthLayout title="Create account">
      {error && <Alert severity="error" sx={{ mt: 2 }}>{error}</Alert>}

      <Box component="form" onSubmit={handleSubmit} sx={{ mt: 2 }}>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>I am a</Typography>
        <ToggleButtonGroup
          value={form.role}
          exclusive
          onChange={(e, val) => val && setForm({ ...form, role: val })}
          fullWidth
          size="small"
        >
          <ToggleButton value="student" sx={{ textTransform: 'none' }}>Student</ToggleButton>
          <ToggleButton value="lecturer" sx={{ textTransform: 'none' }}>Lecturer</ToggleButton>
        </ToggleButtonGroup>

        <Box sx={{ display: 'flex', gap: 1.5 }}>
          <TextField fullWidth label="First name" name="first_name" value={form.first_name}
            onChange={handleChange} margin="normal" />
          <TextField fullWidth label="Last name" name="last_name" value={form.last_name}
            onChange={handleChange} margin="normal" />
        </Box>
        <TextField fullWidth label="Username" name="username" value={form.username}
          onChange={handleChange} margin="normal" required autoComplete="username" />
        <TextField fullWidth label="Email" name="email" type="email" value={form.email}
          onChange={handleChange} margin="normal" autoComplete="email" />
        <TextField fullWidth label="Password" name="password" type="password" value={form.password}
          onChange={handleChange} margin="normal" required autoComplete="new-password" />

        <Button type="submit" fullWidth variant="contained" size="large" sx={{ mt: 3 }}>
          Create account
        </Button>
      </Box>

      <Typography variant="body2" color="text.secondary" align="center" sx={{ mt: 3 }}>
        Already have an account?{' '}
        <Link component={RouterLink} to="/login" underline="hover">Sign in</Link>
      </Typography>
    </AuthLayout>
  );
}
