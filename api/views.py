import logging

from accounts import models
from rest_framework import viewsets, status
from rest_framework.decorators import action, api_view, authentication_classes, permission_classes
from rest_framework.response import Response
# from rest_framework.response import action
from rest_framework.permissions import IsAuthenticated, IsAuthenticatedOrReadOnly, AllowAny
from rest_framework.authentication import TokenAuthentication
from rest_framework.authtoken.models import Token
from rest_framework.exceptions import PermissionDenied
from django.shortcuts import get_object_or_404
from django.contrib.auth import authenticate
from django.views.decorators.csrf import csrf_exempt
from django.utils.decorators import method_decorator
from django.utils import timezone
from django.db import models

from accounts.models import User
from projects.models import Project, ProjectType, ProjectUser, DuplicateFlag, Comment
from projects.similarity import get_similarity_scorer
from core.models import SystemSettings

from .serializers import (
    UserSerializer, ProjectSerializer, ProjectTypeSerializer, ProjectUserSerializer,
    DuplicateFlagSerializer, SystemSettingsSerializer, CommentSerializer
)


class UserViewSet(viewsets.ModelViewSet):
    """
    ViewSet for managing users.
    """
    queryset = User.objects.all()
    serializer_class = UserSerializer  # Rename to UserSerializer later
    permission_classes = [IsAuthenticatedOrReadOnly] # Only authenticated users can create/update/delete, but anyone can read
    
    # Allow mentor/role filtering on list endpoint for staff/mentor use
    def get_queryset(self):
        user = self.request.user
        # If user is not authenticated, return all users (read-only)
        if not user.is_authenticated:
            queryset = User.objects.all()
        # If authenticated and staff/superuser, return all users
        elif user.is_staff or user.is_superuser:
            queryset = User.objects.all()
        # If authenticated regular mentor/coordinator, allow fetching their own students
        elif user.role in ['mentor', 'coordinator']:
            queryset = User.objects.filter(id=user.id)
        # If authenticated regular student, return only themselves
        else:
            queryset = User.objects.filter(id=user.id)

        mentor_id = self.request.query_params.get('mentor')
        role = self.request.query_params.get('role')

        if mentor_id is not None:
            # Allow mentors/coordinators to fetch their own students
            if user.is_staff or user.is_superuser or (user.role in ['mentor', 'coordinator'] and str(user.id) == str(mentor_id)):
                queryset = User.objects.filter(mentor_id=mentor_id)
            else:
                queryset = queryset.none()
        if role is not None:
            queryset = queryset.filter(role=role)

        return queryset

    @action(detail=False, methods=['post'])
    def set_password(self, request):
        user = request.user
        current_password = request.data.get('current_password')
        new_password = request.data.get('new_password')
        
        if not current_password or not new_password:
            return Response({'error': 'Current password and new password are required'}, 
                          status=status.HTTP_400_BAD_REQUEST)
        
        # Verify current password
        if not user.check_password(current_password):
            return Response({'error': 'Current password is incorrect'}, 
                          status=status.HTTP_400_BAD_REQUEST)
        
        # Set new password
        user.set_password(new_password)
        user.save()
        
        return Response({'message': 'Password changed successfully'}, 
                      status=status.HTTP_200_OK)




    @action(detail=True, methods=['post'])
    def set_password_by_admin(self, request, pk=None):
        target_user = self.get_object()
        if not request.user.is_staff and request.user.role != 'coordinator':
            raise PermissionDenied("Only staff or coordinators can change another user's password.")

        new_password = request.data.get('new_password')
        if not new_password:
            return Response({'error': 'New password is required'},
                            status=status.HTTP_400_BAD_REQUEST)

        target_user.set_password(new_password)
        target_user.save()
        return Response({'message': 'Password changed successfully'},
                        status=status.HTTP_200_OK)


class ProjectTypeViewSet(viewsets.ModelViewSet):
    """ViewSet for managing project type options"""
    queryset = ProjectType.objects.all().order_by('name')
    serializer_class = ProjectTypeSerializer
    permission_classes = [IsAuthenticatedOrReadOnly]


class ProjectViewSet(viewsets.ModelViewSet):
    """
    ViewSet for managing projects.
    - list: Get all projects
    - retrieve: Get specific project
    - create: Submit new project
    - update: Update project (owner or admin)
    - destroy: Delete project (owner or admin)
    - duplicate_check: Manually trigger duplicate detection for a project
    """
    queryset = Project.objects.all().order_by('-created_at')
    serializer_class = ProjectSerializer
    permission_classes = [IsAuthenticatedOrReadOnly]
    # ordering_fields = ['created_at']

    filterset_fields = ['project_type', 'year', 'status', 'is_flagged_duplicate']
    search_fields = ['title', 'main_objective', 'specific_objectives', 'project_description']
    
    def get_queryset(self):
        user = self.request.user
        # If user is not authenticated, return all projects (read-only)
        if not user.is_authenticated:
            return Project.objects.all().order_by('-created_at')
        # If student, return only their projects (where they are creator or assigned)
        if user.role == 'student':
            return Project.objects.filter(
                models.Q(user=user) | models.Q(project_users__user=user)
            ).distinct().order_by('-created_at')
        # Otherwise (mentor/coordinator), return all projects
        else:
            return Project.objects.all().order_by('-created_at')
    
    def get_object(self):
        obj = super().get_object()
        user = self.request.user

        # Allow access if user is not authenticated (read-only), mentor, or coordinator
        if not user.is_authenticated or user.role != 'student':
            return obj
        
        # For students, only allow access if they're part of the project
        if ProjectUser.objects.filter(project=obj, user=user).exists():
            return obj

        raise PermissionDenied("You do not have permission to access this project.")
    
    def perform_create(self, serializer):
        project = serializer.save(user=self.request.user)

        user = self.request.user

        ProjectUser.objects.create(
            project=project,
            user=user,
            role='lead'
        )

        # Auto-run duplicate check on project creation
        try:
            scorer = get_similarity_scorer()
            
            # Convert embeddings from numpy arrays to lists if needed
            title_emb = project.title_embedding.tolist() if hasattr(project.title_embedding, 'tolist') else (list(project.title_embedding) if project.title_embedding else None)
            obj_emb = project.objectives_embedding.tolist() if hasattr(project.objectives_embedding, 'tolist') else (list(project.objectives_embedding) if project.objectives_embedding else None)
            combined_emb = project.combined_embedding.tolist() if hasattr(project.combined_embedding, 'tolist') else (list(project.combined_embedding) if project.combined_embedding else None)
            
            similar_projects = scorer.find_similar_projects(
                project_id=project.id,
                title=project.title,
                objectives=f"{project.main_objective} {project.specific_objectives}",
                title_embedding=title_emb,
                objectives_embedding=obj_emb,
                combined_embedding=combined_emb,
                limit=5  # Check fewer on creation
            )

            # Auto-flag if any high similarity matches
            for similar in similar_projects:
                if similar['auto_flag']:
                    DuplicateFlag.objects.create(
                        project=project,
                        similar_project_id=similar['id'],
                        similarity_score=similar['hybrid_similarity'],
                        flagged_by=None  # Auto-flagged
                    )
                    project.is_flagged_duplicate = True
                    project.duplicate_check_score = similar['hybrid_similarity']
                    project.save(update_fields=['is_flagged_duplicate', 'duplicate_check_score'])
                    break  # Only flag once per project

        except Exception as e:
            # Log error but don't fail project creation
            import logging
            logger = logging.getLogger(__name__)
            logger.error(f"Failed to auto-check duplicates for project {project.id}: {e}")
        
    @action(detail=True, methods=['post'])
    def duplicate_check(self, request, pk=None):
        """
        Manually trigger duplicate detection for a specific project.
        Returns similar projects with similarity scores.
        """
        project = self.get_object()
        scorer = get_similarity_scorer()

        # Convert embeddings from numpy arrays to lists if needed
        title_emb = project.title_embedding.tolist() if hasattr(project.title_embedding, 'tolist') else (list(project.title_embedding) if project.title_embedding else None)
        obj_emb = project.objectives_embedding.tolist() if hasattr(project.objectives_embedding, 'tolist') else (list(project.objectives_embedding) if project.objectives_embedding else None)
        combined_emb = project.combined_embedding.tolist() if hasattr(project.combined_embedding, 'tolist') else (list(project.combined_embedding) if project.combined_embedding else None)

        # Find similar projects
        similar_projects = scorer.find_similar_projects(
            project_id=project.id,
            title=project.title,
            objectives=f"{project.main_objective} {project.specific_objectives}",
            title_embedding=title_emb,
            objectives_embedding=obj_emb,
            combined_embedding=combined_emb,
            limit=10
        )

        # Auto-flag projects above threshold
        auto_flagged = []
        for similar in similar_projects:
            if similar['auto_flag']:
                # Create duplicate flag if it doesn't exist
                flag, created = DuplicateFlag.objects.get_or_create(
                    project=project,
                    similar_project_id=similar['id'],
                    defaults={
                        'similarity_score': similar['hybrid_similarity'],
                        'flagged_by': request.user if request.user.is_authenticated else None
                    }
                )
                if created:
                    auto_flagged.append(similar)
                    # Mark project as flagged
                    project.is_flagged_duplicate = True
                    project.save(update_fields=['is_flagged_duplicate'])

        # Update duplicate check score with highest similarity
        if similar_projects:
            max_similarity = max(s['hybrid_similarity'] for s in similar_projects)
            project.duplicate_check_score = max_similarity
            project.save(update_fields=['duplicate_check_score'])

        # Update last similarity check timestamp
        project.last_similarity_check = timezone.now()
        project.save(update_fields=['last_similarity_check'])

        return Response({
            'project_id': project.id,
            'similar_projects': similar_projects,
            'auto_flagged_count': len(auto_flagged),
            'total_similar': len(similar_projects)
        })
    
    @action(detail=False, methods=['post'])
    def bulk_duplicate_check(self, request):
        """
        Run duplicate detection on multiple projects or all projects.
        """
        # Get project IDs from request, or process all if none specified
        project_ids = request.data.get('project_ids', [])
        
        if not project_ids:
            # Process all projects if no specific IDs provided
            projects = Project.objects.all()
        else:
            projects = Project.objects.filter(id__in=project_ids)
        
        scorer = get_similarity_scorer()
        results = []
        total_auto_flagged = 0
        
        for project in projects:
            try:
                # Convert embeddings from numpy arrays to lists if needed
                title_emb = project.title_embedding.tolist() if hasattr(project.title_embedding, 'tolist') else (list(project.title_embedding) if project.title_embedding else None)
                obj_emb = project.objectives_embedding.tolist() if hasattr(project.objectives_embedding, 'tolist') else (list(project.objectives_embedding) if project.objectives_embedding else None)
                combined_emb = project.combined_embedding.tolist() if hasattr(project.combined_embedding, 'tolist') else (list(project.combined_embedding) if project.combined_embedding else None)

                # Find similar projects
                similar_projects = scorer.find_similar_projects(
                    project_id=project.id,
                    title=project.title,
                    objectives=f"{project.main_objective} {project.specific_objectives}",
                    title_embedding=title_emb,
                    objectives_embedding=obj_emb,
                    combined_embedding=combined_emb,
                    limit=5  # Limit for bulk processing
                )
                
                # Auto-flag projects above threshold
                auto_flagged = 0
                for similar in similar_projects:
                    if similar['auto_flag']:
                        # Create duplicate flag if it doesn't exist
                        flag, created = DuplicateFlag.objects.get_or_create(
                            project=project,
                            similar_project_id=similar['id'],
                            defaults={
                                'similarity_score': similar['hybrid_similarity'],
                                'flagged_by': request.user if request.user.is_authenticated else None
                            }
                        )
                        if created:
                            auto_flagged += 1
                            total_auto_flagged += 1
                            # Mark project as flagged
                            project.is_flagged_duplicate = True
                            project.save(update_fields=['is_flagged_duplicate'])
                
                # Update duplicate check score with highest similarity
                if similar_projects:
                    max_similarity = max(s['hybrid_similarity'] for s in similar_projects)
                    project.duplicate_check_score = max_similarity
                    project.save(update_fields=['duplicate_check_score'])
                
                # Update last similarity check timestamp
                project.last_similarity_check = timezone.now()
                project.save(update_fields=['last_similarity_check'])
                
                results.append({
                    'project_id': project.id,
                    'project_title': project.title,
                    'similar_projects_found': len(similar_projects),
                    'auto_flagged': auto_flagged,
                    'processed': True
                })
                
            except Exception as e:
                logger = logging.getLogger(__name__)
                logger.error(f"Failed to process project {project.id}: {e}")
                results.append({
                    'project_id': project.id,
                    'project_title': project.title,
                    'error': str(e),
                    'processed': False
                })
        
        return Response({
            'total_projects_processed': len(results),
            'total_auto_flagged': total_auto_flagged,
            'results': results
        })
    
    @action(detail=False, methods=['get'])
    def flagged(self, request):
        """
        Get all projects flagged as potential duplicates.
        """
        flagged_projects = Project.objects.filter(is_flagged_duplicate=True)
        serializer = self.get_serializer(flagged_projects, many=True)
        return Response(serializer.data)
    
    @action(detail=False, methods=['get'], url_path='my')
    def my_projects(self, request):
        """
        Return projects linked to the logged-in user.
        """
        user = request.user
        projects = Project.objects.filter(project_users__user=user).distinct()
        serializer = self.get_serializer(projects, many=True)
        return Response(serializer.data)


class ProjectUserViewSet(viewsets.ModelViewSet):
    """
    ViewSet for managing project-user relationships (group projects).
    """
    queryset = ProjectUser.objects.all()
    serializer_class = ProjectUserSerializer  # Rename later
    permission_classes = [IsAuthenticatedOrReadOnly]
    filterset_fields = ['project', 'user', 'role']


class DuplicateFlagViewSet(viewsets.ModelViewSet):
    """
    ViewSet for managing duplicate flags.
    - list: Get all flagged duplicates
    - retrieve: Get specific flag
    - mark_reviewed: Mark a flag as reviewed
    """
    queryset = DuplicateFlag.objects.all().order_by('-created_at')
    serializer_class = DuplicateFlagSerializer
    permission_classes = [AllowAny]
    filterset_fields = ['reviewed', 'project', 'similar_project']
    
    @action(detail=True, methods=['post'])
    def mark_reviewed(self, request, pk=None):
        """
        Mark a duplicate flag as reviewed by current user.
        """
        duplicate_flag = self.get_object()
        duplicate_flag.reviewed = True
        duplicate_flag.reviewed_by = request.user
        duplicate_flag.save()
        serializer = self.get_serializer(duplicate_flag)
        return Response(serializer.data)


class CommentViewSet(viewsets.ModelViewSet):
    """
    ViewSet for managing project comments.
    """
    queryset = Comment.objects.all().order_by('-created_at')
    serializer_class = CommentSerializer
    permission_classes = [IsAuthenticatedOrReadOnly]
    filterset_fields = ['project', 'author']

    def perform_create(self, serializer):
        serializer.save(author=self.request.user)


@api_view(['POST'])
@csrf_exempt
def login_view(request):
    """
    Authenticate user and return user data.
    """
    username = request.data.get('username')
    password = request.data.get('password')
    
    if not username or not password:
        return Response(
            {'error': 'Username and password are required'},
            status=status.HTTP_400_BAD_REQUEST
        )
    
    user = authenticate(username=username, password=password)
    if user:
        try:
            from .serializers import UserSerializer
            Token.objects.filter(user=user).delete()
            token = Token.objects.create(user=user)
            serializer = UserSerializer(user)
            return Response({'user': serializer.data, 'token': token.key})
        except Exception as e:
            return Response({'error': str(e)}, status=500)
    
    return Response(
        {'error': 'Invalid credentials'},
        status=status.HTTP_401_UNAUTHORIZED
    )


@api_view(['POST'])
@authentication_classes([TokenAuthentication])
@permission_classes([IsAuthenticated])
def logout_view(request):
    if request.auth:
        request.auth.delete()
    return Response({'message': 'Logged out successfully'}, status=status.HTTP_200_OK)


@api_view(['GET', 'PUT'])
@authentication_classes([TokenAuthentication])
@permission_classes([IsAuthenticated])
def system_settings_view(request):
    if not request.user.is_staff and request.user.role != 'coordinator':
        raise PermissionDenied("Only coordinators or staff can manage system settings.")

    settings_obj = SystemSettings.get_solo()

    if request.method == 'GET':
        serializer = SystemSettingsSerializer(settings_obj)
        return Response(serializer.data)

    serializer = SystemSettingsSerializer(settings_obj, data=request.data, partial=True)
    serializer.is_valid(raise_exception=True)
    serializer.save()
    return Response(serializer.data)
