from django.db import models
from mentors.models import Mentor
from projects.models import Project


class DuplicateFlag(models.Model):
    ACTION_CHOICES = [
        ('approved', 'Approved'),
        ('rejected', 'Rejected'),
        ('appealed', 'Appealed'),
    ]

    project = models.ForeignKey(Project, related_name='duplicate_flags', on_delete=models.CASCADE)
    matched_project = models.ForeignKey(Project, related_name='matched_flags', on_delete=models.CASCADE)

    similarity_score = models.FloatField()
    tfidf_score = models.FloatField(null=True, blank=True)
    sbert_score = models.FloatField(null=True, blank=True)
    levenshtein_distance = models.IntegerField(null=True, blank=True)

    admin_action = models.CharField(max_length=50, choices=ACTION_CHOICES, null=True, blank=True)
    admin_notes = models.TextField(null=True, blank=True)
    reviewed_by = models.ForeignKey(Mentor, related_name='reviewed_flags', on_delete=models.SET_NULL, null=True, blank=True)
    reviewed_at = models.DateTimeField(null=True, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        indexes = [
            models.Index(fields=['project']),
            models.Index(fields=['similarity_score']),
        ]

    def __str__(self):
        return f"Flag: {self.project.title} vs {self.matched_project.title} ({self.similarity_score})"


class MentorAssignment(models.Model):
    ASSIGNMENT_CHOICES = [
        ('auto', 'Auto'),
        ('manual', 'Manual'),
    ]

    project = models.ForeignKey(Project, related_name='mentor_assignments', on_delete=models.CASCADE)
    mentor = models.ForeignKey(Mentor, related_name='mentor_assignments', on_delete=models.SET_NULL, null=True, blank=True)

    assignment_type = models.CharField(max_length=50, choices=ASSIGNMENT_CHOICES)
    topic_similarity_score = models.FloatField(null=True, blank=True)
    student_preference = models.IntegerField(default=0)

    assigned_by = models.ForeignKey(Mentor, related_name='assigned_assignments', on_delete=models.SET_NULL, null=True, blank=True)
    assigned_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.mentor.name if self.mentor else 'Unassigned'} - {self.project.title} ({self.assignment_type})"


class AdminSettings(models.Model):
    setting_key = models.CharField(max_length=100, unique=True)
    setting_value = models.CharField(max_length=255, null=True, blank=True)
    description = models.TextField(null=True, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.setting_key}: {self.setting_value}"
