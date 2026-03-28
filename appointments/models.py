from django.db import models
from django.db.models import Q, F
from django.core.exceptions import ValidationError
from mentors.models import Mentor, Student
from projects.models import Project


class Appointment(models.Model):
    STATUS_CHOICES = [
        ('proposed', 'Proposed'),
        ('confirmed', 'Confirmed'),
        ('completed', 'Completed'),
        ('cancelled', 'Cancelled'),
        ('reschedule_requested', 'Reschedule Requested'),
    ]

    mentor = models.ForeignKey(Mentor, related_name='appointments', on_delete=models.CASCADE)
    student = models.ForeignKey(Student, related_name='appointments', on_delete=models.CASCADE)
    project = models.ForeignKey(Project, related_name='appointments', on_delete=models.SET_NULL, null=True, blank=True)

    start_time = models.DateTimeField()
    end_time = models.DateTimeField()

    status = models.CharField(max_length=50, choices=STATUS_CHOICES, default='proposed')
    notes = models.TextField(blank=True, null=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [
            models.CheckConstraint(condition=Q(end_time__gt=F('start_time')), name='valid_time'),
        ]
        indexes = [
            models.Index(fields=['mentor', 'student']),
            models.Index(fields=['status', 'start_time']),
        ]

    def clean(self):
        if self.end_time <= self.start_time:
            raise ValidationError('End time must be after start time.')
        # Note: Overlap check would require database query, implement in save() or signal

    def __str__(self):
        return f"{self.mentor.name} - {self.student.name} ({self.start_time})"
