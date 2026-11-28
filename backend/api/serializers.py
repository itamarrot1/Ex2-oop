from datetime import timedelta

from rest_framework import serializers
from django.contrib.auth import get_user_model
from django.utils import timezone
from .models import (
    Course, StudentCourse, Attendance, Assignment,
    Submission, Poll, PollResponse, LectureSummary,
    Comment, AttendanceSession, Lecture
)

User = get_user_model()


class LectureSerializer(serializers.ModelSerializer):
    """
    A lecture plus attendance counts. For a student, `my_status` is their own
    status in this lecture ('absent' if they never checked in).
    """
    attended_count = serializers.SerializerMethodField()
    student_count = serializers.SerializerMethodField()
    my_status = serializers.SerializerMethodField()
    summaries = serializers.SerializerMethodField()

    class Meta:
        model = Lecture
        fields = ['id', 'course', 'number', 'date', 'topic', 'created_at',
                  'attended_count', 'student_count', 'my_status', 'summaries']
        read_only_fields = ['id', 'created_at']
        validators = [
            serializers.UniqueTogetherValidator(
                queryset=Lecture.objects.all(),
                fields=['course', 'number'],
                message='A lecture with this number already exists in this course.',
            )
        ]

    def get_attended_count(self, obj):
        return obj.attendances.filter(status__in=['present', 'late']).count()

    def get_student_count(self, obj):
        return StudentCourse.objects.filter(course=obj.course).count()

    def get_my_status(self, obj):
        request = self.context.get('request')
        if not request or request.user.role != 'student':
            return None
        record = obj.attendances.filter(student=request.user).first()
        return record.status if record else 'absent'

    def get_summaries(self, obj):
        """Newest first. Students only see finished summaries."""
        qs = obj.summaries.all()
        request = self.context.get('request')
        if request and request.user.role == 'student':
            qs = qs.filter(status='ready')
        return LectureSummarySerializer(qs, many=True).data


class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ['id', 'username', 'email', 'first_name', 'last_name', 'role']
        read_only_fields = ['id']


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=5)

    class Meta:
        model = User
        fields = ['username', 'email', 'password', 'first_name', 'last_name', 'role']

    def create(self, validated_data):
        user = User.objects.create_user(
            username=validated_data['username'],
            email=validated_data.get('email', ''),
            password=validated_data['password'],
            first_name=validated_data.get('first_name', ''),
            last_name=validated_data.get('last_name', ''),
            role=validated_data.get('role', 'student'),
        )
        return user


class CourseSerializer(serializers.ModelSerializer):
    lecturer_name = serializers.SerializerMethodField()
    student_count = serializers.SerializerMethodField()

    class Meta:
        model = Course
        fields = ['id', 'name', 'code', 'lecturer', 'lecturer_name', 'student_count', 'created_at']
        # lecturer is set by the server from the signed-in user (CourseViewSet.perform_create),
        # never taken from the request — otherwise one could create a course in someone else's name
        read_only_fields = ['id', 'lecturer', 'created_at']

    def get_lecturer_name(self, obj):
        return f"{obj.lecturer.first_name} {obj.lecturer.last_name}".strip() or obj.lecturer.username

    def get_student_count(self, obj):
        return obj.studentcourse_set.count()


class StudentCourseSerializer(serializers.ModelSerializer):
    student_name = serializers.SerializerMethodField()
    course_name = serializers.SerializerMethodField()

    class Meta:
        model = StudentCourse
        fields = ['id', 'student', 'course', 'student_name', 'course_name', 'enrolled_at']

    def get_student_name(self, obj):
        return f"{obj.student.first_name} {obj.student.last_name}".strip() or obj.student.username

    def get_course_name(self, obj):
        return obj.course.name


class AttendanceSerializer(serializers.ModelSerializer):
    student_name = serializers.SerializerMethodField()
    course_code = serializers.CharField(source='course.code', read_only=True)
    course_name = serializers.CharField(source='course.name', read_only=True)
    lecture_number = serializers.IntegerField(source='lecture.number', read_only=True)
    lecture_topic = serializers.CharField(source='lecture.topic', read_only=True)

    class Meta:
        model = Attendance
        fields = ['id', 'lecture', 'lecture_number', 'lecture_topic', 'course', 'course_code', 'course_name',
                  'student', 'student_name', 'date', 'status', 'signed_via', 'created_at']
        read_only_fields = ['id', 'created_at']

    def get_student_name(self, obj):
        return f"{obj.student.first_name} {obj.student.last_name}".strip() or obj.student.username


class AssignmentSerializer(serializers.ModelSerializer):
    submission_count = serializers.SerializerMethodField()
    course_code = serializers.CharField(source='course.code', read_only=True)
    course_name = serializers.CharField(source='course.name', read_only=True)
    my_submission = serializers.SerializerMethodField()

    class Meta:
        model = Assignment
        fields = ['id', 'course', 'course_code', 'course_name', 'title', 'prompt_text', 'due_date', 'created_at',
                  'submission_count', 'my_submission', 'files']
        read_only_fields = ['id', 'created_at']
        # Written instructions are optional when the lecturer attaches a file instead (checked in the view)
        extra_kwargs = {'prompt_text': {'required': False, 'allow_blank': True}}

    files = serializers.SerializerMethodField()

    def get_files(self, obj):
        return [{'id': f.id, 'name': f.original_name, 'size': f.size} for f in obj.files.all()]

    def get_submission_count(self, obj):
        return obj.submissions.count()

    def get_my_submission(self, obj):
        """For a student: a short summary of their own submission, or None if not submitted yet."""
        request = self.context.get('request')
        if not request or request.user.role != 'student':
            return None
        s = obj.submissions.filter(student=request.user).first()
        if not s:
            return None
        return {'id': s.id, 'score': s.score, 'review_status': s.review_status, 'submitted_at': s.submitted_at}


class SubmissionSerializer(serializers.ModelSerializer):
    student_name = serializers.SerializerMethodField()
    assignment_title = serializers.CharField(source='assignment.title', read_only=True)
    course_code = serializers.CharField(source='assignment.course.code', read_only=True)
    course_name = serializers.CharField(source='assignment.course.name', read_only=True)

    class Meta:
        model = Submission
        fields = ['id', 'assignment', 'assignment_title', 'course_code', 'course_name',
                  'student', 'student_name', 'code_content',
                  'llm_feedback', 'score', 'review_status', 'review_error', 'edited_by_lecturer',
                  'files', 'submitted_at']
        read_only_fields = ['id', 'student', 'submitted_at', 'llm_feedback', 'score',
                            'review_status', 'review_error', 'edited_by_lecturer']
        # The typed answer is optional when files are attached (checked in the view)
        extra_kwargs = {'code_content': {'required': False, 'allow_blank': True}}

    files = serializers.SerializerMethodField()

    def get_files(self, obj):
        return [{'id': f.id, 'name': f.original_name, 'size': f.size} for f in obj.files.all()]

    def get_student_name(self, obj):
        return f"{obj.student.first_name} {obj.student.last_name}".strip() or obj.student.username


class AnonymousSubmissionSerializer(serializers.ModelSerializer):
    """
    Anonymous class comparison: only the score and date of each classmate's submission.
    Never include the answer or the feedback here — this goes to other students, and the
    UI hiding a field doesn't stop anyone from reading it in the network response.
    (`id` is only used as a list key; it can't be used to open someone else's submission.)
    """
    class Meta:
        model = Submission
        fields = ['id', 'score', 'submitted_at']
        read_only_fields = fields


class PollSerializer(serializers.ModelSerializer):
    response_count = serializers.SerializerMethodField()
    results = serializers.SerializerMethodField()
    course_code = serializers.CharField(source='course.code', read_only=True)
    course_name = serializers.CharField(source='course.name', read_only=True)
    my_vote = serializers.SerializerMethodField()

    class Meta:
        model = Poll
        fields = ['id', 'course', 'course_code', 'course_name', 'question', 'options', 'is_active', 'created_at',
                  'response_count', 'results', 'my_vote']
        read_only_fields = ['id', 'created_at']

    def get_response_count(self, obj):
        return obj.responses.count()

    def get_my_vote(self, obj):
        """Index of the option the requesting student chose, or None."""
        request = self.context.get('request')
        if not request or request.user.role != 'student':
            return None
        response = obj.responses.filter(student=request.user).first()
        return response.selected_option if response else None

    def get_results(self, obj):
        if not obj.options:
            return []
        results = []
        for i, option in enumerate(obj.options):
            count = obj.responses.filter(selected_option=i).count()
            results.append({'option': option, 'count': count})
        return results


class PollResponseSerializer(serializers.ModelSerializer):
    class Meta:
        model = PollResponse
        fields = ['id', 'poll', 'student', 'selected_option', 'created_at']
        read_only_fields = ['id', 'created_at', 'student']


class LectureSummarySerializer(serializers.ModelSerializer):
    # A summary stuck in "processing" this long was interrupted (e.g. the server restarted)
    STUCK_AFTER = timedelta(minutes=30)

    status = serializers.SerializerMethodField()
    error = serializers.SerializerMethodField()

    class Meta:
        model = LectureSummary
        fields = ['id', 'lecture', 'course', 'date', 'ai_summary', 'status', 'error',
                  'source_name', 'created_at', 'updated_at']
        read_only_fields = fields

    def _is_stuck(self, obj):
        return obj.status == 'processing' and timezone.now() - obj.updated_at > self.STUCK_AFTER

    def get_status(self, obj):
        return 'failed' if self._is_stuck(obj) else obj.status

    def get_error(self, obj):
        return 'Processing was interrupted. Please upload the recording again.' if self._is_stuck(obj) else obj.error


class CommentSerializer(serializers.ModelSerializer):
    student_name = serializers.SerializerMethodField()

    class Meta:
        model = Comment
        fields = ['id', 'course', 'student', 'student_name', 'text', 'is_anonymous', 'created_at']
        read_only_fields = ['id', 'created_at', 'student']

    def get_student_name(self, obj):
        if obj.is_anonymous:
            return 'Anonymous'
        return f"{obj.student.first_name} {obj.student.last_name}".strip() or obj.student.username


class AttendanceSessionSerializer(serializers.ModelSerializer):
    class Meta:
        model = AttendanceSession
        fields = ['id', 'course', 'lecture', 'date', 'sound_token', 'is_active', 'created_at', 'expires_at']
        read_only_fields = ['id', 'created_at', 'date', 'sound_token']
