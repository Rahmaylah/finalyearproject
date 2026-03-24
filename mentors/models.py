from django.db import models

class Mentor(models.Model):
    name = models.CharField(max_length=255)
    email = models.EmailField(unique=True)
    department = models.CharField(max_length=255, blank=True, null=True)
    is_admin = models.BooleanField(default=False)
    max_students = models.PositiveIntegerField(default=5)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.name} ({self.email})"


class Student(models.Model):
    name = models.CharField(max_length=255)
    email = models.EmailField(unique=True)
    registration_number = models.CharField(max_length=50, unique=True)
    course_id = models.CharField(max_length=100, blank=True, null=True)
    mentor = models.ForeignKey(Mentor, related_name='students', on_delete=models.SET_NULL, null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.name} ({self.registration_number})"