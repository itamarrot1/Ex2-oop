"""
Attach lecture summaries to lectures and add processing status.

Existing summaries are kept: each is linked to the lecture of the same course and
date (a lecture is created for that date if none exists) and marked "ready".
"""
import django.db.models.deletion
from django.db import migrations, models


def link_summaries_to_lectures(apps, schema_editor):
    LectureSummary = apps.get_model('api', 'LectureSummary')
    Lecture = apps.get_model('api', 'Lecture')

    for summary in LectureSummary.objects.filter(lecture__isnull=True).order_by('course_id', 'date', 'id'):
        lecture = Lecture.objects.filter(course_id=summary.course_id, date=summary.date).order_by('number').first()
        if lecture is None:
            last = Lecture.objects.filter(course_id=summary.course_id).order_by('-number').first()
            lecture = Lecture.objects.create(
                course_id=summary.course_id,
                number=(last.number + 1) if last else 1,
                date=summary.date,
            )
        summary.lecture = lecture
        summary.save(update_fields=['lecture'])


class Migration(migrations.Migration):

    dependencies = [
        ('api', '0004_lecture_required'),
    ]

    operations = [
        migrations.AddField(
            model_name='lecturesummary',
            name='lecture',
            field=models.ForeignKey(null=True, on_delete=django.db.models.deletion.CASCADE, related_name='summaries', to='api.lecture'),
        ),
        # Existing summaries were already "done", so they start as ready
        migrations.AddField(
            model_name='lecturesummary',
            name='status',
            field=models.CharField(choices=[('processing', 'Processing'), ('ready', 'Ready'), ('failed', 'Failed')], default='ready', max_length=12),
        ),
        migrations.AddField(
            model_name='lecturesummary',
            name='error',
            field=models.TextField(blank=True, default=''),
        ),
        migrations.AddField(
            model_name='lecturesummary',
            name='source_name',
            field=models.CharField(blank=True, default='', max_length=255),
        ),
        migrations.AddField(
            model_name='lecturesummary',
            name='updated_at',
            field=models.DateTimeField(auto_now=True),
        ),
        migrations.AlterField(
            model_name='lecturesummary',
            name='ai_summary',
            field=models.TextField(blank=True, default=''),
        ),
        migrations.RunPython(link_summaries_to_lectures, migrations.RunPython.noop),
        migrations.AlterField(
            model_name='lecturesummary',
            name='lecture',
            field=models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='summaries', to='api.lecture'),
        ),
        # New summaries start as "processing" until the AI finishes
        migrations.AlterField(
            model_name='lecturesummary',
            name='status',
            field=models.CharField(choices=[('processing', 'Processing'), ('ready', 'Ready'), ('failed', 'Failed')], default='processing', max_length=12),
        ),
        migrations.AlterModelOptions(
            name='lecturesummary',
            options={'ordering': ['-created_at']},
        ),
    ]
