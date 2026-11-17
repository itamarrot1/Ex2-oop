import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useNavigate, Link } from 'react-router-dom';
import {
  Container, Paper, TextField, Button, Typography,
  Box, Alert, ToggleButtonGroup, ToggleButton
} from '@mui/material';

export default function RegisterPage() {
  const [form, setForm] = useState({
    username: '', email: '', password: '',
    first_name: '', last_name: '', role: 'student'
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
    <Container maxWidth="sm" sx={{ mt: 8 }}>
      <Paper elevation={3} sx={{ p: 4 }}>
        <Typography variant="h4" align="center" gutterBottom>
          🎓 Create Account
        </Typography>

        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

        <Box component="form" onSubmit={handleSubmit}>
          <ToggleButtonGroup
            value={form.role}
            exclusive
            onChange={(e, val) => val && setForm({ ...form, role: val })}
            fullWidth
            sx={{ mb: 2 }}
          >
            <ToggleButton value="student">Student</ToggleButton>
            <ToggleButton value="lecturer">Lecturer</ToggleButton>
          </ToggleButtonGroup>

          <TextField fullWidth label="Username" name="username" value={form.username}
            onChange={handleChange} margin="normal" required />
          <TextField fullWidth label="Email" name="email" type="email" value={form.email}
            onChange={handleChange} margin="normal" />
          <TextField fullWidth label="First Name" name="first_name" value={form.first_name}
            onChange={handleChange} margin="normal" />
          <TextField fullWidth label="Last Name" name="last_name" value={form.last_name}
            onChange={handleChange} margin="normal" />
          <TextField fullWidth label="Password" name="password" type="password" value={form.password}
            onChange={handleChange} margin="normal" required />

          <Button type="submit" fullWidth variant="contained" size="large" sx={{ mt: 2 }}>
            Register
          </Button>
        </Box>

        <Typography align="center" sx={{ mt: 2 }}>
          Already have an account? <Link to="/login">Sign in</Link>
        </Typography>
      </Paper>
    </Container>
  );
}
