import csv
import logging
import os
import secrets
import tempfile
import threading
from datetime import date, timedelta
from django.db import close_old_connections
from django.http import FileResponse, HttpResponse

from django.contrib.auth import get_user_model
from django.utils import timezone
from rest_framework import viewsets, status, permissions
from rest_framework.decorators import api_view, permission_classes, action
from rest_framework.exceptions import APIException, PermissionDenied  # PermissionDenied → 403
from rest_framework.parsers import MultiPartParser
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework_simplejwt.tokens import RefreshToken

from .gemini_service import (
    GeminiError, is_supported_audio, summarize_lecture_audio, review_submission, AUDIO_MIME_TYPES,
    is_supported_submission_file, looks_like_valid_file,
)
from .models import (
    Course, StudentCourse, Attendance, Assignment,
    Submission, Poll, PollResponse, LectureSummary,
    Comment, AttendanceSession, Lecture, SubmissionFile, AssignmentFile, DiscussionSeen
)
from .serializers import (
    UserSerializer, RegisterSerializer, CourseSerializer,
    StudentCourseSerializer, AttendanceSerializer, AssignmentSerializer,
    SubmissionSerializer, AnonymousSubmissionSerializer, PollSerializer,
    PollResponseSerializer, LectureSummarySerializer, CommentSerializer,
    AttendanceSessionSerializer, LectureSerializer
)

User = get_user_model()
logger = logging.getLogger(__name__)

MAX_RECORDING_BYTES = 500 * 1024 * 1024  # 500 MB
MAX_SUBMISSION_FILES = 10
MAX_SUBMISSION_FILE_BYTES = 20 * 1024 * 1024  # 20 MB per attached file


def _process_summary(summary_id, path, display_name, topic):
    """
    Runs in a background thread: send the recording to Gemini and store the result.
    A lecture recording can take minutes, so the upload request returns immediately
    and the page polls the lecture until the summary is ready or failed.
    """
    try:
        text = summarize_lecture_audio(path, display_name, topic)
        LectureSummary.objects.filter(id=summary_id).update(
            status='ready', ai_summary=text, error='', updated_at=timezone.now())
    except GeminiError as e:
        LectureSummary.objects.filter(id=summary_id).update(
            status='failed', error=str(e), updated_at=timezone.now())
    except Exception:  # keep the thread from dying silently
        logger.exception('Summary %s failed', summary_id)
        LectureSummary.objects.filter(id=summary_id).update(
            status='failed', error='Unexpected error while creating the summary.', updated_at=timezone.now())
    finally:
        try:
            os.remove(path)
        except OSError:
            pass
        close_old_connections()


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
            raise PermissionDenied("Only lecturers can create courses.")
        serializer.save(lecturer=self.request.user)

    def perform_update(self, serializer):
        if self.request.user.role != 'lecturer' or serializer.instance.lecturer != self.request.user:
            raise PermissionDenied("You can only edit your own courses.")
        serializer.save()

    def perform_destroy(self, instance):
        # Enrolled students can see the course, so without this check they could delete it
        if self.request.user.role != 'lecturer' or instance.lecturer != self.request.user:
            raise PermissionDenied("Only the course lecturer can delete this course.")
        instance.delete()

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

    @action(detail=True, methods=['post'], url_path='discussion-seen')
    def discussion_seen(self, request, pk=None):
        """Mark this course's discussion as read by the current user (called when they open it)."""
        course = self.get_object()  # only the lecturer or enrolled students can see the course
        DiscussionSeen.objects.update_or_create(
            user=request.user, course=course, defaults={'seen_at': timezone.now()})
        return Response(status=status.HTTP_204_NO_CONTENT)

    @action(detail=True, methods=['get'], url_path='attendance-summary')
    def attendance_summary(self, request, pk=None):
        """
        Lecturer only: attendance of every enrolled student across the semester.
        Counts lectures up to today (future lectures aren't counted as absences).
        "Late" counts as attended, and is also reported separately.
        """
        course = self.get_object()
        if request.user.role != 'lecturer' or course.lecturer != request.user:
            return Response({'error': 'Not authorized'}, status=403)

        lectures = list(course.lectures.filter(date__lte=timezone.localdate()).order_by('number'))
        status_by = {
            (student_id, lecture_id): att_status
            for student_id, lecture_id, att_status in Attendance.objects.filter(lecture__in=lectures)
            .values_list('student_id', 'lecture_id', 'status')
        }

        rows = []
        for enrollment in StudentCourse.objects.filter(course=course).select_related('student'):
            s = enrollment.student
            attended, late, missed = 0, 0, []
            for lecture in lectures:
                st = status_by.get((s.id, lecture.id))
                if st in ('present', 'late'):
                    attended += 1
                    late += st == 'late'
                else:
                    missed.append(lecture.number)
            rows.append({
                'student_id': s.id,
                'student_name': f"{s.first_name} {s.last_name}".strip() or s.username,
                'attended': attended,
                'late': late,
                'missed': missed,
                'rate': round(attended * 100 / len(lectures)) if lectures else None,
            })

        rates = [r['rate'] for r in rows if r['rate'] is not None]
        return Response({
            'lecture_count': len(lectures),
            'average_rate': round(sum(rates) / len(rates)) if rates else None,
            'students': sorted(rows, key=lambda r: (r['rate'] if r['rate'] is not None else 101, r['student_name'])),
        })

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


# ──────────────────────────── Lecture Views ────────────────────────────

class LectureViewSet(viewsets.ModelViewSet):
    """
    Lectures of a course. Lecturers create/edit lectures in their own courses;
    students can only read lectures of courses they're enrolled in.
    """
    serializer_class = LectureSerializer
    http_method_names = ['get', 'post', 'patch', 'head', 'options']

    def get_queryset(self):
        user = self.request.user
        if user.role == 'lecturer':
            qs = Lecture.objects.filter(course__lecturer=user)
        else:
            enrolled_ids = StudentCourse.objects.filter(student=user).values_list('course_id', flat=True)
            qs = Lecture.objects.filter(course_id__in=enrolled_ids)

        course_id = self.request.query_params.get('course_id')
        if course_id:
            qs = qs.filter(course_id=course_id)
        return qs.select_related('course')

    def perform_create(self, serializer):
        if self.request.user.role != 'lecturer':
            raise PermissionDenied("Only lecturers can create lectures.")
        if serializer.validated_data['course'].lecturer != self.request.user:
            raise PermissionDenied("Not your course.")
        serializer.save()

    def perform_update(self, serializer):
        if self.request.user.role != 'lecturer' or serializer.instance.course.lecturer != self.request.user:
            raise PermissionDenied("Not your course.")
        lecture = serializer.save()
        # Keep the copied date on attendance records in sync with the lecture
        lecture.attendances.update(date=lecture.date)

    @action(detail=True, methods=['get'])
    def roster(self, request, pk=None):
        """
        Lecturer only: every enrolled student with their status in this lecture
        (status is null if they haven't checked in), plus the active check-in code.
        """
        lecture = self.get_object()
        if request.user.role != 'lecturer':
            return Response({'error': 'Only lecturers'}, status=403)

        records = {a.student_id: a for a in lecture.attendances.all()}
        enrollments = (
            StudentCourse.objects.filter(course=lecture.course)
            .select_related('student')
            .order_by('student__first_name', 'student__username')
        )
        students = []
        for e in enrollments:
            s = e.student
            record = records.get(s.id)
            students.append({
                'student_id': s.id,
                'student_name': f"{s.first_name} {s.last_name}".strip() or s.username,
                'username': s.username,
                'status': record.status if record else None,
                'signed_via': record.signed_via if record else None,
                'checked_in_at': record.created_at if record else None,
            })

        session = lecture.sessions.filter(is_active=True, expires_at__gt=timezone.now()).order_by('-created_at').first()
        return Response({
            'lecture': LectureSerializer(lecture, context={'request': request}).data,
            'students': students,
            'active_session': AttendanceSessionSerializer(session).data if session else None,
        })

    @action(detail=True, methods=['post'], parser_classes=[MultiPartParser], url_path='summary')
    def upload_recording(self, request, pk=None):
        """
        Lecturer uploads the lecture's audio recording (form field "recording").
        Creates a new summary in "processing" state and summarizes it in the background.
        """
        lecture = self.get_object()
        if request.user.role != 'lecturer' or lecture.course.lecturer != request.user:
            return Response({'error': 'Only the course lecturer can add a summary'}, status=403)

        upload = request.FILES.get('recording')
        if not upload:
            return Response({'error': 'Choose a recording file to upload'}, status=400)
        if not is_supported_audio(upload.name):
            allowed = ', '.join(sorted(AUDIO_MIME_TYPES))
            return Response({'error': f'Unsupported file type. Upload an audio file ({allowed}).'}, status=400)
        if upload.size > MAX_RECORDING_BYTES:
            return Response({'error': 'The file is too large (max 500 MB).'}, status=400)
        if not os.environ.get('GEMINI_API_KEY', '').strip():
            return Response({'error': 'AI summaries are not set up: GEMINI_API_KEY is missing on the server.'}, status=503)

        # Save to a temporary file; the background thread deletes it when done
        suffix = os.path.splitext(upload.name)[1].lower()
        with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
            for chunk in upload.chunks():
                tmp.write(chunk)
            path = tmp.name

        summary = LectureSummary.objects.create(
            lecture=lecture, course=lecture.course, date=lecture.date,
            status='processing', source_name=upload.name,
        )
        threading.Thread(
            target=_process_summary,
            args=(summary.id, path, f'{lecture.course.code} lecture {lecture.number}', lecture.topic),
            daemon=True,
        ).start()

        return Response(LectureSummarySerializer(summary).data, status=status.HTTP_202_ACCEPTED)


# ──────────────────────────── Attendance Views ────────────────────────────

class AttendanceViewSet(viewsets.ReadOnlyModelViewSet):
    """
    Read-only. Attendance is written only by a check-in (sign_attendance_sound) or by the
    lecturer (manual_attendance), which check the rules; a plain POST/PATCH would skip them.
    """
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
    """Lecturer starts a check-in for one lecture and gets a sound token."""
    if request.user.role != 'lecturer':
        return Response({'error': 'Only lecturers can start sessions'}, status=403)

    lecture_id = request.data.get('lecture_id')
    if not lecture_id:
        return Response({'error': 'lecture_id is required'}, status=400)
    try:
        lecture = Lecture.objects.select_related('course').get(id=lecture_id, course__lecturer=request.user)
    except Lecture.DoesNotExist:
        return Response({'error': 'Lecture not found or not yours'}, status=404)
    course = lecture.course

    # Only one active check-in per course at a time
    AttendanceSession.objects.filter(course=course, is_active=True).update(is_active=False)

    # Create new session with unique 6-character acoustic token
    token = _generate_sound_token()
    session = AttendanceSession.objects.create(
        course=course,
        lecture=lecture,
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
        session = AttendanceSession.objects.select_related('lecture').get(
            sound_token=token,
            is_active=True,
            expires_at__gt=timezone.now(),
            lecture__isnull=False,
        )
    except AttendanceSession.DoesNotExist:
        return Response({'error': 'Invalid or expired session'}, status=400)
    lecture = session.lecture

    # Check student is enrolled
    if not StudentCourse.objects.filter(student=request.user, course=session.course).exists():
        return Response({'error': 'You are not enrolled in this course'}, status=403)

    attendance, created = Attendance.objects.get_or_create(
        lecture=lecture,
        student=request.user,
        defaults={'course': lecture.course, 'date': lecture.date, 'status': 'present', 'signed_via': 'sound'}
    )

    if not created:
        if attendance.status == 'absent':
            # Was marked absent earlier, but is here now
            attendance.status = 'present'
            attendance.signed_via = 'sound'
            attendance.save()
        else:
            return Response({'message': f'Already checked in to lecture {lecture.number}'})

    return Response({
        'message': f'Checked in to lecture {lecture.number}',
        'attendance': AttendanceSerializer(attendance).data
    }, status=201)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def manual_attendance(request):
    """Lecturer manually sets a student's status in a lecture."""
    if request.user.role != 'lecturer':
        return Response({'error': 'Only lecturers can manually mark attendance'}, status=403)

    lecture_id = request.data.get('lecture_id')
    student_id = request.data.get('student_id')
    att_status = request.data.get('status', 'present')
    if att_status not in dict(Attendance.STATUS_CHOICES):
        return Response({'error': 'Invalid status'}, status=400)

    try:
        lecture = Lecture.objects.select_related('course').get(id=lecture_id, course__lecturer=request.user)
    except Lecture.DoesNotExist:
        return Response({'error': 'Lecture not found or not yours'}, status=404)

    if not StudentCourse.objects.filter(student_id=student_id, course=lecture.course).exists():
        return Response({'error': 'Student not enrolled in this course'}, status=400)

    attendance, created = Attendance.objects.update_or_create(
        lecture=lecture,
        student_id=student_id,
        defaults={'course': lecture.course, 'date': lecture.date, 'status': att_status, 'signed_via': 'manual'}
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
    writer.writerow(['Course Code', 'Course Name', 'Lecture', 'Topic', 'Date',
                     'Student Username', 'Student Full Name', 'Student Email', 'Status', 'Verification Method'])

    # One row per lecture per enrolled student. Students who never checked in are "Absent".
    students = [e.student for e in StudentCourse.objects.filter(course=course)
                .select_related('student').order_by('student__username')]
    for lecture in course.lectures.order_by('number'):
        records = {a.student_id: a for a in lecture.attendances.all()}
        for student in students:
            att = records.get(student.id)
            full_name = f"{student.first_name} {student.last_name}".strip() or student.username
            writer.writerow([
                course.code,
                course.name,
                lecture.number,
                lecture.topic,
                str(lecture.date),
                student.username,
                full_name,
                student.email or 'N/A',
                att.status.capitalize() if att else 'Absent',
                att.signed_via.capitalize() if att else '',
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
            raise PermissionDenied("Only lecturers can create assignments.")
        course = serializer.validated_data['course']
        if course.lecturer != self.request.user:
            raise PermissionDenied("Not your course.")

        uploads = self.request.FILES.getlist('files')
        _check_uploads(uploads)
        if not serializer.validated_data.get('prompt_text', '').strip() and not uploads:
            raise BadRequest('Write instructions or attach a file.')
        assignment = serializer.save()
        _attach_files(assignment, uploads, AssignmentFile, 'assignment', cleanup=assignment.delete)

    def perform_update(self, serializer):
        if self.request.user.role != 'lecturer':
            raise PermissionDenied("Only lecturers can update assignments.")
        if serializer.instance.course.lecturer != self.request.user:
            raise PermissionDenied("Not your course.")
        uploads = self.request.FILES.getlist('files')  # new files are added to the existing ones
        _check_uploads(uploads, already=serializer.instance.files.count())
        assignment = serializer.save()
        _attach_files(assignment, uploads, AssignmentFile, 'assignment')

    @action(detail=True, methods=['get', 'delete'], url_path=r'files/(?P<file_id>\d+)')
    def file(self, request, pk=None, file_id=None):
        """GET: download an instructions file (lecturer + enrolled students). DELETE: lecturer removes it."""
        assignment = self.get_object()  # get_queryset already limits who can see this assignment
        attachment = assignment.files.filter(id=file_id).first()
        if not attachment:
            return Response({'error': 'File not found'}, status=404)
        if request.method == 'DELETE':
            if request.user.role != 'lecturer' or assignment.course.lecturer != request.user:
                raise PermissionDenied('Only the course lecturer can remove files.')
            attachment.delete()  # also removes it from disk
            return Response(status=status.HTTP_204_NO_CONTENT)
        return FileResponse(attachment.file.open('rb'), as_attachment=True, filename=attachment.original_name)

    def perform_destroy(self, instance):
        # Without this check any enrolled student could delete an assignment through the API
        if self.request.user.role != 'lecturer' or instance.course.lecturer != self.request.user:
            raise PermissionDenied("Only the course lecturer can delete this assignment.")
        instance.delete()  # its submissions are deleted with it (CASCADE)


# ──────────────────────────── Attached files (assignments & submissions) ────────────────────────────

class BadRequest(APIException):
    status_code = 400
    default_detail = 'Bad request.'


def _check_uploads(uploads, already=0):
    """Reject unsupported, too many or too large files (PDF / Word only)."""
    if len(uploads) + already > MAX_SUBMISSION_FILES:
        raise BadRequest(f'You can attach up to {MAX_SUBMISSION_FILES} files.')
    for f in uploads:
        if not is_supported_submission_file(f.name):
            raise BadRequest(f'"{f.name}": only PDF and Word (.docx) files can be attached.')
        if f.size > MAX_SUBMISSION_FILE_BYTES:
            raise BadRequest(f'"{f.name}" is too large (max 20 MB per file).')


def _attach_files(owner, uploads, model, owner_field, cleanup=None):
    """Save uploaded files for an assignment/submission; reject files whose content isn't real PDF/Word."""
    saved = []
    for f in uploads:
        row = model.objects.create(**{owner_field: owner}, file=f, original_name=f.name[:255], size=f.size)
        saved.append(row)
        if not looks_like_valid_file(row.file.path):
            for r in saved:
                r.delete()
            if cleanup:
                cleanup()
            raise BadRequest(f'"{f.name}" doesn\'t look like a real PDF/Word file.')


# ──────────────────────────── Submission Views ────────────────────────────

def _review_submission(submission):
    """
    Ask the AI to grade a submission and save the result on it.
    On failure the submission keeps no score and is marked "failed", so it can be
    retried later with "Review again" — no made-up score is ever shown.
    """
    try:
        course = submission.assignment.course
        score, feedback = review_submission(
            title=submission.assignment.title,
            instructions=submission.assignment.prompt_text,
            submission=submission.code_content,  # the student's typed answer (code or text), may be empty
            course=f'{course.code} - {course.name}',
            attachments=[(f.file.path, f.original_name) for f in submission.files.all()],
            instruction_files=[(f.file.path, f.original_name) for f in submission.assignment.files.all()],
        )
        submission.score = score
        submission.llm_feedback = feedback
        submission.review_status = 'ready'
        submission.review_error = ''
    except GeminiError as e:
        submission.score = None
        submission.llm_feedback = ''
        submission.review_status = 'failed'
        submission.review_error = str(e)
    submission.save()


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
            raise PermissionDenied("Only students can submit.")

        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        assignment = serializer.validated_data['assignment']
        if not StudentCourse.objects.filter(student=request.user, course=assignment.course).exists():
            raise PermissionDenied("Not enrolled in this course.")

        code = serializer.validated_data.get('code_content', '')
        uploads = request.FILES.getlist('files')

        # Validate attachments before saving anything
        if not code.strip() and not uploads:
            return Response({'error': 'Write an answer or attach a file.'}, status=400)
        if len(uploads) > MAX_SUBMISSION_FILES:
            return Response({'error': f'You can attach up to {MAX_SUBMISSION_FILES} files.'}, status=400)
        for f in uploads:
            if not is_supported_submission_file(f.name):
                return Response({'error': f'"{f.name}": only PDF and Word (.docx) files can be attached.'}, status=400)
            if f.size > MAX_SUBMISSION_FILE_BYTES:
                return Response({'error': f'"{f.name}" is too large (max 20 MB per file).'}, status=400)

        # Save the answer first, so the submission is never lost even if the AI is unavailable
        submission, created = Submission.objects.update_or_create(
            assignment=assignment,
            student=request.user,
            defaults={
                'code_content': code,
                'score': None,
                'llm_feedback': '',
                'review_status': 'pending',
                'review_error': '',
                'edited_by_lecturer': False,  # a new answer needs a new grade
            }
        )

        # A resubmission replaces the previous attachments
        for old in submission.files.all():
            old.delete()  # also removes the file from disk
        for f in uploads:
            saved = SubmissionFile.objects.create(
                submission=submission, file=f, original_name=f.name[:255], size=f.size)
            if not looks_like_valid_file(saved.file.path):
                submission.files.all().delete()
                if created:
                    submission.delete()
                return Response({'error': f'"{f.name}" doesn\'t look like a real PDF/Word file.'}, status=400)

        _review_submission(submission)

        return Response(
            SubmissionSerializer(submission).data,
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK
        )

    @action(detail=True, methods=['get'], url_path=r'files/(?P<file_id>\d+)')
    def download_file(self, request, pk=None, file_id=None):
        """
        Download an attached file. get_object() already limits access to the student who
        submitted it and the lecturer of the course (see get_queryset).
        """
        submission = self.get_object()
        attachment = submission.files.filter(id=file_id).first()
        if not attachment:
            return Response({'error': 'File not found'}, status=404)
        return FileResponse(attachment.file.open('rb'), as_attachment=True, filename=attachment.original_name)

    @action(detail=True, methods=['post'])
    def trigger_review(self, request, pk=None):
        """Trigger or re-run LLM evaluation on a submission."""
        submission = self.get_object()
        # Verify permissions: lecturer of the course or the student who submitted
        if request.user.role == 'student' and submission.student != request.user:
            return Response({'error': 'Unauthorized'}, status=403)
        if request.user.role == 'lecturer' and submission.assignment.course.lecturer != request.user:
            return Response({'error': 'Unauthorized'}, status=403)
        if request.user.role == 'student' and submission.edited_by_lecturer:
            return Response({'error': 'Your lecturer has graded this submission.'}, status=400)

        _review_submission(submission)
        submission.edited_by_lecturer = False  # a fresh AI review replaces the lecturer's edit
        submission.save(update_fields=['edited_by_lecturer'])
        return Response(SubmissionSerializer(submission).data)

    @action(detail=True, methods=['post'])
    def grade(self, request, pk=None):
        """
        Lecturer sets the final score and/or edits the feedback: {"score": 0-100, "llm_feedback": "..."}.
        """
        submission = self.get_object()
        if request.user.role != 'lecturer' or submission.assignment.course.lecturer != request.user:
            return Response({'error': 'Only the course lecturer can grade this submission'}, status=403)

        if 'score' in request.data:
            try:
                score = float(request.data['score'])
            except (TypeError, ValueError):
                return Response({'error': 'Score must be a number'}, status=400)
            if not 0 <= score <= 100:
                return Response({'error': 'Score must be between 0 and 100'}, status=400)
            submission.score = round(score, 1)
        if 'llm_feedback' in request.data:
            submission.llm_feedback = str(request.data['llm_feedback'])
        if submission.score is None:
            return Response({'error': 'Set a score'}, status=400)

        submission.review_status = 'ready'
        submission.review_error = ''
        submission.edited_by_lecturer = True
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
            raise PermissionDenied("Only lecturers can create polls.")
        course = serializer.validated_data['course']
        if course.lecturer != self.request.user:
            raise PermissionDenied("Not your course.")
        serializer.save()

    def _require_owner(self, poll):
        if self.request.user.role != 'lecturer' or poll.course.lecturer != self.request.user:
            raise PermissionDenied("Only the course lecturer can change this poll.")

    def perform_update(self, serializer):
        # Used to close/reopen a poll: PATCH {"is_active": false}
        self._require_owner(serializer.instance)
        serializer.save()

    def perform_destroy(self, instance):
        self._require_owner(instance)
        instance.delete()  # its responses are deleted with it (CASCADE)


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
    """
    Read and delete lecture summaries. New summaries are created by uploading a
    recording to a lecture: POST /api/lectures/<id>/summary/.
    """
    serializer_class = LectureSummarySerializer
    http_method_names = ['get', 'delete', 'head', 'options']

    def get_queryset(self):
        user = self.request.user
        course_id = self.request.query_params.get('course_id')
        if user.role == 'lecturer':
            qs = LectureSummary.objects.filter(course__lecturer=user)
        else:
            enrolled_ids = StudentCourse.objects.filter(
                student=user
            ).values_list('course_id', flat=True)
            qs = LectureSummary.objects.filter(course_id__in=enrolled_ids, status='ready')

        if course_id:
            qs = qs.filter(course_id=course_id)
        return qs

    def perform_destroy(self, instance):
        if self.request.user.role != 'lecturer' or instance.course.lecturer != self.request.user:
            raise PermissionDenied("Only the course lecturer can delete a summary.")
        instance.delete()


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
        # Only people in the course may post: its lecturer or an enrolled student
        course = serializer.validated_data['course']
        user = self.request.user
        if user.role == 'lecturer':
            allowed = course.lecturer == user
        else:
            allowed = StudentCourse.objects.filter(student=user, course=course).exists()
        if not allowed:
            raise PermissionDenied("You are not part of this course.")
        serializer.save(student=user)

    def perform_update(self, serializer):
        # Only the author may edit a message, and it stays in its course
        if serializer.instance.student != self.request.user:
            raise PermissionDenied("You can only edit your own messages.")
        serializer.save(course=serializer.instance.course)

    def perform_destroy(self, instance):
        # The author, or the course lecturer (moderation), may delete a message
        user = self.request.user
        if instance.student != user and instance.course.lecturer != user:
            raise PermissionDenied("You can only delete your own messages.")
        instance.delete()


# ──────────────────────────── Dashboard Stats ────────────────────────────

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def dashboard_stats(request):
    """Get dashboard statistics based on user role."""
    user = request.user

    if user.role == 'lecturer':
        courses = Course.objects.filter(lecturer=user)
        total_students = StudentCourse.objects.filter(course__in=courses).values('student').distinct().count()

        # New discussion messages: written by others since the lecturer last opened that discussion
        seen = dict(DiscussionSeen.objects.filter(user=user, course__in=courses).values_list('course_id', 'seen_at'))
        new_messages = []
        for course in courses:
            qs = Comment.objects.filter(course=course).exclude(student=user)
            if course.id in seen:
                qs = qs.filter(created_at__gt=seen[course.id])
            count = qs.count()
            if count:
                latest = qs.order_by('-created_at').first()
                new_messages.append({
                    'course_id': course.id,
                    'code': course.code,
                    'name': course.name,
                    'count': count,
                    'latest_at': latest.created_at,
                    'latest_text': latest.text[:120],
                    'latest_author': 'Anonymous' if latest.is_anonymous
                    else (f"{latest.student.first_name} {latest.student.last_name}".strip() or latest.student.username),
                })
        new_messages.sort(key=lambda m: m['latest_at'], reverse=True)

        return Response({
            'new_messages_total': sum(m['count'] for m in new_messages),
            'new_messages': new_messages,
            'total_courses': courses.count(),
            'total_students': total_students,
            'total_assignments': Assignment.objects.filter(course__in=courses).count(),
            'total_submissions': Submission.objects.filter(assignment__course__in=courses).count(),
            'active_polls': Poll.objects.filter(course__in=courses, is_active=True).count(),
        })
    else:
        enrolled = StudentCourse.objects.filter(student=user).select_related('course')
        course_ids = enrolled.values_list('course_id', flat=True)

        # Attendance per course: lectures up to today, late counts as attended
        # (same rule as the lecturer's semester overview)
        today = timezone.localdate()
        by_course = []
        for e in enrolled:
            lectures = Lecture.objects.filter(course=e.course, date__lte=today)
            total = lectures.count()
            records = Attendance.objects.filter(student=user, lecture__in=lectures)
            attended = records.filter(status__in=['present', 'late']).count()
            by_course.append({
                'course_id': e.course.id,
                'code': e.course.code,
                'name': e.course.name,
                'attended': attended,
                'late': records.filter(status='late').count(),
                'total': total,
                'rate': round(attended * 100 / total) if total else None,
            })

        return Response({
            'enrolled_courses': enrolled.count(),
            'total_assignments': Assignment.objects.filter(course_id__in=course_ids).count(),
            'my_submissions': Submission.objects.filter(student=user).count(),
            'attendance_count': Attendance.objects.filter(student=user, status='present').count(),
            'active_polls': Poll.objects.filter(course_id__in=course_ids, is_active=True).count(),
            'attendance_by_course': by_course,
        })
