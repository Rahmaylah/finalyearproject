from django.db import models
from django.db.models import Q
from pgvector.django import VectorField
from mentors.models import Mentor, Student


class Project(models.Model):
    STATUS_CHOICES = [
        ('proposed', 'Proposed'),
        ('approved', 'Approved'),
        ('rejected', 'Rejected'),
        ('completed', 'Completed'),
    ]

    title = models.CharField(max_length=500)
    objectives = models.TextField()
    implementation_details = models.TextField(blank=True, null=True)
    year = models.PositiveIntegerField()
    status = models.CharField(max_length=50, choices=STATUS_CHOICES, default='proposed')

    # Embeddings for duplicate detection
    title_embedding = VectorField(dimensions=768, null=True, blank=True)
    objectives_embedding = VectorField(dimensions=768, null=True, blank=True)
    combined_embedding = VectorField(dimensions=768, null=True, blank=True)

    # Duplicate detection metadata
    last_similarity_check = models.DateTimeField(null=True, blank=True)
    is_flagged_duplicate = models.BooleanField(default=False)
    duplicate_check_score = models.FloatField(null=True, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [
            models.CheckConstraint(condition=Q(year__gte=2020), name='valid_year'),
        ]
        indexes = [
            models.Index(fields=['year', 'status']),
            models.Index(fields=['created_at']),
        ]

    def __str__(self):
        return f"{self.title} ({self.year})"


class ProjectStudent(models.Model):
    ROLE_CHOICES = [
        ('lead', 'Lead'),
        ('member', 'Member'),
    ]

    project = models.ForeignKey(Project, related_name='project_students', on_delete=models.CASCADE)
    student = models.ForeignKey(Student, related_name='project_students', on_delete=models.CASCADE)
    role = models.CharField(max_length=50, choices=ROLE_CHOICES)
    joined_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ('project', 'student')
        indexes = [
            models.Index(fields=['project']),
            models.Index(fields=['student']),
        ]

    def __str__(self):
        return f"{self.student.name} - {self.project.title} ({self.role})"
