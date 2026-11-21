import csv
import secrets
from datetime import date, timedelta
from django.http import HttpResponse

from django.contrib.auth import get_user_model
from django.utils import timezone
from rest_framework import viewsets, status, permissions
from rest_framework.decorators import api_view, permission_classes, action
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework_simplejwt.tokens import RefreshToken

from .llm_service import evaluate_code_submission, summarize_lecture_content
from .models import (
    Course, StudentCourse, Attendance, Assignment,
    Submission, Poll, PollResponse, LectureSummary,
    Comment, AttendanceSession
)
from .serializers import (
    UserSerializer, RegisterSerializer, CourseSerializer,
    StudentCourseSerializer, AttendanceSerializer, AssignmentSerializer,
    SubmissionSerializer, AnonymousSubmissionSerializer, PollSerializer,
    PollResponseSerializer, LectureSummarySerializer, CommentSerializer,
    AttendanceSessionSerializer
)

User = get_user_model()


# ──────────────────────────── Custom Permissions ────────────────────────────

class IsLecturer(permissions.BasePermission):
    def has_permission(self, request, view):
        return request.user.is_authenticated and request.user.role == 'lecturer'


class IsStudent(permissions.BasePermission):
    def has_permission(self, request, view):
        return request.user.is_authenticated and request.user.role == 'student'


# ──────────────────────────── Auth Views ────────────────────────────

@api_view(['POST'])
@permission_classes([AllowAny])
def register(request):
    """Register a new user (student or lecturer)."""
    serializer = RegisterSerializer(data=request.data)
    if serializer.is_valid():
        user = serializer.save()
        refresh = RefreshToken.for_user(user)
        return Response({
            'user': UserSerializer(user).data,
            'tokens': {
                'refresh': str(refresh),
                'access': str(refresh.access_token),
            }
        }, status=status.HTTP_201_CREATED)
    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def me(request):
    """Get current user info."""
    return Response(UserSerializer(request.user).data)


# ──────────────────────────── Course Views ────────────────────────────

class CourseViewSet(viewsets.ModelViewSet):
    serializer_class = CourseSerializer

    def get_queryset(self):
        user = self.request.user
        if user.role == 'lecturer':
            return Course.objects.filter(lecturer=user)
        else:
            # Students only see courses they're enrolled in
            enrolled_ids = StudentCourse.objects.filter(
                student=user
            ).values_list('course_id', flat=True)
            return Course.objects.filter(id__in=enrolled_ids)

    def perform_create(self, serializer):
        if self.request.user.role != 'lecturer':
            raise permissions.PermissionDenied("Only lecturers can create courses.")
        serializer.save(lecturer=self.request.user)

    def perform_update(self, serializer):
        if self.request.user.role != 'lecturer' or serializer.instance.lecturer != self.request.user:
            raise permissions.PermissionDenied("You can only edit your own courses.")
        serializer.save()

    @action(detail=True, methods=['get'])
    def students(self, request, pk=None):
        """List students enrolled in a course (lecturer only)."""
        course = self.get_object()
        if request.user.role != 'lecturer' or course.lecturer != request.user:
            return Response({'error': 'Not authorized'}, status=403)
        enrollments = StudentCourse.objects.filter(course=course)
        serializer = StudentCourseSerializer(enrollments, many=True)
        return Response(serializer.data)

    @action(detail=True, methods=['post'])
    def enroll(self, request, pk=None):
        """Enroll a student in a course. Lecturer adds students by ID or username."""
        course = self.get_object()
        if request.user.role == 'lecturer' and course.lecturer == request.user:
            # Lecturer enrolling students
            student_id = request.data.get('student_id')
            username = request.data.get('username')
            if student_id:
                try:
                    student = User.objects.get(id=student_id, role='student')
                except User.DoesNotExist:
                    return Response({'error': 'Student not found'}, status=404)
            elif username:
                try:
                    student = User.objects.get(username=username, role='student')
                except User.DoesNotExist:
                    return Response({'error': 'Student not found'}, status=404)
            else:
                return Response({'error': 'Provide student_id or username'}, status=400)

            sc, created = StudentCourse.objects.get_or_create(student=student, course=course)
            if not created:
                return Response({'message': 'Student already enrolled'})
            return Response({'message': f'{student.username} enrolled successfully'}, status=201)

        elif request.user.role == 'student':
            # Student self-enrolling
            sc, created = StudentCourse.objects.get_or_create(
                student=request.user, course=course
            )
            if not created:
                return Response({'message': 'Already enrolled'})
            return Response({'message': 'Enrolled successfully'}, status=201)

        return Response({'error': 'Not authorized'}, status=403)

    @action(detail=True, methods=['post'])
    def unenroll(self, request, pk=None):
        """Remove a student from a course."""
        course = self.get_object()
        if request.user.role == 'lecturer' and course.lecturer == request.user:
            student_id = request.data.get('student_id')
            StudentCourse.objects.filter(student_id=student_id, course=course).delete()
            return Response({'message': 'Student removed'})
        elif request.user.role == 'student':
            StudentCourse.objects.filter(student=request.user, course=course).delete()
            return Response({'message': 'Unenrolled successfully'})
        return Response({'error': 'Not authorized'}, status=403)

    @action(detail=False, methods=['get'])
    def available(self, request):
        """List all courses available for enrollment (for students)."""
        if request.user.role != 'student':
            return Response({'error': 'Only for students'}, status=403)
        enrolled_ids = StudentCourse.objects.filter(
            student=request.user
        ).values_list('course_id', flat=True)
        courses = Course.objects.exclude(id__in=enrolled_ids)
        serializer = CourseSerializer(courses, many=True)
        return Response(serializer.data)


# ──────────────────────────── Attendance Views ────────────────────────────

class AttendanceViewSet(viewsets.ModelViewSet):
    serializer_class = AttendanceSerializer

    def get_queryset(self):
        user = self.request.user
        course_id = self.request.query_params.get('course_id')
        qs = Attendance.objects.all()

        if course_id:
            qs = qs.filter(course_id=course_id)

        if user.role == 'student':
            # Students can only see their own attendance
            qs = qs.filter(student=user)
        elif user.role == 'lecturer':
            # Lecturers see attendance for their courses
            qs = qs.filter(course__lecturer=user)

        return qs.order_by('-date')


def _generate_sound_token(length=6):
    """
    Random hex token with no two identical characters in a row, unique among sessions.

    The phone's acoustic decoder (frontend/src/services/soundAuth.js) registers a
    character when the dominant tone *changes*. Two identical characters in a row
    (e.g. "DD") sound like one long tone, so the code would arrive with a character
    missing and be rejected as invalid.
    """
    alphabet = '0123456789ABCDEF'
    while True:
        chars = [secrets.choice(alphabet)]
        while len(chars) < length:
            c = secrets.choice(alphabet)
            if c != chars[-1]:
                chars.append(c)
        token = ''.join(chars)
        if not AttendanceSession.objects.filter(sound_token=token).exists():
            return token


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def start_attendance_session(request):
    """Lecturer starts an attendance session and gets a sound token."""
    if request.user.role != 'lecturer':
        return Response({'error': 'Only lecturers can start sessions'}, status=403)

    course_id = request.data.get('course_id')
    try:
        course = Course.objects.get(id=course_id, lecturer=request.user)
    except Course.DoesNotExist:
        return Response({'error': 'Course not found or not yours'}, status=404)

    # Deactivate any existing active sessions for this course
    AttendanceSession.objects.filter(course=course, is_active=True).update(is_active=False)

    # Create new session with unique 6-character acoustic token
    token = _generate_sound_token()
    session = AttendanceSession.objects.create(
        course=course,
        sound_token=token,
        expires_at=timezone.now() + timedelta(minutes=15)
    )

    serializer = AttendanceSessionSerializer(session)
    return Response(serializer.data, status=201)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def sign_attendance_sound(request):
    """Student signs attendance using the sound token received from lecturer's device."""
    if request.user.role != 'student':
        return Response({'error': 'Only students can sign attendance'}, status=403)

    token = request.data.get('token')
    if not token:
        return Response({'error': 'Token is required'}, status=400)

    try:
        session = AttendanceSession.objects.get(
            sound_token=token,
            is_active=True,
            expires_at__gt=timezone.now()
        )
    except AttendanceSession.DoesNotExist:
        return Response({'error': 'Invalid or expired session'}, status=400)

    # Check student is enrolled
    if not StudentCourse.objects.filter(student=request.user, course=session.course).exists():
        return Response({'error': 'You are not enrolled in this course'}, status=403)

    # Create or update attendance
    attendance, created = Attendance.objects.get_or_create(
        course=session.course,
        student=request.user,
        date=date.today(),
        defaults={'status': 'present', 'signed_via': 'sound'}
    )

    if not created:
        return Response({'message': 'Already signed in today'})

    return Response({
        'message': 'Attendance signed successfully',
        'attendance': AttendanceSerializer(attendance).data
    }, status=201)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def manual_attendance(request):
    """Lecturer manually marks a student's attendance."""
    if request.user.role != 'lecturer':
        return Response({'error': 'Only lecturers can manually mark attendance'}, status=403)

    course_id = request.data.get('course_id')
    student_id = request.data.get('student_id')
    att_status = request.data.get('status', 'present')
    att_date = request.data.get('date', str(date.today()))

    try:
        course = Course.objects.get(id=course_id, lecturer=request.user)
    except Course.DoesNotExist:
        return Response({'error': 'Course not found or not yours'}, status=404)

    if not StudentCourse.objects.filter(student_id=student_id, course=course).exists():
        return Response({'error': 'Student not enrolled in this course'}, status=400)

    attendance, created = Attendance.objects.update_or_create(
        course=course,
        student_id=student_id,
        date=att_date,
        defaults={'status': att_status, 'signed_via': 'manual'}
    )

    return Response(AttendanceSerializer(attendance).data, status=201 if created else 200)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def attendance_sheet(request, course_id):
    """Get full attendance sheet for a course (lecturer only)."""
    if request.user.role != 'lecturer':
        return Response({'error': 'Only lecturers'}, status=403)

    try:
        course = Course.objects.get(id=course_id, lecturer=request.user)
    except Course.DoesNotExist:
        return Response({'error': 'Course not found'}, status=404)

    att_date = request.query_params.get('date')
    qs = Attendance.objects.filter(course=course)
    if att_date:
        qs = qs.filter(date=att_date)

    serializer = AttendanceSerializer(qs.order_by('-date', 'student__username'), many=True)
    return Response(serializer.data)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def export_attendance_csv(request, course_id):
    """
    Export course attendance sheet as a CSV spreadsheet (Lecturer only).
    Fulfills Feature #1: 'The lecturer can get an online/offline spreadsheet with the details'.
    """
    if request.user.role != 'lecturer':
        return Response({'error': 'Only lecturers can export attendance'}, status=403)

    try:
        course = Course.objects.get(id=course_id, lecturer=request.user)
    except Course.DoesNotExist:
        return Response({'error': 'Course not found'}, status=404)

    response = HttpResponse(content_type='text/csv')
    response['Content-Disposition'] = f'attachment; filename="attendance_{course.code}.csv"'

    writer = csv.writer(response)
    writer.writerow(['Course Code', 'Course Name', 'Student Username', 'Student Full Name', 'Student Email', 'Date', 'Status', 'Verification Method'])

    attendances = Attendance.objects.filter(course=course).select_related('student').order_by('-date', 'student__username')
    for att in attendances:
        full_name = f"{att.student.first_name} {att.student.last_name}".strip() or att.student.username
        writer.writerow([
            course.code,
            course.name,
            att.student.username,
            full_name,
            att.student.email or 'N/A',
            str(att.date),
            att.status.capitalize(),
            att.signed_via.capitalize()
        ])

    return response


# ──────────────────────────── Assignment Views ────────────────────────────

class AssignmentViewSet(viewsets.ModelViewSet):
    serializer_class = AssignmentSerializer

    def get_queryset(self):
        user = self.request.user
        course_id = self.request.query_params.get('course_id')
        if user.role == 'lecturer':
            qs = Assignment.objects.filter(course__lecturer=user)
        else:
            enrolled_ids = StudentCourse.objects.filter(
                student=user
            ).values_list('course_id', flat=True)
            qs = Assignment.objects.filter(course_id__in=enrolled_ids)

        if course_id:
            qs = qs.filter(course_id=course_id)
        return qs

    def perform_create(self, serializer):
        if self.request.user.role != 'lecturer':
            raise permissions.PermissionDenied("Only lecturers can create assignments.")
        course = serializer.validated_data['course']
        if course.lecturer != self.request.user:
            raise permissions.PermissionDenied("Not your course.")
        serializer.save()

    def perform_update(self, serializer):
        if self.request.user.role != 'lecturer':
            raise permissions.PermissionDenied("Only lecturers can update assignments.")
        if serializer.instance.course.lecturer != self.request.user:
            raise permissions.PermissionDenied("Not your course.")
        serializer.save()


# ──────────────────────────── Submission Views ────────────────────────────

class SubmissionViewSet(viewsets.ModelViewSet):
    serializer_class = SubmissionSerializer

    def get_queryset(self):
        user = self.request.user
        assignment_id = self.request.query_params.get('assignment_id')
        if user.role == 'student':
            # Students only see their own submissions
            qs = Submission.objects.filter(student=user)
        else:
            # Lecturers see submissions for their courses' assignments
            qs = Submission.objects.filter(assignment__course__lecturer=user)

        if assignment_id:
            qs = qs.filter(assignment_id=assignment_id)
        return qs

    def create(self, request, *args, **kwargs):
        if request.user.role != 'student':
            raise permissions.PermissionDenied("Only students can submit.")

        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        assignment = serializer.validated_data['assignment']
        if not StudentCourse.objects.filter(student=request.user, course=assignment.course).exists():
            raise permissions.PermissionDenied("Not enrolled in this course.")

        code = serializer.validated_data.get('code_content', '')
        score, feedback = evaluate_code_submission(
            assignment_title=assignment.title,
            prompt_text=assignment.prompt_text,
            code_content=code
        )

        # Update or create submission
        submission, created = Submission.objects.update_or_create(
            assignment=assignment,
            student=request.user,
            defaults={
                'code_content': code,
                'score': score,
                'llm_feedback': feedback,
            }
        )

        return Response(
            SubmissionSerializer(submission).data,
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK
        )

    @action(detail=True, methods=['post'])
    def trigger_review(self, request, pk=None):
        """Trigger or re-run LLM evaluation on a submission."""
        submission = self.get_object()
        # Verify permissions: lecturer of the course or the student who submitted
        if request.user.role == 'student' and submission.student != request.user:
            return Response({'error': 'Unauthorized'}, status=403)
        if request.user.role == 'lecturer' and submission.assignment.course.lecturer != request.user:
            return Response({'error': 'Unauthorized'}, status=403)

        score, feedback = evaluate_code_submission(
            assignment_title=submission.assignment.title,
            prompt_text=submission.assignment.prompt_text,
            code_content=submission.code_content
        )
        submission.score = score
        submission.llm_feedback = feedback
        submission.save()

        return Response(SubmissionSerializer(submission).data)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def compare_submissions(request, assignment_id):
    """
    Get anonymous comparison data for an assignment.
    Shows all submissions without student names.
    """
    try:
        assignment = Assignment.objects.get(id=assignment_id)
    except Assignment.DoesNotExist:
        return Response({'error': 'Assignment not found'}, status=404)

    # Verify access
    user = request.user
    if user.role == 'student':
        if not StudentCourse.objects.filter(student=user, course=assignment.course).exists():
            return Response({'error': 'Not enrolled'}, status=403)
        # Student must have submitted first
        if not Submission.objects.filter(assignment=assignment, student=user).exists():
            return Response({'error': 'You must submit first to see comparisons'}, status=403)
    elif user.role == 'lecturer':
        if assignment.course.lecturer != user:
            return Response({'error': 'Not your course'}, status=403)

    submissions = Submission.objects.filter(assignment=assignment)
    # Use anonymous serializer — no names shown
    serializer = AnonymousSubmissionSerializer(submissions, many=True)

    # Add statistics
    scores = [s.score for s in submissions if s.score is not None]
    stats = {}
    if scores:
        stats = {
            'average_score': sum(scores) / len(scores),
            'max_score': max(scores),
            'min_score': min(scores),
            'total_submissions': len(scores),
        }

    return Response({
        'assignment': AssignmentSerializer(assignment).data,
        'submissions': serializer.data,
        'statistics': stats,
    })


# ──────────────────────────── Poll Views ────────────────────────────

class PollViewSet(viewsets.ModelViewSet):
    serializer_class = PollSerializer

    def get_queryset(self):
        user = self.request.user
        course_id = self.request.query_params.get('course_id')
        if user.role == 'lecturer':
            qs = Poll.objects.filter(course__lecturer=user)
        else:
            enrolled_ids = StudentCourse.objects.filter(
                student=user
            ).values_list('course_id', flat=True)
            qs = Poll.objects.filter(course_id__in=enrolled_ids)

        if course_id:
            qs = qs.filter(course_id=course_id)
        return qs

    def perform_create(self, serializer):
        if self.request.user.role != 'lecturer':
            raise permissions.PermissionDenied("Only lecturers can create polls.")
        course = serializer.validated_data['course']
        if course.lecturer != self.request.user:
            raise permissions.PermissionDenied("Not your course.")
        serializer.save()


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def respond_to_poll(request, poll_id):
    """Student responds to a poll."""
    if request.user.role != 'student':
        return Response({'error': 'Only students'}, status=403)

    try:
        poll = Poll.objects.get(id=poll_id, is_active=True)
    except Poll.DoesNotExist:
        return Response({'error': 'Poll not found or inactive'}, status=404)

    if not StudentCourse.objects.filter(student=request.user, course=poll.course).exists():
        return Response({'error': 'Not enrolled'}, status=403)

    selected = request.data.get('selected_option')
    if selected is None or selected < 0 or selected >= len(poll.options):
        return Response({'error': 'Invalid option'}, status=400)

    response, created = PollResponse.objects.get_or_create(
        poll=poll,
        student=request.user,
        defaults={'selected_option': selected}
    )

    if not created:
        response.selected_option = selected
        response.save()

    return Response({'message': 'Response recorded'})


# ──────────────────────────── Lecture Summary Views ────────────────────────────

class LectureSummaryViewSet(viewsets.ModelViewSet):
    serializer_class = LectureSummarySerializer

    def get_queryset(self):
        user = self.request.user
        course_id = self.request.query_params.get('course_id')
        if user.role == 'lecturer':
            qs = LectureSummary.objects.filter(course__lecturer=user)
        else:
            enrolled_ids = StudentCourse.objects.filter(
                student=user
            ).values_list('course_id', flat=True)
            qs = LectureSummary.objects.filter(course_id__in=enrolled_ids)

        if course_id:
            qs = qs.filter(course_id=course_id)
        return qs

    def perform_create(self, serializer):
        if self.request.user.role != 'lecturer':
            raise permissions.PermissionDenied("Only lecturers.")
        serializer.save()

    @action(detail=False, methods=['post'])
    def generate(self, request):
        """Generate an AI/ML lecture summary from video transcript or notes (Lecturer only)."""
        if request.user.role != 'lecturer':
            return Response({'error': 'Only lecturers can generate lecture summaries'}, status=403)

        course_id = request.data.get('course_id')
        topic = request.data.get('topic', 'Classroom Lecture')
        notes = request.data.get('notes', '')
        summary_date = request.data.get('date', str(date.today()))

        try:
            course = Course.objects.get(id=course_id, lecturer=request.user)
        except Course.DoesNotExist:
            return Response({'error': 'Course not found or unauthorized'}, status=404)

        if not notes.strip():
            return Response({'error': 'Lecture transcript or notes are required'}, status=400)

        ai_summary = summarize_lecture_content(topic=topic, transcript_or_notes=notes)
        summary = LectureSummary.objects.create(
            course=course,
            date=summary_date,
            ai_summary=ai_summary
        )

        return Response(LectureSummarySerializer(summary).data, status=status.HTTP_201_CREATED)


# ──────────────────────────── Comment Views ────────────────────────────

class CommentViewSet(viewsets.ModelViewSet):
    serializer_class = CommentSerializer

    def get_queryset(self):
        user = self.request.user
        course_id = self.request.query_params.get('course_id')
        if user.role == 'lecturer':
            qs = Comment.objects.filter(course__lecturer=user)
        else:
            enrolled_ids = StudentCourse.objects.filter(
                student=user
            ).values_list('course_id', flat=True)
            qs = Comment.objects.filter(course_id__in=enrolled_ids)

        if course_id:
            qs = qs.filter(course_id=course_id)
        return qs

    def perform_create(self, serializer):
        serializer.save(student=self.request.user)


# ──────────────────────────── Dashboard Stats ────────────────────────────

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def dashboard_stats(request):
    """Get dashboard statistics based on user role."""
    user = request.user

    if user.role == 'lecturer':
        courses = Course.objects.filter(lecturer=user)
        total_students = StudentCourse.objects.filter(course__in=courses).values('student').distinct().count()
        return Response({
            'total_courses': courses.count(),
            'total_students': total_students,
            'total_assignments': Assignment.objects.filter(course__in=courses).count(),
            'total_submissions': Submission.objects.filter(assignment__course__in=courses).count(),
            'active_polls': Poll.objects.filter(course__in=courses, is_active=True).count(),
        })
    else:
        enrolled = StudentCourse.objects.filter(student=user)
        course_ids = enrolled.values_list('course_id', flat=True)
        return Response({
            'enrolled_courses': enrolled.count(),
            'total_assignments': Assignment.objects.filter(course_id__in=course_ids).count(),
            'my_submissions': Submission.objects.filter(student=user).count(),
            'attendance_count': Attendance.objects.filter(student=user, status='present').count(),
            'active_polls': Poll.objects.filter(course_id__in=course_ids, is_active=True).count(),
        })
