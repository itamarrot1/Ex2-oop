import { useAuth } from '../context/AuthContext';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  AppBar, Toolbar, Typography, Button, Box, Chip, IconButton,
  Avatar, Tooltip
} from '@mui/material';
import DashboardIcon from '@mui/icons-material/Dashboard';
import SchoolIcon from '@mui/icons-material/School';
import AssignmentIcon from '@mui/icons-material/Assignment';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import EventAvailableIcon from '@mui/icons-material/EventAvailable';
import HowToVoteIcon from '@mui/icons-material/HowToVote';
import LogoutIcon from '@mui/icons-material/Logout';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  if (!user) return null;

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const isActive = (path) => location.pathname === path;

  const navItems = [
    { label: 'Dashboard', path: '/dashboard', icon: <DashboardIcon sx={{ fontSize: 18 }} /> },
    { label: 'Courses', path: '/courses', icon: <SchoolIcon sx={{ fontSize: 18 }} /> },
    { label: 'Assignments', path: '/assignments', icon: <AssignmentIcon sx={{ fontSize: 18 }} /> },
    { label: 'Submissions', path: '/submissions', icon: <CheckCircleIcon sx={{ fontSize: 18 }} /> },
    { label: 'Attendance', path: '/attendance', icon: <EventAvailableIcon sx={{ fontSize: 18 }} /> },
    { label: 'Polls', path: '/polls', icon: <HowToVoteIcon sx={{ fontSize: 18 }} /> },
  ];

  return (
    <AppBar
      position="sticky"
      elevation={0}
      sx={{
        bgcolor: '#FFFFFF',
        color: '#0F172A',
        borderBottom: '1px solid #E2E8F0',
        backdropFilter: 'blur(12px)',
      }}
    >
      <Toolbar sx={{ justifyContent: 'space-between', px: { xs: 2, md: 4 } }}>
        {/* Brand */}
        <Box
          sx={{ display: 'flex', alignItems: 'center', gap: 1.2, cursor: 'pointer' }}
          onClick={() => navigate('/dashboard')}
        >
          <Box
            sx={{
              width: 38,
              height: 38,
              borderRadius: 2.5,
              background: 'linear-gradient(135deg, #4F46E5 0%, #7C3AED 100%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#FFFFFF',
              fontWeight: 800,
              fontSize: '1.1rem',
              boxShadow: '0 4px 10px rgba(79, 70, 229, 0.3)',
            }}
          >
            🎓
          </Box>
          <Typography
            variant="h6"
            sx={{
              fontWeight: 800,
              letterSpacing: -0.5,
              background: 'linear-gradient(135deg, #1E1B4B 0%, #4F46E5 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
            }}
          >
            Smart Classroom
          </Typography>
        </Box>

        {/* Navigation Links */}
        <Box sx={{ display: { xs: 'none', md: 'flex' }, alignItems: 'center', gap: 0.5 }}>
          {navItems.map((item) => {
            const active = isActive(item.path);
            return (
              <Button
                key={item.path}
                startIcon={item.icon}
                onClick={() => navigate(item.path)}
                sx={{
                  color: active ? '#4F46E5' : '#64748B',
                  bgcolor: active ? '#EEF2FF' : 'transparent',
                  fontWeight: active ? 700 : 500,
                  fontSize: '0.88rem',
                  borderRadius: 2,
                  px: 1.8,
                  py: 0.8,
                  textTransform: 'none',
                  '&:hover': {
                    bgcolor: active ? '#EEF2FF' : '#F8FAFC',
                    color: '#4F46E5',
                  },
                }}
              >
                {item.label}
              </Button>
            );
          })}
        </Box>

        {/* User Badge & Logout */}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <Chip
            avatar={
              <Avatar sx={{ bgcolor: '#4F46E5', color: '#FFFFFF', fontWeight: 700 }}>
                {user.username.charAt(0).toUpperCase()}
              </Avatar>
            }
            label={`${user.first_name || user.username} (${user.role === 'lecturer' ? 'Teacher' : 'Student'})`}
            sx={{
              bgcolor: user.role === 'lecturer' ? '#FEF3C7' : '#EFF6FF',
              color: user.role === 'lecturer' ? '#92400E' : '#1E40AF',
              fontWeight: 700,
              borderRadius: 2,
              border: '1px solid',
              borderColor: user.role === 'lecturer' ? '#FDE68A' : '#DBEAFE',
            }}
          />

          <Tooltip title="Log Out">
            <IconButton
              onClick={handleLogout}
              size="small"
              sx={{
                color: '#64748B',
                borderRadius: 2,
                border: '1px solid #E2E8F0',
                p: 0.8,
                '&:hover': { color: '#EF4444', bgcolor: '#FEF2F2', borderColor: '#FECACA' },
              }}
            >
              <LogoutIcon sx={{ fontSize: 20 }} />
            </IconButton>
          </Tooltip>
        </Box>
      </Toolbar>
    </AppBar>
  );
}
