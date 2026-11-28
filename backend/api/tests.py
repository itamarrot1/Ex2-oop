"""
Automated backend tests.

Run:   cd backend
       python manage.py test api

Django creates a fresh, empty test database for every run and deletes it afterwards,
so these tests never touch db.sqlite3. The Gemini API is replaced by a mock
(unittest.mock.patch), so the tests run offline, fast, and use no quota.

Test IDs (SEC-xx) match the table in docs/Testing_Strategy.md §3.
"""
import io
import os
import shutil
import tempfile
import zipfile
from datetime import timedelta
from unittest.mock import patch

from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase, override_settings
from django.utils import timezone
from rest_framework.test import APITestCase

from .gemini_service import GeminiError, extract_docx_text, is_supported_submission_file
from .models import (
    Assignment, Attendance, AttendanceSession, Comment, Course, Lecture,
    Poll, StudentCourse, Submission, User,
)
from .views import _generate_sound_token

# Uploaded files go to a temporary folder, not backend/media
TEMP_MEDIA = tempfile.mkdtemp(prefix='sc_test_media_')


def tearDownModule():
    shutil.rmtree(TEMP_MEDIA, ignore_errors=True)


def make_docx(paragraphs):
    """A minimal valid .docx (a ZIP with word/document.xml) built in memory."""
    ns = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'
    body = ''.join(f'<w:p><w:r><w:t>{p}</w:t></w:r></w:p>' for p in paragraphs)
    xml = f'<?xml version="1.0"?><w:document xmlns:w="{ns}"><w:body>{body}</w:body></w:document>'
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, 'w') as z:
        z.writestr('word/document.xml', xml)
    return buf.getvalue()


class ClassroomTestCase(APITestCase):
    """
    Shared test data, created fresh for every test:
    - lecturer owns `course`; other_lecturer owns `other_course`
    - student1 + student2 are enrolled in `course`; outsider is enrolled in nothing
    """

    @classmethod
    def setUpTestData(cls):
        # No passwords: tests sign in with force_authenticate, and skipping hashing keeps them fast
        cls.lecturer = User.objects.create_user('lect', role='lecturer')
        cls.other_lecturer = User.objects.create_user('lect2', role='lecturer')
        cls.student1 = User.objects.create_user('s1', role='student')
        cls.student2 = User.objects.create_user('s2', role='student')
        cls.outsider = User.objects.create_user('out', role='student')

        cls.course = Course.objects.create(name='OOP', code='OOP101', lecturer=cls.lecturer)
        cls.other_course = Course.objects.create(name='Other', code='OTH1', lecturer=cls.other_lecturer)
        for s in (cls.student1, cls.student2):
            StudentCourse.objects.create(student=s, course=cls.course)

        today = timezone.localdate()
        cls.lecture = Lecture.objects.create(course=cls.course, number=1, date=today)
        cls.assignment = Assignment.objects.create(course=cls.course, title='HW1', prompt_text='Write a class')

    def login(self, user):
        self.client.force_authenticate(user)


# ──────────────────────────── Attendance ────────────────────────────

class SoundTokenTests(TestCase):
    def test_tokens_are_6_hex_chars_without_doubled_characters(self):
        for _ in range(2000):
            token = _generate_sound_token()
            self.assertEqual(len(token), 6)
            self.assertTrue(all(c in '0123456789ABCDEF' for c in token))
            for a, b in zip(token, token[1:]):
                self.assertNotEqual(a, b, f'doubled character in {token}')


class AttendanceTests(ClassroomTestCase):
    def start_session(self, lecture=None):
        self.login(self.lecturer)
        res = self.client.post('/api/attendance/start-session/',
                               {'lecture_id': (lecture or self.lecture).id}, format='json')
        self.assertEqual(res.status_code, 201)
        return res.data['sound_token']

    def sign(self, user, token):
        self.login(user)
        return self.client.post('/api/attendance/sign-sound/', {'token': token}, format='json')

    def test_enrolled_student_checks_in_by_sound(self):
        token = self.start_session()
        res = self.sign(self.student1, token)
        self.assertEqual(res.status_code, 201)
        record = Attendance.objects.get(lecture=self.lecture, student=self.student1)
        self.assertEqual((record.status, record.signed_via), ('present', 'sound'))

    def test_second_check_in_does_not_create_a_second_record(self):
        token = self.start_session()
        self.sign(self.student1, token)
        res = self.sign(self.student1, token)
        self.assertEqual(res.status_code, 200)
        self.assertEqual(Attendance.objects.filter(lecture=self.lecture, student=self.student1).count(), 1)

    def test_absent_student_becomes_present_after_check_in(self):
        Attendance.objects.create(lecture=self.lecture, course=self.course, student=self.student1,
                                  date=self.lecture.date, status='absent')
        res = self.sign(self.student1, self.start_session())
        self.assertEqual(res.status_code, 201)
        self.assertEqual(Attendance.objects.get(lecture=self.lecture, student=self.student1).status, 'present')

    def test_wrong_code_is_rejected(self):  # SEC-10
        self.start_session()
        self.assertEqual(self.sign(self.student1, 'ZZZZZZ').status_code, 400)

    def test_expired_code_is_rejected(self):  # SEC-10
        token = self.start_session()
        AttendanceSession.objects.filter(sound_token=token).update(expires_at=timezone.now() - timedelta(seconds=1))
        self.assertEqual(self.sign(self.student1, token).status_code, 400)

    def test_starting_a_new_session_closes_the_old_one(self):
        old = self.start_session()
        self.start_session()
        self.assertEqual(self.sign(self.student1, old).status_code, 400)

    def test_student_not_in_course_cannot_check_in(self):
        self.assertEqual(self.sign(self.outsider, self.start_session()).status_code, 403)

    def test_student_cannot_start_a_session(self):
        self.login(self.student1)
        res = self.client.post('/api/attendance/start-session/', {'lecture_id': self.lecture.id}, format='json')
        self.assertEqual(res.status_code, 403)

    def test_lecturer_cannot_start_a_session_in_another_lecturers_course(self):
        self.login(self.other_lecturer)
        res = self.client.post('/api/attendance/start-session/', {'lecture_id': self.lecture.id}, format='json')
        self.assertEqual(res.status_code, 404)

    def test_student_cannot_create_attendance_records_directly(self):
        """Attendance is only created by a check-in or by the lecturer, never by a plain POST."""
        self.login(self.student1)
        res = self.client.post('/api/attendance/', {
            'lecture': self.lecture.id, 'course': self.course.id, 'student': self.student2.id,
            'date': str(self.lecture.date), 'status': 'present',
        }, format='json')
        self.assertIn(res.status_code, (403, 405))
        self.assertFalse(Attendance.objects.exists())

    def test_student_cannot_change_own_attendance_status(self):
        record = Attendance.objects.create(lecture=self.lecture, course=self.course, student=self.student1,
                                           date=self.lecture.date, status='absent')
        self.login(self.student1)
        res = self.client.patch(f'/api/attendance/{record.id}/', {'status': 'present'}, format='json')
        self.assertIn(res.status_code, (403, 405))
        record.refresh_from_db()
        self.assertEqual(record.status, 'absent')

    def test_student_sees_only_own_attendance(self):
        for s in (self.student1, self.student2):
            Attendance.objects.create(lecture=self.lecture, course=self.course, student=s, date=self.lecture.date)
        self.login(self.student1)
        res = self.client.get('/api/attendance/')
        self.assertEqual([r['student'] for r in res.data], [self.student1.id])

    def test_manual_status_change_by_lecturer(self):
        self.login(self.lecturer)
        res = self.client.post('/api/attendance/manual/', {
            'lecture_id': self.lecture.id, 'student_id': self.student1.id, 'status': 'late'}, format='json')
        self.assertEqual(res.status_code, 201)
        self.assertEqual(Attendance.objects.get(student=self.student1).status, 'late')

    def test_manual_status_rejects_unknown_status(self):
        self.login(self.lecturer)
        res = self.client.post('/api/attendance/manual/', {
            'lecture_id': self.lecture.id, 'student_id': self.student1.id, 'status': 'sleeping'}, format='json')
        self.assertEqual(res.status_code, 400)


class AttendanceSummaryTests(ClassroomTestCase):
    def test_late_counts_as_attended_and_future_lectures_are_ignored(self):
        lecture2 = Lecture.objects.create(course=self.course, number=2, date=timezone.localdate())
        Lecture.objects.create(course=self.course, number=3, date=timezone.localdate() + timedelta(days=7))
        Attendance.objects.create(lecture=self.lecture, course=self.course, student=self.student1,
                                  date=self.lecture.date, status='present')
        Attendance.objects.create(lecture=lecture2, course=self.course, student=self.student1,
                                  date=lecture2.date, status='late')

        self.login(self.lecturer)
        res = self.client.get(f'/api/courses/{self.course.id}/attendance-summary/')
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data['lecture_count'], 2)  # lecture 3 is in the future
        rows = {r['student_id']: r for r in res.data['students']}
        self.assertEqual((rows[self.student1.id]['rate'], rows[self.student1.id]['late']), (100, 1))
        self.assertEqual((rows[self.student2.id]['rate'], rows[self.student2.id]['missed']), (0, [1, 2]))
        self.assertEqual(res.data['students'][0]['student_id'], self.student2.id)  # lowest rate first

    def test_student_cannot_open_the_semester_overview(self):  # SEC-08
        self.login(self.student1)
        self.assertEqual(self.client.get(f'/api/courses/{self.course.id}/attendance-summary/').status_code, 403)

    def test_csv_export_lists_students_without_check_in_as_absent(self):
        Attendance.objects.create(lecture=self.lecture, course=self.course, student=self.student1,
                                  date=self.lecture.date, status='present', signed_via='sound')
        self.login(self.lecturer)
        res = self.client.get(f'/api/attendance/export/{self.course.id}/')
        self.assertEqual(res.status_code, 200)
        lines = res.content.decode().splitlines()
        self.assertEqual(len(lines), 3)  # header + 2 enrolled students
        self.assertIn('Present', next(l for l in lines if ',s1,' in l))
        self.assertIn('Absent', next(l for l in lines if ',s2,' in l))

    def test_student_cannot_export_csv(self):
        self.login(self.student1)
        self.assertEqual(self.client.get(f'/api/attendance/export/{self.course.id}/').status_code, 403)


# ──────────────────────────── Access control ────────────────────────────

class CourseAccessTests(ClassroomTestCase):
    def test_student_sees_only_enrolled_courses(self):  # SEC-01
        self.login(self.student1)
        ids = [c['id'] for c in self.client.get('/api/courses/').data]
        self.assertEqual(ids, [self.course.id])

    def test_student_cannot_create_course(self):  # SEC-03
        self.login(self.student1)
        res = self.client.post('/api/courses/', {'name': 'X', 'code': 'X1'}, format='json')
        self.assertEqual(res.status_code, 403)

    def test_student_cannot_delete_their_course(self):
        self.login(self.student1)
        self.assertEqual(self.client.delete(f'/api/courses/{self.course.id}/').status_code, 403)
        self.assertTrue(Course.objects.filter(id=self.course.id).exists())

    def test_lecturer_cannot_see_another_lecturers_course(self):
        self.login(self.other_lecturer)
        self.assertEqual(self.client.get(f'/api/courses/{self.course.id}/').status_code, 404)


class AssignmentAndPollAccessTests(ClassroomTestCase):
    def test_student_cannot_delete_assignment(self):  # SEC-04
        self.login(self.student1)
        self.assertEqual(self.client.delete(f'/api/assignments/{self.assignment.id}/').status_code, 403)
        self.assertTrue(Assignment.objects.filter(id=self.assignment.id).exists())

    def test_student_cannot_close_or_delete_poll(self):  # SEC-05
        poll = Poll.objects.create(course=self.course, question='?', options=['a', 'b'])
        self.login(self.student1)
        self.assertEqual(self.client.patch(f'/api/polls/{poll.id}/', {'is_active': False}, format='json').status_code, 403)
        self.assertEqual(self.client.delete(f'/api/polls/{poll.id}/').status_code, 403)
        poll.refresh_from_db()
        self.assertTrue(poll.is_active)

    def test_student_cannot_upload_lecture_recording(self):  # SEC-07
        self.login(self.student1)
        audio = SimpleUploadedFile('lecture.mp3', b'ID3' + b'0' * 100)
        res = self.client.post(f'/api/lectures/{self.lecture.id}/summary/', {'recording': audio}, format='multipart')
        self.assertEqual(res.status_code, 403)


class PollTests(ClassroomTestCase):
    def setUp(self):
        self.poll = Poll.objects.create(course=self.course, question='Clear?', options=['Yes', 'No'])

    def vote(self, user, option):
        self.login(user)
        return self.client.post(f'/api/polls/{self.poll.id}/respond/', {'selected_option': option}, format='json')

    def test_vote_and_change_vote(self):
        self.assertEqual(self.vote(self.student1, 0).status_code, 200)
        self.assertEqual(self.vote(self.student1, 1).status_code, 200)
        self.assertEqual(self.poll.responses.get().selected_option, 1)  # still one response

    def test_invalid_option_is_rejected(self):
        self.assertEqual(self.vote(self.student1, 5).status_code, 400)

    def test_closed_poll_does_not_accept_votes(self):
        self.poll.is_active = False
        self.poll.save()
        self.assertEqual(self.vote(self.student1, 0).status_code, 404)

    def test_student_not_in_course_cannot_vote(self):
        self.assertEqual(self.vote(self.outsider, 0).status_code, 403)


# ──────────────────────────── Discussion (comments) ────────────────────────────

class CommentTests(ClassroomTestCase):
    def setUp(self):
        self.comment = Comment.objects.create(course=self.course, student=self.student1, text='original')

    def test_author_can_edit_own_comment(self):
        self.login(self.student1)
        res = self.client.patch(f'/api/comments/{self.comment.id}/', {'text': 'edited'}, format='json')
        self.assertEqual(res.status_code, 200)

    def test_student_cannot_edit_another_students_comment(self):  # SEC-13
        self.login(self.student2)
        res = self.client.patch(f'/api/comments/{self.comment.id}/', {'text': 'hacked'}, format='json')
        self.assertEqual(res.status_code, 403)
        self.comment.refresh_from_db()
        self.assertEqual(self.comment.text, 'original')

    def test_student_cannot_delete_another_students_comment(self):  # SEC-13
        self.login(self.student2)
        self.assertEqual(self.client.delete(f'/api/comments/{self.comment.id}/').status_code, 403)
        self.assertTrue(Comment.objects.filter(id=self.comment.id).exists())

    def test_lecturer_can_delete_a_comment_in_own_course(self):
        """Moderation: the course lecturer may remove messages, but not rewrite them."""
        self.login(self.lecturer)
        self.assertEqual(self.client.delete(f'/api/comments/{self.comment.id}/').status_code, 204)

    def test_lecturer_cannot_rewrite_a_students_comment(self):
        self.login(self.lecturer)
        res = self.client.patch(f'/api/comments/{self.comment.id}/', {'text': 'changed'}, format='json')
        self.assertEqual(res.status_code, 403)

    def test_comment_cannot_be_moved_to_another_course(self):
        self.login(self.student1)
        self.client.patch(f'/api/comments/{self.comment.id}/', {'course': self.other_course.id}, format='json')
        self.comment.refresh_from_db()
        self.assertEqual(self.comment.course_id, self.course.id)

    def test_student_cannot_post_in_a_course_they_are_not_in(self):
        self.login(self.outsider)
        res = self.client.post('/api/comments/', {'course': self.course.id, 'text': 'spam'}, format='json')
        self.assertEqual(res.status_code, 403)

    def test_anonymous_comment_hides_the_name(self):
        self.login(self.student2)
        res = self.client.post('/api/comments/', {'course': self.course.id, 'text': 'q', 'is_anonymous': True},
                               format='json')
        self.assertEqual(res.status_code, 201)
        self.assertEqual(res.data['student_name'], 'Anonymous')


# ──────────────────────────── Submissions + AI review (Gemini mocked) ────────────────────────────

@override_settings(MEDIA_ROOT=TEMP_MEDIA)
@patch('api.views.review_submission', return_value=(88, 'Good structure.'))
class SubmissionTests(ClassroomTestCase):
    def submit(self, user=None, **data):
        self.login(user or self.student1)
        data.setdefault('assignment', self.assignment.id)
        return self.client.post('/api/submissions/', data, format='multipart')

    def test_submission_gets_ai_score(self, mock_ai):
        res = self.submit(code_content='class A: pass')
        self.assertEqual(res.status_code, 201)
        self.assertEqual((res.data['score'], res.data['review_status']), (88, 'ready'))
        mock_ai.assert_called_once()

    def test_ai_failure_saves_the_answer_without_a_score(self, mock_ai):
        mock_ai.side_effect = GeminiError('AI is busy')
        res = self.submit(code_content='class A: pass')
        self.assertEqual(res.status_code, 201)
        self.assertEqual((res.data['score'], res.data['review_status']), (None, 'failed'))
        self.assertEqual(Submission.objects.get().code_content, 'class A: pass')  # answer not lost

    def test_empty_submission_is_rejected(self, mock_ai):
        self.assertEqual(self.submit(code_content='   ').status_code, 400)
        mock_ai.assert_not_called()

    def test_student_not_in_course_cannot_submit(self, mock_ai):  # SEC-02
        self.assertEqual(self.submit(self.outsider, code_content='x').status_code, 403)

    def test_lecturer_cannot_submit(self, mock_ai):
        self.assertEqual(self.submit(self.lecturer, code_content='x').status_code, 403)

    def test_real_pdf_is_accepted(self, mock_ai):
        pdf = SimpleUploadedFile('answer.pdf', b'%PDF-1.4\n%fake but valid header\n')
        res = self.submit(files=[pdf])
        self.assertEqual(res.status_code, 201)
        self.assertEqual(len(res.data['files']), 1)

    def test_text_file_renamed_to_pdf_is_rejected(self, mock_ai):
        fake = SimpleUploadedFile('answer.pdf', b'just text pretending to be a PDF')
        self.assertEqual(self.submit(files=[fake]).status_code, 400)
        self.assertFalse(Submission.objects.exists())

    def test_unsupported_file_type_is_rejected(self, mock_ai):
        exe = SimpleUploadedFile('virus.exe', b'MZ...')
        self.assertEqual(self.submit(files=[exe]).status_code, 400)

    def test_student_cannot_see_another_students_submission(self, mock_ai):  # SEC-09
        self.submit(self.student2, code_content='mine')
        other = Submission.objects.get(student=self.student2)
        self.login(self.student1)
        self.assertEqual(self.client.get(f'/api/submissions/{other.id}/').status_code, 404)

    def test_class_comparison_requires_own_submission_first(self, mock_ai):  # SEC-11
        self.login(self.student1)
        self.assertEqual(self.client.get(f'/api/submissions/compare/{self.assignment.id}/').status_code, 403)

    def test_class_comparison_returns_only_scores(self, mock_ai):  # SEC-14
        self.submit(self.student2, code_content='secret answer')
        self.submit(self.student1, code_content='my answer')
        self.login(self.student1)
        res = self.client.get(f'/api/submissions/compare/{self.assignment.id}/')
        self.assertEqual(res.status_code, 200)
        for row in res.data['submissions']:
            self.assertEqual(set(row), {'id', 'score', 'submitted_at'})
        self.assertNotIn('secret answer', str(res.data))

    def test_grading(self, mock_ai):  # SEC-06 + SEC-12
        self.submit(code_content='x')
        sub = Submission.objects.get()
        url = f'/api/submissions/{sub.id}/grade/'

        self.login(self.student1)
        self.assertEqual(self.client.post(url, {'score': 100}, format='json').status_code, 403)  # SEC-06

        self.login(self.lecturer)
        self.assertEqual(self.client.post(url, {'score': 150}, format='json').status_code, 400)  # SEC-12
        res = self.client.post(url, {'score': 75}, format='json')
        self.assertEqual((res.status_code, res.data['score'], res.data['edited_by_lecturer']), (200, 75, True))

        # After the lecturer graded it, the student can't replace the grade with a new AI review
        self.login(self.student1)
        self.assertEqual(self.client.post(f'/api/submissions/{sub.id}/trigger_review/').status_code, 400)


# ──────────────────────────── File helpers (unit tests, no HTTP) ────────────────────────────

class FileHelperTests(TestCase):
    def test_supported_extensions(self):
        self.assertTrue(is_supported_submission_file('HW.PDF'))
        self.assertTrue(is_supported_submission_file('hw.docx'))
        self.assertFalse(is_supported_submission_file('hw.doc'))
        self.assertFalse(is_supported_submission_file('hw.pdf.exe'))

    def test_docx_text_extraction_keeps_paragraphs(self):
        with tempfile.NamedTemporaryFile(suffix='.docx', delete=False) as f:
            f.write(make_docx(['First line', 'Second line']))
        try:
            self.assertEqual(extract_docx_text(f.name), 'First line\nSecond line')
        finally:
            os.remove(f.name)

    def test_broken_docx_raises_a_readable_error(self):
        with tempfile.NamedTemporaryFile(suffix='.docx', delete=False) as f:
            f.write(b'not a zip')
        try:
            with self.assertRaises(GeminiError):
                extract_docx_text(f.name)
        finally:
            os.remove(f.name)
