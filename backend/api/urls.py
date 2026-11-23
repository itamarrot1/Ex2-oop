from django.urls import path, include
from rest_framework.routers import DefaultRouter
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView
from . import views

router = DefaultRouter()
router.register(r'courses', views.CourseViewSet, basename='course')
router.register(r'lectures', views.LectureViewSet, basename='lecture')
router.register(r'attendance', views.AttendanceViewSet, basename='attendance')
router.register(r'assignments', views.AssignmentViewSet, basename='assignment')
router.register(r'submissions', views.SubmissionViewSet, basename='submission')
router.register(r'polls', views.PollViewSet, basename='poll')
router.register(r'summaries', views.LectureSummaryViewSet, basename='summary')
router.register(r'comments', views.CommentViewSet, basename='comment')

urlpatterns = [
    # Auth
    path('auth/register/', views.register, name='register'),
    path('auth/login/', TokenObtainPairView.as_view(), name='token_obtain_pair'),
    path('auth/refresh/', TokenRefreshView.as_view(), name='token_refresh'),
    path('auth/me/', views.me, name='me'),

    # Attendance special endpoints
    path('attendance/start-session/', views.start_attendance_session, name='start-session'),
    path('attendance/sign-sound/', views.sign_attendance_sound, name='sign-sound'),
    path('attendance/manual/', views.manual_attendance, name='manual-attendance'),
    path('attendance/sheet/<int:course_id>/', views.attendance_sheet, name='attendance-sheet'),
    path('attendance/export/<int:course_id>/', views.export_attendance_csv, name='attendance-export'),

    # Submissions comparison (anonymous)
    path('submissions/compare/<int:assignment_id>/', views.compare_submissions, name='compare-submissions'),

    # Polls
    path('polls/<int:poll_id>/respond/', views.respond_to_poll, name='respond-poll'),

    # Dashboard
    path('dashboard/', views.dashboard_stats, name='dashboard'),

    # Router URLs
    path('', include(router.urls)),
]
