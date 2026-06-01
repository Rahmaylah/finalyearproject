from django.db import models
from pgvector.django import VectorField
from django.db.models.signals import post_save
from django.dispatch import receiver
from django.utils import timezone
from accounts.models import User
import logging

logger = logging.getLogger(__name__)

class ProjectType(models.Model):
    name = models.CharField(max_length=150, unique=True)
    description = models.TextField(blank=True)

    def __str__(self):
        return self.name


class Project(models.Model):
    STATUS_CHOICES = [
        ('proposed', 'Proposed'),
        ('approved', 'Approved'),
        ('rejected', 'Rejected'),
        ('completed', 'Completed'),
    ]

    user = models.ForeignKey(User, on_delete=models.CASCADE)  # Creator
    title = models.CharField(max_length=500)
    project_type = models.ForeignKey('ProjectType', on_delete=models.SET_NULL, null=True, blank=True)
    main_objective = models.TextField(blank=True)
    specific_objectives = models.JSONField(default=list, blank=True)
    project_description = models.TextField(blank=True)
    implementation_details = models.TextField(blank=True)
    year = models.IntegerField()
    status = models.CharField(max_length=50, choices=STATUS_CHOICES, default='proposed')

    # Embeddings
    title_embedding = VectorField(dimensions=768, null=True, blank=True)
    objectives_embedding = VectorField(dimensions=768, null=True, blank=True)
    combined_embedding = VectorField(dimensions=768, null=True, blank=True)

    # Duplicate detection
    last_similarity_check = models.DateTimeField(null=True, blank=True)
    is_flagged_duplicate = models.BooleanField(default=False)
    duplicate_check_score = models.FloatField(null=True, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.title} ({self.year}) ({self.status})"


class DuplicateFlag(models.Model):
    project = models.ForeignKey(Project, on_delete=models.CASCADE, related_name='duplicate_flags')
    similar_project = models.ForeignKey(Project, on_delete=models.CASCADE)
    similarity_score = models.FloatField()
    reviewed = models.BooleanField(default=False)
    reviewed_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True)
    reviewed_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Flag: {self.project.title} ~ {self.similar_project.title}"

class ProjectUser(models.Model):
    ROLE_CHOICES = [
        ('lead', 'Lead'),
        ('member', 'Member'),
    ]

    project = models.ForeignKey(Project, on_delete=models.CASCADE, related_name='project_users')
    user = models.ForeignKey(User, on_delete=models.CASCADE,
                            related_name='project_users',
                            limit_choices_to={'role': 'student'})
    role = models.CharField(max_length=50, choices=ROLE_CHOICES, default='lead')
    joined_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ('project', 'user')

    def __str__(self):
        return f"{self.user.get_full_name()} - {self.project.title} ({self.role})"


class Comment(models.Model):
    project = models.ForeignKey(Project, on_delete=models.CASCADE, related_name='comments')
    author = models.ForeignKey(User, on_delete=models.CASCADE, related_name='comments')
    content = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"Comment by {self.author.username} on {self.project.title}"


@receiver(post_save, sender=Project)
def generate_project_embeddings_signal(sender, instance, created, **kwargs):
    """
    Automatically generate embeddings when a Project is created or updated.
    Auto-check for duplicates after embeddings are generated.
    Also creates a ProjectUser entry for the project creator.
    """
    try:
        from .utils import generate_project_embeddings
        from .similarity import get_similarity_scorer
        
        # Generate embeddings for the project
        embeddings_generated = False
        if instance.combined_embedding is None:  # Only generate if not already present
            embeddings = generate_project_embeddings(
                title=instance.title,
                objectives=instance.main_objective,
                description=instance.project_description
            )
            
            if embeddings:
                instance.title_embedding = embeddings.get('title_embedding')
                instance.objectives_embedding = embeddings.get('objectives_embedding')
                instance.combined_embedding = embeddings.get('combined_embedding')
                instance.last_similarity_check = timezone.now()
                
                # Save the embeddings without triggering the signal again
                Project.objects.filter(id=instance.id).update(
                    title_embedding=instance.title_embedding,
                    objectives_embedding=instance.objectives_embedding,
                    combined_embedding=instance.combined_embedding,
                    last_similarity_check=instance.last_similarity_check
                )
                embeddings_generated = True
                logger.info(f"Generated embeddings for project {instance.id}: {instance.title}")
        
        # Auto-check for duplicates after embeddings are available
        if instance.combined_embedding is not None and (embeddings_generated or created):
            try:
                scorer = get_similarity_scorer()
                
                # Convert embeddings to lists if needed
                title_emb = instance.title_embedding.tolist() if hasattr(instance.title_embedding, 'tolist') else (list(instance.title_embedding) if instance.title_embedding else None)
                obj_emb = instance.objectives_embedding.tolist() if hasattr(instance.objectives_embedding, 'tolist') else (list(instance.objectives_embedding) if instance.objectives_embedding else None)
                combined_emb = instance.combined_embedding.tolist() if hasattr(instance.combined_embedding, 'tolist') else (list(instance.combined_embedding) if instance.combined_embedding else None)
                
                # Find similar projects
                similar_projects = scorer.find_similar_projects(
                    project_id=instance.id,
                    title=instance.title,
                    objectives=f"{instance.main_objective}",
                    title_embedding=title_emb,
                    objectives_embedding=obj_emb,
                    combined_embedding=combined_emb,
                    limit=5
                )
                
                # Auto-flag if any high similarity matches found
                if similar_projects:
                    max_similarity = max(s['hybrid_similarity'] for s in similar_projects)
                    
                    # Update project with score and any flags
                    for similar in similar_projects:
                        if similar['auto_flag']:
                            # Create duplicate flag if it doesn't exist
                            DuplicateFlag.objects.get_or_create(
                                project=instance,
                                similar_project_id=similar['id'],
                                defaults={
                                    'similarity_score': similar['hybrid_similarity'],
                                }
                            )
                            instance.is_flagged_duplicate = True
                            
                            # Also flag the older project so it shows up as a duplicate
                            Project.objects.filter(id=similar['id']).update(is_flagged_duplicate=True)
                    
                    # Update project with the highest similarity score
                    Project.objects.filter(id=instance.id).update(
                        duplicate_check_score=max_similarity,
                        is_flagged_duplicate=instance.is_flagged_duplicate
                    )
                    
                    if instance.is_flagged_duplicate:
                        logger.info(f"Project {instance.id} auto-flagged with similarity score {max_similarity:.3f}")
                        
            except Exception as e:
                logger.warning(f"Auto-duplicate check failed for project {instance.id}: {e}")
    
    except Exception as e:
        logger.error(f"Failed to generate embeddings for project {instance.id}: {e}")
    
    # Create ProjectUser entry when project is created
    if created:
        ProjectUser.objects.get_or_create(
            project=instance,
            user=instance.user,
            defaults={'role': 'lead'}
        )
